/**
 * Thin client for the devops-server ("效能平台") endpoints used by the
 * Efficiency platform workbench.
 *
 * Only the operations named in the plugin brief are implemented here:
 *
 *   POST /devops/user/login
 *   POST /devops/task/queryMyTask
 *   GET  /devops/subTask/queryByTaskNo   (the read the detail's 子任务 section needs)
 *   POST /devops/user/queryAll           (assignee options for a new 子任务)
 *   GET  /devops/team/queryAll           (team options for a new 子任务)
 *   POST /devops/subTask/add
 *   POST /devops/task/changeStatus
 *
 * Every path and payload field comes from the workspace devops-server
 * checkout. No request is made to any other service. The session cookie and
 * credentials never leave this module's callers: nothing is logged, written
 * by this file, or returned to the browser page.
 */

export const DEFAULT_SERVER_URL = 'https://devops-prod.qzhlkj.net'
export const API_PATH = '/devops'
export const PAGE_SIZE = 50
export const MAX_PAGES = 40

/** UserStoreStatusEnum from devops-server, in code order. */
export const REQUIREMENT_STATUSES = Object.freeze([
  { value: 0, label: '已关闭' },
  { value: 1, label: '待设计' },
  { value: 2, label: '待签字' },
  { value: 3, label: '待评审' },
  { value: 4, label: '待排期' },
  { value: 5, label: '待开发' },
  { value: 6, label: '开发中' },
  { value: 7, label: '待测试' },
  { value: 8, label: '测试中' },
  { value: 9, label: '待发布' },
  { value: 10, label: '已发布' },
  { value: 11, label: '暂停' },
  { value: 12, label: '待立项' },
  { value: 13, label: '待验收' },
])

/** BugStatusEnum from devops-server. */
export const BUG_STATUSES = Object.freeze([
  { value: 0, label: '已关闭' },
  { value: 1, label: '待确认' },
  { value: 2, label: '待开发' },
  { value: 3, label: '开发中' },
  { value: 4, label: '待测试' },
  { value: 5, label: '测试中' },
  { value: 6, label: '待发布' },
  { value: 7, label: '已发布' },
])

/** SubTaskStatusEnum from devops-server. */
export const SUBTASK_STATUSES = Object.freeze([
  { value: 0, label: '已关闭' },
  { value: 1, label: '待开始' },
  { value: 2, label: '处理中' },
  { value: 3, label: '已完成' },
])

const STATUS_MAPS = {
  USER_STORE: new Map(REQUIREMENT_STATUSES.map(item => [item.value, item.label])),
  BUG: new Map(BUG_STATUSES.map(item => [item.value, item.label])),
  SUBTASK: new Map(SUBTASK_STATUSES.map(item => [item.value, item.label])),
}

/** An error with a stable code and an HTTP status for the plugin's Host API. */
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message || code)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function text(value) {
  return typeof value === 'string' ? value : ''
}

export function integer(value) {
  if (typeof value === 'number') return Number.isInteger(value) ? value : null
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isInteger(parsed) ? parsed : null
  }
  return null
}

export function decimal(value) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

export function statusLabel(type, status) {
  const map = STATUS_MAPS[type]
  if (!map) return ''
  return map.get(integer(status)) || ''
}

/**
 * Accept an origin or an origin with a path prefix. A trailing `/devops` is
 * stripped because the API prefix is appended for every request.
 *
 * @param {unknown} value - The server address entered by the user.
 * @returns {string} The normalized base URL, without a trailing slash.
 */
export function normalizeServerUrl(value) {
  if (typeof value !== 'string') throw new ApiError(400, 'bad-request', '服务器地址必须是文本。')
  let raw = value.trim()
  if (raw === '') throw new ApiError(400, 'bad-request', '请填写效能平台服务器地址。')
  if (raw.length > 500) throw new ApiError(400, 'bad-request', '服务器地址过长。')
  if (/[\u0000-\u001f\u007f\s]/.test(raw)) throw new ApiError(400, 'bad-request', '服务器地址不能包含空白或控制字符。')

  if (raw.startsWith('//')) raw = `https:${raw}`
  else if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(raw)) raw = `https://${raw}`

  let url
  try {
    url = new URL(raw)
  } catch {
    throw new ApiError(400, 'bad-request', '服务器地址格式不正确。')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ApiError(400, 'bad-request', '服务器地址只支持 http 或 https。')
  }
  if (url.username !== '' || url.password !== '') {
    throw new ApiError(400, 'bad-request', '请不要把账号密码写在服务器地址里。')
  }
  if (url.search !== '' || url.hash !== '') {
    throw new ApiError(400, 'bad-request', '服务器地址不能包含查询参数或片段。')
  }

  let path = url.pathname.replace(/\/+$/, '')
  if (path === '/devops') path = ''
  else if (path.endsWith('/devops')) path = path.slice(0, -'/devops'.length)
  if (path === '/') path = ''
  return `${url.origin}${path}`
}

