import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, readdir, lstat } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { NS, PANEL_ID, PACKAGE_NAME, clientHarness } from './helpers.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = rel => readFile(path.join(root, rel), 'utf8')

test('package manifest, patch and display metadata are complete', async () => {
  const pkg = JSON.parse(await read('package.json'))
  assert.equal(pkg.name, PACKAGE_NAME)
  assert.equal(pkg.private, true)
  assert.equal(pkg.type, 'module')
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/)
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg.engines.dsh, '^0.4.0-rc.1')
  assert.equal(pkg.dsh.client.platform, 'web')
  assert.equal(pkg.dsh.client.immediately, true)
  assert.deepEqual(pkg.dsh.client.inject, [
    '@deepseek-ai/dsh-client-ui-sidebar',
    '@deepseek-ai/dsh-client-ui-layout',
  ])
  assert.equal(pkg.exports['.'], './index.js')
  assert.equal(pkg.exports['./client'], './client.js')
  assert.equal(pkg.exports['./locale/*.json'], './locale/*.json')
  assert.equal(pkg.exports['./icon'], './icon.svg')
  for (const required of ['index.js', 'client.js', 'cordis.patch.yml', 'locale/zh.json', 'locale/en.json', 'icon.svg', 'README.md', 'LICENSE']) {
    const covered = required.startsWith('locale/')
      ? pkg.files.includes('locale/*.json')
      : pkg.files.includes(required)
    assert.ok(covered, `files should cover ${required}`)
    await lstat(path.join(root, required))
  }
  assert.ok(pkg.files.includes('lib'))
  for (const entry of ['index.js', 'client.js', 'lib/devops.js', 'lib/workbench.js']) {
    await lstat(path.join(root, entry))
  }
})

test('the bundle patch contains only one plain insert operation', async () => {
  const text = await read('cordis.patch.yml')
  const patch = JSON.parse(text) // JSON is valid YAML for the loader
  assert.ok(Array.isArray(patch))
  assert.equal(patch.length, 1)
  assert.deepEqual(Object.keys(patch[0]), ['insert'])
  assert.equal(patch[0].insert.length, 1)
  const row = patch[0].insert[0]
  assert.ok(row.id.startsWith(`${PACKAGE_NAME}:`))
  assert.equal(row.name, PACKAGE_NAME)
  assert.deepEqual(row.config, {})
})

test('locale metadata and icon are present and valid', async () => {
  for (const locale of ['zh', 'en']) {
    const meta = JSON.parse(await read(`locale/${locale}.json`)).meta
    assert.equal(typeof meta.title, 'string')
    assert.equal(typeof meta.description, 'string')
    assert.ok(meta.title.length > 0 && meta.description.length > 0)
    assert.equal(meta.detail, undefined)
  }
  const zh = JSON.parse(await read('locale/zh.json')).meta
  assert.equal(zh.title, '效能平台工作台')
  const icon = await read('icon.svg')
  assert.match(icon, /^<svg\b/)
  assert.match(icon, /width="36"/)
  assert.match(icon, /height="36"/)
  assert.match(icon, /viewBox="0 0 36 36"/)
  assert.ok(Buffer.byteLength(icon) <= 256 * 1024)
  assert.doesNotMatch(icon, /<script|<foreignObject|<text\b|<style\b|<image\b/i)
  assert.doesNotMatch(icon, /\son[a-z]+\s*=/i)
})

test('the package contains no symlinks', async () => {
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      assert.equal(entry.isSymbolicLink(), false, `symlink found: ${full}`)
      const info = await lstat(full)
      assert.equal(info.isSymbolicLink(), false)
      if (entry.isDirectory()) await walk(full)
    }
  }
  await walk(root)
})

async function loadClient() {
  const source = await read('client.js')
  let loaded
  const window = { __ModuleLoader__: { load(entry) { loaded = entry } } }
  new Function('window', source)(window)
  assert.ok(loaded, 'client should call window.__ModuleLoader__.load')
  assert.equal(loaded.id, PACKAGE_NAME)
  const fakeReact = {
    createElement(type, props, ...children) { return { type, props, children } },
    useEffect() {},
    useMemo(fn) { return fn() },
    useRef(value) { return { current: value } },
    useState(value) { return [typeof value === 'function' ? value() : value, () => {}] },
  }
  const product = loaded.factory(name => {
    assert.equal(name, 'react')
    return fakeReact
  })
  return product
}

test('client registers one sidebar entry and its matching main page', async () => {
  const product = await loadClient()
  assert.deepEqual(product.inject, ['slots', 'locale', 'layout'])
  assert.equal(typeof product.apply, 'function')

  const { ctx, state } = clientHarness()
  product.apply(ctx)

  assert.equal(state.namespace, NS)
  assert.ok(state.dicts.zh && state.dicts.en)
  assert.deepEqual(Object.keys(state.dicts.zh).sort(), Object.keys(state.dicts.en).sort())
  assert.equal(state.dicts.zh['entry.label'], '效能平台工作台')
  assert.equal(state.dicts.en['entry.label'], 'Efficiency platform workbench')

  const registrations = state.registrations.filter(entry => entry.options)
  assert.equal(registrations.length, 2)
  const sidebar = registrations.find(entry => entry.options.name === 'sidebar.panellist')
  const main = registrations.find(entry => entry.options.name === 'main')
  assert.ok(sidebar && main)
  assert.equal(sidebar.options.id, PANEL_ID)
  assert.equal(main.options.key, PANEL_ID)
  assert.equal(main.options.locale, NS)
  assert.equal(typeof sidebar.component, 'function')
  assert.equal(typeof main.component, 'function')
  assert.equal(typeof sidebar.options.label, 'function')
  assert.equal(sidebar.options.label(), '效能平台工作台')
  state.active = 'en'
  assert.equal(sidebar.options.label(), 'Efficiency platform workbench')
  state.active = 'zh'

  assert.equal(typeof main.options.inject, 'function')
  const props = main.options.inject()
  assert.equal(typeof props.t, 'function')
  assert.equal(typeof props.getLocale, 'function')
  assert.equal(props.t('tab.requirements'), '我的需求')
  assert.equal(props.getLocale(), 'zh')
  props.openConversation()
  assert.deepEqual(state.selections, [null])
  assert.equal(state.activePanelId, null)
})

test('client disposal removes its slots and only leaves its own selected panel', async () => {
  const product = await loadClient()

  async function dispose(state) {
    for (const effect of state.effects) {
      if (typeof effect === 'function') await effect()
    }
  }

  // Selected panel is ours: disposal returns to the conversation.
  const first = clientHarness()
  product.apply(first.ctx)
  first.state.activePanelId = PANEL_ID
  await dispose(first.state)
  assert.deepEqual(first.state.selections, [null])

  // Selected panel belongs to somebody else: disposal must not reset it.
  const second = clientHarness()
  product.apply(second.ctx)
  second.state.activePanelId = 'plugins'
  await dispose(second.state)
  assert.deepEqual(second.state.selections, [])
  assert.equal(second.state.activePanelId, 'plugins')
})
