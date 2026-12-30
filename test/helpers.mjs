/** Shared test support: a fake devops-server, fake DSH credentials and a Host harness. */
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
import { statusLabel } from '../lib/devops.js'

export const PACKAGE_NAME = '@dsh-local/view-b5f8fe34-ee9f-478b-9236-376fb5d0de99'
export const PANEL_ID = `${PACKAGE_NAME}:workbench`
export const API_PREFIX = '/api/dsh-efficiency-workbench'
export const NS = 'dshEfficiencyWorkbench'

export const NOW = 1766527200000

function makeRequirement(index) {
  const status = index % 14
  return {
    id: 1000 + index,
    taskNo: `QZ-${1000 + index}`,
    type: 'USER_STORE',
    title: `需求 ${index + 1}`,
    content: `这是需求 ${index + 1} 的详细内容。\n第二行。`,
    status,
    statusDesc: statusLabel('USER_STORE', status),
    priority: index % 4,
    currentUserId: 7,
    currentUserName: '张三',
    pmUserName: '李四',
    devUserName: '王五',
    qaUserName: '赵六',
    devTeamId: 1,
    devTeamName: '平台组',
    submitDept: '研发部',
    submitUser: '张三',
    submitDate: NOW - 86400000 * 30,
    planOnline: NOW + 86400000 * (index + 1),
    planQaDate: NOW + 86400000 * 3,
    qaDate: NOW + 86400000 * 4,
    createTime: NOW - 86400000 * 20,
    updateTime: NOW - 86400000,
    statusChangeTime: NOW - 3600000,
    projectName: '效能平台',
    versionName: '/',
    env: '测试',
    affectTerminal: 'Web',
    progress: { totalDays: 4, finishDays: 2, progress: 50 },
  }
}

function makeBug(index) {
  const status = index % 8
  return {
    id: 2000 + index,
    taskNo: `BUG-${2000 + index}`,
    type: 'BUG',
    title: `问题 ${index + 1}`,
    content: `问题 ${index + 1} 的描述。`,
    status,
    statusDesc: statusLabel('BUG', status),
    priority: index % 4,
    currentUserId: 7,
    currentUserName: '张三',
    devUserName: '王五',
    qaUserName: '赵六',
    devTeamId: 1,
    devTeamName: '平台组',
    bugLevel: 2,
    bugLevelMsg: 'Ⅱ级（严重）',
    bugSource: index % 2,
    createTime: NOW - 86400000 * 10,
    updateTime: NOW - 86400000 * 2,
    planOnline: NOW + 86400000 * 5,
    versionName: '/',
    progress: { totalDays: 0, finishDays: 0, progress: 0 },
  }
}

export function createFakeCredentials() {
  const credentials = {
    records: new Map(),
    writes: 0,
    async readRecord(key) {
      return credentials.records.get(key)
    },
    async modifyRecord(key, mutate) {
      const next = await mutate(credentials.records.get(key))
      if (next !== undefined) {
        credentials.records.set(key, next)
        credentials.writes += 1
      }
      return credentials.records.get(key)
    },
    async deleteRecord(key) {
      credentials.records.delete(key)
    },
  }
  return credentials
}

