/**
 * Host half of the Efficiency platform workbench.
 *
 * The Client page calls eleven owner-only routes under
 * `/api/dsh-efficiency-workbench`:
 *
 *   GET  state              -> sign-in state, account and saved-record summary
 *   POST login              -> sign in to devops-server and obtain JSESSIONID
 *   POST logout             -> clear the session and local login record
 *   GET  overview           -> my USER_STORE requirements and my BUG items
 *   POST subtasks           -> one requirement's subtasks
 *   POST attachments        -> one task's attachment list
 *   POST subtask-options    -> assignee and team choices for a new subtask
 *   POST create-subtask     -> POST /devops/subTask/add, then read the list back
 *   POST change-status      -> POST /devops/task/changeStatus
 *   POST change-subtask-status -> POST /devops/subTask/modify (id + status)
 *   GET  asset              -> proxy to one logged-in /devops/files/ image or attachment
 *
 * Every route is registered through `ctx.connection.fetch.register` inside
 * `ctx.effect`, so unloading the plugin removes exactly these routes. The only
 * data kept beyond the request is the optional login record in the DSH local
 * credential store; business data stays in memory.
 */
import { ApiError, isRecord } from './lib/devops.js'
import { Workbench } from './lib/workbench.js'

const API_PREFIX = '/api/dsh-efficiency-workbench'

/** Services this Host plugin needs. */
export const inject = ['connection', 'credentials']

/**
 * Register the workbench routes.
 * @param ctx - Host plugin context.
 */
export function apply(ctx) {
  const workbench = new Workbench({ credentials: ctx.credentials, logger: ctx.logger })

  register(ctx, 'state', ['GET'], guarded(ctx, 'state', async () => workbench.state()))
  register(ctx, 'login', ['POST'], guarded(ctx, 'login', async request => (
    workbench.login(await readJsonObject(request))
  )))
  register(ctx, 'logout', ['POST'], guarded(ctx, 'logout', async () => workbench.logout()))
  register(ctx, 'overview', ['GET'], guarded(ctx, 'overview', async () => workbench.overview()))
  register(ctx, 'subtasks', ['POST'], guarded(ctx, 'subtasks', async request => (
    workbench.subtasks(await readJsonObject(request))
  )))
  register(ctx, 'attachments', ['POST'], guarded(ctx, 'attachments', async request => (
    workbench.attachments(await readJsonObject(request))
  )))
  register(ctx, 'subtask-options', ['POST'], guarded(ctx, 'subtask-options', async () => (
    workbench.subtaskOptions()
  )))
  register(ctx, 'create-subtask', ['POST'], guarded(ctx, 'create-subtask', async request => (
    workbench.createSubtask(await readJsonObject(request))
  )))
  register(ctx, 'change-status', ['POST'], guarded(ctx, 'change-status', async request => (
    workbench.changeStatus(await readJsonObject(request))
  )))
  register(ctx, 'change-subtask-status', ['POST'], guarded(ctx, 'change-subtask-status', async request => (
    workbench.changeSubtaskStatus(await readJsonObject(request))
  )))
  register(ctx, 'asset', ['GET'], async request => {
    try {
      const params = new URL(request.url).searchParams
      const rawUrl = params.get('url') || ''
      const download = params.get('download') === '1'
      const asset = await workbench.taskFile(rawUrl, { download })
      const headers = {
        'content-type': asset.contentType,
        'cache-control': download ? 'private, max-age=0, must-revalidate' : 'private, max-age=3600',
        'x-content-type-options': 'nosniff',
      }
      if (download) {
        const name = asset.fileName || 'attachment'
        const fallback = name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')
        headers['content-disposition'] = `attachment; filename="${fallback}"; filename*=UTF-8''${encodeURIComponent(name)}`
      }
      return new Response(asset.data, {
        status: 200,
        headers,
      })
    } catch (error) {
      if (error instanceof ApiError) return failure(error.status, error.code, error.message)
      const detail = error instanceof Error ? (error.stack || error.message) : String(error)
      ctx.logger?.warn?.(`dsh-efficiency-workbench: asset failed: ${detail}`)
      return failure(500, 'internal', '')
    }
  })
}

/**
 * Register one fetch route, cleaning it up with the plugin lifetime.
 * @param ctx - Host context.
 * @param suffix - Route suffix after API_PREFIX.
 * @param methods - Accepted HTTP methods.
 * @param handler - Fetch-compatible handler.
 */
function register(ctx, suffix, methods, handler) {
  ctx.effect(() => ctx.connection.fetch.register({
    path: `${API_PREFIX}/${suffix}`,
    methods,
    requestBody: 'buffered',
    fetch: handler,
  }), `dsh-efficiency-workbench: ${suffix} route`)
}

/**
 * Turn thrown errors into the `{ ok: false, error, message }` envelope.
 * Unexpected failures are logged without exposing their stack to the page.
 */
function guarded(ctx, label, handler) {
  return async request => {
    try {
      const payload = await handler(request)
      return json(200, { ok: true, ...payload })
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.status >= 500 || error.code === 'login-required' || error.code === 'upstream') {
          ctx.logger?.warn?.(`dsh-efficiency-workbench: ${label}: ${error.code}: ${error.message}`)
        }
        return failure(error.status, error.code, error.message)
      }
      const detail = error instanceof Error ? (error.stack || error.message) : String(error)
      ctx.logger?.warn?.(`dsh-efficiency-workbench: ${label} failed: ${detail}`)
      return failure(500, 'internal', '')
    }
  }
}

/**
 * Read a JSON object request body.
 * @param request - Incoming fetch Request.
 * @returns The parsed plain object.
 */
async function readJsonObject(request) {
  let value
  try {
    value = await request.json()
  } catch {
    throw new ApiError(400, 'bad-request', '请求体不是合法的 JSON。')
  }
  if (!isRecord(value)) {
    throw new ApiError(400, 'bad-request', '请求体必须是 JSON 对象。')
  }
  return value
}

/**
 * Make a no-store JSON response.
 * @param status - HTTP status.
 * @param payload - JSON body.
 * @returns The Response.
 */
function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

/**
 * Make a no-store JSON error response.
 * @param status - HTTP status.
 * @param code - Stable error code.
 * @param message - Supplementary detail.
 * @returns The Response.
 */
function failure(status, code, message) {
  return json(status, { ok: false, error: code, message: message || '' })
}
