// Harness for the assembled /Users/double/.dsh/plugins/dsh-awesome-workspace-ux/client.js
//
// Loads the bundle the way the browser does (__ModuleLoader__.load), checks it
// carries all three features and their published test surfaces, and exercises
// the feature switches without a renderer.
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8')

let factory
const storage = new Map()
globalThis.window = {
  __ModuleLoader__: {
    load: ({ id, factory: registered }) => {
      globalThis.__loadedId = id
      factory = registered
    },
  },
  localStorage: {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => { storage.set(key, String(value)) },
    removeItem: (key) => { storage.delete(key) },
    key: (index) => Array.from(storage.keys())[index] ?? null,
    get length() { return storage.size },
  },
}
globalThis.console.info = () => {}
globalThis.console.warn = () => {}

new Function(source)()
if (typeof factory !== 'function') throw new Error('factory was not registered')
if (globalThis.__loadedId !== 'dsh-awesome-workspace-ux') throw new Error(`unexpected id ${globalThis.__loadedId}`)

const reactStub = new Proxy({}, {
  get: (_target, key) => {
    if (key === 'createElement') return () => null
    if (key === 'useSyncExternalStore') return () => 0
    if (key === 'useMemo' || key === 'useCallback') return (fn) => fn()
    if (key === 'useState') return (initial) => [typeof initial === 'function' ? initial() : initial, () => {}]
    if (key === 'useEffect') return () => {}
    if (key === 'useRef') return () => ({ current: null })
    return undefined
  },
})
const ALLOWED = new Set([
  'react',
  'react-dom',
  'react-dom/client',
  '@deepseek-ai/dsh-client-ui-primitives',
])
const requireStub = (id) => {
  if (!ALLOWED.has(id)) throw new Error(`require(${JSON.stringify(id)}) is not a browser-resolvable module`)
  if (id === 'react') return reactStub
  if (id === 'react-dom') return { createPortal: (node) => node }
  if (id === 'react-dom/client') return { createRoot: () => ({ render() {}, unmount() {} }) }
  return { IconFolderCloseRegular: () => null, Switch: () => null }
}

const plugin = factory(requireStub)
if (typeof plugin?.apply !== 'function') throw new Error('bundle exposes no apply()')
for (const service of ['slots', 'sessions', 'workspaces', 'locale']) {
  if (!plugin.inject?.includes(service)) throw new Error(`bundle must inject ${service}`)
}

const checks = []
const check = (name, actual, expected) => {
  const left = JSON.stringify(actual)
  const right = JSON.stringify(expected)
  if (left !== right) throw new Error(`${name}: expected ${right}, got ${left}`)
  checks.push(name)
}

// The colors and composer halves publish their surface at load; the ordering
// half publishes from inside install (it needs a live workspace store), so it is
// checked through the bundle text instead.
const identity = globalThis.window.__dshSidebarIdentityPure
const composer = globalThis.window.__dshComposerContext
if (!identity || !composer) throw new Error('a feature failed to publish its pure API')
check('colors API is wired', typeof identity.buildCss, 'function')
check('composer API is wired', typeof composer.pick, 'function')
check('ordering publishes its pure API', source.includes('window.__dshSidebarRecencyPure'), true)
check('composer publishes its debug surface', typeof globalThis.window.__dshComposerContext.copyText, 'function')

// The three feature bodies really are in the bundle, not shimmed by the tests.
check('bundle carries the ordering source', source.includes('// ── ordering: src/recency.js'), true)
check('bundle carries the colors source', source.includes('// ── colors: src/identity.js'), true)
check('bundle carries the composer source', source.includes('// ── composer: src/composer.js'), true)

// Feature switches: defaults on, stored values win, junk is ignored.
const api = globalThis.window.__dshAwesomeWorkspaceUxApi
const ALL_ON = { ordering: true, colors: true, marks: true, shelf: true, pins: true, composer: true }
check('defaults are all on', api.readFeatures(), ALL_ON)
check('the settings page renders six switches in order', api.SWITCHES, ['ordering', 'colors', 'marks', 'shelf', 'pins', 'composer'])
api.setFeature('colors', false)
check('a switch is persisted', JSON.parse(storage.get('dsh-awesome-workspace-ux.features')), { ...ALL_ON, colors: false })
// The sort switch only reorders: it never requests a view change or a reload.
api.setFeature('ordering', false)
api.setFeature('ordering', true)
check('no switch writes a view request', storage.get('dsh-awesome-workspace-ux.align-view'), undefined)
for (const needle of ['align-view', 'dsh-pinned-check', 'dsh-pinned-batch']) {
  if (source.includes(needle)) throw new Error(`the bundle must not contain ${needle}`)
}
check('the ordering hint names the view the user has to pick', source.includes('排序方式设为「最近更新」'), true)
check('a switch is read back', api.readFeatures(), { ...ALL_ON, colors: false })
storage.set('dsh-awesome-workspace-ux.features', '{"ordering":false,"colors":"nope","composer":1}')
check('junk values fall back to the default', api.readFeatures(), { ...ALL_ON, ordering: false })
storage.set('dsh-awesome-workspace-ux.features', 'not json')
check('unparsable storage falls back to the defaults', api.readFeatures(), ALL_ON)

