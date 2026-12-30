import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, inject } from '../index.js'
import { DEFAULT_SERVER_URL, normalizeServerUrl } from '../lib/devops.js'
import { RECORD_KEY } from '../lib/workbench.js'
import {
  API_PREFIX,
  callRoute,
  createFakeCredentials,
  createHostContext,
  startFakeDevops,
} from './helpers.mjs'

const EXPECTED_ROUTES = {
  [`${API_PREFIX}/state`]: ['GET'],
  [`${API_PREFIX}/login`]: ['POST'],
  [`${API_PREFIX}/logout`]: ['POST'],
  [`${API_PREFIX}/overview`]: ['GET'],
  [`${API_PREFIX}/subtasks`]: ['POST'],
  [`${API_PREFIX}/attachments`]: ['POST'],
  [`${API_PREFIX}/subtask-options`]: ['POST'],
  [`${API_PREFIX}/create-subtask`]: ['POST'],
  [`${API_PREFIX}/change-status`]: ['POST'],
  [`${API_PREFIX}/change-subtask-status`]: ['POST'],
  [`${API_PREFIX}/asset`]: ['GET'],
}

async function setup(t) {
  const devops = await startFakeDevops()
  const credentials = createFakeCredentials()
  const host = createHostContext(credentials)
  t.after(async () => {
    await host.dispose()
    await devops.close()
  })
  return { devops, credentials, host }
}

const LOGIN = { phone: '13800000000', password: 'secret' }

test('the Host registers exactly the eleven workbench routes', async t => {
  const { host } = await setup(t)
  assert.deepEqual(inject, ['connection', 'credentials'])
  apply(host.ctx)

  assert.deepEqual([...host.routes.keys()].sort(), Object.keys(EXPECTED_ROUTES).sort())
  for (const [path, methods] of Object.entries(EXPECTED_ROUTES)) {
    const route = host.routes.get(path)
    assert.deepEqual(route.methods, methods)
    assert.equal(route.requestBody, 'buffered')
    assert.equal(typeof route.fetch, 'function')
  }
  assert.equal([...host.routes.keys()].some(path => /approv|audit/i.test(path)), false)
})