export async function startFakeDevops() {
  const state = {
    phone: '13800000000',
    password: 'secret',
    user: {
      id: 7,
      name: '张三',
      phone: '13800000000',
      teamId: 1,
      teamName: '平台组',
      jobMsg: '后端',
      roleName: '开发',
    },
    sessions: new Set(),
    nextSession: 1,
    requests: [],
    requirements: Array.from({ length: 120 }, (_, index) => makeRequirement(index)),
    bugs: Array.from({ length: 7 }, (_, index) => makeBug(index)),
    users: [
      { id: 7, name: '张三', job: 'JAVA', jobMsg: '后端', teamId: 1, teamName: '平台组' },
      { id: 8, name: '李四', job: 'WEB', jobMsg: '前端', teamId: 2, teamName: '应用组' },
    ],
    teams: [
      { id: 1, name: '平台组', sortValue: 1, status: 1 },
      { id: 2, name: '应用组', sortValue: 2, status: 1 },
    ],
    subtasks: new Map([
      ['QZ-1000', [{
        id: 501,
        taskNo: 'QZ-1000',
        name: '已有子任务',
        content: '',
        days: 2,
        userId: 7,
        userName: '张三',
        teamId: 1,
        teamName: '平台组',
        status: 2,
        statusMsg: '处理中',
        createTime: NOW - 86400000,
        updateTime: NOW - 3600000,
      }]],
    ]),
    nextSubtaskId: 9000,
    attachments: new Map([
      ['QZ-1000', [
        {
          id: 601, taskNo: 'QZ-1000',
          fileUrl: '/devops/files/20261228/%E9%9C%80%E6%B1%82%E8%AF%B4%E6%98%8E_1798163037003.md',
          createTime: NOW - 7200000,
        },
        {
          id: 602, taskNo: 'QZ-1000',
          fileUrl: '/devops/files/20261228/demo.xlsx',
          createTime: NOW - 7100000,
        },
      ]],
    ]),
  }

  function reply(res, status, payload, headers = {}) {
    res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...headers })
    res.end(JSON.stringify(payload))
  }

  function ok(res, data) {
    reply(res, 200, { code: 10000, msg: '业务处理成功', data })
  }

  function fail(res, code, msg) {
    reply(res, 200, { code, msg, data: null })
  }

  function allTasks() {
    return [...state.requirements, ...state.bugs]
  }

  const server = createServer(async (req, res) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const raw = Buffer.concat(chunks).toString('utf8')
    let body
    if (raw !== '') {
      try { body = JSON.parse(raw) } catch { body = undefined }
    }
    state.requests.push({
      method: req.method,
      path: url.pathname,
      search: url.search,
      body,
      cookie: req.headers.cookie || '',
    })

    if (url.pathname === '/devops/user/login' && req.method === 'POST') {
      if (!body || !body.phone || !body.password) {
        return fail(res, 10003, '手机号不能为空;密码不能为空;')
      }
      if (body.phone !== state.phone || body.password !== state.password) {
        return fail(res, 10005, '账号或密码错误')
      }
      const sid = `FAKE${state.nextSession++}`
      state.sessions.add(sid)
      return reply(res, 200, { code: 10000, msg: '业务处理成功', data: state.user }, {
        'set-cookie': `JSESSIONID=${sid}; Path=/devops; HttpOnly`,
      })
    }

    const cookieMatch = /(?:^|;\s*)JSESSIONID=([^;]+)/.exec(req.headers.cookie || '')
    const sid = cookieMatch ? cookieMatch[1] : ''
    if (!sid || !state.sessions.has(sid)) {
      return fail(res, 10004, '登录失效')
    }

    if (url.pathname === '/devops/task/queryMyTask' && req.method === 'POST') {
      const type = body && body.type
      const list = type === 'USER_STORE' ? state.requirements : type === 'BUG' ? state.bugs : null
      if (!list) return fail(res, 10003, '类型不能为空')
      const page = Number(body && body.page) || 1
      const pageSize = Number(body && body.pageSize) || 10
      const start = (page - 1) * pageSize
      const rows = list.slice(start, start + pageSize)
      const totalNum = list.length
      const totalPage = Math.ceil(totalNum / pageSize)
      return ok(res, {
        currentPage: page,
        pageSize,
        totalNum,
        totalPage,
        isMore: page < totalPage ? 1 : 0,
        data: rows,
      })
    }

    if (url.pathname === '/devops/subTask/queryByTaskNo' && req.method === 'GET') {
      const taskNo = url.searchParams.get('taskNo') || ''
      return ok(res, state.subtasks.get(taskNo) || [])
    }

    if (url.pathname === '/devops/user/queryAll' && req.method === 'POST') {
      return ok(res, state.users)
    }

    if (url.pathname === '/devops/team/queryAll' && req.method === 'GET') {
      return ok(res, state.teams)
    }

    if (url.pathname === '/devops/subTask/add' && req.method === 'POST') {
      if (!body || typeof body.days !== 'number' || body.days <= 0) {
        return fail(res, 10003, '工时必须大于0')
      }
      const user = state.users.find(item => item.id === body.userId)
      const team = state.teams.find(item => item.id === body.teamId)
      if (!user || !team) return fail(res, 10003, '经办人或团队不存在')
      const item = {
        id: state.nextSubtaskId++,
        taskNo: body.taskNo,
        name: body.name,
        content: '',
        days: body.days,
        userId: body.userId,
        userName: user.name,
        teamId: body.teamId,
        teamName: team.name,
        status: body.status,
        statusMsg: statusLabel('SUBTASK', body.status),
        createTime: NOW + 1000,
        updateTime: NOW + 1000,
      }
      state.subtasks.set(body.taskNo, [...(state.subtasks.get(body.taskNo) || []), item])
      return ok(res, null)
    }

    if (url.pathname === '/devops/subTask/modify' && req.method === 'POST') {
      let found
      for (const items of state.subtasks.values()) found = found || items.find(item => item.id === (body && body.id))
      if (!found) return fail(res, 10003, '子任务不存在')
      if (![0, 1, 2, 3].includes(body.status)) return fail(res, 10003, '状态值不正确')
      found.status = body.status
      found.statusMsg = statusLabel('SUBTASK', body.status)
      return ok(res, null)
    }

    if (url.pathname === '/devops/attachment/queryByTaskNo' && req.method === 'GET') {
      const taskNo = url.searchParams.get('taskNo') || ''
      return ok(res, state.attachments.get(taskNo) || [])
    }

    if (url.pathname === '/devops/task/changeStatus' && req.method === 'POST') {
      const task = allTasks().find(item => item.id === (body && body.id))
      if (!task) return fail(res, 10003, '参数错误')
      task.status = body.status
      task.statusDesc = statusLabel(task.type, body.status)
      return ok(res, null)
    }

    reply(res, 404, { code: 404, msg: 'not found' })
  })

  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  return {
    url: `http://127.0.0.1:${address.port}`,
    state,
    close: () => new Promise(resolve => {
      server.close(resolve)
      server.closeAllConnections?.()
    }),
  }
}

