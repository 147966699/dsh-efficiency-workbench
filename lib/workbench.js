/**
 * Host-side state for the Efficiency platform workbench.
 *
 * It owns the devops-server session (an in-memory JSESSIONID cookie), the
 * optional locally stored login record, and the small validation surface in
 * front of the seven devops-server operations. Nothing here writes business
 * data; only the DSH credential record stores the sign-in information, and
 * only on this machine.
 */
import {
  ApiError,
  BUG_STATUSES,
  DEFAULT_SERVER_URL,
  REQUIREMENT_STATUSES,
  SUBTASK_STATUSES,
  addSubTask,
  changeSubTaskStatus,
  integer,
  isRecord,
  login as devopsLogin,
  normalizeServerUrl,
  queryMyTasks,
  queryOptions,
  querySubTasks,
  queryTaskAttachments,
  statusLabel,
  changeTaskStatus,
} from './devops.js'

// credentialKey requires lowercase hyphenated segments. This stable segment
// identifies the plugin; the record lives only in the local DSH credential store.
const RECORD_SCOPE = 'view-b5f8fe34-ee9f-478b-9236-376fb5d0de99'
export const RECORD_KEY = `${RECORD_SCOPE}/devops-login`

class NoopLogger {
  debug() {}
  info() {}
  warn() {}
  error() {}
}

function messageOf(error) {
  return error instanceof Error ? error.message : String(error)
}

/** Convert any thrown value into the serialisable `{code, message}` pair. */
export function publicFailure(error) {
  if (error instanceof ApiError) return { code: error.code, message: error.message }
  return { code: 'internal', message: '' }
}

function readPhone(value) {
  if (typeof value !== 'string') throw new ApiError(400, 'bad-request', '手机号必须是文本。')
  const phone = value.trim()
  if (phone === '') throw new ApiError(400, 'bad-request', '请填写手机号。')
  if (phone.length > 64 || /[\u0000-\u001f\u007f]/.test(phone)) {
    throw new ApiError(400, 'bad-request', '手机号格式不正确。')
  }
  return phone
}

function readPassword(value) {
  if (typeof value !== 'string') throw new ApiError(400, 'bad-request', '密码必须是文本。')
  if (value === '') throw new ApiError(400, 'bad-request', '请填写密码。')
  if (value.length > 512) throw new ApiError(400, 'bad-request', '密码过长。')
  return value
}

function readTaskNo(value) {
  if (typeof value !== 'string') throw new ApiError(400, 'bad-request', '需求编号必须是文本。')
  const taskNo = value.trim()
  if (taskNo === '' || taskNo.length > 64 || /[\u0000-\u0020\u007f]/.test(taskNo)) {
    throw new ApiError(400, 'bad-request', '需求编号格式不正确。')
  }
  return taskNo
}

function readName(value) {
  if (typeof value !== 'string') throw new ApiError(400, 'bad-request', '子任务名称必须是文本。')
  const name = value.trim()
  if (name === '') throw new ApiError(400, 'bad-request', '请填写子任务名称。')
  if (name.length > 200) throw new ApiError(400, 'bad-request', '子任务名称不能超过 200 个字符。')
  if (/[\u0000-\u001f\u007f]/.test(name)) {
    throw new ApiError(400, 'bad-request', '子任务名称不能包含控制字符。')
  }
  return name
}

function readDays(value) {
  let number
  if (typeof value === 'number') number = value
  else if (typeof value === 'string' && value.trim() !== '') number = Number(value)
  else number = NaN
  if (!Number.isFinite(number) || number <= 0) {
    throw new ApiError(400, 'bad-request', '故事点必须大于 0。')
  }
  if (number > 100000) throw new ApiError(400, 'bad-request', '故事点不能超过 100000。')
  const scaled = number * 100
  if (Math.abs(scaled - Math.round(scaled)) > 1e-9) {
    throw new ApiError(400, 'bad-request', '故事点最多保留两位小数。')
  }
  return Math.round(scaled) / 100
}

function readId(value, field) {
  const id = integer(value)
  if (id === null || id <= 0) throw new ApiError(400, 'bad-request', `${field} 必须是正整数。`)
  return id
}

function readStatus(value, statuses) {
  const status = integer(value)
  if (status === null || !statuses.some(item => item.value === status)) {
    throw new ApiError(400, 'bad-request', '状态值不在允许的列表中。')
  }
  return status
}

function summaryTask(task) {
  return {
    id: task.id,
    taskNo: task.taskNo,
    type: task.type,
    title: task.title,
    status: task.status,
    statusDesc: task.statusDesc,
  }
}

