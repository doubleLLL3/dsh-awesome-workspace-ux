// Harness for /Users/double/.dsh/plugins/dsh-composer-context/client.js
// Loads the client half the way the browser does (__ModuleLoader__.load) and
// checks the pure chip-selection logic. React and a live Cordis context are not
// involved: `apply()` is never called here.
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../src/composer.js', import.meta.url), 'utf8')

let factory
globalThis.window = {
  __ModuleLoader__: {
    load: ({ id, factory: registered }) => {
      globalThis.__loadedId = id
      factory = registered
    },
  },
}
globalThis.console.info = () => {}

new Function(source)()
if (typeof factory !== 'function') throw new Error('factory was not registered')
if (globalThis.__loadedId !== 'dsh-composer-context') throw new Error(`unexpected id ${globalThis.__loadedId}`)

// The client half may only reach for modules the browser module table resolves.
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
const ALLOWED = new Set(['react', '@deepseek-ai/dsh-client-ui-primitives'])
const requireStub = (id) => {
  if (ALLOWED.has(id)) return id === 'react' ? reactStub : { IconFolderCloseRegular: () => null }
  throw new Error(`require(${JSON.stringify(id)}) is not a browser-resolvable module`)
}
const plugin = factory(requireStub)
if (typeof plugin?.apply !== 'function') throw new Error('client half exposes no apply()')
if (!Array.isArray(plugin.inject) || !plugin.inject.includes('slots')) throw new Error('inject misses slots')

const api = globalThis.window.__dshComposerContext
if (typeof api?.pick !== 'function') throw new Error('pick() was not exposed')
if (typeof api?.baseName !== 'function') throw new Error('baseName() was not exposed')
if (api.presetLabel !== undefined) throw new Error('the mode chip should be gone')

const checks = []
const check = (name, actual, expected) => {
  const left = JSON.stringify(actual)
  const right = JSON.stringify(expected)
  if (left !== right) throw new Error(`${name}: expected ${right}, got ${left}`)
  checks.push(name)
}

const workspace = {
  workspaceId: 'ws-a',
  path: '/Users/double/Documents/deepseek-harness/default-workspace',
  title: 'default-workspace',
  sessionIds: ['s1', 's2'],
  updatedAt: '2026-12-02T05:00:00.000Z',
}
const workspaces = { items: [workspace] }

// 1. A started session shows its workspace name.
const started = {
  byId: { s1: { id: 's1', cwd: workspace.path, blank: false, updatedAt: 1, projectionValues: { agentPreset: 'ptc' } } },
  projectionsBySession: {},
}
check('started session resolves', api.pick(started, workspaces, 's1'), {
  title: 'default-workspace',
  path: workspace.path,
})

// 2. A blank session renders nothing — the New Session row owns that case.
check('blank session is skipped', api.pick(
  { byId: { s1: { id: 's1', cwd: workspace.path, blank: true, updatedAt: 1 } }, projectionsBySession: {} },
  workspaces,
  's1',
), null)

// 3. Unknown session / empty id renders nothing.
check('unknown session is skipped', api.pick(started, workspaces, 'nope'), null)
check('empty id is skipped', api.pick(started, workspaces, ''), null)
check('missing snapshots are skipped', api.pick(undefined, undefined, 's1'), null)

// 4. With no workspace claiming the session, the cwd basename stands in.
check('cwd basename fallback', api.pick(
  { byId: { s1: { id: 's1', cwd: '/tmp/loose-dir/', blank: false, updatedAt: 1 } }, projectionsBySession: {} },
  { items: [] },
  's1',
), { title: 'loose-dir', path: '/tmp/loose-dir/' })

// 5. The workspace record wins over the raw cwd for the label.
check('workspace title wins', api.pick(
  { byId: { s1: { id: 's1', cwd: workspace.path, blank: false, updatedAt: 1 } }, projectionsBySession: {} },
  { items: [{ ...workspace, title: '我的工作区', path: '/Users/double/Documents/deepseek-harness/default-workspace/' }] },
  's1',
), { title: '我的工作区', path: '/Users/double/Documents/deepseek-harness/default-workspace/' })

// 6. A blank title falls back to the path segment.
check('empty workspace title falls back', api.pick(
  { byId: { s1: { id: 's1', cwd: workspace.path, blank: false, updatedAt: 1 } }, projectionsBySession: {} },
  { items: [{ ...workspace, title: '   ' }] },
  's1',
)?.title, 'default-workspace')

// 7. No directory and no workspace: nothing to draw.
check('no workspace and no cwd', api.pick(
  { byId: { s1: { id: 's1', blank: false, updatedAt: 1 } }, projectionsBySession: {} },
  { items: [] },
  's1',
), null)

// 8. Paths: both separators, trailing slashes, root.
check('posix path', api.baseName('/a/b/c'), 'c')
check('trailing slash', api.baseName('/a/b/c/'), 'c')
check('windows path', api.baseName('C:\\work\\proj'), 'proj')
check('root path', api.baseName('/'), '/')
check('non-string path', api.baseName(undefined), '')
check('empty path', api.baseName(''), '')

// 9. Clicking the chip copies the workspace path; a denied async clipboard
//    falls back to the selection trick instead of failing silently.
const setNavigator = (value) => Object.defineProperty(globalThis, 'navigator', { value, configurable: true, writable: true })
const setDocument = (value) => Object.defineProperty(globalThis, 'document', { value, configurable: true, writable: true })

setNavigator({ clipboard: { writeText: (text) => { globalThis.__copied = text; return Promise.resolve() } } })
check('copyText reports success', await api.copyText('/Users/double/proj'), true)
check('copyText hands over the exact path', globalThis.__copied, '/Users/double/proj')
check('an empty path is never copied', await api.copyText(''), false)

setNavigator({ clipboard: { writeText: () => Promise.reject(new Error('denied')) } })
setDocument({
  createElement: () => ({ style: {}, setAttribute: () => {}, select: () => {}, remove: () => {} }),
  body: { appendChild: () => {} },
  execCommand: () => true,
})
check('a denied clipboard falls back to execCommand', await api.copyText('/p'), true)

setNavigator({})
setDocument({
  createElement: () => ({ style: {}, setAttribute: () => {}, select: () => {}, remove: () => {} }),
  body: { appendChild: () => {} },
})
check('no clipboard and no execCommand is a quiet failure', await api.copyText('/p'), false)

console.log(`OK — all ${checks.length} checks passed`)
for (const name of checks) console.log(`  • ${name}`)