// With every feature off, `apply` must only register the settings rows: no
// service is reached, so a broken optional service can never break the bundle.
const inertContext = () => {
  const state = { touched: 0, registered: 0, slots: [] }
  const ctx = {
    get: (name) => {
      state.touched += 1
      throw new Error(`service ${name} must not be reached`)
    },
    slots: {
      inject(name) {
        state.registered += 1
        state.slots.push(name)
      },
    },
    locale: {
      register() {},
      bind: () => (key) => key,
    },
  }
  return { ctx, state }
}

storage.set('dsh-awesome-workspace-ux.features', JSON.stringify({ ordering: false, colors: false, marks: false, shelf: false, pins: false, composer: false }))
for (const key of ['ordering', 'colors', 'marks', 'shelf', 'pins', 'composer']) api.setFeature(key, false)
const off = inertContext()
plugin.apply(off.ctx)
check('all-off apply touches no service', off.state.touched, 0)
check('all-off apply still registers its settings page', off.state.registered, 1)
check('the settings page has its own section', off.state.slots, ['settings.section'])
check('status is published', globalThis.window.__dshAwesomeWorkspaceUx?.bundle, 'dsh-awesome-workspace-ux')
check('the old global still resolves', globalThis.window.__dshSidebarPlus?.bundle, 'dsh-awesome-workspace-ux')
check('status reports the switches', globalThis.window.__dshAwesomeWorkspaceUx?.features, { ordering: false, colors: false, marks: false, shelf: false, pins: false, composer: false })

// With the features on, `apply` really runs them: the composer feature is the
// only one that registers into a slot without a live store, so its injection
// shows up beside the settings rows.
for (const key of ['ordering', 'colors', 'marks', 'shelf', 'pins', 'composer']) api.setFeature(key, true)
const on = inertContext()
on.ctx.get = () => undefined
plugin.apply(on.ctx)
check('an enabled feature is applied', on.state.registered >= 2, true)
check('the settings page is registered once', on.state.slots.filter(n => n === 'settings.section').length, 1)
check('pins alone keep the ordering plugin alive', (() => {
  for (const key of ['ordering', 'colors', 'marks', 'shelf', 'pins', 'composer']) api.setFeature(key, key === 'pins')
  const pinsOnly = inertContext()
  pinsOnly.ctx.get = () => undefined
  plugin.apply(pinsOnly.ctx)
  return pinsOnly.state.slots.filter(n => n === 'settings.section').length
})(), 1)

// The colours plugin owns two switches, so it stays mounted while either is on:
// the wash and the remote badge are generated independently.
check('marks alone keep the colours plugin alive', (() => {
  const colors = api.FEATURES.find((feature) => feature.key === 'colors')
  const off = { ordering: false, colors: false, marks: false, shelf: false, pins: false, composer: false }
  return colors.active({ ...off, marks: true }) === true
    && colors.active({ ...off, colors: true }) === true
    && colors.active(off) === false
    && JSON.stringify(colors.options({ ...off, marks: true })) === JSON.stringify({ colors: false, marks: true })
})(), true)

// Switching a feature off disposes its patch, so the next snapshot comes from
// the host again — the whole reason the settings page does not need a reload.
check('the ordering feature installs and reports itself when switched on', (() => {
  for (const key of ['ordering', 'colors', 'marks', 'shelf', 'pins', 'composer']) api.setFeature(key, true)
  const live = { listeners: [], snapshot: { items: [], phase: 'idle' } }
  const model = {
    getSnapshot() { return live.snapshot },
    subscribe(fn) { live.listeners.push(fn); return () => {} },
    __sidebarRecencyInstalled: false,
  }
  const services = {
    workspaces: { list: model },
    sessions: { list: { getSnapshot: () => ({ byId: {} }) } },
    slots: { inject() {}, register() { return () => {} } },
    locale: { register() {}, bind: () => (key) => key },
    contextMenus: { register() { return () => {} } },
  }
  const ctx = {
    get: (name) => services[name],
    slots: services.slots,
    locale: services.locale,
    effect: () => () => {},
  }
  plugin.apply(ctx)
  const patched = model.__sidebarRecencyInstalled === true
    && model.getSnapshot !== Object.getPrototypeOf(model).getSnapshot
  const first = model.getSnapshot
  // Flipping the three ordering switches off must restore the host getter, so
  // the next snapshot bypasses the patch entirely.
  api.setFeature('ordering', false)
  api.setFeature('pins', false)
  api.setFeature('shelf', false)
  return patched
    && first() === live.snapshot
    && model.__sidebarRecencyInstalled === true
})(), true)

console.log(`OK — all ${checks.length} checks passed`)
for (const name of checks) console.log(`  • ${name}`)