export function createHostContext(credentials) {
  const routes = new Map()
  const effects = []
  const logs = []
  const ctx = {
    logger: {
      warn: (...args) => logs.push(args.join(' ')),
      info() {},
      error() {},
      debug() {},
    },
    credentials,
    connection: {
      fetch: {
        register(route) {
          routes.set(route.path, route)
          return async () => { routes.delete(route.path) }
        },
      },
    },
    effect(callback, label) {
      const result = callback()
      effects.push({ label, result })
      return result
    },
  }
  return {
    ctx,
    routes,
    effects,
    logs,
    async dispose() {
      for (const entry of effects.reverse()) {
        if (typeof entry.result === 'function') await entry.result()
        else if (entry.result && typeof entry.result.then === 'function') await (await entry.result)()
      }
      effects.length = 0
    },
  }
}

export async function callRoute(routes, suffix, options = {}) {
  const path = `${API_PREFIX}/${suffix}`
  const route = routes.get(path)
  assert.ok(route, `route ${path} should be registered`)
  const method = options.method || 'GET'
  assert.ok(route.methods.includes(method), `${method} should be allowed for ${path}`)
  const init = { method }
  if (options.body !== undefined) {
    init.headers = { 'content-type': 'application/json' }
    init.body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body)
  }
  const request = new Request(`http://127.0.0.1${path}`, init)
  const response = await route.fetch(request)
  let payload = null
  try { payload = await response.json() } catch { payload = null }
  return { status: response.status, payload, headers: response.headers }
}

export function clientHarness() {
  const state = {
    active: 'zh',
    activePanelId: PANEL_ID,
    dicts: null,
    namespace: '',
    registrations: [],
    effects: [],
    selections: [],
  }
  function translate(key, params) {
    let value = state.dicts && state.dicts[state.active] ? state.dicts[state.active][key] : undefined
    if (value === undefined) return key
    if (params && typeof params === 'object') {
      value = value.replace(/\{(\w+)\}/g, (whole, name) => (
        params[name] === undefined || params[name] === null ? whole : String(params[name])
      ))
    }
    return value
  }
  const ctx = {
    effect(callback) {
      const result = callback()
      state.effects.push(result)
      return result
    },
    locale: {
      register(ns, dicts) {
        state.namespace = ns
        state.dicts = dicts
        return () => { state.dicts = null }
      },
      bind(ns) {
        state.namespace = ns
        return translate
      },
      getLocale() {
        return { active: state.active, revision: 0, locales: [] }
      },
    },
    slots: {
      inject(owner, callback) {
        const result = callback()
        state.registrations.push({ owner })
        return result
      },
      register(options, component) {
        state.registrations.push({ options, component })
        return () => {}
      },
    },
    layout: {
      panelInfo: {
        getSnapshot() {
          return { activePanelId: state.activePanelId }
        },
      },
      selectPanel(panelId) {
        state.selections.push(panelId)
        state.activePanelId = panelId
      },
    },
  }
  return { ctx, state }
}