test('sign-in, lists, details, options, subtask creation, status change and sign-out', async t => {
  const { devops, credentials, host } = await setup(t)
  apply(host.ctx)

  // Before sign-in: the page learns it is signed out, and task routes reject it.
  let response = await callRoute(host.routes, 'state')
  assert.equal(response.status, 200)
  assert.equal(response.payload.ok, true)
  assert.equal(response.payload.connected, false)
  assert.equal(response.payload.account, null)
  assert.equal(response.payload.serverUrl, DEFAULT_SERVER_URL)
  assert.equal(response.payload.phone, '')
  assert.deepEqual(response.payload.saved, { present: false })
  assert.equal(response.payload.loginError, null)

  response = await callRoute(host.routes, 'overview')
  assert.equal(response.status, 401)
  assert.equal(response.payload.ok, false)
  assert.equal(response.payload.error, 'not-connected')

  // A wrong password does not create a local credential record.
  response = await callRoute(host.routes, 'login', {
    method: 'POST',
    body: { serverUrl: devops.url, phone: LOGIN.phone, password: 'wrong', remember: true },
  })
  assert.equal(response.status, 400)
  assert.equal(response.payload.error, 'login-failed')
  assert.equal(response.payload.message, '账号或密码错误')
  assert.equal(credentials.records.has(RECORD_KEY), false)

  // Valid sign-in; a trailing /devops/ is normalized away.
  response = await callRoute(host.routes, 'login', {
    method: 'POST',
    body: { serverUrl: `${devops.url}/devops/`, ...LOGIN, remember: true },
  })
  assert.equal(response.status, 200)
  assert.equal(response.payload.ok, true)
  assert.equal(response.payload.serverUrl, devops.url)
  assert.equal(response.payload.saved, true)
  assert.equal(response.payload.warning, null)
  assert.equal(response.payload.account.name, '张三')
  assert.equal(response.payload.account.id, 7)

  const record = credentials.records.get(RECORD_KEY)
  assert.ok(record)
  assert.equal(record.kind, 'grant')
  assert.deepEqual(record.payload, {
    v: 1,
    serverUrl: devops.url,
    phone: LOGIN.phone,
    password: LOGIN.password,
  })

  const loginRequest = devops.state.requests.find(request => request.path === '/devops/user/login' && request.body.password === LOGIN.password)
  assert.deepEqual(loginRequest.body, { phone: LOGIN.phone, password: LOGIN.password })

  response = await callRoute(host.routes, 'state')
  assert.equal(response.payload.connected, true)
  assert.equal(response.payload.account.name, '张三')
  assert.equal(response.payload.saved.present, true)
  assert.equal(response.payload.saved.phone, LOGIN.phone)
  assert.equal(JSON.stringify(response.payload).includes(LOGIN.password), false)

  // Read both task lists with paging: 120 requirements (3 pages) and 7 BUGs (1 page).
  devops.state.requests.length = 0
  response = await callRoute(host.routes, 'overview')
  assert.equal(response.status, 200)
  assert.equal(response.payload.ok, true)
  assert.equal(response.payload.requirements.length, 120)
  assert.equal(response.payload.bugs.length, 7)
  assert.equal(response.payload.requirementsTotal, 120)
  assert.equal(response.payload.requirementsComplete, true)
  assert.equal(response.payload.bugsTotal, 7)
  assert.equal(response.payload.bugsComplete, true)
  assert.equal(typeof response.payload.loadedAt, 'number')
  assert.equal(response.payload.account.name, '张三')

  const requirement = response.payload.requirements[0]
  assert.equal(requirement.id, 1000)
  assert.equal(requirement.taskNo, 'QZ-1000')
  assert.equal(requirement.type, 'USER_STORE')
  assert.equal(requirement.title, '需求 1')
  assert.equal(requirement.status, 0)
  assert.equal(requirement.statusDesc, '已关闭')
  assert.equal(requirement.currentUserName, '张三')
  assert.equal(requirement.bugLevelMsg, '')
  assert.deepEqual(requirement.progress, { totalDays: 4, finishDays: 2, progress: 50 })
  const bug = response.payload.bugs[0]
  assert.equal(bug.id, 2000)
  assert.equal(bug.taskNo, 'BUG-2000')
  assert.equal(bug.type, 'BUG')
  assert.equal(bug.bugLevelMsg, 'Ⅱ级（严重）')

  const taskQueries = devops.state.requests.filter(request => request.path === '/devops/task/queryMyTask')
  assert.ok(taskQueries.length >= 4)
  for (const query of taskQueries) {
    assert.deepEqual(Object.keys(query.body).sort(), ['page', 'pageSize', 'type'])
    assert.equal(query.body.pageSize, 50)
    assert.match(query.cookie, /JSESSIONID=/)
  }
  assert.deepEqual(
    taskQueries.filter(query => query.body.type === 'USER_STORE').map(query => query.body.page),
    [1, 2, 3],
  )
  assert.deepEqual(
    taskQueries.filter(query => query.body.type === 'BUG').map(query => query.body.page),
    [1],
  )

  // Requirement subtasks are read from the source endpoint.
  response = await callRoute(host.routes, 'subtasks', { method: 'POST', body: { taskNo: 'QZ-1000' } })
  assert.equal(response.status, 200)
  assert.equal(response.payload.taskNo, 'QZ-1000')
  assert.equal(response.payload.subTasks.length, 1)
  assert.equal(response.payload.subTasks[0].name, '已有子任务')
  assert.equal(response.payload.subTasks[0].days, 2)
  assert.equal(response.payload.subTasks[0].status, 2)
  assert.equal(response.payload.subTasks[0].statusMsg, '处理中')
  assert.equal(response.payload.subTasks[0].userName, '张三')
  assert.equal(response.payload.subTasks[0].teamName, '平台组')

  response = await callRoute(host.routes, 'subtasks', { method: 'POST', body: { taskNo: 'QZ-1001' } })
  assert.equal(response.status, 200)
  assert.deepEqual(response.payload.subTasks, [])

  for (const taskNo of ['BUG-2000', 'QZ-9999']) {
    response = await callRoute(host.routes, 'subtasks', { method: 'POST', body: { taskNo } })
    assert.equal(response.status, 404)
    assert.equal(response.payload.error, 'not-found')
  }
  response = await callRoute(host.routes, 'subtasks', { method: 'POST', body: { taskNo: 'QZ 1000' } })
  assert.equal(response.status, 400)
  assert.equal(response.payload.error, 'bad-request')

  // Attachments come from the separate /devops/attachment endpoint; the URL
  // keeps its original filename after decoding, and bugs are allowed too.
  response = await callRoute(host.routes, 'attachments', { method: 'POST', body: { taskNo: 'QZ-1000' } })
  assert.equal(response.status, 200)
  assert.equal(response.payload.attachments.length, 2)
  assert.equal(response.payload.attachments[0].fileName, '需求说明_1798163037003.md')
  assert.equal(response.payload.attachments[1].fileName, 'demo.xlsx')
  assert.equal(response.payload.attachments[1].fileUrl, '/devops/files/20261228/demo.xlsx')
  response = await callRoute(host.routes, 'attachments', { method: 'POST', body: { taskNo: 'BUG-2000' } })
  assert.equal(response.status, 200)
  assert.deepEqual(response.payload.attachments, [])
  response = await callRoute(host.routes, 'attachments', { method: 'POST', body: { taskNo: 'QZ-9999' } })
  assert.equal(response.status, 404)

  // Assignee and team options for the subtask form.
  response = await callRoute(host.routes, 'subtask-options', { method: 'POST', body: {} })
  assert.equal(response.status, 200)
  assert.equal(response.payload.users.length, 2)
  assert.equal(response.payload.teams.length, 2)
  assert.deepEqual(response.payload.users.find(user => user.id === 8), {
    id: 8, name: '李四', job: 'WEB', jobMsg: '前端', teamId: 2, teamName: '应用组',
  })
  assert.deepEqual(response.payload.teams.find(team => team.id === 1), { id: 1, name: '平台组' })

  // Invalid writes stay local and never reach subTask/add.
  const validCreate = { taskNo: 'QZ-1000', name: '新子任务', days: 0.5, userId: 8, teamId: 2, status: 1 }
  const invalidCreates = [
    { ...validCreate, days: 0 },
    { ...validCreate, days: -1 },
    { ...validCreate, name: '   ' },
    { ...validCreate, name: 'x'.repeat(201) },
    { ...validCreate, userId: 999 },
    { ...validCreate, teamId: 999 },
    { ...validCreate, status: 4 },
    { ...validCreate, taskNo: 'BUG-2000' },
    { ...validCreate, taskNo: 'QZ-9999' },
    { ...validCreate, days: 0.001 },
  ]
  for (const body of invalidCreates) {
    response = await callRoute(host.routes, 'create-subtask', { method: 'POST', body })
    assert.ok(response.status === 400 || response.status === 404, `expected local rejection for ${JSON.stringify(body)}`)
    assert.equal(response.payload.ok, false)
  }
  assert.equal(devops.state.requests.filter(request => request.path === '/devops/subTask/add').length, 0)

  // A valid subtask: only taskNo, name, days, userId, teamId and status are sent.
  response = await callRoute(host.routes, 'create-subtask', { method: 'POST', body: validCreate })
  assert.equal(response.status, 200)
  assert.equal(response.payload.ok, true)
  assert.equal(response.payload.readError, null)
  assert.equal(response.payload.subTasks.length, 2)
  const created = response.payload.subTasks.find(item => item.name === '新子任务')
  assert.ok(created)
  assert.equal(created.days, 0.5)
  assert.equal(created.userId, 8)
  assert.equal(created.userName, '李四')
  assert.equal(created.teamId, 2)
  assert.equal(created.teamName, '应用组')
  assert.equal(created.status, 1)
  assert.equal(created.statusMsg, '待开始')

  const addRequest = devops.state.requests.find(request => request.path === '/devops/subTask/add')
  assert.deepEqual(addRequest.body, validCreate)
  assert.deepEqual(Object.keys(addRequest.body).sort(), ['days', 'name', 'status', 'taskNo', 'teamId', 'userId'])
  assert.equal(devops.state.subtasks.get('QZ-1000').length, 2)

  // Change a subtask status with only {id, status}; the fresh list is returned.
  response = await callRoute(host.routes, 'change-subtask-status', {
    method: 'POST', body: { taskNo: 'QZ-1000', id: 501, status: 3 },
  })
  assert.equal(response.status, 200)
  assert.equal(response.payload.ok, true)
  assert.equal(response.payload.subTasks.find(item => item.id === 501).status, 3)
  assert.equal(response.payload.subTasks.find(item => item.id === 501).statusMsg, '已完成')
  assert.deepEqual(devops.state.requests.filter(request => request.path === '/devops/subTask/modify').at(-1).body, { id: 501, status: 3 })

  response = await callRoute(host.routes, 'change-subtask-status', {
    method: 'POST', body: { taskNo: 'QZ-1000', id: 99999, status: 3 },
  })
  assert.equal(response.status, 404)
  assert.equal(devops.state.requests.filter(request => request.path === '/devops/subTask/modify').length, 1)

  // Change a requirement status with only {id, status}.
  const changeRequests = () => devops.state.requests.filter(request => request.path === '/devops/task/changeStatus')
  response = await callRoute(host.routes, 'change-status', { method: 'POST', body: { id: 1000, status: 5 } })
  assert.equal(response.status, 200)
  assert.equal(response.payload.changed, true)
  assert.equal(response.payload.task.id, 1000)
  assert.equal(response.payload.task.status, 5)
  assert.equal(response.payload.task.statusDesc, '待开发')
  assert.deepEqual(changeRequests().at(-1).body, { id: 1000, status: 5 })

  // Repeating the same status is a local no-op.
  const changeCount = changeRequests().length
  response = await callRoute(host.routes, 'change-status', { method: 'POST', body: { id: 1000, status: 5 } })
  assert.equal(response.status, 200)
  assert.equal(response.payload.changed, false)
  assert.equal(changeRequests().length, changeCount)

  for (const body of [{ id: 1000, status: 14 }, { id: 2000, status: 13 }]) {
    response = await callRoute(host.routes, 'change-status', { method: 'POST', body })
    assert.equal(response.status, 400)
    assert.equal(response.payload.error, 'bad-request')
    assert.equal(changeRequests().length, changeCount)
  }
  response = await callRoute(host.routes, 'change-status', { method: 'POST', body: { id: 99999, status: 1 } })
  assert.equal(response.status, 404)
  assert.equal(response.payload.error, 'not-found')

  // BUGs use the BUG status enum.
  response = await callRoute(host.routes, 'change-status', { method: 'POST', body: { id: 2000, status: 6 } })
  assert.equal(response.status, 200)
  assert.equal(response.payload.changed, true)
  assert.equal(response.payload.task.type, 'BUG')
  assert.equal(response.payload.task.statusDesc, '待发布')
  assert.deepEqual(changeRequests().at(-1).body, { id: 2000, status: 6 })

  // The source server now reports the list state the next refresh will read.
  response = await callRoute(host.routes, 'overview')
  assert.equal(response.status, 200)
  assert.equal(response.payload.requirements.find(item => item.id === 1000).status, 5)
  assert.equal(response.payload.bugs.find(item => item.id === 2000).status, 6)

  // Sign out removes both the live session and the saved local record.
  response = await callRoute(host.routes, 'logout', { method: 'POST' })
  assert.equal(response.status, 200)
  assert.equal(response.payload.loggedOut, true)
  assert.equal(credentials.records.has(RECORD_KEY), false)

  response = await callRoute(host.routes, 'state')
  assert.equal(response.payload.connected, false)
  assert.deepEqual(response.payload.saved, { present: false })
  assert.equal(response.payload.loginError, null)

  response = await callRoute(host.routes, 'overview')
  assert.equal(response.status, 401)
  assert.equal(response.payload.error, 'not-connected')

  await host.dispose()
  assert.equal(host.routes.size, 0)
})

