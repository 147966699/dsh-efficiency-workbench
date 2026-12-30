/**
 * Client half of the "效能平台工作台" (Efficiency platform workbench) plugin.
 *
 * Registers a persistent left-sidebar entry and a matching main-area page.
 * The page signs in to the workspace devops-server through the Host routes
 * under /api/dsh-efficiency-workbench, shows my USER_STORE requirements and
 * my BUG items, filters them, opens details and subtasks, creates a subtask
 * for a requirement, and changes a requirement or BUG status.
 *
 * Loaded by DSH as a browser module factory: only `react` is required from
 * the shared module table. No Harness Client package is imported.
 */
window.__ModuleLoader__.load({
  id: '@dsh-local/view-b5f8fe34-ee9f-478b-9236-376fb5d0de99',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useMemo, useRef, useState } = React

    const PACKAGE_NAME = '@dsh-local/view-b5f8fe34-ee9f-478b-9236-376fb5d0de99'
    const PANEL_ID = `${PACKAGE_NAME}:workbench`
    const PANEL_ORDER = 45
    const NS = 'dshEfficiencyWorkbench'
    const API_PREFIX = '/api/dsh-efficiency-workbench'
    const DEFAULT_SERVER_URL = 'https://devops-prod.qzhlkj.net'
    const NOTICE_MS = 10000

    const REQUIREMENT_CODES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]
    const BUG_CODES = [0, 1, 2, 3, 4, 5, 6, 7]
    const SUBTASK_CODES = [0, 1, 2, 3]

    // -----------------------------------------------------------------------
    // Locale dictionaries (flat keys, `{name}` placeholders)
    // -----------------------------------------------------------------------

    const zh = {
      'entry.label': '效能平台工作台',
      'page.title': '效能平台工作台',
      'page.subtitle': '我的需求与 BUG',
      'page.account': '已登录：{name}',
      'page.accountWithTeam': '已登录：{name} · {team}',
      'back': '返回对话',
      'refresh': '刷新',
      'refreshing': '刷新中…',
      'logout': '退出登录',
      'loggingOut': '退出中…',
      'logout.title': '退出登录并清除本机保存的登录凭据',
      'sync.at': '同步于 {time}',
      'state.checking': '正在检查登录状态…',
      'closeDialog': '关闭',
      'common.colon': '：',
      'common.none': '—',

      'login.title': '登录效能平台',
      'login.desc': '使用效能平台账号登录，查看我的需求和 BUG。',
      'login.failedTitle': '登录失败',
      'login.serverUrl': '服务器地址',
      'login.serverHint': '默认连接公司效能平台；也可以在登录页改成测试环境地址。',
      'login.phone': '手机号',
      'login.password': '密码',
      'login.passwordPlaceholder': '请输入密码',
      'login.remember': '在这台电脑上记住登录信息',
      'login.rememberHint': '勾选后，下次打开会自动用这台电脑保存的凭据重新登录。取消勾选则只在本次运行期间保留登录状态。',
      'login.submit': '登录',
      'login.submitting': '正在登录…',
      'login.credentialsNote': '凭据只保存在这台电脑的 DSH 本机凭据存储中（由 DSH 的 credentials 服务管理），不会写入插件配置、工作区文件或发送给其他服务。',
      'login.endpointNote': '登录后只调用效能平台的 queryMyTask、queryByTaskNo、user/queryAll、team/queryAll、subTask/add 和 task/changeStatus 接口。',
      'login.error.server': '请填写服务器地址。',
      'login.error.phone': '请填写手机号。',
      'login.error.password': '请填写密码。',

      'error.network': '无法连接',
      'error.timeout': '请求超时',
      'error.badResponse': '返回内容无法识别',
      'error.badRequest': '请求参数不正确',
      'error.notConnected': '尚未登录',
      'error.loginRequired': '登录状态已失效',
      'error.loginFailed': '登录失败',
      'error.badUpstreamRequest': '效能平台拒绝了请求',
      'error.upstream': '效能平台返回了错误',
      'error.httpError': '效能平台返回了异常响应',
      'error.notFound': '没有找到对应的记录',
      'error.storage': '本机凭据存储出错',
      'error.internal': '操作失败',
      'error.retry': '重试',

      'tab.aria': '我的任务类型',
      'tab.requirements': '我的需求',
      'tab.bugs': '我的 BUG',
      'filter.searchPlaceholder': '搜索标题、编号、经办人…',
      'filter.searchAria': '搜索我的需求或 BUG',
      'filter.statusAria': '按状态筛选',
      'filter.allStatuses': '全部状态',
      'filter.versionAria': '按所属版本筛选',
      'filter.allVersions': '全部版本',
      'filter.noVersion': '未设置版本',
      'filter.count': '显示 {shown} / {total} 条',
      'list.aria': '我的任务列表',
      'list.empty.title': '暂无数据',
      'list.empty.desc': '当前账号下没有可显示的条目。可以点击刷新重新读取效能平台。',
      'list.emptyFiltered.title': '没有符合筛选条件的条目',
      'list.emptyFiltered.desc': '调整搜索词、版本或状态筛选后再试。',
      'list.incomplete': '列表未取完：已显示 {shown} 条，效能平台还有更多数据。刷新可再试。',
      'type.USER_STORE': '需求',
      'type.BUG': 'BUG',
      'item.untitled': '未命名条目',
      'item.assignee': '经办人：{name}',
      'item.updated': '更新于 {time}',

      'overview.loading': '正在读取我的需求与 BUG…',
      'overview.error.title': '无法读取效能平台数据',
      'overview.error.desc': '读取我的需求与 BUG 时出现问题。',

      'detail.placeholder.title': '选择一条任务查看详情',
      'detail.placeholder.desc': '从左侧列表点开我的需求或 BUG，可以查看详情与子任务。',
      'detail.fact.currentUser': '当前经办人',
      'detail.fact.pm': '产品负责人',
      'detail.fact.dev': '开发负责人',
      'detail.fact.qa': '测试负责人',
      'detail.fact.devTeam': '开发团队',
      'detail.fact.submitDept': '提交部门',
      'detail.fact.submitUser': '提交人',
      'detail.fact.submitDate': '提交日期',
      'detail.fact.planOnline': '计划上线',
      'detail.fact.planQaDate': '预计提测',
      'detail.fact.qaDate': '提测日期',
      'detail.fact.project': '项目名称',
      'detail.fact.version': '版本',
      'detail.fact.priority': '优先级',
      'detail.fact.bugLevel': 'BUG 严重等级',
      'detail.fact.bugSource': 'BUG 来源',
      'detail.fact.env': '环境',
      'detail.fact.affectTerminal': '影响终端',
      'detail.fact.createTime': '创建时间',
      'detail.fact.updateTime': '更新时间',
      'detail.fact.statusChangeTime': '状态变更时间',
      'detail.section.content': '内容',
      'detail.content.empty': '没有填写内容。',
      'detail.content.previewHint': '点击图片可预览',
      'detail.imagePreview.title': '图片预览',
      'detail.imagePreview.close': '关闭',
      'detail.section.attachments': '附件',
      'attachment.loading': '正在读取附件…',
      'attachment.empty': '没有附件。',
      'attachment.loadError.title': '无法读取附件',
      'attachment.retry': '重试',
      'attachment.download': '下载',
      'attachment.downloadAria': '下载附件：{name}',
      'detail.section.links': '地址链接',
      'detail.link.prototypeLabel': '原型地址：',
      'detail.link.uiLabel': 'UI 地址：',
      'detail.link.view': '查看',
      'detail.section.progress': '子任务进度',
      'detail.progress.summary': '{finish} / {total} 故事点 · {percent}%',
      'detail.status.change': '变更状态',
      'detail.status.label': '新状态',
      'detail.status.cancel': '取消',
      'detail.status.save': '保存状态',
      'detail.status.saving': '保存中…',

      'notice.dismiss': '关闭提示',
      'notice.statusUpdated': '状态已更新为「{status}」',
      'notice.subtaskCreated': '已创建子任务「{name}」',
      'notice.subtaskCreatedReadFailed': '子任务「{name}」已创建，但重新读取子任务列表失败，请刷新。',
      'notice.subtaskStatusUpdated': '子任务「{name}」状态已更新为「{status}」',
      'notice.loginWarning': '已登录，但保存本机凭据失败：{message}',
      'notice.logoutFailed': '退出登录失败：{message}',

      'subtask.heading': '子任务',
      'subtask.new': '新建子任务',
      'subtask.statusAria': '变更子任务状态：{name}',
      'subtask.statusSaving': '正在保存子任务状态…',
      'subtask.loading': '正在读取子任务…',
      'subtask.empty': '这条需求还没有子任务。',
      'subtask.loadError.title': '无法读取子任务',
      'subtask.retry': '重试',
      'subtask.days': '{days} 故事点',
      'subtask.group.done': '{done}/{total} 已完成',
      'subtask.group.summary': '{done}/{total} 已完成 · {days} 故事点',
      'subtask.unassigned': '未分配',
      'subtask.dialog.title': '新建子任务',
      'subtask.dialog.close': '关闭新建子任务',
      'subtask.field.name': '名称',
      'subtask.field.namePlaceholder': '要做什么',
      'subtask.field.days': '故事点',
      'subtask.field.daysPlaceholder': '例如 2.5',
      'subtask.field.daysHint': '1 故事点 = 1 天 = 8 小故事点',
      'subtask.field.assignee': '经办人',
      'subtask.field.team': '团队',
      'subtask.field.status': '状态',
      'subtask.select.placeholder': '请选择',
      'subtask.dialog.optionsLoading': '正在读取人员与团队…',
      'subtask.dialog.optionsError': '无法读取人员与团队。',
      'subtask.dialog.optionsRetry': '重试读取',
      'subtask.dialog.note': '子任务会挂在当前需求编号下。',
      'subtask.dialog.cancel': '取消',
      'subtask.dialog.create': '创建子任务',
      'subtask.dialog.creating': '正在创建…',
      'subtask.validation.name': '请填写子任务名称。',
      'subtask.validation.nameLong': '子任务名称不能超过 200 个字符。',
      'subtask.validation.days': '故事点必须大于 0。',
      'subtask.validation.daysPrecision': '故事点最多保留两位小数。',
      'subtask.validation.assignee': '请选择经办人。',
      'subtask.validation.team': '请选择团队。',
      'subtask.validation.status': '请选择状态。',

      'status.USER_STORE.0': '已关闭',
      'status.USER_STORE.1': '待设计',
      'status.USER_STORE.2': '待签字',
      'status.USER_STORE.3': '待评审',
      'status.USER_STORE.4': '待排期',
      'status.USER_STORE.5': '待开发',
      'status.USER_STORE.6': '开发中',
      'status.USER_STORE.7': '待测试',
      'status.USER_STORE.8': '测试中',
      'status.USER_STORE.9': '待发布',
      'status.USER_STORE.10': '已发布',
      'status.USER_STORE.11': '暂停',
      'status.USER_STORE.12': '待立项',
      'status.USER_STORE.13': '待验收',
      'status.BUG.0': '已关闭',
      'status.BUG.1': '待确认',
      'status.BUG.2': '待开发',
      'status.BUG.3': '开发中',
      'status.BUG.4': '待测试',
      'status.BUG.5': '测试中',
      'status.BUG.6': '待发布',
      'status.BUG.7': '已发布',
      'status.SUBTASK.0': '已关闭',
      'status.SUBTASK.1': '待开始',
      'status.SUBTASK.2': '处理中',
      'status.SUBTASK.3': '已完成',

      'priority.0': '非常高（Level - 0）',
      'priority.1': '高（Level - 1）',
      'priority.2': '中（Level - 2）',
      'priority.3': '低（Level - 3）',
      'bugSource.0': '研发内部',
      'bugSource.1': '外部反馈',
    }

    const en = {
      'entry.label': 'Efficiency platform workbench',
      'page.title': 'Efficiency platform workbench',
      'page.subtitle': 'My requirements and BUG items',
      'page.account': 'Signed in as {name}',
      'page.accountWithTeam': 'Signed in as {name} · {team}',
      'back': 'Back to chat',
      'refresh': 'Refresh',
      'refreshing': 'Refreshing…',
      'logout': 'Sign out',
      'loggingOut': 'Signing out…',
      'logout.title': 'Sign out and remove the login record saved on this machine',
      'sync.at': 'Synced at {time}',
      'state.checking': 'Checking sign-in state…',
      'closeDialog': 'Close',
      'common.colon': ': ',
      'common.none': '—',

      'login.title': 'Sign in to the efficiency platform',
      'login.desc': 'Use your efficiency platform account to see your requirements and BUG items.',
      'login.failedTitle': 'Sign-in failed',
      'login.serverUrl': 'Server address',
      'login.serverHint': 'Defaults to the company efficiency platform; you can change it to a test environment on this screen.',
      'login.phone': 'Phone number',
      'login.password': 'Password',
      'login.passwordPlaceholder': 'Enter password',
      'login.remember': 'Remember sign-in on this computer',
      'login.rememberHint': 'When checked, the next visit signs in again with the credentials saved on this computer. Uncheck to keep the session only for this run.',
      'login.submit': 'Sign in',
      'login.submitting': 'Signing in…',
      'login.credentialsNote': 'Credentials are stored only in this computer\'s local DSH credential store, managed by the DSH credentials service. They are not written to plugin configuration or workspace files, or sent to any other service.',
      'login.endpointNote': 'After sign-in the plugin only calls the efficiency platform\'s queryMyTask, queryByTaskNo, user/queryAll, team/queryAll, subTask/add and task/changeStatus endpoints.',
      'login.error.server': 'Enter the server address.',
      'login.error.phone': 'Enter your phone number.',
      'login.error.password': 'Enter your password.',

      'error.network': 'Cannot connect',
      'error.timeout': 'Request timed out',
      'error.badResponse': 'Unrecognized response',
      'error.badRequest': 'The request parameters are invalid',
      'error.notConnected': 'Not signed in',
      'error.loginRequired': 'Your sign-in has expired',
      'error.loginFailed': 'Sign-in failed',
      'error.badUpstreamRequest': 'The efficiency platform rejected the request',
      'error.upstream': 'The efficiency platform returned an error',
      'error.httpError': 'The efficiency platform returned an unexpected response',
      'error.notFound': 'No matching record was found',
      'error.storage': 'Local credential storage failed',
      'error.internal': 'The operation failed',
      'error.retry': 'Retry',

      'tab.aria': 'My task types',
      'tab.requirements': 'My requirements',
      'tab.bugs': 'My BUGs',
      'filter.searchPlaceholder': 'Search title, number, assignee…',
      'filter.searchAria': 'Search my requirements or BUG items',
      'filter.statusAria': 'Filter by status',
      'filter.allStatuses': 'All statuses',
      'filter.versionAria': 'Filter by version',
      'filter.allVersions': 'All versions',
      'filter.noVersion': 'No version',
      'filter.count': 'Showing {shown} / {total}',
      'list.aria': 'My task list',
      'list.empty.title': 'Nothing to show',
      'list.empty.desc': 'This account has no items to show. Refresh to read the efficiency platform again.',
      'list.emptyFiltered.title': 'No items match the filter',
      'list.emptyFiltered.desc': 'Adjust the search text, version, or status filter and try again.',
      'list.incomplete': 'The list is incomplete: {shown} items are shown and the efficiency platform has more. Refresh to try again.',
      'type.USER_STORE': 'Requirement',
      'type.BUG': 'Bug',
      'item.untitled': 'Untitled item',
      'item.assignee': 'Assignee: {name}',
      'item.updated': 'Updated {time}',

      'overview.loading': 'Reading my requirements and BUG items…',
      'overview.error.title': 'Could not read efficiency platform data',
      'overview.error.desc': 'There was a problem reading my requirements and BUG items.',

      'detail.placeholder.title': 'Select a task to see its details',
      'detail.placeholder.desc': 'Open a requirement or BUG from the list on the left to see details and subtasks.',
      'detail.fact.currentUser': 'Current assignee',
      'detail.fact.pm': 'Product owner',
      'detail.fact.dev': 'Development owner',
      'detail.fact.qa': 'QA owner',
      'detail.fact.devTeam': 'Development team',
      'detail.fact.submitDept': 'Submitting department',
      'detail.fact.submitUser': 'Submitted by',
      'detail.fact.submitDate': 'Submitted on',
      'detail.fact.planOnline': 'Planned release',
      'detail.fact.planQaDate': 'Planned QA handoff',
      'detail.fact.qaDate': 'QA handoff',
      'detail.fact.project': 'Project',
      'detail.fact.version': 'Version',
      'detail.fact.priority': 'Priority',
      'detail.fact.bugLevel': 'BUG severity',
      'detail.fact.bugSource': 'BUG source',
      'detail.fact.env': 'Environment',
      'detail.fact.affectTerminal': 'Affected clients',
      'detail.fact.createTime': 'Created',
      'detail.fact.updateTime': 'Updated',
      'detail.fact.statusChangeTime': 'Status changed',
      'detail.section.content': 'Content',
      'detail.content.empty': 'No content was provided.',
      'detail.content.previewHint': 'Click an image to preview',
      'detail.imagePreview.title': 'Image preview',
      'detail.imagePreview.close': 'Close',
      'detail.section.attachments': 'Attachments',
      'attachment.loading': 'Reading attachments…',
      'attachment.empty': 'No attachments.',
      'attachment.loadError.title': 'Could not read attachments',
      'attachment.retry': 'Retry',
      'attachment.download': 'Download',
      'attachment.downloadAria': 'Download {name}',
      'detail.section.links': 'Links',
      'detail.link.prototypeLabel': 'Prototype: ',
      'detail.link.uiLabel': 'UI design: ',
      'detail.link.view': 'View',
      'detail.section.progress': 'Subtask progress',
      'detail.progress.summary': '{finish} / {total} story points · {percent}%',
      'detail.status.change': 'Change status',
      'detail.status.label': 'New status',
      'detail.status.cancel': 'Cancel',
      'detail.status.save': 'Save status',
      'detail.status.saving': 'Saving…',

      'notice.dismiss': 'Dismiss message',
      'notice.statusUpdated': 'Status changed to “{status}”',
      'notice.subtaskCreated': 'Created subtask “{name}”',
      'notice.subtaskCreatedReadFailed': 'Subtask “{name}” was created, but re-reading the subtask list failed. Refresh to try again.',
      'notice.subtaskStatusUpdated': 'Subtask “{name}” changed to “{status}”',
      'notice.loginWarning': 'Signed in, but the local credential could not be saved: {message}',
      'notice.logoutFailed': 'Sign-out failed: {message}',

      'subtask.heading': 'Subtasks',
      'subtask.new': 'New subtask',
      'subtask.statusAria': 'Change subtask status: {name}',
      'subtask.statusSaving': 'Saving subtask status…',
      'subtask.loading': 'Reading subtasks…',
      'subtask.empty': 'This requirement has no subtasks yet.',
      'subtask.loadError.title': 'Could not read subtasks',
      'subtask.retry': 'Retry',
      'subtask.days': '{days} story points',
      'subtask.group.done': '{done}/{total} done',
      'subtask.group.summary': '{done}/{total} done · {days} story points',
      'subtask.unassigned': 'Unassigned',
      'subtask.dialog.title': 'New subtask',
      'subtask.dialog.close': 'Close new subtask',
      'subtask.field.name': 'Name',
      'subtask.field.namePlaceholder': 'What needs doing',
      'subtask.field.days': 'Story points',
      'subtask.field.daysPlaceholder': 'e.g. 2.5',
      'subtask.field.daysHint': '1 story point = 1 day = 8 small story points',
      'subtask.field.assignee': 'Assignee',
      'subtask.field.team': 'Team',
      'subtask.field.status': 'Status',
      'subtask.select.placeholder': 'Choose…',
      'subtask.dialog.optionsLoading': 'Loading people and teams…',
      'subtask.dialog.optionsError': 'Could not load people and teams.',
      'subtask.dialog.optionsRetry': 'Retry loading',
      'subtask.dialog.note': 'The subtask is attached to the current requirement number.',
      'subtask.dialog.cancel': 'Cancel',
      'subtask.dialog.create': 'Create subtask',
      'subtask.dialog.creating': 'Creating…',
      'subtask.validation.name': 'Enter a subtask name.',
      'subtask.validation.nameLong': 'The subtask name cannot exceed 200 characters.',
      'subtask.validation.days': 'Story points must be greater than 0.',
      'subtask.validation.daysPrecision': 'Story points can have at most two decimal places.',
      'subtask.validation.assignee': 'Choose an assignee.',
      'subtask.validation.team': 'Choose a team.',
      'subtask.validation.status': 'Choose a status.',

      'status.USER_STORE.0': 'Closed',
      'status.USER_STORE.1': 'Pending design',
      'status.USER_STORE.2': 'Pending sign-off',
      'status.USER_STORE.3': 'Pending review',
      'status.USER_STORE.4': 'Pending scheduling',
      'status.USER_STORE.5': 'Ready for development',
      'status.USER_STORE.6': 'In development',
      'status.USER_STORE.7': 'Ready for testing',
      'status.USER_STORE.8': 'In testing',
      'status.USER_STORE.9': 'Ready for release',
      'status.USER_STORE.10': 'Released',
      'status.USER_STORE.11': 'Paused',
      'status.USER_STORE.12': 'Pending project setup',
      'status.USER_STORE.13': 'Pending acceptance',
      'status.BUG.0': 'Closed',
      'status.BUG.1': 'Pending confirmation',
      'status.BUG.2': 'Ready for development',
      'status.BUG.3': 'In development',
      'status.BUG.4': 'Ready for testing',
      'status.BUG.5': 'In testing',
      'status.BUG.6': 'Ready for release',
      'status.BUG.7': 'Released',
      'status.SUBTASK.0': 'Closed',
      'status.SUBTASK.1': 'Not started',
      'status.SUBTASK.2': 'In progress',
      'status.SUBTASK.3': 'Completed',

      'priority.0': 'Very high (Level - 0)',
      'priority.1': 'High (Level - 1)',
      'priority.2': 'Medium (Level - 2)',
      'priority.3': 'Low (Level - 3)',
      'bugSource.0': 'Internal',
      'bugSource.1': 'External feedback',
    }

    // -----------------------------------------------------------------------
    // Transport and error helpers
    // -----------------------------------------------------------------------

    const ERROR_KEYS = {
      network: 'error.network',
      timeout: 'error.timeout',
      'bad-response': 'error.badResponse',
      'bad-request': 'error.badRequest',
      'not-connected': 'error.notConnected',
      'login-required': 'error.loginRequired',
      'login-failed': 'error.loginFailed',
      'bad-upstream-request': 'error.badUpstreamRequest',
      upstream: 'error.upstream',
      'http-error': 'error.httpError',
      'not-found': 'error.notFound',
      storage: 'error.storage',
      internal: 'error.internal',
    }
    const KNOWN_CODES = new Set(Object.keys(ERROR_KEYS))

    class ApiFailure extends Error {
      constructor(code, message) {
        super(message || '')
        this.name = 'ApiFailure'
        this.code = code
      }
    }

    function toApiFailure(value) {
      if (value instanceof ApiFailure) return value
      return new ApiFailure('internal', value && value.message ? String(value.message) : '')
    }

    /** Localized primary message plus any upstream detail. */
    function errorDetail(t, failure) {
      if (!failure) return ''
      const key = ERROR_KEYS[failure.code] || 'error.internal'
      const label = t(key)
      const detail = typeof failure.message === 'string' ? failure.message.trim() : ''
      return detail ? `${label}${t('common.colon')}${detail}` : label
    }

    function carrier() {
      const transport = globalThis.__DSH_TRANSPORT__
      if (transport && typeof transport.fetch === 'function') return transport.fetch.bind(transport)
      return typeof globalThis.fetch === 'function' ? globalThis.fetch.bind(globalThis) : undefined
    }

    async function requestJson(operation, options) {
      const send = carrier()
      if (send === undefined) throw new ApiFailure('network', 'Fetch is unavailable.')
      let url
      try {
        url = new URL(`${API_PREFIX}/${operation}`, document.baseURI)
      } catch {
        throw new ApiFailure('network', 'The local DSH service URL could not be resolved.')
      }
      let response
      try {
        response = await send(url.toString(), Object.assign({ cache: 'no-store' }, options || {}))
      } catch {
        throw new ApiFailure('network', 'The local DSH service could not be reached.')
      }
      let payload = null
      try {
        payload = await response.json()
      } catch {
        payload = null
      }
      if (!response.ok || payload === null || typeof payload !== 'object' || payload.ok !== true) {
        const rawCode = payload !== null && typeof payload === 'object' && typeof payload.error === 'string'
          ? payload.error
          : ''
        const code = KNOWN_CODES.has(rawCode) ? rawCode : 'bad-response'
        const message = payload !== null && typeof payload === 'object' && typeof payload.message === 'string'
          ? payload.message
          : ''
        throw new ApiFailure(code, message)
      }
      return payload
    }

    function postJson(operation, body) {
      return requestJson(operation, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body === undefined ? {} : body),
      })
    }

    // -----------------------------------------------------------------------
    // Formatting helpers
    // -----------------------------------------------------------------------

    function isZh(locale) {
      return typeof locale === 'string' && locale.toLowerCase().startsWith('zh')
    }

    function pad2(value) {
      return value < 10 ? `0${value}` : String(value)
    }

    function toDate(value) {
      if (value === null || value === undefined || value === '') return null
      if (typeof value === 'number') {
        if (!Number.isFinite(value) || value <= 0) return null
        const date = new Date(value)
        return Number.isNaN(date.getTime()) ? null : date
      }
      if (typeof value !== 'string') return null
      const source = value.trim()
      if (source === '') return null
      if (/^\d{10,}$/.test(source)) {
        const date = new Date(Number(source))
        return Number.isNaN(date.getTime()) ? null : date
      }
      let iso = source
      if (/^\d{4}-\d{2}-\d{2}$/.test(source)) iso = `${source}T00:00:00`
      else if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(source)) iso = source.replace(' ', 'T')
      const parsed = Date.parse(iso)
      if (Number.isNaN(parsed)) return null
      return new Date(parsed)
    }

    function formatDateOnly(value, locale) {
      const date = toDate(value)
      if (!date) return ''
      const year = date.getFullYear()
      const month = pad2(date.getMonth() + 1)
      const day = pad2(date.getDate())
      return isZh(locale) ? `${year}-${month}-${day}` : `${month}/${day}/${year}`
    }

    function formatDateTime(value, locale) {
      const date = toDate(value)
      if (!date) return ''
      const year = date.getFullYear()
      const month = pad2(date.getMonth() + 1)
      const day = pad2(date.getDate())
      const hours = pad2(date.getHours())
      const minutes = pad2(date.getMinutes())
      return isZh(locale) ? `${year}-${month}-${day} ${hours}:${minutes}` : `${month}/${day}/${year} ${hours}:${minutes}`
    }

    function formatDays(value) {
      if (value === null || value === undefined || value === '') return '—'
      const number = typeof value === 'number' ? value : Number(value)
      if (!Number.isFinite(number)) return String(value)
      return Number.isInteger(number) ? String(number) : String(Number(number.toFixed(2)))
    }

    function statusText(t, type, status, fallback) {
      const key = `status.${type}.${status}`
      const label = t(key)
      if (label !== key) return label
      return fallback || t('common.none')
    }

    function typeText(t, type) {
      return t(type === 'USER_STORE' ? 'type.USER_STORE' : 'type.BUG')
    }

    function priorityText(t, priority) {
      if (priority === null || priority === undefined) return ''
      const value = Number(priority)
      if (!Number.isInteger(value) || value < 0 || value > 3) return ''
      return t(`priority.${value}`)
    }

    function bugSourceText(t, source) {
      if (source === null || source === undefined) return ''
      const value = Number(source)
      if (value === 0) return t('bugSource.0')
      if (value === 1) return t('bugSource.1')
      return ''
    }

    function statusTone(type, status) {
      if (status === 0) return 'neutral'
      if ((type === 'USER_STORE' && status === 10) || (type === 'BUG' && status === 7)) return 'success'
      if (type === 'USER_STORE' && status === 11) return 'warn'
      return 'active'
    }

    function subtaskTone(status) {
      if (status === 3) return 'success'
      if (status === 2) return 'active'
      if (status === 0) return 'neutral'
      return 'neutral'
    }

    function progressNumber(value) {
      const number = Number(value)
      if (!Number.isFinite(number)) return 0
      return Math.max(0, Math.min(100, number))
    }

    function matchesQuery(task, query) {
      const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
      if (tokens.length === 0) return true
      const haystack = [
        task.title,
        task.taskNo,
        task.currentUserName,
        task.projectName,
        task.devTeamName,
        task.submitDept,
        task.content,
      ].filter(value => typeof value === 'string' && value !== '').join('\n').toLowerCase()
      return tokens.every(token => haystack.includes(token))
    }

    // -----------------------------------------------------------------------
    // Icons (own geometry; currentColor inherits the host theme)
    // -----------------------------------------------------------------------

    const GLYPHS = {
      refresh: ['M13.2 6.3A5.4 5.4 0 1 0 13.6 9.1', 'M13.8 2.7v3.7h-3.7'],
      back: ['M9.6 3.4L5 8l4.6 4.6', 'M5.3 8h6.7'],
      check: ['M3.3 8.3l3 3 6.5-6.7'],
      close: ['M4 4l8 8', 'M12 4l-8 8'],
      alert: ['M8 2.2l6.2 11.2H1.8z', 'M8 6.1v3.2', 'M8 11.6v.2'],
      inbox: ['M2.3 8.6l1.8-5.2h7.8l1.8 5.2v3.6a1.2 1.2 0 0 1-1.2 1.2H3.5a1.2 1.2 0 0 1-1.2-1.2z', 'M2.5 8.7h3.1l.9 1.6h3l.9-1.6h3.1'],
      task: ['M4.2 2.6h7.6a1.5 1.5 0 0 1 1.5 1.5v7.8a1.5 1.5 0 0 1-1.5 1.5H4.2a1.5 1.5 0 0 1-1.5-1.5V4.1a1.5 1.5 0 0 1 1.5-1.5z', 'M5.4 6.2l1 1 1.9-2', 'M9.3 6.3h1.5', 'M5.4 9.7h5.3'],
      bug: ['M5.7 5.4a2.3 2.3 0 0 1 4.6 0v3.3a2.3 2.3 0 0 1-4.6 0z', 'M5.7 6.8H3.2M10.3 6.8h2.5M5.9 3.8L4.2 2.5M10.1 3.8l1.7-1.3M5.8 9.2l-1.7 1.3M10.2 9.2l1.7 1.3'],
      plus: ['M8 3.2v9.6', 'M3.2 8h9.6'],
      logout: ['M6.6 3H3.9a1.2 1.2 0 0 0-1.2 1.2v7.6a1.2 1.2 0 0 0 1.2 1.2h2.7', 'M10.4 5.3L13 8l-2.6 2.7', 'M13 8H6.4'],
      search: ['M7.2 2.8a4.4 4.4 0 1 0 0 8.8 4.4 4.4 0 0 0 0-8.8z', 'M10.5 10.5L13.7 13.7'],
      chevron: ['M4.3 6.2L8 9.9l3.7-3.7'],
      clock: ['M8 2.3a5.7 5.7 0 1 0 0 11.4A5.7 5.7 0 0 0 8 2.3z', 'M8 4.7v3.6l2.3 1.3'],
      info: ['M8 2.3a5.7 5.7 0 1 0 0 11.4A5.7 5.7 0 0 0 8 2.3z', 'M8 7v3.6', 'M8 5v.2'],
      file: ['M4.2 1.9h4.6l3.2 3.2v9H4.2z', 'M8.8 1.9v3.2h3.2'],
    }

    function Glyph({ name, size, strokeWidth }) {
      const paths = GLYPHS[name] || GLYPHS.info
      return h('svg', {
        viewBox: '0 0 16 16',
        width: size || 16,
        height: size || 16,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: strokeWidth || 1.4,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        focusable: 'false',
      }, paths.map((d, index) => h('path', { key: index, d })))
    }

    function WorkbenchPanelIcon({ size, active }) {
      return h('svg', {
        'data-dsh-panel-entry': PANEL_ID,
        viewBox: '0 0 16 16',
        width: size || 16,
        height: size || 16,
        fill: 'none',
        'aria-hidden': true,
        focusable: 'false',
      },
        h('rect', {
          x: 2.8, y: 2.4, width: 10.4, height: 11.2, rx: 2,
          stroke: 'currentColor', strokeWidth: 1.3,
          fill: active ? 'currentColor' : 'none', fillOpacity: active ? 0.12 : undefined,
        }),
        h('rect', { x: 4.9, y: 5, width: 2.1, height: 6.4, rx: 0.65, fill: 'currentColor', opacity: 0.92 }),
        h('rect', { x: 8.7, y: 5, width: 2.4, height: 2.6, rx: 0.65, fill: 'currentColor', opacity: 0.55 }),
        h('rect', { x: 8.7, y: 8.8, width: 2.4, height: 2.6, rx: 0.65, fill: 'currentColor', opacity: 0.55 }))
    }

    // -----------------------------------------------------------------------
    // Small presentational components
    // -----------------------------------------------------------------------

    function Spinner() {
      return h('span', { className: 'epw-spinner', 'aria-hidden': true })
    }

    function EmptyBlock({ glyph, title, desc, children }) {
      return h('div', { className: 'epw-empty' },
        h('span', { className: 'epw-empty-glyph', 'aria-hidden': true },
          h(Glyph, { name: glyph, size: 22, strokeWidth: 1.3 })),
        h('strong', null, title),
        desc ? h('p', null, desc) : null,
        children || null)
    }

    function StatusBadge({ t, type, status, fallback }) {
      return h('span', { className: `epw-badge epw-badge-${statusTone(type, status)}` },
        statusText(t, type, status, fallback))
    }

    function Notice({ t, notice, onDismiss }) {
      const warn = notice.tone === 'warn'
      return h('div', { className: `epw-notice${warn ? ' epw-notice-warn' : ''}`, role: 'status' },
        h('span', { className: 'epw-notice-icon', 'aria-hidden': true },
          h(Glyph, { name: warn ? 'alert' : 'check', size: 15 })),
        h('span', { className: 'epw-notice-text' }, t(notice.key, notice.params)),
        h('button', {
          type: 'button',
          className: 'epw-icon-btn',
          'aria-label': t('notice.dismiss'),
          onClick: onDismiss,
        }, h(Glyph, { name: 'close', size: 12 })))
    }

    function Fact({ label, children }) {
      return h('div', { className: 'epw-fact' },
        h('dt', null, label),
        h('dd', null, children === '' || children === null || children === undefined ? '—' : children))
    }

    // -----------------------------------------------------------------------
    // Login view
    // -----------------------------------------------------------------------

    function LoginView({ t, failure, busy, serverUrl, phone, onSubmit }) {
      const [server, setServer] = useState(serverUrl || DEFAULT_SERVER_URL)
      const [phoneValue, setPhoneValue] = useState(phone || '')
      const [password, setPassword] = useState('')
      const [remember, setRemember] = useState(true)
      const [localError, setLocalError] = useState('')

      function handleSubmit(event) {
        event.preventDefault()
        if (busy) return
        const nextServer = server.trim()
        const nextPhone = phoneValue.trim()
        if (nextServer === '') return setLocalError('login.error.server')
        if (nextPhone === '') return setLocalError('login.error.phone')
        if (password === '') return setLocalError('login.error.password')
        setLocalError('')
        onSubmit({ serverUrl: nextServer, phone: nextPhone, password, remember })
      }

      return h('div', { className: 'epw-login-wrap' },
        h('div', { className: 'epw-login-card' },
          h('div', { className: 'epw-login-head' },
            h('span', { className: 'epw-login-icon', 'aria-hidden': true }, h(Glyph, { name: 'task', size: 22 })),
            h('h2', { className: 'epw-login-title' }, t('login.title')),
            h('p', { className: 'epw-login-desc' }, t('login.desc'))),
          failure
            ? h('div', { className: 'epw-callout epw-callout-warn', role: 'alert' },
              h(Glyph, { name: 'alert', size: 15 }),
              h('div', { className: 'epw-callout-body' },
                h('strong', null, t('login.failedTitle')),
                h('p', null, errorDetail(t, failure))))
            : null,
          h('form', { className: 'epw-login-form', onSubmit: handleSubmit, noValidate: true },
            h('label', { className: 'epw-field', htmlFor: 'epw-login-server' },
              h('span', { className: 'epw-field-label' }, t('login.serverUrl')),
              h('input', {
                id: 'epw-login-server',
                className: 'epw-input',
                type: 'text',
                inputMode: 'url',
                autoComplete: 'url',
                spellCheck: false,
                value: server,
                disabled: busy,
                placeholder: DEFAULT_SERVER_URL,
                onChange: event => { setServer(event.target.value); setLocalError('') },
              }),
              h('span', { className: 'epw-field-hint' }, t('login.serverHint'))),
            h('label', { className: 'epw-field', htmlFor: 'epw-login-phone' },
              h('span', { className: 'epw-field-label' }, t('login.phone')),
              h('input', {
                id: 'epw-login-phone',
                className: 'epw-input',
                type: 'tel',
                autoComplete: 'username',
                value: phoneValue,
                disabled: busy,
                onChange: event => { setPhoneValue(event.target.value); setLocalError('') },
              })),
            h('label', { className: 'epw-field', htmlFor: 'epw-login-password' },
              h('span', { className: 'epw-field-label' }, t('login.password')),
              h('input', {
                id: 'epw-login-password',
                className: 'epw-input',
                type: 'password',
                autoComplete: 'current-password',
                value: password,
                disabled: busy,
                placeholder: t('login.passwordPlaceholder'),
                onChange: event => { setPassword(event.target.value); setLocalError('') },
              })),
            h('div', { className: 'epw-check-row' },
              h('input', {
                id: 'epw-login-remember',
                type: 'checkbox',
                checked: remember,
                disabled: busy,
                onChange: event => setRemember(event.target.checked),
              }),
              h('label', { htmlFor: 'epw-login-remember' }, t('login.remember'))),
            h('p', { className: 'epw-check-hint' }, t('login.rememberHint')),
            localError
              ? h('p', { className: 'epw-form-error', role: 'alert' }, t(localError))
              : null,
            h('button', {
              type: 'submit',
              className: 'epw-btn epw-btn-primary epw-login-submit',
              disabled: busy,
            }, busy ? h(Spinner) : null,
            h('span', null, busy ? t('login.submitting') : t('login.submit')))),
          h('div', { className: 'epw-login-foot' },
            h('p', null, t('login.credentialsNote')),
            h('p', null, t('login.endpointNote')))))
    }

    // -----------------------------------------------------------------------
    // Task list and detail
    // -----------------------------------------------------------------------

    const RICH_CONTENT_TAGS = new Set([
      'a', 'b', 'blockquote', 'br', 'caption', 'code', 'del', 'div', 'em', 'figcaption', 'figure',
      'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'hr', 'i', 'img', 'ins', 'li', 'mark', 'ol', 'p', 'pre',
      's', 'small', 'span', 'strike', 'strong', 'sub', 'sup', 'table', 'tbody', 'td', 'tfoot', 'th',
      'thead', 'tr', 'u', 'ul', 'font',
    ])
    const RICH_CONTENT_ATTRS = new Set([
      'alt', 'align', 'border', 'cellpadding', 'cellspacing', 'colspan', 'color', 'face', 'height',
      'rowspan', 'size', 'start', 'title', 'type', 'valign', 'value', 'width',
    ])
    const RICH_CONTENT_STYLES = new Set([
      'background-color', 'border', 'border-bottom', 'border-collapse', 'border-left', 'border-radius',
      'border-right', 'border-top', 'color', 'font-family', 'font-size', 'font-style', 'font-weight',
      'height', 'letter-spacing', 'line-height', 'margin-bottom', 'margin-left', 'margin-right',
      'margin-top', 'max-width', 'padding-bottom', 'padding-left', 'padding-right', 'padding-top',
      'text-align', 'text-decoration', 'text-decoration-line', 'vertical-align', 'white-space', 'width',
    ])

    function contentUrl(value, imageOnly, baseUrl) {
      const raw = String(value || '').trim().split(/\s+/)[0] || ''
      if (raw === '') return ''
      if (imageOnly && /^data:image\/(?:png|jpe?g|gif|webp|bmp);base64,/i.test(raw)) return raw
      if (/^(?:javascript|vbscript|data):/i.test(raw)) return ''
      try {
        const url = new URL(raw, baseUrl || DEFAULT_SERVER_URL)
        if (url.protocol === 'http:' || url.protocol === 'https:') return url.href
        if (!imageOnly && (url.protocol === 'mailto:' || url.protocol === 'tel:')) return url.href
      } catch { /* invalid URL: drop the attribute */ }
      return ''
    }

    /**
     * Render the rich text stored in a task's content field. The editor stores
     * HTML, so passing it to React as plain text leaves tags visible. Parse it
     * into a detached document and keep only a small formatting whitelist:
     * no scripts, event handlers, forms, frames or CSS url() values survive.
     */
    function taskContentHtml(source, baseUrl) {
      if (typeof DOMParser !== 'function' || typeof source !== 'string') return ''
      if (!/<[a-z][\s\S]*>/i.test(source)) return ''
      let doc
      try { doc = new DOMParser().parseFromString(source, 'text/html') } catch { return '' }
      if (!doc.body) return ''
      for (const el of Array.from(doc.body.querySelectorAll(
        'script,style,iframe,frame,frameset,object,embed,applet,form,input,button,textarea,select,option,meta,link,base,video,audio,source,track,canvas,template'
      ))) el.remove()
      for (const el of Array.from(doc.body.querySelectorAll('*'))) {
        if (!el.isConnected) continue
        const tag = el.tagName.toLowerCase()
        if (!RICH_CONTENT_TAGS.has(tag)) {
          el.replaceWith(...Array.from(el.childNodes))
          continue
        }
        if (el.hasAttribute('style')) {
          for (let i = el.style.length - 1; i >= 0; i -= 1) {
            const prop = String(el.style[i]).toLowerCase()
            const sizeProp = prop === 'width' || prop === 'height' || prop === 'max-width'
            if (!RICH_CONTENT_STYLES.has(prop) || (sizeProp && tag !== 'img' && tag !== 'table' && tag !== 'td' && tag !== 'th')) {
              el.style.removeProperty(prop)
            }
          }
          if (el.getAttribute('style') === '') el.removeAttribute('style')
        }
        for (const attr of Array.from(el.attributes)) {
          const name = attr.name.toLowerCase()
          if (name === 'style') continue
          if (name === 'href' || name === 'src') {
            if ((name === 'href' && tag !== 'a') || (name === 'src' && tag !== 'img')) {
              el.removeAttribute(attr.name)
              continue
            }
            const resolved = contentUrl(attr.value, name === 'src', baseUrl)
            if (resolved === '') el.removeAttribute(attr.name)
            else if (name === 'src' && !resolved.startsWith('data:')) {
              let sameOrigin = false
              try {
                sameOrigin = new URL(resolved).origin === new URL(baseUrl || DEFAULT_SERVER_URL).origin
              } catch { /* leave as a direct URL */ }
              attr.value = sameOrigin
                ? '/api/dsh-efficiency-workbench/asset?url=' + encodeURIComponent(resolved)
                : resolved
            } else attr.value = resolved
            continue
          }
          if (!RICH_CONTENT_ATTRS.has(name)) {
            el.removeAttribute(attr.name)
          } else if ((name === 'width' || name === 'height') && !/^\d+(?:\.\d+)?%?$/.test(attr.value.trim())) {
            el.removeAttribute(attr.name)
          }
        }
        if (tag === 'a') {
          el.setAttribute('target', '_blank')
          el.setAttribute('rel', 'noopener noreferrer')
        }
        if (tag === 'img') {
          el.setAttribute('loading', 'lazy')
          el.setAttribute('referrerpolicy', 'no-referrer')
        }
      }
      return doc.body.innerHTML
    }

    function TaskRow({ t, locale, item, selected, onSelect }) {
      const updated = item.updateTime ? formatDateTime(item.updateTime, locale) : ''
      return h('button', {
        type: 'button',
        className: 'epw-item',
        'aria-current': selected ? 'true' : undefined,
        onClick: () => onSelect(item),
      },
        h('span', { className: 'epw-item-main' },
          h('span', { className: 'epw-item-top' },
            h('span', { className: 'epw-item-title' }, item.title || t('item.untitled')),
            h(StatusBadge, { t, type: item.type, status: item.status, fallback: item.statusDesc })),
          h('span', { className: 'epw-item-meta' },
            item.taskNo ? h('span', { className: 'epw-taskno' }, item.taskNo) : null,
            item.currentUserName ? h('span', null, t('item.assignee', { name: item.currentUserName })) : null,
            updated ? h('span', null, t('item.updated', { time: updated })) : null)))
    }

    /** Group subtasks by assignee (and team) so people's work is not interleaved. */
    function buildSubtaskGroups(items) {
      const groups = []
      const byKey = new Map()
      for (const item of items) {
        const userId = item.userId === null || item.userId === undefined ? null : item.userId
        const userName = typeof item.userName === 'string' ? item.userName.trim() : ''
        const teamName = typeof item.teamName === 'string' ? item.teamName.trim() : ''
        const key = `${userId === null ? 'n:' + userName : 'u:' + userId}|${teamName}`
        let group = byKey.get(key)
        if (!group) {
          group = { key, userId, userName, teamName, items: [] }
          byKey.set(key, group)
          groups.push(group)
        }
        group.items.push(item)
      }
      return groups
    }

    function isFocusSubtaskGroup(group, focusUserId) {
      if (group.userId === null || group.userId === undefined) return false
      return Number.isFinite(Number(focusUserId)) && Number(group.userId) === Number(focusUserId)
    }

    function orderSubtaskGroups(groups, focusUserId) {
      const focused = []
      const rest = []
      for (const group of groups) {
        if (isFocusSubtaskGroup(group, focusUserId)) focused.push(group)
        else rest.push(group)
      }
      return focused.concat(rest)
    }

    function SubtasksSection({
      t,
      state,
      onRetry,
      onNew,
      statusBusyId,
      statusError,
      onChangeStatus,
      focusUserId,
    }) {
      const items = state && Array.isArray(state.items) ? state.items : []
      const ready = Boolean(state && state.status === 'ready')
      const groups = useMemo(
        () => orderSubtaskGroups(buildSubtaskGroups(items), focusUserId),
        [items, focusUserId],
      )
      const groupSignature = useMemo(
        () => JSON.stringify(groups.map(group => group.key)),
        [groups],
      )
      const [collapsedGroups, setCollapsedGroups] = useState(() => new Set())
      const lastSignatureRef = useRef(null)
      const knownItemIdsRef = useRef(new Set())

      // Start with only the current user's group open (or the first group when
      // they have none), and keep any group that receives a new subtask open.
      useEffect(() => {
        if (!ready || groups.length === 0) return
        if (lastSignatureRef.current !== groupSignature) {
          lastSignatureRef.current = groupSignature
          knownItemIdsRef.current = new Set(groups.flatMap(group => group.items.map(item => item.id)))
          const focusGroup = groups.find(group => isFocusSubtaskGroup(group, focusUserId))
          const openKey = (focusGroup || groups[0]).key
          setCollapsedGroups(new Set(groups.filter(group => group.key !== openKey).map(group => group.key)))
          return
        }
        const known = knownItemIdsRef.current
        const newGroupKeys = new Set()
        for (const group of groups) {
          let added = false
          for (const item of group.items) {
            if (known.has(item.id)) continue
            known.add(item.id)
            added = true
          }
          if (added) newGroupKeys.add(group.key)
        }
        if (newGroupKeys.size === 0) return
        setCollapsedGroups(previous => {
          let changed = false
          const next = new Set(previous)
          for (const key of newGroupKeys) {
            if (next.delete(key)) changed = true
          }
          return changed ? next : previous
        })
      }, [ready, groups, groupSignature, focusUserId])

      function toggleGroup(key) {
        setCollapsedGroups(previous => {
          const next = new Set(previous)
          if (next.has(key)) next.delete(key)
          else next.add(key)
          return next
        })
      }

      let content
      if (!state || state.status === 'idle' || state.status === 'loading') {
        content = h('div', { className: 'epw-subtasks-state', role: 'status', 'aria-live': 'polite' },
          h(Spinner), h('span', null, t('subtask.loading')))
      } else if (state.status === 'error') {
        content = h('div', { className: 'epw-subtasks-state', role: 'alert' },
          h(Glyph, { name: 'alert', size: 16 }),
          h('div', { className: 'epw-subtasks-error-body' },
            h('strong', null, t('subtask.loadError.title')),
            h('p', null, errorDetail(t, state.error))),
          h('button', { type: 'button', className: 'epw-btn epw-btn-outline epw-btn-small', onClick: onRetry },
            h(Glyph, { name: 'refresh', size: 13 }), h('span', null, t('subtask.retry'))))
      } else if (items.length === 0) {
        content = h('p', { className: 'epw-subtask-empty' }, t('subtask.empty'))
      } else {
        content = h('div', { className: 'epw-subtask-groups' },
          groups.map((group, index) => {
            const open = !collapsedGroups.has(group.key)
            const bodyId = `epw-subtask-group-${index}`
            const done = group.items.filter(item => Number(item.status) === 3).length
            const totalDays = group.items.reduce((sum, item) => {
              const days = Number(item.days)
              return Number.isFinite(days) && days > 0 ? sum + days : sum
            }, 0)
            const summary = totalDays > 0
              ? t('subtask.group.summary', {
                done,
                total: group.items.length,
                days: formatDays(totalDays),
              })
              : t('subtask.group.done', { done, total: group.items.length })
            return h('div', { key: group.key, className: 'epw-subtask-group' },
              h('button', {
                type: 'button',
                className: 'epw-subtask-group-head',
                'aria-expanded': open,
                'aria-controls': bodyId,
                onClick: () => toggleGroup(group.key),
              },
                h('span', { className: 'epw-subtask-group-chevron', 'aria-hidden': true },
                  h(Glyph, { name: 'chevron', size: 14 })),
                h('span', { className: 'epw-subtask-group-main' },
                  h('span', { className: 'epw-subtask-group-name' },
                    group.userName || t('subtask.unassigned')),
                  group.teamName
                    ? h('span', { className: 'epw-subtask-group-team' }, group.teamName)
                    : null),
                h('span', { className: 'epw-subtask-group-summary' }, summary)),
              open
                ? h('div', { id: bodyId, className: 'epw-subtask-group-body', role: 'list' },
                  group.items.map(item => h('div', { key: item.id, className: 'epw-subtask', role: 'listitem' },
                    h('div', { className: 'epw-subtask-top' },
                      h('span', { className: 'epw-subtask-name' }, item.name),
                      h('select', {
                        className: 'epw-select epw-subtask-status',
                        value: String(item.status),
                        disabled: statusBusyId === item.id,
                        'aria-label': statusBusyId === item.id
                          ? t('subtask.statusSaving')
                          : t('subtask.statusAria', { name: item.name || '' }),
                        onChange: event => onChangeStatus(item, Number(event.target.value)),
                      }, SUBTASK_CODES.map(code => h('option', { key: code, value: String(code) },
                        statusText(t, 'SUBTASK', code))))),
                    item.days !== null && item.days !== undefined && Number.isFinite(Number(item.days))
                      ? h('div', { className: 'epw-subtask-meta' },
                        h('span', null, t('subtask.days', { days: formatDays(item.days) })))
                      : null)))
                : null)
          }))
      }

      return h('section', { className: 'epw-detail-section epw-subtasks', 'aria-labelledby': 'epw-subtasks-title' },
        h('div', { className: 'epw-subtasks-head' },
          h('h3', { id: 'epw-subtasks-title' },
            t('subtask.heading'),
            state && state.status === 'ready' && items.length > 0
              ? h('span', { className: 'epw-count' }, String(items.length))
              : null),
          h('button', {
            type: 'button',
            className: 'epw-btn epw-btn-outline epw-btn-small',
            onClick: onNew,
          }, h(Glyph, { name: 'plus', size: 13 }), h('span', null, t('subtask.new')))),
        content,
        statusError
          ? h('p', { className: 'epw-action-error', role: 'alert' }, errorDetail(t, statusError))
          : null)
    }

    function attachmentHref(item, serverUrl) {
      const resolved = contentUrl(item && item.fileUrl, false, serverUrl || DEFAULT_SERVER_URL)
      if (!/^https?:\/\//i.test(resolved)) return ''
      try {
        if (new URL(resolved).origin === new URL(serverUrl || DEFAULT_SERVER_URL).origin) {
          return '/api/dsh-efficiency-workbench/asset?download=1&url=' + encodeURIComponent(resolved)
        }
      } catch { /* fall through to the direct URL */ }
      return resolved
    }

    function AttachmentsSection({ t, state, serverUrl, onRetry }) {
      const items = state && Array.isArray(state.items) ? state.items : []
      let content
      if (!state || state.status === 'idle' || state.status === 'loading') {
        content = h('div', { className: 'epw-attachments-state', role: 'status', 'aria-live': 'polite' },
          h(Spinner), h('span', null, t('attachment.loading')))
      } else if (state.status === 'error') {
        content = h('div', { className: 'epw-attachments-state', role: 'alert' },
          h(Glyph, { name: 'alert', size: 16 }),
          h('div', { className: 'epw-attachments-error-body' },
            h('strong', null, t('attachment.loadError.title')),
            h('p', null, errorDetail(t, state.error))),
          h('button', { type: 'button', className: 'epw-btn epw-btn-outline epw-btn-small', onClick: onRetry },
            h(Glyph, { name: 'refresh', size: 13 }), h('span', null, t('attachment.retry'))))
      } else if (items.length === 0) {
        content = h('p', { className: 'epw-attachment-empty' }, t('attachment.empty'))
      } else {
        content = h('div', { className: 'epw-attachment-list' },
          items.map((item, index) => {
            const href = attachmentHref(item, serverUrl)
            const name = item.fileName || item.fileUrl || t('detail.section.attachments')
            const key = item.id !== null && item.id !== undefined ? `attachment-${item.id}` : `attachment-${index}`
            const body = [
              h('span', { className: 'epw-attachment-icon', 'aria-hidden': true },
                h(Glyph, { name: 'file', size: 15 })),
              h('span', { className: 'epw-attachment-name' }, name),
              href ? h('span', { className: 'epw-attachment-action' }, t('attachment.download')) : null,
            ]
            return href
              ? h('a', {
                key,
                className: 'epw-attachment',
                href,
                download: name,
                title: name,
                'aria-label': t('attachment.downloadAria', { name }),
              }, body)
              : h('div', { key, className: 'epw-attachment epw-attachment-disabled' }, body)
          }))
      }
      return h('section', { className: 'epw-detail-section epw-attachments', 'aria-labelledby': 'epw-attachments-title' },
        h('h3', { id: 'epw-attachments-title' }, t('detail.section.attachments'),
          state && state.status === 'ready' && items.length > 0
            ? h('span', { className: 'epw-count' }, String(items.length))
            : null),
        content)
    }

    function TaskDetail({
      t,
      locale,
      serverUrl,
      item,
      statusEditor,
      statusSaving,
      statusError,
      onOpenStatus,
      onCancelStatus,
      onChangeStatusValue,
      onSaveStatus,
      subtasks,
      onRetrySubtasks,
      onOpenNewSubtask,
      subtaskStatusBusyId,
      subtaskStatusError,
      onSubtaskStatusChange,
      focusUserId,
      attachments,
      onRetryAttachments,
    }) {
      const contentHtml = useMemo(
        () => taskContentHtml(item.content, serverUrl || DEFAULT_SERVER_URL),
        [item.content, serverUrl],
      )
      const [preview, setPreview] = useState(null)
      useEffect(() => {
        setPreview(null)
      }, [item.id])
      useEffect(() => {
        if (preview === null) return undefined
        const onKeyDown = event => {
          if (event.key === 'Escape') setPreview(null)
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
      }, [preview])
      function handleContentClick(event) {
        const target = event.target
        if (!target || typeof target.closest !== 'function') return
        const image = target.closest('img')
        if (!image || !event.currentTarget.contains(image)) return
        event.preventDefault()
        const src = image.currentSrc || image.getAttribute('src') || ''
        if (src !== '') setPreview({ src, alt: image.getAttribute('alt') || '' })
      }
      const designHref = contentUrl(item.designUrl, false, serverUrl || DEFAULT_SERVER_URL)
      const uiHref = contentUrl(item.uiUrl, false, serverUrl || DEFAULT_SERVER_URL)
      const facts = []
      const add = (key, value) => {
        if (value === null || value === undefined || value === '') return
        facts.push({ key, value })
      }
      add('detail.fact.currentUser', item.currentUserName)
      add('detail.fact.pm', item.pmUserName)
      add('detail.fact.dev', item.devUserName)
      add('detail.fact.qa', item.qaUserName)
      add('detail.fact.devTeam', item.devTeamName)
      add('detail.fact.priority', priorityText(t, item.priority))
      add('detail.fact.submitDept', item.submitDept)
      add('detail.fact.submitUser', item.submitUser)
      add('detail.fact.submitDate', formatDateOnly(item.submitDate, locale))
      add('detail.fact.planOnline', formatDateOnly(item.planOnline, locale))
      add('detail.fact.planQaDate', formatDateOnly(item.planQaDate, locale))
      add('detail.fact.qaDate', formatDateOnly(item.qaDate, locale))
      add('detail.fact.project', item.projectName)
      add('detail.fact.version', item.versionName === '/' ? '' : item.versionName)
      add('detail.fact.env', item.env)
      add('detail.fact.affectTerminal', item.affectTerminal)
      add('detail.fact.bugLevel', item.bugLevelMsg || (item.bugLevel !== null ? String(item.bugLevel) : ''))
      add('detail.fact.bugSource', bugSourceText(t, item.bugSource))
      add('detail.fact.createTime', formatDateTime(item.createTime, locale))
      add('detail.fact.updateTime', formatDateTime(item.updateTime, locale))
      add('detail.fact.statusChangeTime', formatDateTime(item.statusChangeTime, locale))

      const statuses = item.type === 'USER_STORE' ? REQUIREMENT_CODES : BUG_CODES
      const total = item.progress ? Number(item.progress.totalDays) : NaN
      const finish = item.progress ? Number(item.progress.finishDays) : NaN
      const hasProgress = item.progress !== null && item.progress !== undefined
        && Number.isFinite(total) && total > 0
      const computed = hasProgress
        ? progressNumber(item.progress.progress !== null && item.progress.progress !== undefined
          ? item.progress.progress
          : (Number.isFinite(finish) ? (finish / total) * 100 : 0))
        : 0

      return h('div', { className: 'epw-detail-scroll' },
        h('div', { className: 'epw-detail-head' },
          h('div', { className: 'epw-detail-topline' },
            h('span', { className: 'epw-type' }, typeText(t, item.type)),
            item.taskNo ? h('span', { className: 'epw-taskno' }, item.taskNo) : null),
          h('h2', { className: 'epw-detail-title' }, item.title || t('item.untitled')),
          h('div', { className: 'epw-status-row' },
            h(StatusBadge, { t, type: item.type, status: item.status, fallback: item.statusDesc }),
            statusEditor === null
              ? h('button', {
                type: 'button',
                className: 'epw-btn epw-btn-outline epw-btn-small',
                onClick: onOpenStatus,
              }, h(Glyph, { name: 'refresh', size: 13 }), h('span', null, t('detail.status.change')))
              : null),
          statusEditor !== null
            ? h('div', { className: 'epw-status-editor' },
              h('label', { className: 'epw-status-field', htmlFor: 'epw-status-select' },
                h('span', { className: 'epw-field-label' }, t('detail.status.label')),
                h('select', {
                  id: 'epw-status-select',
                  className: 'epw-select',
                  value: statusEditor,
                  disabled: statusSaving,
                  onChange: event => onChangeStatusValue(event.target.value),
                }, statuses.map(code => h('option', { key: code, value: String(code) },
                  statusText(t, item.type, code))))),
              statusError
                ? h('p', { className: 'epw-action-error', role: 'alert' }, errorDetail(t, statusError))
                : null,
              h('div', { className: 'epw-status-actions' },
                h('button', {
                  type: 'button',
                  className: 'epw-btn epw-btn-outline',
                  onClick: onCancelStatus,
                  disabled: statusSaving,
                }, t('detail.status.cancel')),
                h('button', {
                  type: 'button',
                  className: 'epw-btn epw-btn-primary',
                  onClick: onSaveStatus,
                  disabled: statusSaving || Number(statusEditor) === item.status,
                }, statusSaving ? h(Spinner) : null,
                h('span', null, statusSaving ? t('detail.status.saving') : t('detail.status.save')))))
            : null),
        facts.length > 0
          ? h('dl', { className: 'epw-facts' },
            facts.map(fact => h(Fact, { key: fact.key, label: t(fact.key) }, fact.value)))
          : null,
        designHref || uiHref
          ? h('section', { className: 'epw-detail-section', 'aria-labelledby': 'epw-links-title' },
            h('h3', { id: 'epw-links-title' }, t('detail.section.links')),
            h('div', { className: 'epw-links' },
              designHref
                ? h('a', {
                  className: 'epw-link',
                  href: designHref,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                }, t('detail.link.prototypeLabel') + t('detail.link.view'))
                : null,
              uiHref
                ? h('a', {
                  className: 'epw-link',
                  href: uiHref,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                }, t('detail.link.uiLabel') + t('detail.link.view'))
                : null))
          : null,
        h('section', { className: 'epw-detail-section', 'aria-labelledby': 'epw-content-title' },
          h('h3', { id: 'epw-content-title' }, t('detail.section.content'),
            contentHtml ? h('span', { className: 'epw-inline-hint' }, t('detail.content.previewHint')) : null),
          contentHtml
            ? h('div', {
              className: 'epw-content epw-content-rich',
              dangerouslySetInnerHTML: { __html: contentHtml },
              onClick: handleContentClick,
            })
            : item.content
              ? h('div', { className: 'epw-content' }, item.content)
              : h('p', { className: 'epw-content epw-content-empty' }, t('detail.content.empty'))),
        h(AttachmentsSection, {
          t,
          state: attachments,
          serverUrl,
          onRetry: onRetryAttachments,
        }),
        hasProgress
          ? h('section', { className: 'epw-detail-section', 'aria-labelledby': 'epw-progress-title' },
            h('div', { className: 'epw-progress-head' },
              h('h3', { id: 'epw-progress-title' }, t('detail.section.progress')),
              h('span', { className: 'epw-progress-text' }, t('detail.progress.summary', {
                finish: formatDays(finish), total: formatDays(total), percent: Math.round(computed),
              }))),
            h('div', {
              className: 'epw-progress',
              role: 'progressbar',
              'aria-valuemin': 0,
              'aria-valuemax': 100,
              'aria-valuenow': Math.round(computed),
              'aria-label': t('detail.section.progress'),
            }, h('span', { className: 'epw-progress-bar', style: { width: `${computed}%` } })))
          : null,
        item.type === 'USER_STORE'
          ? h(SubtasksSection, {
            key: item.id,
            t,
            state: subtasks,
            onRetry: onRetrySubtasks,
            onNew: onOpenNewSubtask,
            statusBusyId: subtaskStatusBusyId,
            statusError: subtaskStatusError,
            onChangeStatus: onSubtaskStatusChange,
            focusUserId,
          })
          : null,
        preview
          ? h('div', {
            className: 'epw-image-preview-backdrop',
            role: 'dialog',
            'aria-modal': 'true',
            'aria-label': t('detail.imagePreview.title'),
            onClick: () => setPreview(null),
          },
            h('img', {
              className: 'epw-image-preview-image',
              src: preview.src,
              alt: preview.alt,
              onClick: event => event.stopPropagation(),
            }),
            h('button', {
              type: 'button',
              className: 'epw-image-preview-close',
              onClick: () => setPreview(null),
            }, t('detail.imagePreview.close')))
          : null)
    }

    // -----------------------------------------------------------------------
    // New subtask dialog
    // -----------------------------------------------------------------------

    function CreateSubtaskDialog({
      t,
      item,
      accountId,
      options,
      optionsLoading,
      optionsError,
      onRetryOptions,
      onSubmit,
      onClose,
      onClearError,
      saving,
      error,
    }) {
      const users = options && Array.isArray(options.users) ? options.users : []
      const teams = options && Array.isArray(options.teams) ? options.teams : []
      const [name, setName] = useState('')
      const [days, setDays] = useState('')
      const [userId, setUserId] = useState('')
      const [teamId, setTeamId] = useState('')
      const [status, setStatus] = useState('1')
      const [localError, setLocalError] = useState('')
      const dialogRef = useRef(null)
      const latest = useRef({ onClose, saving })
      latest.current.onClose = onClose
      latest.current.saving = saving

      const ready = options !== null && options !== undefined && options.status === 'ready'

      useEffect(() => {
        const previous = typeof document !== 'undefined' ? document.activeElement : null
        const node = dialogRef.current
        function focusable() {
          if (!node) return []
          return Array.from(node.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          )).filter(element => element.getClientRects().length > 0)
        }
        const first = node ? node.querySelector('#epw-subtask-name') : null
        if (first && typeof first.focus === 'function') first.focus()
        else {
          const candidates = focusable()
          if (candidates[0] && typeof candidates[0].focus === 'function') candidates[0].focus()
        }
        function onKeyDown(event) {
          if (event.key === 'Escape') {
            event.preventDefault()
            if (!latest.current.saving) latest.current.onClose()
            return
          }
          if (event.key !== 'Tab') return
          const list = focusable()
          if (list.length === 0) return
          const firstItem = list[0]
          const lastItem = list[list.length - 1]
          if (event.shiftKey && (document.activeElement === firstItem || !node.contains(document.activeElement))) {
            event.preventDefault()
            lastItem.focus()
          } else if (!event.shiftKey && (document.activeElement === lastItem || !node.contains(document.activeElement))) {
            event.preventDefault()
            firstItem.focus()
          }
        }
        document.addEventListener('keydown', onKeyDown)
        return () => {
          document.removeEventListener('keydown', onKeyDown)
          if (previous && typeof previous.focus === 'function') {
            try { previous.focus() } catch { /* the opener may be gone */ }
          }
        }
      }, [])

      // Choose the signed-in user and their team once the option lists arrive.
      const defaultsApplied = useRef(false)
      useEffect(() => {
        if (defaultsApplied.current || !ready) return
        defaultsApplied.current = true
        if (accountId === null || accountId === undefined) return
        const mine = users.find(user => user.id === accountId)
        if (!mine) return
        setUserId(previous => previous || String(mine.id))
        const mineTeam = teams.find(team => team.id === mine.teamId)
        if (mineTeam) setTeamId(previous => previous || String(mineTeam.id))
      }, [ready, accountId, users, teams])

      function chooseUser(value) {
        setUserId(value)
        setLocalError('')
        if (onClearError) onClearError()
        const chosen = users.find(user => String(user.id) === value)
        if (chosen && chosen.teamId !== null && chosen.teamId !== undefined
          && teams.some(team => team.id === chosen.teamId)) {
          setTeamId(previous => previous || String(chosen.teamId))
        }
      }

      function handleSubmit(event) {
        event.preventDefault()
        if (saving) return
        if (!ready) return
        const trimmed = name.trim()
        if (trimmed === '') return setLocalError('subtask.validation.name')
        if (trimmed.length > 200) return setLocalError('subtask.validation.nameLong')
        const numeric = Number(days)
        if (days.trim() === '' || !Number.isFinite(numeric) || numeric <= 0) {
          return setLocalError('subtask.validation.days')
        }
        if (Math.abs(numeric * 100 - Math.round(numeric * 100)) > 1e-9) {
          return setLocalError('subtask.validation.daysPrecision')
        }
        if (userId === '') return setLocalError('subtask.validation.assignee')
        if (teamId === '') return setLocalError('subtask.validation.team')
        if (!SUBTASK_CODES.includes(Number(status))) return setLocalError('subtask.validation.status')
        setLocalError('')
        onSubmit({
          taskNo: item.taskNo,
          name: trimmed,
          days: numeric,
          userId: Number(userId),
          teamId: Number(teamId),
          status: Number(status),
        })
      }

      const shownError = localError ? t(localError) : (error ? errorDetail(t, error) : '')

      return h('div', {
        className: 'epw-dialog-backdrop',
        onMouseDown: event => {
          if (event.target === event.currentTarget && !saving) onClose()
        },
      },
        h('div', {
          ref: dialogRef,
          className: 'epw-dialog',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-labelledby': 'epw-subtask-dialog-title',
        },
          h('div', { className: 'epw-dialog-head' },
            h('h2', { id: 'epw-subtask-dialog-title', className: 'epw-dialog-title' }, t('subtask.dialog.title')),
            h('button', {
              type: 'button',
              className: 'epw-icon-btn',
              'aria-label': t('subtask.dialog.close'),
              onClick: onClose,
              disabled: saving,
            }, h(Glyph, { name: 'close', size: 14 }))),
          h('div', { className: 'epw-dialog-subject' },
            h('span', { className: 'epw-taskno' }, item.taskNo),
            h('strong', null, item.title || t('item.untitled'))),
          h('form', { className: 'epw-dialog-form', onSubmit: handleSubmit, noValidate: true },
            optionsLoading
              ? h('p', { className: 'epw-dialog-loading', role: 'status' },
                h(Spinner), h('span', null, t('subtask.dialog.optionsLoading')))
              : null,
            optionsError
              ? h('div', { className: 'epw-dialog-options-error', role: 'alert' },
                h(Glyph, { name: 'alert', size: 15 }),
                h('div', null,
                  h('strong', null, t('subtask.dialog.optionsError')),
                  h('p', null, errorDetail(t, optionsError))),
                h('button', {
                  type: 'button',
                  className: 'epw-btn epw-btn-outline epw-btn-small',
                  onClick: onRetryOptions,
                }, t('subtask.dialog.optionsRetry')))
              : null,
            h('div', { className: 'epw-dialog-grid' },
              h('label', { className: 'epw-dialog-field epw-dialog-field-wide', htmlFor: 'epw-subtask-name' },
                h('span', { className: 'epw-field-label' }, t('subtask.field.name')),
                h('input', {
                  id: 'epw-subtask-name',
                  className: 'epw-input',
                  type: 'text',
                  maxLength: 200,
                  value: name,
                  disabled: saving,
                  placeholder: t('subtask.field.namePlaceholder'),
                  onChange: event => { setName(event.target.value); setLocalError(''); if (onClearError) onClearError() },
                })),
              h('label', { className: 'epw-dialog-field', htmlFor: 'epw-subtask-days' },
                h('span', { className: 'epw-field-label' }, t('subtask.field.days')),
                h('input', {
                  id: 'epw-subtask-days',
                  className: 'epw-input',
                  type: 'number',
                  min: '0.01',
                  step: '0.01',
                  inputMode: 'decimal',
                  value: days,
                  disabled: saving,
                  placeholder: t('subtask.field.daysPlaceholder'),
                  onChange: event => { setDays(event.target.value); setLocalError(''); if (onClearError) onClearError() },
                }),
                h('span', { className: 'epw-field-hint' }, t('subtask.field.daysHint'))),
              h('label', { className: 'epw-dialog-field', htmlFor: 'epw-subtask-status' },
                h('span', { className: 'epw-field-label' }, t('subtask.field.status')),
                h('select', {
                  id: 'epw-subtask-status',
                  className: 'epw-select',
                  value: status,
                  disabled: saving,
                  onChange: event => { setStatus(event.target.value); setLocalError(''); if (onClearError) onClearError() },
                }, SUBTASK_CODES.map(code => h('option', { key: code, value: String(code) },
                  statusText(t, 'SUBTASK', code))))),
              h('label', { className: 'epw-dialog-field', htmlFor: 'epw-subtask-user' },
                h('span', { className: 'epw-field-label' }, t('subtask.field.assignee')),
                h('select', {
                  id: 'epw-subtask-user',
                  className: 'epw-select',
                  value: userId,
                  disabled: saving || !ready,
                  onChange: event => chooseUser(event.target.value),
                },
                  h('option', { value: '' }, t('subtask.select.placeholder')),
                  users.map(user => h('option', { key: user.id, value: String(user.id) },
                    user.teamName ? `${user.name} · ${user.teamName}` : user.name)))),
              h('label', { className: 'epw-dialog-field', htmlFor: 'epw-subtask-team' },
                h('span', { className: 'epw-field-label' }, t('subtask.field.team')),
                h('select', {
                  id: 'epw-subtask-team',
                  className: 'epw-select',
                  value: teamId,
                  disabled: saving || !ready,
                  onChange: event => { setTeamId(event.target.value); setLocalError(''); if (onClearError) onClearError() },
                },
                  h('option', { value: '' }, t('subtask.select.placeholder')),
                  teams.map(team => h('option', { key: team.id, value: String(team.id) }, team.name)))),
            ),
            h('p', { className: 'epw-dialog-note' }, t('subtask.dialog.note')),
            shownError
              ? h('p', { className: 'epw-dialog-error', role: 'alert' }, shownError)
              : null,
            h('div', { className: 'epw-dialog-actions' },
              h('button', {
                type: 'button',
                className: 'epw-btn epw-btn-outline',
                onClick: onClose,
                disabled: saving,
              }, t('subtask.dialog.cancel')),
              h('button', {
                type: 'submit',
                className: 'epw-btn epw-btn-primary',
                disabled: saving || !ready,
              }, saving ? h(Spinner) : null,
              h('span', null, saving ? t('subtask.dialog.creating') : t('subtask.dialog.create')))))))
    }

    // -----------------------------------------------------------------------
    // Page header
    // -----------------------------------------------------------------------

    function PageHeader({
      t,
      locale,
      connected,
      account,
      loadedAt,
      refreshing,
      loggingOut,
      onRefresh,
      onLogout,
      onBack,
    }) {
      let subtitle = t('page.subtitle')
      if (connected && account) {
        const name = account.name || t('common.none')
        subtitle = account.teamName
          ? t('page.accountWithTeam', { name, team: account.teamName })
          : t('page.account', { name })
      }
      const syncTime = loadedAt ? formatDateTime(loadedAt, locale) : ''
      return h('header', { className: 'epw-header', 'data-window-drag': '' },
        h('div', { className: 'epw-heading' },
          h('span', { className: 'epw-heading-icon', 'aria-hidden': true },
            h(Glyph, { name: 'task', size: 18 })),
          h('div', { className: 'epw-heading-text' },
            h('h1', { id: 'epw-page-title', className: 'epw-title' }, t('page.title')),
            h('p', { className: 'epw-subtitle', title: subtitle }, subtitle))),
        h('div', { className: 'epw-header-actions' },
          syncTime ? h('span', { className: 'epw-sync' }, t('sync.at', { time: syncTime })) : null,
          connected
            ? h('button', {
              type: 'button',
              className: 'epw-btn epw-btn-outline',
              onClick: onRefresh,
              disabled: refreshing,
            }, refreshing ? h(Spinner) : h(Glyph, { name: 'refresh', size: 14 }),
            h('span', null, refreshing ? t('refreshing') : t('refresh')))
            : null,
          connected
            ? h('button', {
              type: 'button',
              className: 'epw-btn epw-btn-ghost',
              onClick: onLogout,
              disabled: loggingOut,
              title: t('logout.title'),
            }, loggingOut ? h(Spinner) : h(Glyph, { name: 'logout', size: 14 }),
            h('span', null, loggingOut ? t('loggingOut') : t('logout')))
            : null,
          h('button', {
            type: 'button',
            className: 'epw-btn epw-btn-ghost',
            onClick: onBack,
          }, h(Glyph, { name: 'back', size: 14 }), h('span', null, t('back')))))
    }

    // -----------------------------------------------------------------------
    // The page
    // -----------------------------------------------------------------------

    function WorkbenchPage({ t, getLocale, openConversation }) {
      let locale = 'zh'
      try {
        if (typeof getLocale === 'function') locale = getLocale() || 'zh'
      } catch { /* keep the fallback */ }

      const [auth, setAuth] = useState({ phase: 'checking', data: null, failure: null })
      const [loginBusy, setLoginBusy] = useState(false)
      const [loggingOut, setLoggingOut] = useState(false)
      const [overview, setOverview] = useState(null)
      const [overviewPhase, setOverviewPhase] = useState('idle')
      const [overviewError, setOverviewError] = useState(null)
      const [refreshing, setRefreshing] = useState(false)

      const [tab, setTab] = useState('USER_STORE')
      const [query, setQuery] = useState('')
      const [statusFilter, setStatusFilter] = useState('all')
      const [versionFilter, setVersionFilter] = useState('all')
      const [selection, setSelection] = useState(null)
      const [statusEditor, setStatusEditor] = useState(null)
      const [statusSaving, setStatusSaving] = useState(false)
      const [statusError, setStatusError] = useState(null)
      const [notice, setNotice] = useState(null)

      const [subtasks, setSubtasks] = useState({ status: 'idle', items: [], error: null })
      const [subtaskTick, setSubtaskTick] = useState(0)
      const [attachments, setAttachments] = useState({ status: 'idle', taskNo: '', items: [], error: null })
      const [attachmentTick, setAttachmentTick] = useState(0)
      const [subtaskStatusBusyId, setSubtaskStatusBusyId] = useState(null)
      const [subtaskStatusError, setSubtaskStatusError] = useState(null)
      const [subtaskDialogOpen, setSubtaskDialogOpen] = useState(false)
      const [subtaskSaving, setSubtaskSaving] = useState(false)
      const [subtaskSaveError, setSubtaskSaveError] = useState(null)
      const [options, setOptions] = useState({ status: 'idle', users: [], teams: [], error: null })
      const [optionsTick, setOptionsTick] = useState(0)

      const stateSeq = useRef(0)
      const overviewSeq = useRef(0)
      const subtaskSeq = useRef(0)
      const attachmentSeq = useRef(0)
      const overviewRef = useRef(null)
      const authRef = useRef(auth)
      const selectionRef = useRef(selection)
      const tabRef = useRef(tab)
      const loginBusyRef = useRef(false)
      const logoutBusyRef = useRef(false)
      const statusSavingRef = useRef(false)
      const subtaskStatusSavingRef = useRef(null)
      const subtaskSavingRef = useRef(false)
      const optionsBusyRef = useRef(false)

      overviewRef.current = overview
      authRef.current = auth
      selectionRef.current = selection
      tabRef.current = tab

      function dropToLogin(failure) {
        setOverview(null)
        setOverviewPhase('idle')
        setOverviewError(null)
        setRefreshing(false)
        setSelection(null)
        setStatusEditor(null)
        setStatusError(null)
        setSubtaskDialogOpen(false)
        setSubtaskSaveError(null)
        setAuth(previous => ({ ...previous, phase: 'login', failure }))
      }

      async function loadState() {
        const seq = ++stateSeq.current
        try {
          const payload = await requestJson('state', { method: 'GET' })
          if (seq !== stateSeq.current) return
          if (payload.connected === true) {
            setAuth({ phase: 'connected', data: payload, failure: null })
            void loadOverview()
          } else {
            const raw = payload.loginError && typeof payload.loginError === 'object' ? payload.loginError : null
            const failure = raw
              ? new ApiFailure(typeof raw.code === 'string' ? raw.code : 'login-required',
                typeof raw.message === 'string' ? raw.message : '')
              : null
            setAuth({ phase: 'login', data: payload, failure })
          }
        } catch (error) {
          if (seq !== stateSeq.current) return
          setAuth({ phase: 'login', data: null, failure: toApiFailure(error) })
        }
      }

      async function loadOverview(optionsArg) {
        const silent = Boolean(optionsArg && optionsArg.silent === true)
        const seq = ++overviewSeq.current
        setOverviewError(null)
        setRefreshing(true)
        if (!silent) setOverviewPhase('loading')
        try {
          const payload = await requestJson('overview', { method: 'GET' })
          if (seq !== overviewSeq.current) return
          setOverview(payload)
          setOverviewPhase('ready')
        } catch (error) {
          if (seq !== overviewSeq.current) return
          const failure = toApiFailure(error)
          if (failure.code === 'login-required' || failure.code === 'not-connected') {
            dropToLogin(failure)
          } else {
            setOverviewError(failure)
            setOverviewPhase(overviewRef.current ? 'ready' : 'error')
          }
        } finally {
          if (seq === overviewSeq.current) setRefreshing(false)
        }
      }

      useEffect(() => {
        void loadState()
        return () => {
          stateSeq.current += 1
          overviewSeq.current += 1
          subtaskSeq.current += 1
        }
      }, [])

      useEffect(() => {
        if (!notice) return undefined
        const timer = setTimeout(() => setNotice(null), NOTICE_MS)
        return () => clearTimeout(timer)
      }, [notice])

      const activeItems = overview
        ? (tab === 'USER_STORE' ? overview.requirements : overview.bugs)
        : []
      const activeStatuses = tab === 'USER_STORE' ? REQUIREMENT_CODES : BUG_CODES
      const activeComplete = overview
        ? (tab === 'USER_STORE' ? overview.requirementsComplete : overview.bugsComplete)
        : true
      const versionNamesOf = item => String(item.versionName || '')
        .split('/').map(name => name.trim()).filter(Boolean)
      const versionOptions = useMemo(() => {
        const counts = new Map()
        let withoutVersion = 0
        for (const item of activeItems) {
          const names = versionNamesOf(item)
          if (names.length === 0) withoutVersion += 1
          for (const name of new Set(names)) counts.set(name, (counts.get(name) || 0) + 1)
        }
        const keys = [...counts.keys()]
          .sort((a, b) => b.localeCompare(a, 'zh-CN', { numeric: true }))
        const options = keys.map(key => ({ key, count: counts.get(key), label: key }))
        if (withoutVersion > 0) options.push({ key: '__none__', count: withoutVersion, label: t('filter.noVersion') })
        return options
      }, [activeItems, t])

      const filtered = useMemo(() => {
        const items = overview
          ? (tab === 'USER_STORE' ? overview.requirements : overview.bugs)
          : []
        return items.filter(item => {
          if (!matchesQuery(item, query)) return false
          if (statusFilter !== 'all' && String(item.status) !== statusFilter) return false
          if (versionFilter !== 'all') {
            const names = versionNamesOf(item)
            if (versionFilter === '__none__' ? names.length !== 0 : !names.includes(versionFilter)) return false
          }
          return true
        })
      }, [overview, tab, query, statusFilter, versionFilter])

      const selectedItem = useMemo(() => {
        if (!selection || !overview) return null
        const items = selection.type === 'USER_STORE' ? overview.requirements : overview.bugs
        return items.find(item => item.id === selection.id) || null
      }, [selection, overview])

      useEffect(() => {
        if (selection && overview && !selectedItem) setSelection(null)
      }, [selection, overview, selectedItem])

      const selectedId = selectedItem ? selectedItem.id : null
      const selectedStatus = selectedItem ? selectedItem.status : null
      const selectedTaskNo = selectedItem ? selectedItem.taskNo : ''
      const selectedType = selectedItem ? selectedItem.type : ''
      const overviewLoadedAt = overview ? overview.loadedAt : 0

      useEffect(() => {
        setStatusEditor(null)
        setStatusError(null)
        setSubtaskStatusError(null)
      }, [selectedId, selectedStatus])

      useEffect(() => {
        if (!selectedItem || selectedType !== 'USER_STORE') {
          setSubtasks({ status: 'idle', items: [], error: null })
          return undefined
        }
        const seq = ++subtaskSeq.current
        setSubtasks(previous => ({ status: 'loading', items: previous.items || [], error: null }))
        postJson('subtasks', { taskNo: selectedTaskNo }).then(payload => {
          if (seq !== subtaskSeq.current) return
          setSubtasks({ status: 'ready', items: Array.isArray(payload.subTasks) ? payload.subTasks : [], error: null })
        }).catch(error => {
          if (seq !== subtaskSeq.current) return
          setSubtasks({ status: 'error', items: [], error: toApiFailure(error) })
        })
        return () => { subtaskSeq.current += 1 }
      }, [selectedId, selectedTaskNo, selectedType, overviewLoadedAt, subtaskTick])

      useEffect(() => {
        if (!selectedTaskNo) {
          attachmentSeq.current += 1
          setAttachments({ status: 'idle', taskNo: '', items: [], error: null })
          return undefined
        }
        const taskNo = selectedTaskNo
        const seq = ++attachmentSeq.current
        setAttachments({ status: 'loading', taskNo, items: [], error: null })
        postJson('attachments', { taskNo }).then(payload => {
          if (seq !== attachmentSeq.current) return
          setAttachments({
            status: 'ready',
            taskNo,
            items: Array.isArray(payload.attachments) ? payload.attachments : [],
            error: null,
          })
        }).catch(error => {
          if (seq !== attachmentSeq.current) return
          setAttachments({ status: 'error', taskNo, items: [], error: toApiFailure(error) })
        })
        return () => { attachmentSeq.current += 1 }
      }, [selectedId, selectedTaskNo, overviewLoadedAt, attachmentTick])

      async function loadOptions() {
        if (optionsBusyRef.current) return
        optionsBusyRef.current = true
        setOptions(previous => ({ ...previous, status: 'loading', error: null }))
        try {
          const payload = await postJson('subtask-options', {})
          setOptions({
            status: 'ready',
            users: Array.isArray(payload.users) ? payload.users : [],
            teams: Array.isArray(payload.teams) ? payload.teams : [],
            error: null,
          })
        } catch (error) {
          const failure = toApiFailure(error)
          if (failure.code === 'login-required' || failure.code === 'not-connected') dropToLogin(failure)
          else setOptions(previous => ({ ...previous, status: 'error', error: failure }))
        } finally {
          optionsBusyRef.current = false
        }
      }

      useEffect(() => {
        if (!subtaskDialogOpen) return
        if (options.status === 'idle' || options.status === 'error') void loadOptions()
      }, [subtaskDialogOpen, optionsTick])

      async function handleLogin(values) {
        if (loginBusyRef.current) return
        loginBusyRef.current = true
        setLoginBusy(true)
        setAuth(previous => ({ ...previous, failure: null }))
        try {
          const result = await postJson('login', values)
          stateSeq.current += 1
          overviewSeq.current += 1
          subtaskSeq.current += 1
          setOverview(null)
          setOverviewPhase('idle')
          setOverviewError(null)
          setRefreshing(false)
          setSelection(null)
          setStatusEditor(null)
          setStatusError(null)
          setSubtasks({ status: 'idle', items: [], error: null })
          setSubtaskDialogOpen(false)
          setSubtaskSaveError(null)
          setOptions({ status: 'idle', users: [], teams: [], error: null })
          setTab('USER_STORE')
          setQuery('')
          setStatusFilter('all')
          setVersionFilter('all')
          setNotice(result.warning
            ? { key: 'notice.loginWarning', params: { message: result.warning }, tone: 'warn' }
            : null)
          setAuth({
            phase: 'connected',
            data: {
              connected: true,
              account: result.account,
              serverUrl: result.serverUrl,
              phone: values.phone,
              saved: { present: result.saved === true },
              loginError: null,
            },
            failure: null,
          })
          void loadOverview()
        } catch (error) {
          setAuth(previous => ({ ...previous, phase: 'login', failure: toApiFailure(error) }))
        } finally {
          loginBusyRef.current = false
          setLoginBusy(false)
        }
      }

      async function handleLogout() {
        if (logoutBusyRef.current) return
        logoutBusyRef.current = true
        setLoggingOut(true)
        setNotice(null)
        try {
          await postJson('logout', {})
          overviewSeq.current += 1
          subtaskSeq.current += 1
          stateSeq.current += 1
          const previous = authRef.current.data || {}
          setAuth({
            phase: 'login',
            data: {
              connected: false,
              account: null,
              serverUrl: previous.serverUrl || DEFAULT_SERVER_URL,
              phone: previous.phone || '',
              saved: { present: false },
              loginError: null,
            },
            failure: null,
          })
          setOverview(null)
          setOverviewPhase('idle')
          setOverviewError(null)
          setRefreshing(false)
          setSelection(null)
          setStatusEditor(null)
          setStatusError(null)
          setSubtasks({ status: 'idle', items: [], error: null })
          setSubtaskDialogOpen(false)
          setSubtaskSaveError(null)
          setOptions({ status: 'idle', users: [], teams: [], error: null })
          setTab('USER_STORE')
          setQuery('')
          setStatusFilter('all')
          setVersionFilter('all')
        } catch (error) {
          setNotice({
            key: 'notice.logoutFailed',
            params: { message: errorDetail(t, toApiFailure(error)) },
            tone: 'warn',
          })
        } finally {
          logoutBusyRef.current = false
          setLoggingOut(false)
        }
      }

      function handleRefresh() {
        if (authRef.current.phase !== 'connected') return
        if (refreshing) return
        setNotice(null)
        void loadOverview(overviewRef.current ? { silent: true } : undefined)
      }

      function handleBack() {
        try { openConversation() } catch { /* the layout may be tearing down */ }
      }

      function handleSelectTask(item) {
        setSelection({ type: item.type, id: item.id, taskNo: item.taskNo })
        setStatusEditor(null)
        setStatusError(null)
        setSubtaskDialogOpen(false)
        setSubtaskSaveError(null)
        setNotice(null)
      }

      function switchTab(next) {
        if (next === tabRef.current) return
        setTab(next)
        setQuery('')
        setStatusFilter('all')
        setVersionFilter('all')
        if (selectionRef.current && selectionRef.current.type !== next) setSelection(null)
        setStatusEditor(null)
        setStatusError(null)
        setSubtaskDialogOpen(false)
        setSubtaskSaveError(null)
        setNotice(null)
      }

      async function handleSaveStatus() {
        if (!selectedItem || statusEditor === null || statusSavingRef.current) return
        const nextStatus = Number(statusEditor)
        if (!Number.isInteger(nextStatus) || nextStatus === selectedItem.status) return
        statusSavingRef.current = true
        setStatusSaving(true)
        setStatusError(null)
        try {
          await postJson('change-status', { id: selectedItem.id, status: nextStatus })
          setStatusEditor(null)
          setNotice({
            key: 'notice.statusUpdated',
            params: { status: statusText(t, selectedItem.type, nextStatus, '') },
            tone: 'success',
          })
          await loadOverview({ silent: true })
        } catch (error) {
          const failure = toApiFailure(error)
          if (failure.code === 'login-required' || failure.code === 'not-connected') dropToLogin(failure)
          else setStatusError(failure)
        } finally {
          statusSavingRef.current = false
          setStatusSaving(false)
        }
      }

      async function handleChangeSubtaskStatus(item, nextStatus) {
        if (subtaskStatusSavingRef.current !== null) return
        const taskNo = selectedTaskNo
        const seq = subtaskSeq.current
        subtaskStatusSavingRef.current = item.id
        setSubtaskStatusBusyId(item.id)
        setSubtaskStatusError(null)
        setNotice(null)
        try {
          const payload = await postJson('change-subtask-status', { taskNo, id: item.id, status: nextStatus })
          if (seq === subtaskSeq.current) {
            if (Array.isArray(payload.subTasks)) {
              setSubtasks({ status: 'ready', items: payload.subTasks, error: null })
            } else {
              setSubtaskTick(value => value + 1)
            }
          }
          setNotice({
            key: 'notice.subtaskStatusUpdated',
            params: {
              name: item.name || '',
              status: statusText(t, 'SUBTASK', nextStatus, ''),
            },
            tone: 'success',
          })
        } catch (error) {
          const failure = toApiFailure(error)
          if (failure.code === 'login-required' || failure.code === 'not-connected') dropToLogin(failure)
          else setSubtaskStatusError(failure)
        } finally {
          subtaskStatusSavingRef.current = null
          setSubtaskStatusBusyId(null)
        }
      }

      function openSubtaskDialog() {
        setSubtaskSaveError(null)
        setSubtaskDialogOpen(true)
      }

      async function handleCreateSubtask(values) {
        if (subtaskSavingRef.current) return
        subtaskSavingRef.current = true
        setSubtaskSaving(true)
        setSubtaskSaveError(null)
        try {
          const result = await postJson('create-subtask', values)
          setSubtaskDialogOpen(false)
          if (Array.isArray(result.subTasks)) {
            setSubtasks({ status: 'ready', items: result.subTasks, error: null })
          } else if (result.readError && typeof result.readError === 'object') {
            setSubtasks({
              status: 'error',
              items: [],
              error: new ApiFailure(
                typeof result.readError.code === 'string' ? result.readError.code : 'internal',
                typeof result.readError.message === 'string' ? result.readError.message : '',
              ),
            })
          } else {
            setSubtasks({ status: 'idle', items: [], error: null })
          }
          setNotice({
            key: result.readError ? 'notice.subtaskCreatedReadFailed' : 'notice.subtaskCreated',
            params: { name: values.name },
            tone: result.readError ? 'warn' : 'success',
          })
          await loadOverview({ silent: true })
        } catch (error) {
          const failure = toApiFailure(error)
          if (failure.code === 'login-required' || failure.code === 'not-connected') dropToLogin(failure)
          else setSubtaskSaveError(failure)
        } finally {
          subtaskSavingRef.current = false
          setSubtaskSaving(false)
        }
      }

      // --- header ------------------------------------------------------------

      const header = h(PageHeader, {
        t,
        locale,
        connected: auth.phase === 'connected',
        account: auth.phase === 'connected' && auth.data ? auth.data.account : null,
        loadedAt: overview ? overview.loadedAt : 0,
        refreshing,
        loggingOut,
        onRefresh: handleRefresh,
        onLogout: () => { void handleLogout() },
        onBack: handleBack,
      })

      // --- body --------------------------------------------------------------

      let body
      if (auth.phase === 'checking') {
        body = h('div', { className: 'epw-state', role: 'status', 'aria-live': 'polite' },
          h(Spinner),
          h('p', null, t('state.checking')))
      } else if (auth.phase !== 'connected') {
        body = h(LoginView, {
          t,
          failure: auth.failure,
          busy: loginBusy,
          serverUrl: auth.data ? auth.data.serverUrl : '',
          phone: auth.data ? auth.data.phone : '',
          onSubmit: handleLogin,
        })
      } else if (overview === null && overviewPhase === 'error') {
        body = h('div', { className: 'epw-state', role: 'alert' },
          h('span', { className: 'epw-empty-glyph', 'aria-hidden': true },
            h(Glyph, { name: 'alert', size: 24 })),
          h('h2', null, t('overview.error.title')),
          h('p', null, t('overview.error.desc')),
          overviewError ? h('p', { className: 'epw-state-detail' }, errorDetail(t, overviewError)) : null,
          h('button', {
            type: 'button',
            className: 'epw-btn epw-btn-primary',
            onClick: () => { void loadOverview() },
            disabled: refreshing,
          }, refreshing ? h(Spinner) : h(Glyph, { name: 'refresh', size: 14 }),
          h('span', null, t('error.retry'))))
      } else if (overview === null) {
        body = h('div', { className: 'epw-state', role: 'status', 'aria-live': 'polite' },
          h(Spinner),
          h('p', null, t('overview.loading')))
      } else {
        const banner = notice
          ? h(Notice, { t, notice, onDismiss: () => setNotice(null) })
          : null
        const inlineError = overviewError
          ? h('div', { className: 'epw-inline-error', role: 'alert' },
            h(Glyph, { name: 'alert', size: 14 }),
            h('span', { className: 'epw-inline-error-text' }, errorDetail(t, overviewError)),
            h('button', {
              type: 'button',
              className: 'epw-btn epw-btn-ghost epw-btn-small',
              onClick: handleRefresh,
              disabled: refreshing,
            }, t('error.retry')))
          : null

        const incomplete = activeComplete === false
          ? h('p', { className: 'epw-incomplete' }, t('list.incomplete', { shown: activeItems.length }))
          : null

        let listContent
        if (filtered.length === 0) {
          listContent = activeItems.length === 0
            ? h(EmptyBlock, {
              glyph: tab === 'USER_STORE' ? 'task' : 'bug',
              title: t('list.empty.title'),
              desc: t('list.empty.desc'),
            })
            : h(EmptyBlock, {
              glyph: 'search',
              title: t('list.emptyFiltered.title'),
              desc: t('list.emptyFiltered.desc'),
            })
        } else {
          listContent = h('div', { className: 'epw-item-list', role: 'list', 'aria-label': t('list.aria') },
            filtered.map(item => h('div', { key: item.id, role: 'listitem' },
              h(TaskRow, {
                t,
                locale,
                item,
                selected: selection !== null && selection.id === item.id,
                onSelect: handleSelectTask,
              }))))
        }

        let detailContent
        if (!selectedItem) {
          detailContent = h('div', { className: 'epw-detail-placeholder' },
            h(EmptyBlock, {
              glyph: 'inbox',
              title: t('detail.placeholder.title'),
              desc: t('detail.placeholder.desc'),
            }))
        } else {
          detailContent = h(TaskDetail, {
            t,
            locale,
            serverUrl: auth.data ? auth.data.serverUrl : '',
            item: selectedItem,
            statusEditor,
            statusSaving,
            statusError,
            onOpenStatus: () => {
              setStatusError(null)
              setStatusEditor(String(selectedItem.status))
            },
            onCancelStatus: () => {
              if (statusSavingRef.current) return
              setStatusEditor(null)
              setStatusError(null)
            },
            onChangeStatusValue: value => {
              setStatusEditor(value)
              setStatusError(null)
            },
            onSaveStatus: () => { void handleSaveStatus() },
            subtasks,
            onRetrySubtasks: () => setSubtaskTick(value => value + 1),
            onOpenNewSubtask: openSubtaskDialog,
            subtaskStatusBusyId,
            subtaskStatusError,
            onSubtaskStatusChange: (item, status) => { void handleChangeSubtaskStatus(item, status) },
            focusUserId: auth.data && auth.data.account ? auth.data.account.id : null,
            attachments: attachments.taskNo === selectedTaskNo
              ? attachments
              : { status: 'loading', taskNo: selectedTaskNo, items: [], error: null },
            onRetryAttachments: () => setAttachmentTick(value => value + 1),
          })
        }

        body = h('div', { className: 'epw-body' },
          banner,
          inlineError,
          h('div', { className: 'epw-toolbar' },
            h('div', { className: 'epw-tabs', role: 'tablist', 'aria-label': t('tab.aria') },
              h('button', {
                type: 'button',
                id: 'epw-tab-USER_STORE',
                role: 'tab',
                'aria-selected': tab === 'USER_STORE',
                'aria-controls': 'epw-task-panel',
                className: 'epw-tab',
                onClick: () => switchTab('USER_STORE'),
              }, h('span', null, t('tab.requirements')),
              h('span', { className: 'epw-tab-count' }, String(overview.requirements.length))),
              h('button', {
                type: 'button',
                id: 'epw-tab-BUG',
                role: 'tab',
                'aria-selected': tab === 'BUG',
                'aria-controls': 'epw-task-panel',
                className: 'epw-tab',
                onClick: () => switchTab('BUG'),
              }, h('span', null, t('tab.bugs')),
              h('span', { className: 'epw-tab-count' }, String(overview.bugs.length)))),
            h('div', { className: 'epw-filters' },
              h('span', { className: 'epw-search-box' },
                h('span', { className: 'epw-search-icon', 'aria-hidden': true },
                  h(Glyph, { name: 'search', size: 14 })),
                h('input', {
                  className: 'epw-input epw-search-input',
                  type: 'search',
                  value: query,
                  'aria-label': t('filter.searchAria'),
                  placeholder: t('filter.searchPlaceholder'),
                  onChange: event => setQuery(event.target.value),
                })),
              h('select', {
                className: 'epw-select epw-version-filter',
                value: versionFilter,
                'aria-label': t('filter.versionAria'),
                onChange: event => setVersionFilter(event.target.value),
              },
                h('option', { value: 'all' }, `${t('filter.allVersions')} (${activeItems.length})`),
                versionOptions.map(option => h('option', { key: option.key, value: option.key },
                  `${option.label} (${option.count})`))),
              h('select', {
                className: 'epw-select epw-status-filter',
                value: statusFilter,
                'aria-label': t('filter.statusAria'),
                onChange: event => setStatusFilter(event.target.value),
              },
                h('option', { value: 'all' }, t('filter.allStatuses')),
                activeStatuses.map(code => h('option', { key: code, value: String(code) },
                  statusText(t, tab, code)))),
              h('span', { className: 'epw-filter-count' },
                t('filter.count', { shown: filtered.length, total: activeItems.length })))),
          incomplete,
          h('div', {
            id: 'epw-task-panel',
            className: 'epw-columns',
            role: 'tabpanel',
            'aria-labelledby': tab === 'USER_STORE' ? 'epw-tab-USER_STORE' : 'epw-tab-BUG',
          },
            h('aside', { className: 'epw-list', 'aria-label': t('list.aria') },
              h('div', { className: 'epw-list-scroll' }, listContent)),
            h('section', {
              className: 'epw-detail',
              'aria-busy': subtasks.status === 'loading' ? 'true' : undefined,
            }, detailContent)))
      }

      const dialog = subtaskDialogOpen && selectedItem && selectedItem.type === 'USER_STORE'
        ? h(CreateSubtaskDialog, {
          key: String(selectedItem.id),
          t,
          item: selectedItem,
          accountId: auth.data && auth.data.account ? auth.data.account.id : null,
          options,
          optionsLoading: options.status === 'idle' || options.status === 'loading',
          optionsError: options.status === 'error' ? options.error : null,
          onRetryOptions: () => {
            setOptionsTick(value => value + 1)
            void loadOptions()
          },
          onSubmit: values => { void handleCreateSubtask(values) },
          onClose: () => {
            if (subtaskSavingRef.current) return
            setSubtaskDialogOpen(false)
            setSubtaskSaveError(null)
          },
          onClearError: () => setSubtaskSaveError(null),
          saving: subtaskSaving,
          error: subtaskSaveError,
        })
        : null

      return h(React.Fragment, null,
        h('style', { key: 'epw-style' }, CSS_TEXT),
        h('section', {
          className: 'epw-page',
          'data-dsh-efficiency-workbench': '',
          'aria-labelledby': 'epw-page-title',
        }, header, body),
        dialog)
    }

    // -----------------------------------------------------------------------
    // Styles: only --dsw-alias-* / --dsw-specific-* theme tokens plus theme
    // radius/focus variables; every selector is scoped under .epw-*.
    // -----------------------------------------------------------------------

    const CSS_TEXT = `
.epw-page {
  display: flex; flex-direction: column;
  flex: 1 1 auto; height: 100%; min-height: 0; min-width: 0;
  box-sizing: border-box;
  background: var(--dsw-alias-bg-base);
  color: var(--dsw-alias-label-primary);
  font-size: 14px; line-height: 20px;
}
.epw-page *, .epw-page *::before, .epw-page *::after { box-sizing: border-box; }
.epw-page button, .epw-page input, .epw-page select, .epw-page textarea { font-family: inherit; }
.epw-header {
  flex: none; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
  gap: 8px 16px;
  padding: 14px clamp(16px, 3vw, 32px) 12px;
}
html[data-platform='darwin'] .epw-header { padding-top: calc(14px + var(--dsh-frame-top-clearance, 0px)); }
.epw-heading { display: flex; align-items: center; gap: 10px; min-width: 0; }
.epw-heading-icon {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 32px; height: 32px; border-radius: 9px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-brand-primary);
}
.epw-heading-text { min-width: 0; }
.epw-title { margin: 0; font-size: 20px; line-height: 28px; font-weight: 600; letter-spacing: 0.01em; }
.epw-subtitle {
  margin: 1px 0 0; font-size: 12.5px; line-height: 18px; color: var(--dsw-alias-label-secondary);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.epw-header-actions { flex: none; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
.epw-sync { font-size: 11.5px; line-height: 18px; color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; white-space: nowrap; }

.epw-btn {
  box-sizing: border-box;
  display: inline-flex; align-items: center; justify-content: center; gap: 5px;
  height: 32px; padding: 0 12px;
  border: 0; border-radius: var(--dsw-radius-md, 8px);
  font: inherit; font-size: 13px; line-height: 20px; font-weight: 500;
  color: var(--dsw-alias-label-primary);
  background: transparent;
  cursor: pointer; white-space: nowrap;
  transition: background-color 120ms ease, color 120ms ease, opacity 120ms ease;
}
.epw-btn:disabled { cursor: default; opacity: 0.45; }
.epw-btn-small { height: 28px; padding: 0 9px; font-size: 12px; border-radius: var(--dsw-radius-sm, 6px); }
.epw-btn-outline {
  box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l3);
  background: var(--dsw-alias-bg-layer-1);
}
.epw-btn-primary { background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-label-on-color); }
.epw-btn-ghost { color: var(--dsw-alias-label-secondary); }
@media (hover: hover) {
  .epw-btn-outline:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
  .epw-btn-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover); }
  .epw-btn-ghost:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); color: var(--dsw-alias-label-primary); }
}
.epw-btn:focus-visible, .epw-page button:focus-visible, .epw-input:focus-visible, .epw-select:focus-visible,
.epw-icon-btn:focus-visible, .epw-item:focus-visible, .epw-tab:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));
  outline-offset: 2px;
}
.epw-icon-btn {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  width: 24px; height: 24px; padding: 0; margin: 0;
  border: 0; border-radius: var(--dsw-radius-sm, 6px);
  background: transparent; color: var(--dsw-alias-label-secondary); cursor: pointer;
}
@media (hover: hover) { .epw-icon-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); } }
.epw-icon-btn:disabled { opacity: 0.45; cursor: default; }

.epw-body {
  flex: 1; min-height: 0; min-width: 0;
  display: flex; flex-direction: column; gap: 8px;
  padding: 0 clamp(16px, 3vw, 32px) clamp(14px, 2.4vw, 24px);
  container-type: inline-size;
  container-name: epw-body;
}
.epw-notice {
  flex: none; display: flex; align-items: center; gap: 8px;
  padding: 8px 10px;
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-state-success-secondary);
  color: var(--dsw-alias-label-primary);
  font-size: 12.5px; line-height: 18px;
}
.epw-notice-warn { background: var(--dsw-alias-state-warn-secondary); }
.epw-notice-icon { flex: none; display: inline-flex; color: var(--dsw-alias-state-success-primary); }
.epw-notice-warn .epw-notice-icon { color: var(--dsw-alias-state-warn-primary); }
.epw-notice-text { flex: 1; min-width: 0; overflow-wrap: anywhere; }

.epw-inline-error {
  flex: none; display: flex; align-items: center; gap: 8px;
  padding: 6px 8px 6px 10px;
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-interactive-bg-hover-danger);
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px; line-height: 18px;
}
.epw-inline-error-text { flex: 1; min-width: 0; overflow-wrap: anywhere; }

.epw-toolbar {
  flex: none; display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between;
  gap: 6px 14px;
}
.epw-tabs { display: flex; align-items: flex-end; gap: 18px; border-bottom: 0.5px solid var(--dsw-alias-border-l2); }
.epw-tab {
  position: relative; display: inline-flex; align-items: center; gap: 6px;
  margin: 0; padding: 5px 1px 8px;
  border: 0; border-bottom: 2px solid transparent;
  background: transparent; color: var(--dsw-alias-label-secondary);
  font: inherit; font-size: 13px; line-height: 20px; font-weight: 500;
  cursor: pointer; white-space: nowrap;
}
.epw-tab[aria-selected='true'] { color: var(--dsw-alias-label-primary); border-bottom-color: var(--dsw-alias-brand-primary); }
@media (hover: hover) { .epw-tab:hover { color: var(--dsw-alias-label-primary); } }
.epw-tab-count {
  display: inline-flex; align-items: center; justify-content: center;
  min-width: 20px; height: 18px; padding: 0 6px;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px; line-height: 16px; font-variant-numeric: tabular-nums;
}
.epw-tab[aria-selected='true'] .epw-tab-count { color: var(--dsw-alias-brand-primary); }

.epw-filters { flex: none; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; }
.epw-search-box { position: relative; display: inline-flex; align-items: center; }
.epw-search-icon {
  position: absolute; left: 9px; display: inline-flex; color: var(--dsw-alias-label-tertiary);
  pointer-events: none;
}
.epw-input, .epw-select {
  height: 32px; padding: 0 10px;
  border: 0.5px solid var(--dsw-alias-border-l4);
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 12.5px; line-height: 19px;
  outline: none;
}
.epw-input::placeholder { color: var(--dsw-alias-label-tertiary); }
.epw-input:focus, .epw-select:focus { border-color: var(--dsw-alias-state-business-primary); }
.epw-input:disabled, .epw-select:disabled { opacity: 0.55; cursor: default; }
.epw-search-input { width: min(240px, 34vw); padding-left: 28px; }
.epw-status-filter { max-width: 170px; }
.epw-version-filter { max-width: 230px; }
.epw-filter-count { font-size: 11.5px; line-height: 18px; color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; white-space: nowrap; }
.epw-incomplete { margin: 0; font-size: 11.5px; line-height: 17px; color: var(--dsw-alias-state-warn-primary); }

.epw-columns {
  flex: 1; min-width: 0; min-height: 0;
  display: flex; overflow: hidden;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-xl, 14px);
  background: var(--dsw-alias-bg-layer-1);
}
.epw-list {
  flex: none; width: clamp(270px, 34%, 380px);
  min-width: 0; min-height: 0;
  display: flex; flex-direction: column;
  border-right: 0.5px solid var(--dsw-alias-border-l2);
}
.epw-list-scroll, .epw-detail-scroll, .epw-dialog {
  --dsh-scrollbar-thumb: var(--dsw-alias-scrollbar-bg-l2);
  --dsh-scrollbar-thumb-hover: var(--dsw-alias-scrollbar-hover-l2);
}
.epw-list-scroll { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 8px; }
.epw-item-list { display: flex; flex-direction: column; gap: 2px; }
.epw-item {
  display: flex; align-items: flex-start; gap: 8px;
  width: 100%; margin: 0; padding: 8px 9px;
  border: 0; border-radius: var(--dsw-radius-md, 8px);
  background: transparent; color: inherit;
  font: inherit; text-align: left; cursor: pointer;
  transition: background-color 120ms ease;
}
@media (hover: hover) { .epw-item:hover { background: var(--dsw-alias-interactive-bg-hover); } }
.epw-item[aria-current='true'] {
  background: var(--dsw-alias-interactive-bg-active);
  box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-selected);
}
.epw-item:focus-visible { outline-offset: -2px; }
.epw-item-main { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.epw-item-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
.epw-item-title {
  flex: 1; min-width: 0;
  font-size: 13px; line-height: 19px; font-weight: 500; overflow-wrap: anywhere;
  display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden;
}
.epw-item-meta {
  display: flex; flex-wrap: wrap; align-items: center; gap: 1px 9px;
  font-size: 11.5px; line-height: 17px; color: var(--dsw-alias-label-tertiary);
}
.epw-taskno { font-size: 11.5px; line-height: 17px; color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; white-space: nowrap; }
.epw-type {
  display: inline-flex; align-items: center; height: 20px; padding: 0 7px;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px; line-height: 18px; font-weight: 500;
}
.epw-badge {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  max-width: 160px; height: 20px; padding: 0 7px;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px; line-height: 18px; font-weight: 500;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.epw-badge-active { color: var(--dsw-alias-state-business-primary); background: var(--dsw-alias-state-business-tertiary); }
.epw-badge-success { color: var(--dsw-alias-state-success-primary); background: var(--dsw-alias-state-success-secondary); }
.epw-badge-warn { color: var(--dsw-alias-state-warn-primary); background: var(--dsw-alias-state-warn-secondary); }
.epw-badge-neutral { color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-interactive-bg-hover); }
.epw-count {
  display: inline-flex; align-items: center; justify-content: center;
  min-width: 20px; height: 18px; padding: 0 6px; margin-left: 6px;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-secondary);
  font-size: 11px; line-height: 16px; font-weight: 400; font-variant-numeric: tabular-nums;
  vertical-align: 1px;
}

.epw-detail { flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; }
.epw-detail-scroll { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding: 18px clamp(16px, 2.4vw, 26px) 26px; }
.epw-detail-placeholder { flex: 1; min-height: 0; display: flex; }
.epw-detail-head { display: flex; flex-direction: column; gap: 6px; }
.epw-detail-topline { display: flex; align-items: center; gap: 8px; }
.epw-detail-title { margin: 0; font-size: 18px; line-height: 26px; font-weight: 600; overflow-wrap: anywhere; }
.epw-status-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.epw-status-editor {
  display: flex; flex-direction: column; gap: 8px; margin-top: 4px;
  padding: 10px 12px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-2);
}
.epw-status-field { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.epw-status-field .epw-select { min-width: 150px; }
.epw-status-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.epw-field-label { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.epw-field-hint { font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-tertiary); }
.epw-action-error { margin: 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-error-primary); overflow-wrap: anywhere; }

.epw-facts {
  display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 10px 22px;
  margin: 16px 0 0; padding: 12px 14px;
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-2);
}
.epw-fact { min-width: 0; }
.epw-fact dt { margin: 0; font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-tertiary); }
.epw-fact dd { margin: 1px 0 0; font-size: 12.5px; line-height: 18px; overflow-wrap: anywhere; }
.epw-detail-section { margin-top: 18px; }
.epw-detail-section h3 { display: flex; align-items: center; margin: 0 0 7px; font-size: 13px; line-height: 20px; font-weight: 600; }
.epw-content {
  margin: 0; padding: 10px 12px;
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-2);
  font-size: 12.5px; line-height: 20px;
  white-space: pre-wrap; overflow-wrap: anywhere;
}
.epw-content-empty { color: var(--dsw-alias-label-tertiary); }
.epw-links { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; }
.epw-link { color: var(--dsw-alias-state-business-primary); text-decoration: none; font-size: 12.5px; line-height: 20px; }
.epw-link:hover { text-decoration: underline; }
.epw-content-rich {
  white-space: normal;
  overflow-wrap: anywhere;
}
.epw-content-rich > :first-child { margin-top: 0; }
.epw-content-rich > :last-child { margin-bottom: 0; }
.epw-content-rich p { margin: 0 0 8px; }
.epw-content-rich img {
  display: block; max-width: 100%; height: auto;
  margin: 8px 0; border-radius: var(--dsw-radius-md, 8px); cursor: zoom-in;
}
.epw-content-rich a { color: var(--dsw-alias-state-business-primary); text-decoration: underline; }
.epw-content-rich ul, .epw-content-rich ol { margin: 6px 0; padding-left: 22px; }
.epw-content-rich blockquote {
  margin: 8px 0; padding: 2px 0 2px 10px;
  border-left: 2px solid var(--dsw-alias-border-l3);
  color: var(--dsw-alias-label-secondary);
}
.epw-content-rich pre { margin: 8px 0; padding: 8px 10px; overflow-x: auto; border-radius: var(--dsw-radius-md, 8px); }
.epw-content-rich table { border-collapse: collapse; max-width: 100%; }
.epw-content-rich td, .epw-content-rich th {
  padding: 4px 8px; border: 0.5px solid var(--dsw-alias-border-l3); vertical-align: top;
}
.epw-content-rich hr { border: 0; border-top: 0.5px solid var(--dsw-alias-border-l2); margin: 10px 0; }
.epw-inline-hint {
  margin-left: auto; font-size: 11px; line-height: 16px; font-weight: 400;
  color: var(--dsw-alias-label-tertiary);
}
.epw-image-preview-backdrop {
  position: fixed; inset: 0; z-index: 1100;
  display: flex; align-items: center; justify-content: center;
  padding: 28px 24px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 78%, transparent);
  backdrop-filter: blur(2px);
  -webkit-app-region: no-drag;
}
.epw-image-preview-image {
  display: block; max-width: 100%; max-height: calc(100vh - 96px);
  width: auto; height: auto; object-fit: contain;
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: 0 24px 60px color-mix(in srgb, var(--dsw-alias-label-primary) 35%, transparent);
}
.epw-image-preview-close {
  position: absolute; top: 64px; right: 20px; z-index: 1;
  padding: 6px 14px; border-radius: 999px;
  border: 0.5px solid var(--dsw-alias-border-l3);
  background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary);
  font: inherit; font-size: 12.5px; line-height: 18px; cursor: pointer;
  -webkit-app-region: no-drag;
}
.epw-image-preview-close:hover { background: var(--dsw-alias-interactive-bg-hover); }
.epw-attachments-state {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
  padding: 10px 12px;
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-2);
  font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary);
}
.epw-attachments-error-body { flex: 1; min-width: 140px; display: flex; flex-direction: column; gap: 2px; }
.epw-attachments-error-body strong { font-weight: 500; color: var(--dsw-alias-label-primary); }
.epw-attachments-error-body p { margin: 0; color: var(--dsw-alias-state-error-primary); overflow-wrap: anywhere; }
.epw-attachment-empty { margin: 0; font-size: 12.5px; line-height: 19px; color: var(--dsw-alias-label-tertiary); }
.epw-attachment-list { display: flex; flex-direction: column; gap: 6px; }
.epw-attachment {
  display: flex; align-items: center; gap: 9px;
  padding: 9px 11px;
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-label-primary);
  text-decoration: none;
  font-size: 12.5px; line-height: 19px;
}
.epw-attachment:hover { border-color: var(--dsw-alias-border-l3); background: var(--dsw-alias-interactive-bg-hover); }
.epw-attachment-icon { flex: none; display: inline-flex; color: var(--dsw-alias-state-business-primary); }
.epw-attachment-name { flex: 1; min-width: 0; overflow-wrap: anywhere; }
.epw-attachment-action { flex: none; font-size: 11.5px; color: var(--dsw-alias-state-business-primary); }
.epw-attachment-disabled { opacity: .65; }
.epw-progress-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 12px; }
.epw-progress-text { font-size: 11.5px; line-height: 18px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.epw-progress { height: 6px; overflow: hidden; border-radius: 999px; background: var(--dsw-alias-interactive-bg-hover); }
.epw-progress-bar { display: block; height: 100%; border-radius: 999px; background: var(--dsw-alias-state-business-primary); }

.epw-subtasks-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
.epw-subtasks-head h3 { margin: 0; }
.epw-subtasks-state {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
  padding: 10px 12px;
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-2);
  font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary);
}
.epw-subtasks-error-body { flex: 1; min-width: 140px; display: flex; flex-direction: column; gap: 2px; }
.epw-subtasks-error-body strong { font-weight: 500; color: var(--dsw-alias-label-primary); }
.epw-subtasks-error-body p { margin: 0; color: var(--dsw-alias-state-error-primary); overflow-wrap: anywhere; }
.epw-subtask-empty { margin: 0; font-size: 12.5px; line-height: 19px; color: var(--dsw-alias-label-tertiary); }
.epw-subtask-groups { display: flex; flex-direction: column; gap: 8px; }
.epw-subtask-group {
  overflow: hidden;
  border: 0.5px solid var(--dsw-alias-border-l1);
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-2);
}
.epw-subtask-group-head {
  display: flex; align-items: center; gap: 6px;
  width: 100%; margin: 0; padding: 8px 10px;
  border: 0; background: transparent; color: inherit;
  font: inherit; text-align: left; cursor: pointer;
}
.epw-subtask-group-head:focus-visible { outline-offset: -2px; }
@media (hover: hover) {
  .epw-subtask-group-head:hover { background: var(--dsw-alias-interactive-bg-hover); }
}
.epw-subtask-group-chevron {
  flex: none; display: inline-flex; align-items: center; justify-content: center;
  color: var(--dsw-alias-label-tertiary);
  transition: transform 120ms ease;
  transform: rotate(-90deg);
}
.epw-subtask-group-head[aria-expanded='true'] .epw-subtask-group-chevron { transform: rotate(0deg); }
.epw-subtask-group-main {
  flex: 1; min-width: 0;
  display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 8px;
}
.epw-subtask-group-name {
  font-size: 12.5px; line-height: 19px; font-weight: 600;
  color: var(--dsw-alias-label-primary); overflow-wrap: anywhere;
}
.epw-subtask-group-team { font-size: 11.5px; line-height: 17px; color: var(--dsw-alias-label-tertiary); }
.epw-subtask-group-summary {
  flex: none; margin-left: auto;
  font-size: 11.5px; line-height: 17px; color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums; white-space: nowrap;
}
.epw-subtask-group-body {
  display: flex; flex-direction: column;
  border-top: 0.5px solid var(--dsw-alias-border-l1);
}
.epw-subtask {
  display: flex; flex-direction: column; gap: 3px;
  padding: 8px 11px 9px;
}
.epw-subtask + .epw-subtask { border-top: 0.5px solid var(--dsw-alias-border-l1); }
.epw-subtask-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
.epw-subtask-name { flex: 1; min-width: 0; font-size: 12.5px; line-height: 19px; font-weight: 500; overflow-wrap: anywhere; }
.epw-subtask-status {
  flex: none; height: 26px; max-width: 110px; padding: 0 3px;
  border-radius: 999px; font-size: 11.5px; line-height: 18px;
}
.epw-subtask-meta {
  display: flex; flex-wrap: wrap; align-items: center; gap: 1px 10px;
  font-size: 11.5px; line-height: 17px; color: var(--dsw-alias-label-tertiary);
}

.epw-state {
  flex: 1; min-height: 0;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
  padding: 24px; text-align: center;
}
.epw-state h2 { margin: 0; font-size: 15px; line-height: 22px; font-weight: 600; }
.epw-state p { margin: 0; max-width: 460px; font-size: 12.5px; line-height: 19px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.epw-state .epw-state-detail { font-size: 11.5px; line-height: 17px; color: var(--dsw-alias-label-tertiary); }
.epw-state .epw-btn { margin-top: 4px; }
.epw-empty {
  flex: 1; min-height: 0;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 7px;
  padding: 24px 18px; text-align: center;
}
.epw-empty-glyph {
  display: inline-flex; align-items: center; justify-content: center;
  width: 36px; height: 36px; border-radius: 10px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-label-tertiary);
}
.epw-empty strong { font-size: 13px; line-height: 20px; font-weight: 600; }
.epw-empty p { margin: 0; max-width: 330px; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }

.epw-spinner {
  display: inline-block; flex: none;
  width: 15px; height: 15px;
  border-radius: 50%;
  border: 1.6px solid var(--dsw-alias-border-l3);
  border-top-color: var(--dsw-alias-brand-primary);
  animation: epw-spin 0.8s linear infinite;
}
@keyframes epw-spin { to { transform: rotate(360deg); } }

.epw-login-wrap { flex: 1; min-height: 0; overflow-y: auto; display: flex; align-items: flex-start; justify-content: center; padding: 12px clamp(16px, 3vw, 32px) 28px; }
.epw-login-card {
  width: min(100%, 480px); margin: 18px 0 0;
  padding: 22px 22px 16px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: var(--dsw-radius-xl, 14px);
  background: var(--dsw-alias-bg-layer-1);
}
.epw-login-head { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
.epw-login-icon {
  display: inline-flex; align-items: center; justify-content: center;
  width: 38px; height: 38px; margin-bottom: 2px; border-radius: 11px;
  background: var(--dsw-alias-interactive-bg-hover);
  color: var(--dsw-alias-brand-primary);
}
.epw-login-title { margin: 0; font-size: 18px; line-height: 26px; font-weight: 600; }
.epw-login-desc { margin: 0; font-size: 12.5px; line-height: 19px; color: var(--dsw-alias-label-secondary); }
.epw-login-form { display: flex; flex-direction: column; gap: 12px; margin-top: 16px; }
.epw-field { display: flex; flex-direction: column; gap: 4px; }
.epw-field>.epw-input { width: 100%; }
.epw-field-hint { font-size: 11.5px; line-height: 17px; color: var(--dsw-alias-label-tertiary); }
.epw-check-row { display: flex; align-items: center; gap: 7px; font-size: 12.5px; line-height: 19px; }
.epw-check-row input[type='checkbox'] { width: 15px; height: 15px; margin: 0; accent-color: var(--dsw-alias-brand-primary); }
.epw-check-hint { margin: -6px 0 0; font-size: 11.5px; line-height: 17px; color: var(--dsw-alias-label-tertiary); }
.epw-login-submit { align-self: flex-start; min-width: 96px; }
.epw-form-error { margin: 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-error-primary); overflow-wrap: anywhere; }
.epw-login-foot { margin-top: 16px; padding-top: 11px; border-top: 0.5px solid var(--dsw-alias-border-l1); }
.epw-login-foot p { margin: 0 0 5px; font-size: 11.5px; line-height: 17px; color: var(--dsw-alias-label-tertiary); overflow-wrap: anywhere; }
.epw-callout {
  display: flex; align-items: flex-start; gap: 8px; margin-top: 12px;
  padding: 9px 10px;
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-state-warn-secondary);
  color: var(--dsw-alias-label-primary);
  font-size: 12px; line-height: 18px;
}
.epw-callout>.epw-glyph, .epw-callout>svg { flex: none; margin-top: 1px; color: var(--dsw-alias-state-warn-primary); }
.epw-callout-body { min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.epw-callout-body strong { font-weight: 600; }
.epw-callout-body p { margin: 0; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }

.epw-dialog-backdrop {
  position: fixed; inset: 0; z-index: 1000;
  display: flex; align-items: center; justify-content: center;
  padding: 24px;
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 55%, transparent);
  backdrop-filter: blur(1.5px);
}
.epw-dialog {
  width: min(100%, 520px); max-height: calc(100vh - 48px); overflow-y: auto;
  padding: 16px 18px 16px;
  border-radius: var(--dsw-radius-xl, 14px);
  border: 0.5px solid var(--dsw-alias-border-l3);
  background: var(--dsw-alias-bg-overlay);
  color: var(--dsw-alias-label-primary);
  box-shadow: 0 18px 48px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent);
}
.epw-dialog-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.epw-dialog-title { margin: 0; font-size: 16px; line-height: 24px; font-weight: 600; }
.epw-dialog-subject {
  display: flex; flex-direction: column; gap: 2px;
  margin: 10px 0 0; padding: 8px 10px;
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-bg-layer-2);
  font-size: 12.5px; line-height: 19px; overflow-wrap: anywhere;
}
.epw-dialog-subject strong { font-weight: 500; }
.epw-dialog-form { margin-top: 12px; }
.epw-dialog-loading { display: flex; align-items: center; gap: 8px; margin: 0 0 10px; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.epw-dialog-options-error {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px;
  margin: 0 0 10px; padding: 8px 10px;
  border-radius: var(--dsw-radius-md, 8px);
  background: var(--dsw-alias-interactive-bg-hover-danger);
  color: var(--dsw-alias-state-error-primary);
  font-size: 12px; line-height: 18px;
}
.epw-dialog-options-error>div { flex: 1; min-width: 130px; }
.epw-dialog-options-error strong { display: block; font-weight: 500; }
.epw-dialog-options-error p { margin: 0; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.epw-dialog-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 12px; }
.epw-dialog-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.epw-dialog-field-wide { grid-column: 1 / -1; }
.epw-dialog-field .epw-input, .epw-dialog-field .epw-select { width: 100%; }
.epw-dialog-note { margin: 10px 0 0; font-size: 11.5px; line-height: 17px; color: var(--dsw-alias-label-tertiary); }
.epw-dialog-error { margin: 10px 0 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-error-primary); overflow-wrap: anywhere; }
.epw-dialog-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; margin-top: 14px; }

@media (prefers-reduced-motion: reduce) {
  .epw-page *, .epw-dialog *, .epw-dialog-backdrop * { transition: none !important; }
  .epw-spinner { animation: none; }
}

@container epw-body (max-width: 760px) {
  .epw-columns { flex-direction: column; }
  .epw-list { width: 100%; max-height: 42%; border-right: 0; border-bottom: 0.5px solid var(--dsw-alias-border-l2); }
  .epw-detail { flex: 1 1 0; }
  .epw-filter-count { display: none; }
}
@container epw-body (max-width: 560px) {
  .epw-facts { grid-template-columns: 1fr; }
  .epw-toolbar { align-items: stretch; flex-direction: column; }
  .epw-filters { justify-content: flex-start; }
  .epw-search-input { width: 100%; }
  .epw-search-box { flex: 1 1 160px; }
  .epw-search-box .epw-search-input { width: 100%; }
}
@media (max-width: 560px) {
  .epw-dialog-grid { grid-template-columns: 1fr; }
}
`

    // -----------------------------------------------------------------------
    // Plugin registration
    // -----------------------------------------------------------------------

    /**
     * @param ctx - Client root context with `slots`, `locale` and `layout`.
     */
    function apply(ctx) {
      const t = ctx.locale.bind(NS)
      const getLocale = () => {
        try {
          const snapshot = ctx.locale.getLocale()
          return snapshot && typeof snapshot.active === 'string' ? snapshot.active : ''
        } catch {
          return ''
        }
      }

      ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'dsh-efficiency-workbench: locale')

      const props = () => ({
        t,
        getLocale,
        openConversation: () => { ctx.layout.selectPanel(null) },
      })

      const disposeLauncher = ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: PANEL_ORDER,
        label: () => t('entry.label'),
      }, WorkbenchPanelIcon))

      const disposePage = ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
        inject: props,
      }, WorkbenchPage))

      // Own lifetime: release both registrations ourselves (the injections are
      // also effect-owned), then leave this plugin's panel only when it is the
      // panel actually selected; never reset another plugin's selected page.
      ctx.effect(() => () => {
        disposeLauncher()
        disposePage()
        try {
          if (ctx.layout.panelInfo.getSnapshot().activePanelId === PANEL_ID) {
            ctx.layout.selectPanel(null)
          }
        } catch {
          // The layout may already be tearing down with the whole app.
        }
      }, 'dsh-efficiency-workbench: panel lifetime')
    }

    return {
      inject: ['slots', 'locale', 'layout'],
      apply,
    }
  },
})