export class Workbench {
  /**
   * @param {{credentials?: object, logger?: object, recordKey?: string}} options
   */
  constructor(options = {}) {
    this.credentials = options.credentials
    this.logger = options.logger || new NoopLogger()
    this.recordKey = options.recordKey || RECORD_KEY
    /** @type {{serverUrl: string, phone: string, cookie: string, account: object} | null} */
    this.session = null
    this.reconnectPromise = null
    /** @type {{tasksById: Map<number, object>, requirementNos: Set<string>, loadedAt: number} | null} */
    this.loaded = null
  }

  // --- locally stored login record ---------------------------------------

  async readSaved() {
    if (!this.credentials || typeof this.credentials.readRecord !== 'function') return undefined
    try {
      const record = await this.credentials.readRecord(this.recordKey)
      if (!isRecord(record) || record.kind !== 'grant') return undefined
      const payload = record.payload
      if (!isRecord(payload) || payload.v !== 1) return undefined
      if (
        typeof payload.serverUrl !== 'string'
        || typeof payload.phone !== 'string'
        || typeof payload.password !== 'string'
      ) return undefined
      if (payload.phone === '' || payload.password === '') return undefined
      return {
        serverUrl: normalizeServerUrl(payload.serverUrl),
        phone: payload.phone,
        password: payload.password,
      }
    } catch (error) {
      this.logger.warn?.(`dsh-efficiency-workbench: could not read the local login record: ${messageOf(error)}`)
      return undefined
    }
  }

  async writeSaved(saved) {
    if (!this.credentials || typeof this.credentials.modifyRecord !== 'function') {
      throw new Error('DSH credential store is unavailable')
    }
    await this.credentials.modifyRecord(this.recordKey, async () => ({
      kind: 'grant',
      payload: {
        v: 1,
        serverUrl: saved.serverUrl,
        phone: saved.phone,
        password: saved.password,
      },
    }))
  }

  async deleteSaved() {
    if (!this.credentials || typeof this.credentials.deleteRecord !== 'function') return
    await this.credentials.deleteRecord(this.recordKey)
  }

  // --- login state --------------------------------------------------------

  async state() {
    const saved = await this.readSaved()
    let loginError = null
    if (!this.session && saved) {
      try {
        await this.reconnect(saved)
      } catch (error) {
        if (!(error instanceof ApiError)) {
          this.logger.warn?.(`dsh-efficiency-workbench: automatic sign-in failed: ${messageOf(error)}`)
        }
        loginError = publicFailure(error)
      }
    }
    const session = this.session
    return {
      connected: Boolean(session),
      account: session ? session.account : null,
      serverUrl: session ? session.serverUrl : (saved ? saved.serverUrl : DEFAULT_SERVER_URL),
      phone: session ? session.phone : (saved ? saved.phone : ''),
      saved: saved
        ? { present: true, serverUrl: saved.serverUrl, phone: saved.phone }
        : { present: false },
      loginError,
    }
  }

  async login(body) {
    const serverUrl = normalizeServerUrl(body && body.serverUrl)
    const phone = readPhone(body && body.phone)
    const password = readPassword(body && body.password)
    const remember = Boolean(body && body.remember === true)

    const result = await devopsLogin(serverUrl, phone, password)
    this.session = {
      serverUrl,
      phone,
      cookie: result.cookie,
      account: result.user,
    }
    this.loaded = null

    let saved = false
    let warning = null
    try {
      if (remember) {
        await this.writeSaved({ serverUrl, phone, password })
        saved = true
      } else {
        await this.deleteSaved()
      }
    } catch (error) {
      warning = messageOf(error)
      this.logger.warn?.(`dsh-efficiency-workbench: could not update the local login record: ${warning}`)
    }
    return { account: result.user, serverUrl, saved, warning }
  }

  async logout() {
    // Delete the local record before dropping the live session so a failed
    // delete does not silently leave an auto-login credential behind.
    try {
      await this.deleteSaved()
    } catch (error) {
      throw new ApiError(500, 'storage', `无法清除本机保存的登录凭据：${messageOf(error)}`)
    }
    this.session = null
    this.loaded = null
    return { loggedOut: true }
  }

  async reconnect(savedRecord) {
    if (this.reconnectPromise) return this.reconnectPromise
    const run = (async () => {
      const saved = savedRecord === undefined ? await this.readSaved() : savedRecord
      if (!saved) throw new ApiError(401, 'not-connected', '尚未登录效能平台。')
      const result = await devopsLogin(saved.serverUrl, saved.phone, saved.password)
      this.session = {
        serverUrl: saved.serverUrl,
        phone: saved.phone,
        cookie: result.cookie,
        account: result.user,
      }
      // A re-login with the saved credentials is the same account, so the
      // loaded list stays valid; a manual login() clears it instead.
      return this.session
    })()
    this.reconnectPromise = run.finally(() => {
      this.reconnectPromise = null
    })
    return this.reconnectPromise
  }