/**
 * Read every Set-Cookie header the Fetch implementation exposes and turn the
 * JSESSIONID pair into the cookie header used for later requests.
 *
 * @param {Response} response - The login response.
 * @returns {string} `JSESSIONID=...`, or '' when the server did not set one.
 */
function sessionCookieOf(response) {
  let headers = []
  if (typeof response.headers.getSetCookie === 'function') {
    headers = response.headers.getSetCookie()
  } else {
    const raw = response.headers.get('set-cookie')
    if (raw) headers = raw.split(/,(?=\s*[^;,=\s]+=)/)
  }
  for (const header of headers) {
    if (typeof header !== 'string') continue
    const pair = header.split(';', 1)[0]
    const index = pair.indexOf('=')
    if (index <= 0) continue
    const name = pair.slice(0, index).trim()
    const value = pair.slice(index + 1).trim()
    if (name.toUpperCase() === 'JSESSIONID' && value !== '') return `JSESSIONID=${value}`
  }
  return ''
}

/**
 * Turn the devops-server `Result<T>` envelope into its data or a stable error.
 * The server answers business failures with HTTP 200 and a non-success code.
 */
function assertSuccess(payload) {
  if (!isRecord(payload) || typeof payload.code !== 'number') {
    throw new ApiError(502, 'bad-response', '效能平台返回了无法识别的响应。')
  }
  const message = typeof payload.msg === 'string' ? payload.msg.trim() : ''
  if (payload.code === 10000) return payload.data
  if (payload.code === 10004) {
    throw new ApiError(401, 'login-required', message || '登录已失效，请重新登录。')
  }
  if (payload.code === 10005) {
    throw new ApiError(400, 'login-failed', message || '账号或密码错误。')
  }
  if (payload.code === 10003) {
    throw new ApiError(400, 'bad-upstream-request', message || '效能平台拒绝了请求参数。')
  }
  throw new ApiError(502, 'upstream', message || `效能平台返回错误代码 ${payload.code}。`)
}

/**
 * One JSON request against the devops-server with a bounded wait.
 */
async function requestJson(serverUrl, cookie, path, options = {}) {
  const method = options.method || 'POST'
  const timeoutMs = options.timeoutMs || 20000
  const url = `${serverUrl}${API_PATH}${path}`
  const headers = { accept: 'application/json' }
  if (options.body !== undefined) headers['content-type'] = 'application/json;charset=UTF-8'
  if (cookie) headers.cookie = cookie

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  let response
  let bodyText = ''
  try {
    response = await fetch(url, {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
      redirect: 'follow',
      cache: 'no-store',
    })
    bodyText = await response.text()
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ApiError(504, 'timeout', `请求效能平台超时（${Math.round(timeoutMs / 1000)} 秒）。`)
    }
    const detail = error instanceof Error ? error.message : String(error)
    throw new ApiError(502, 'network', detail || '无法连接效能平台。')
  } finally {
    clearTimeout(timer)
  }

  if (!response.ok) {
    throw new ApiError(502, 'http-error', `效能平台返回 HTTP ${response.status}。`)
  }
  let payload
  try {
    payload = JSON.parse(bodyText)
  } catch {
    throw new ApiError(502, 'bad-response', '效能平台返回的内容不是 JSON。')
  }
  return { payload, response }
}

export function normalizeAccount(raw) {
  const value = isRecord(raw) ? raw : {}
  return {
    id: integer(value.id),
    name: text(value.name),
    phone: text(value.phone),
    teamId: integer(value.teamId),
    teamName: text(value.teamName),
    jobMsg: text(value.jobMsg),
    roleName: text(value.roleName),
  }
}

function normalizeProgress(raw) {
  if (!isRecord(raw)) return null
  return {
    totalDays: decimal(raw.totalDays),
    finishDays: decimal(raw.finishDays),
    progress: decimal(raw.progress),
  }
}

function optionalTime(value) {
  return value === undefined ? null : value
}