test('remember=false keeps the session only in memory; an expired session without a saved record returns login-required', async t => {
  const { devops, credentials, host } = await setup(t)
  apply(host.ctx)

  let response = await callRoute(host.routes, 'login', {
    method: 'POST',
    body: { serverUrl: devops.url, ...LOGIN, remember: false },
  })
  assert.equal(response.status, 200)
  assert.equal(response.payload.saved, false)
  assert.equal(credentials.records.has(RECORD_KEY), false)

  response = await callRoute(host.routes, 'state')
  assert.equal(response.payload.connected, true)
  assert.deepEqual(response.payload.saved, { present: false })

  devops.state.sessions.clear()
  response = await callRoute(host.routes, 'overview')
  assert.equal(response.status, 401)
  assert.equal(response.payload.ok, false)
  assert.equal(response.payload.error, 'login-required')

  response = await callRoute(host.routes, 'state')
  assert.equal(response.payload.connected, false)
  assert.equal(response.payload.loginError, null)
})

test('a saved local record restores sign-in, an expired session re-signs in once, and a rejected saved password is reported', async t => {
  const devops = await startFakeDevops()
  const credentials = createFakeCredentials()
  const host1 = createHostContext(credentials)
  const host2 = createHostContext(credentials)
  t.after(async () => {
    await host1.dispose()
    await host2.dispose()
    await devops.close()
  })

  apply(host1.ctx)
  let response = await callRoute(host1.routes, 'login', {
    method: 'POST',
    body: { serverUrl: devops.url, ...LOGIN, remember: true },
  })
  assert.equal(response.status, 200)
  assert.equal(response.payload.saved, true)
  await host1.dispose()

  apply(host2.ctx)
  devops.state.requests.length = 0

  // A new Host instance has no in-memory session; state() signs in from the saved record.
  response = await callRoute(host2.routes, 'state')
  assert.equal(response.status, 200)
  assert.equal(response.payload.connected, true)
  assert.equal(response.payload.account.name, '张三')
  assert.equal(response.payload.loginError, null)
  assert.equal(devops.state.requests.filter(request => request.path === '/devops/user/login').length, 1)

  response = await callRoute(host2.routes, 'overview')
  assert.equal(response.status, 200)
  assert.equal(response.payload.requirements.length, 120)

  // The server forgot the session: the saved record re-authenticates and the read is retried once.
  const loginsBeforeExpiry = devops.state.requests.filter(request => request.path === '/devops/user/login').length
  devops.state.sessions.clear()
  response = await callRoute(host2.routes, 'overview')
  assert.equal(response.status, 200)
  assert.equal(response.payload.requirements.length, 120)
  assert.equal(
    devops.state.requests.filter(request => request.path === '/devops/user/login').length,
    loginsBeforeExpiry + 1,
  )

  // A write also survives an expired server session: it re-signs in and then applies the status change.
  devops.state.sessions.clear()
  response = await callRoute(host2.routes, 'change-status', { method: 'POST', body: { id: 1000, status: 5 } })
  assert.equal(response.status, 200)
  assert.equal(response.payload.changed, true)
  assert.equal(response.payload.task.status, 5)

  // The saved password no longer works: the read returns login-required and state() reports the reason.
  devops.state.password = 'changed-elsewhere'
  devops.state.sessions.clear()
  response = await callRoute(host2.routes, 'overview')
  assert.equal(response.status, 401)
  assert.equal(response.payload.error, 'login-required')
  assert.equal(response.payload.message, '账号或密码错误')

  response = await callRoute(host2.routes, 'state')
  assert.equal(response.status, 200)
  assert.equal(response.payload.connected, false)
  assert.equal(response.payload.saved.present, true)
  assert.equal(response.payload.saved.serverUrl, devops.url)
  assert.equal(response.payload.saved.phone, LOGIN.phone)
  assert.equal(response.payload.loginError.code, 'login-failed')
  assert.equal(response.payload.loginError.message, '账号或密码错误')
  assert.equal(JSON.stringify(response.payload).includes('secret'), false)
})