  async ensureSession() {
    if (this.session) return this.session
    return this.reconnect()
  }

  /**
   * Run one authed operation. If the server reports an expired login, try the
   * locally saved credentials once and retry the operation.
   */
  async withReconnect(operation) {
    let session = await this.ensureSession()
    try {
      return await operation(session)
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== 'login-required') throw error
      this.session = null
      const saved = await this.readSaved()
      if (!saved) throw error
      try {
        session = await this.reconnect(saved)
      } catch (again) {
        throw new ApiError(401, 'login-required', messageOf(again))
      }
      return operation(session)
    }
  }

  // --- read operations ----------------------------------------------------

  async overview() {
    return this.withReconnect(async session => {
      const [requirementPage, bugPage] = await Promise.all([
        queryMyTasks(session.serverUrl, session.cookie, 'USER_STORE'),
        queryMyTasks(session.serverUrl, session.cookie, 'BUG'),
      ])
      const requirements = requirementPage.items
      const bugs = bugPage.items
      const tasksById = new Map()
      const requirementNos = new Set()
      const taskNos = new Set()
      for (const task of requirements) {
        tasksById.set(task.id, task)
        if (task.taskNo !== '') {
          requirementNos.add(task.taskNo)
          taskNos.add(task.taskNo)
        }
      }
      for (const task of bugs) {
        tasksById.set(task.id, task)
        if (task.taskNo !== '') taskNos.add(task.taskNo)
      }
      const loadedAt = Date.now()
      this.loaded = { tasksById, requirementNos, taskNos, loadedAt }
      return {
        account: session.account,
        requirements,
        bugs,
        requirementsTotal: requirementPage.total,
        requirementsComplete: requirementPage.complete,
        bugsTotal: bugPage.total,
        bugsComplete: bugPage.complete,
        loadedAt,
      }
    })
  }

  assertRequirement(taskNo) {
    if (!this.loaded || !this.loaded.requirementNos.has(taskNo)) {
      throw new ApiError(404, 'not-found', '该需求不在当前列表中，请刷新后重试。')
    }
  }

  assertTask(taskNo) {
    if (!this.loaded || !this.loaded.taskNos.has(taskNo)) {
      throw new ApiError(404, 'not-found', '该任务不在当前列表中，请刷新后重试。')
    }
  }

  async subtasks(body) {
    const taskNo = readTaskNo(body && body.taskNo)
    this.assertRequirement(taskNo)
    return this.withReconnect(async session => {
      const subTasks = await querySubTasks(session.serverUrl, session.cookie, taskNo)
      return { taskNo, subTasks }
    })
  }

  async attachments(body) {
    const taskNo = readTaskNo(body && body.taskNo)
    this.assertTask(taskNo)
    return this.withReconnect(async session => {
      const attachments = await queryTaskAttachments(session.serverUrl, session.cookie, taskNo)
      return { taskNo, attachments }
    })
  }

  async subtaskOptions() {
    return this.withReconnect(async session => {
      return queryOptions(session.serverUrl, session.cookie)
    })
  }

  async changeSubtaskStatus(body) {
    const taskNo = readTaskNo(body && body.taskNo)
    const id = readId(body && body.id, '子任务')
    const status = readStatus(body && body.status, SUBTASK_STATUSES)
    this.assertRequirement(taskNo)
    return this.withReconnect(async session => {
      const before = await querySubTasks(session.serverUrl, session.cookie, taskNo)
      if (!before.some(item => item.id === id)) {
        throw new ApiError(404, 'not-found', '该子任务不属于当前需求。')
      }
      await changeSubTaskStatus(session.serverUrl, session.cookie, id, status)
      const subTasks = await querySubTasks(session.serverUrl, session.cookie, taskNo)
      return { taskNo, id, status, subTasks }
    })
  }

  /**
   * Fetch one file from devops-server's protected /devops/files/ area. Those
   * files need the devops session cookie, so 127.0.0.1 cannot load them
   * directly. Images may be shown inline; arbitrary attachments are allowed
   * only as downloads (the caller adds Content-Disposition: attachment).
   */
  async taskFile(rawUrl, options = {}) {
    const download = options.download === true
    const label = download ? '附件' : '图片'
    if (typeof rawUrl !== 'string' || rawUrl === '' || rawUrl.length > 4096) {
      throw new ApiError(400, 'bad-request', `${label}地址不正确。`)
    }
    return this.withReconnect(async session => {
      let url
      try { url = new URL(rawUrl) } catch {
        throw new ApiError(400, 'bad-request', `${label}地址不正确。`)
      }
      const server = new URL(session.serverUrl)
      const filesPrefix = `${server.pathname.replace(/\/+$/, '')}/devops/files/`
      if (url.origin !== server.origin || !url.pathname.startsWith(filesPrefix) || url.username !== '' || url.password !== '') {
        throw new ApiError(400, 'bad-request', '只能读取效能平台的文件附件。')
      }
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 20000)
      try {
        const response = await fetch(url.href, {
          headers: { accept: download ? '*/*' : 'image/*', cookie: session.cookie },
          signal: controller.signal,
          redirect: 'follow',
        })
        if (!response.ok) {
          throw new ApiError(502, 'asset-unavailable', `${label}读取失败（HTTP ${response.status}）。`)
        }
        const contentType = String(response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()
          || 'application/octet-stream'
        if (!download && !/^image\/(?:png|jpe?g|gif|webp|bmp|x-icon)$/.test(contentType)) {
          throw new ApiError(502, 'asset-unavailable', '该附件不是可显示的图片。')
        }
        const declared = Number(response.headers.get('content-length') || 0)
        if (Number.isFinite(declared) && declared > 25 * 1024 * 1024) {
          throw new ApiError(413, 'asset-too-large', `${label}过大，无法读取。`)
        }
        const bytes = new Uint8Array(await response.arrayBuffer())
        if (bytes.byteLength > 25 * 1024 * 1024) {
          throw new ApiError(413, 'asset-too-large', `${label}过大，无法读取。`)
        }
        let fileName = ''
        if (download) {
          const segment = url.pathname.slice(url.pathname.lastIndexOf('/') + 1)
          try { fileName = decodeURIComponent(segment) } catch { fileName = segment }
          if (fileName === '') fileName = 'attachment'
        }
        return { contentType, data: bytes, fileName }
      } catch (error) {
        if (error instanceof ApiError) throw error
        if (controller.signal.aborted) throw new ApiError(504, 'timeout', `${label}读取超时。`)
        throw new ApiError(502, 'asset-unavailable', `${label}读取失败。`)
      } finally {
        clearTimeout(timer)
      }
    })
  }

  // --- writes -------------------------------------------------------------

  async createSubtask(body) {
    const taskNo = readTaskNo(body && body.taskNo)
    this.assertRequirement(taskNo)
    const name = readName(body && body.name)
    const days = readDays(body && body.days)
    const userId = readId(body && body.userId, '经办人')
    const teamId = readId(body && body.teamId, '团队')
    const status = readStatus(body && body.status, SUBTASK_STATUSES)

    return this.withReconnect(async session => {
      const { users, teams } = await queryOptions(session.serverUrl, session.cookie)
      if (!users.some(user => user.id === userId)) {
        throw new ApiError(400, 'bad-request', '经办人不在当前可用的人员列表中。')
      }
      if (!teams.some(team => team.id === teamId)) {
        throw new ApiError(400, 'bad-request', '团队不在当前可用的团队列表中。')
      }

      await addSubTask(session.serverUrl, session.cookie, {
        taskNo, name, days, userId, teamId, status,
      })

      // The add endpoint has no response body. Read the list back so the page
      // shows the server's state; a read-back failure must not make the user
      // think the already-saved subtask failed.
      let subTasks = null
      let readError = null
      try {
        subTasks = await querySubTasks(session.serverUrl, session.cookie, taskNo)
      } catch (error) {
        readError = publicFailure(error)
      }
      return { taskNo, subTasks, readError }
    })
  }

  async changeStatus(body) {
    const id = readId(body && body.id, '任务 id')
    const status = integer(body && body.status)
    if (status === null || status < 0) {
      throw new ApiError(400, 'bad-request', '状态值不正确。')
    }
    if (!this.loaded) throw new ApiError(404, 'not-found', '请先刷新任务列表。')
    const task = this.loaded.tasksById.get(id)
    if (!task) throw new ApiError(404, 'not-found', '该任务不在当前列表中，请刷新后重试。')
    const allowed = task.type === 'USER_STORE' ? REQUIREMENT_STATUSES : BUG_STATUSES
    if (!allowed.some(item => item.value === status)) {
      throw new ApiError(400, 'bad-request', '该状态不适用于这类任务。')
    }
    if (task.status === status) {
      return { changed: false, task: summaryTask(task) }
    }
    return this.withReconnect(async session => {
      await changeTaskStatus(session.serverUrl, session.cookie, id, status)
      const updated = {
        ...task,
        status,
        statusDesc: statusLabel(task.type, status) || task.statusDesc,
      }
      if (this.loaded) this.loaded.tasksById.set(id, updated)
      return { changed: true, task: summaryTask(updated) }
    })
  }
}

export function createWorkbench(options) {
  return new Workbench(options)
}