function normalizeTask(raw, type) {
  if (!isRecord(raw)) return null
  const id = integer(raw.id)
  if (id === null) return null
  const status = integer(raw.status)
  return {
    id,
    taskNo: text(raw.taskNo),
    type,
    title: text(raw.title),
    status,
    statusDesc: text(raw.statusDesc) || statusLabel(type, status),
    priority: integer(raw.priority),
    content: text(raw.content),
    designUrl: text(raw.designUrl),
    uiUrl: text(raw.uiUrl),
    currentUserId: integer(raw.currentUserId),
    currentUserName: text(raw.currentUserName),
    pmUserName: text(raw.pmUserName),
    devUserName: text(raw.devUserName),
    qaUserName: text(raw.qaUserName),
    devTeamId: integer(raw.devTeamId),
    devTeamName: text(raw.devTeamName),
    submitDept: text(raw.submitDept),
    submitUser: text(raw.submitUser),
    submitDate: optionalTime(raw.submitDate),
    planOnline: optionalTime(raw.planOnline),
    planQaDate: optionalTime(raw.planQaDate),
    qaDate: optionalTime(raw.qaDate),
    createTime: optionalTime(raw.createTime),
    updateTime: optionalTime(raw.updateTime),
    statusChangeTime: optionalTime(raw.statusChangeTime),
    projectName: text(raw.projectName),
    versionName: text(raw.versionName),
    classification: text(raw.classification),
    bizModule: text(raw.bizModule),
    affectTerminal: text(raw.affectTerminal),
    env: text(raw.env),
    bugLevel: integer(raw.bugLevel),
    bugLevelMsg: text(raw.bugLevelMsg),
    bugSource: integer(raw.bugSource),
    progress: normalizeProgress(raw.progress),
  }
}

function normalizeSubTask(raw) {
  if (!isRecord(raw)) return null
  const id = integer(raw.id)
  if (id === null) return null
  const status = integer(raw.status)
  return {
    id,
    taskNo: text(raw.taskNo),
    name: text(raw.name),
    content: text(raw.content),
    days: decimal(raw.days),
    userId: integer(raw.userId),
    userName: text(raw.userName),
    teamId: integer(raw.teamId),
    teamName: text(raw.teamName),
    status,
    statusMsg: text(raw.statusMsg) || statusLabel('SUBTASK', status),
    createTime: optionalTime(raw.createTime),
    updateTime: optionalTime(raw.updateTime),
  }
}