test('server address normalization and request-body validation', async t => {
  const { devops, host } = await setup(t)
  apply(host.ctx)

  assert.equal(normalizeServerUrl('https://devops-prod.qzhlkj.net'), DEFAULT_SERVER_URL)
  assert.equal(normalizeServerUrl('https://devops-prod.qzhlkj.net/'), DEFAULT_SERVER_URL)
  assert.equal(normalizeServerUrl('https://devops-prod.qzhlkj.net/devops'), DEFAULT_SERVER_URL)
  assert.equal(normalizeServerUrl('https://devops-prod.qzhlkj.net/devops/'), DEFAULT_SERVER_URL)
  assert.equal(normalizeServerUrl('devops-prod.qzhlkj.net'), DEFAULT_SERVER_URL)
  assert.equal(normalizeServerUrl('http://127.0.0.1:8080/prefix/devops/'), 'http://127.0.0.1:8080/prefix')
  assert.equal(normalizeServerUrl('//devops-prod.qzhlkj.net'), DEFAULT_SERVER_URL)
  for (const bad of ['', 'ftp://example.com', 'https://user:pass@example.com', 'https://example.com/?x=1', 'https://example.com/#x', 'not a url']) {
    assert.throws(() => normalizeServerUrl(bad), error => error.name === 'ApiError' && error.code === 'bad-request')
  }

  let response = await callRoute(host.routes, 'login', {
    method: 'POST',
    body: { serverUrl: 'ftp://example.com', ...LOGIN, remember: false },
  })
  assert.equal(response.status, 400)
  assert.equal(response.payload.error, 'bad-request')

  response = await callRoute(host.routes, 'login', {
    method: 'POST',
    body: { serverUrl: devops.url, phone: '', password: 'secret', remember: false },
  })
  assert.equal(response.status, 400)
  assert.equal(response.payload.error, 'bad-request')

  response = await callRoute(host.routes, 'login', { method: 'POST', body: '{oops' })
  assert.equal(response.status, 400)
  assert.equal(response.payload.error, 'bad-request')

  response = await callRoute(host.routes, 'login', { method: 'POST', body: '[]' })
  assert.equal(response.status, 400)
  assert.equal(response.payload.error, 'bad-request')

  const before = devops.state.requests.filter(request => request.path === '/devops/user/login').length
  assert.equal(before, 0)

  // No upstream request is made for invalid credentials or URLs.
  await callRoute(host.routes, 'login', {
    method: 'POST',
    body: { serverUrl: devops.url, ...LOGIN, remember: true },
  })
  assert.equal(devops.state.requests.filter(request => request.path === '/devops/user/login').length, 1)
})