function normalizeAttachment(raw) {
  if (!isRecord(raw)) return null
  const fileUrl = text(raw.fileUrl)
  if (fileUrl === '') return null
  let fileName = ''
  try {
    const pathname = new URL(fileUrl, 'https://example.invalid').pathname
    const segment = pathname.slice(pathname.lastIndexOf('/') + 1)
    fileName = decodeURIComponent(segment)
  } catch { /* fall back to the raw last segment below */ }
  if (fileName === '') {
    fileName = fileUrl.split(/[?#]/, 1)[0].split('/').pop() || fileUrl
  }
  return {
    id: integer(raw.id),
    taskNo: text(raw.taskNo),
    fileUrl,
    fileName,
    createTime: optionalTime(raw.createTime),
  }
}

function normalizeUser(raw) {
  if (!isRecord(raw)) return null
  const id = integer(raw.id)
  const name = text(raw.name)
  if (id === null || name === '') return null
  return {
    id,
    name,
    job: text(raw.job),
    jobMsg: text(raw.jobMsg),
    teamId: integer(raw.teamId),
    teamName: text(raw.teamName),
  }
}

function normalizeTeam(raw) {
  if (!isRecord(raw)) return null
  const id = integer(raw.id)
  const name = text(raw.name)
  if (id === null || name === '') return null
  return { id, name }
}

/** POST /devops/user/login; reads the JSESSIONID session cookie from the response. */
export async function login(serverUrl, phone, password) {
  const { payload, response } = await requestJson(serverUrl, '', '/user/login', {
    method: 'POST',
    body: { phone, password },
    timeoutMs: 20000,
  })
  const data = assertSuccess(payload)
  if (!isRecord(data)) {
    throw new ApiError(502, 'bad-response', '登录成功，但效能平台没有返回用户信息。')
  }
  const cookie = sessionCookieOf(response)
  if (!cookie) {
    throw new ApiError(502, 'bad-response', '登录成功，但效能平台没有返回 JSESSIONID 会话。')
  }
  return { cookie, user: normalizeAccount(data) }
}

/**
 * Read every page of POST /devops/task/queryMyTask for one type.
 * The server fills currentUserId and subTaskFlag itself.
 *
 * @returns {{items: object[], total: number, complete: boolean}}
 */
export async function queryMyTasks(serverUrl, cookie, type) {
  const seen = new Map()
  let total = 0
  let complete = true
  let page = 1
  for (;;) {
    const { payload } = await requestJson(serverUrl, cookie, '/task/queryMyTask', {
      method: 'POST',
      body: { type, page, pageSize: PAGE_SIZE },
    })
    const data = assertSuccess(payload)
    if (!isRecord(data)) {
      throw new ApiError(502, 'bad-response', '效能平台返回的任务列表格式不正确。')
    }
    const rows = Array.isArray(data.data) ? data.data : []
    total = integer(data.totalNum) || total
    for (const raw of rows) {
      const item = normalizeTask(raw, type)
      if (item) seen.set(item.id, item)
    }
    const totalPage = integer(data.totalPage)
    if (rows.length === 0) break
    if (totalPage !== null && totalPage > 0) {
      if (page >= totalPage) break
    } else if (rows.length < PAGE_SIZE) {
      break
    }
    if (page >= MAX_PAGES) {
      complete = false
      break
    }
    page += 1
  }
  return { items: [...seen.values()], total, complete }
}

/** GET /devops/subTask/queryByTaskNo?taskNo=... */
export async function querySubTasks(serverUrl, cookie, taskNo) {
  const query = new URLSearchParams({ taskNo }).toString()
  const { payload } = await requestJson(serverUrl, cookie, `/subTask/queryByTaskNo?${query}`, {
    method: 'GET',
  })
  const data = assertSuccess(payload)
  if (!Array.isArray(data)) {
    throw new ApiError(502, 'bad-response', '效能平台返回的子任务列表格式不正确。')
  }
  return data.map(normalizeSubTask).filter(Boolean)
}

/** GET /devops/attachment/queryByTaskNo */
export async function queryTaskAttachments(serverUrl, cookie, taskNo) {
  const query = new URLSearchParams({ taskNo }).toString()
  const { payload } = await requestJson(serverUrl, cookie, `/attachment/queryByTaskNo?${query}`, {
    method: 'GET',
  })
  const data = assertSuccess(payload)
  if (!Array.isArray(data)) {
    throw new ApiError(502, 'bad-response', '效能平台返回的附件列表格式不正确。')
  }
  return data.map(normalizeAttachment).filter(Boolean)
}

/** POST /devops/user/queryAll + GET /devops/team/queryAll, for the subtask form. */
export async function queryOptions(serverUrl, cookie) {
  const [userResult, teamResult] = await Promise.all([
    requestJson(serverUrl, cookie, '/user/queryAll', { method: 'POST' }),
    requestJson(serverUrl, cookie, '/team/queryAll', { method: 'GET' }),
  ])
  const rawUsers = assertSuccess(userResult.payload)
  const rawTeams = assertSuccess(teamResult.payload)
  if (!Array.isArray(rawUsers) || !Array.isArray(rawTeams)) {
    throw new ApiError(502, 'bad-response', '效能平台返回的人员或团队列表格式不正确。')
  }
  const users = rawUsers
    .map(normalizeUser)
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name))
  const teams = rawTeams
    .map(normalizeTeam)
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name))
  return { users, teams }
}

/** POST /devops/subTask/add */
export async function addSubTask(serverUrl, cookie, subTask) {
  const { payload } = await requestJson(serverUrl, cookie, '/subTask/add', {
    method: 'POST',
    body: {
      taskNo: subTask.taskNo,
      name: subTask.name,
      days: subTask.days,
      userId: subTask.userId,
      teamId: subTask.teamId,
      status: subTask.status,
    },
  })
  assertSuccess(payload)
}

/** POST /devops/subTask/modify — send only the id and the new status. */
export async function changeSubTaskStatus(serverUrl, cookie, id, status) {
  const { payload } = await requestJson(serverUrl, cookie, '/subTask/modify', {
    method: 'POST',
    body: { id, status },
  })
  assertSuccess(payload)
}

/** POST /devops/task/changeStatus */
export async function changeTaskStatus(serverUrl, cookie, id, status) {
  const { payload } = await requestJson(serverUrl, cookie, '/task/changeStatus', {
    method: 'POST',
    body: { id, status },
  })
  assertSuccess(payload)
}
