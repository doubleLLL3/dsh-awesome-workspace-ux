// Harness for client.js, the bundle assembled by build.mjs
// Loads the client half the way the browser does (__ModuleLoader__.load) and
// exercises the pure stylesheet builder. No renderer, DOM or network involved.
import { readFileSync } from 'node:fs'

const source = readFileSync(new URL('../src/identity.js', import.meta.url), 'utf8')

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
if (globalThis.__loadedId !== 'dsh-sidebar-identity') throw new Error(`unexpected id ${globalThis.__loadedId}`)

const requireStub = (id) => { throw new Error(`require(${JSON.stringify(id)}) is not a browser-resolvable module`) }
const plugin = factory(requireStub)
if (typeof plugin?.apply !== 'function') throw new Error('client half exposes no apply()')
if (plugin.inject?.[0] !== 'workspaces') throw new Error('client half must inject workspaces')

const api = globalThis.window.__dshSidebarIdentityPure
for (const name of ['pathKey', 'mirrorForCwd', 'remoteSegment', 'hashOf', 'assignColors', 'opaqueTint', 'buildCss']) {
  if (typeof api?.[name] !== 'function') throw new Error(`${name}() was not exposed`)
}

const checks = []
const check = (name, actual, expected) => {
  const left = JSON.stringify(actual)
  const right = JSON.stringify(expected)
  if (left !== right) throw new Error(`${name}: expected ${right}, got ${left}`)
  checks.push(name)
}
const includes = (name, haystack, needle) => {
  if (!String(haystack).includes(needle)) throw new Error(`${name}: missing ${JSON.stringify(needle)}`)
  checks.push(name)
}
const excludes = (name, haystack, needle) => {
  if (String(haystack).includes(needle)) throw new Error(`${name}: unexpected ${JSON.stringify(needle)}`)
  checks.push(name)
}

const PALETTE = api.palette
const mirror = { dir: '/home/dev/.dsh/remote-workspaces/devbox-22', host: 'devbox', port: 22, username: 'double', remotePath: '/home/double/proj' }

// ── pathKey ──────────────────────────────────────────────────────────────────
check('posix key drops the trailing slash', api.pathKey('/a/b/'), { windows: false, key: '/a/b' })
check('posix key keeps case', api.pathKey('/A/B'), { windows: false, key: '/A/B' })
check('posix root survives trimming', api.pathKey('/'), { windows: false, key: '/' })
check('windows key folds case and separators', api.pathKey('C:\\Work\\Proj\\'), { windows: true, key: 'c:/work/proj' })
check('empty value', api.pathKey(''), { windows: false, key: '' })

// ── mirrorForCwd ─────────────────────────────────────────────────────────────
check('cwd inside the mirror matches', api.mirrorForCwd('/home/dev/.dsh/remote-workspaces/devbox-22/proj', [mirror]), mirror)
check('the mirror root itself matches', api.mirrorForCwd('/home/dev/.dsh/remote-workspaces/devbox-22/', [mirror]), mirror)
check('a sibling prefix does not match', api.mirrorForCwd('/home/dev/.dsh/remote-workspaces/devbox-22b/proj', [mirror]), null)
check('a local path does not match', api.mirrorForCwd('/home/dev/Documents/proj', [mirror]), null)
check('deepest mirror wins', api.mirrorForCwd('/m/inner/x', [
  { dir: '/m', host: 'a', port: 22 },
  { dir: '/m/inner', host: 'b', port: 2222 },
])?.host, 'b')

// ── remoteSegment: the path-only fallback when /dsh-remote/bindings fails ────
check('segment from a posix mirror path', api.remoteSegment('/home/dev/.dsh/remote-workspaces/devbox-22/proj'), 'devbox-22')
check('segment from a windows mirror path', api.remoteSegment('C:\\Users\\d\\.dsh\\remote-workspaces\\box-2222\\proj'), 'box-2222')
check('no segment for a local path', api.remoteSegment('/home/dev/Documents/proj'), '')
check('no segment for an empty path', api.remoteSegment(''), '')
check('no segment when remote-workspaces is only a file name', api.remoteSegment('/a/remote-workspaces.md'), '')

// ── assignColors: neighbours differ, everything else may repeat ──────────────
const ws = (id) => ({ workspaceId: id, path: `/w/${id}`, sessionIds: [] })
const six = ['a', 'b', 'c', 'd', 'e', 'f'].map(ws)
const painted = api.assignColors(six, PALETTE)
const neighboursDiffer = (list, palette, colors) => list.every((item, index) => index === 0 || colors.get(list[index - 1].workspaceId) !== colors.get(item.workspaceId))
check('every workspace gets a colour', painted.size, 6)
check('no two neighbours share a colour', neighboursDiffer(six, PALETTE, painted), true)
check('assignment is stable across calls', Array.from(api.assignColors(six, PALETTE).entries()), Array.from(painted.entries()))
check('duplicate ids collapse', api.assignColors([ws('a'), ws('a')], PALETTE).size, 1)
check('empty input', api.assignColors([], PALETTE).size, 0)
const twenty = Array.from({ length: 20 }, (_, index) => ws(`w${index}`))
check('more workspaces than slots still assigns every one', api.assignColors(twenty, PALETTE).size, 20)
check('twenty groups never repeat next to each other', neighboursDiffer(twenty, PALETTE, api.assignColors(twenty, PALETTE)), true)
check('two slots still alternate', (() => {
  const list = ['x', 'y', 'z'].map(ws)
  const colors = api.assignColors(list, ['#111111', '#222222'])
  return neighboursDiffer(list, ['#111111', '#222222'], colors)
})(), true)
check('the first group takes its hash slot unchanged', (() => {
  const list = ['solo'].map(ws)
  const colors = api.assignColors(list, PALETTE)
  return colors.get('solo') === PALETTE[api.hashOf('solo') % PALETTE.length]
})(), true)
check('every colour comes from the palette', Array.from(painted.values()).every(color => PALETTE.includes(color)), true)

// ── opaqueTint: nesting needs an opaque fill ─────────────────────────────────
check('blend onto white', api.opaqueTint('#000000', [255, 255, 255], 0.12), 'rgb(224, 224, 224)')
check('blend onto the dark theme base', api.opaqueTint('#ffffff', [20, 22, 26], 0.12), 'rgb(48, 50, 53)')
check('zero alpha is the base', api.opaqueTint('#4a7fd4', [10, 20, 30], 0), 'rgb(10, 20, 30)')
check('full alpha is the palette colour', api.opaqueTint('#4a7fd4', [10, 20, 30], 1), 'rgb(74, 127, 212)')
check('no base, no opaque colour', api.opaqueTint('#4a7fd4', undefined, 0.12), '')
check('garbage colour, no opaque colour', api.opaqueTint('nope', [1, 2, 3], 0.12), '')

// ── buildCss: whole-group wash, remote badge, no per-row fills ──────────────
const local = { workspaceId: 'ws-a', path: '/home/dev/Documents/deepseek-harness/default-workspace', sessionIds: ['s1', 's2'] }
const remote = { workspaceId: 'ws-r', path: '/home/dev/.dsh/remote-workspaces/devbox-22/proj', sessionIds: ['s3'] }
const built = api.buildCss({
  workspaces: [local, remote],
  mirrors: [mirror],
  base: [255, 255, 255],
})

const groupLine = (html, id) => html.split('\n').find(line => line.includes(`workspace:${id}`) && line.includes('clip-path'))
check('local group is washed as the row parent', groupLine(built.css, 'ws-a').startsWith(':where(div:has(> [data-row-key="workspace:ws-a"]))'), true)
check('local group is also washed as the row grandparent', groupLine(built.css, 'ws-a').includes(':where(div[class*="groupSection"]:has(> * > [data-row-key="workspace:ws-a"]))'), true)
check('local group fill is opaque', /background-color:rgb\(\d+, \d+, \d+\)/.test(groupLine(built.css, 'ws-a')), true)
check('a wash carries a coloured left edge', groupLine(built.css, 'ws-a').includes('box-shadow:inset 2px 0 0 0 rgb('), true)
check('neighbouring groups are separated by a vertical inset', groupLine(built.css, 'ws-a').includes('inset(3px 0 3px '), true)
check('a depth-0 wash keeps the full sidebar width', groupLine(built.css, 'ws-a').includes('3px var(--dsh-workspace-indent, 0px) round'), true)
check('rows are clipped to the wash so hover cannot spill', groupLine(built.css, 'ws-a').includes('clip-path:inset('), true)
check('group wash is rounded more square than the app frame', groupLine(built.css, 'ws-a').includes('round var(--dsh-workspace-wash-radius, 10px))'), true)
check('containers are reached no deeper than the grandparent', groupLine(built.css, 'ws-a').includes('> * > * >'), false)
check('the list container can never be washed by mistake', groupLine(built.css, 'ws-a').includes('div[class*="groupSection"]'), true)
check('remote group fill is opaque too', /background-color:rgb\(/.test(groupLine(built.css, 'ws-r')), true)
check('a remote wash is no heavier than a local one', (() => {
  const colors = api.assignColors([local, remote], PALETTE)
  const only = (workspace) => api.buildCss({ workspaces: [workspace], mirrors: [mirror], base: [255, 255, 255] }).css
  const expected = (color) => api.opaqueTint(color, [255, 255, 255], 0.09)
  return only(local).includes(expected(colors.get('ws-a'))) && only(remote).includes(expected(colors.get('ws-r')))
})(), true)
excludes('sessions are no longer painted one by one', built.css, 'data-row-key="session:')
excludes('no translucent fills when the base colour is known', built.css, 'rgba(')
includes('remote folder is positioned', built.css, '[data-row-key="workspace:ws-r"]>span:nth-child(1){position:relative}')
includes('remote folder carries the link badge', built.css, '\u{1F6DC}')
excludes('local folders carry no badge', built.css, '[data-row-key="workspace:ws-a"]>span:nth-child(1)::after')
check('remote count', built.remote, 1)
check('workspace count', built.workspaces, 2)
check('the two groups differ in colour', (() => {
  const fills = [...built.css.matchAll(/background-color:(rgb\([^)]*\))/g)].map(m => m[1])
  return fills.length === 2 && fills[0] !== fills[1]
})(), true)

// Without a base colour the wash stays translucent rather than inventing one.
const noBase = api.buildCss({ workspaces: [local], mirrors: [] })
check('translucent fallback without a base', noBase.css.includes('background-color:rgba(') && noBase.css.includes(':where(div:has(> [data-row-key="workspace:ws-a"]))'), true)

// A path-only remote workspace still gets the badge when bindings are missing.
const orphan = api.buildCss({ workspaces: [remote], mirrors: [] })
includes('path-only remote still badges', orphan.css, '\u{1F6DC}')
check('path-only remote counts as remote', orphan.remote, 1)

// A remote workspace does not need the badge twice.
check('remote gets exactly one badge', (orphan.css.match(/\u{1F6DC}/gu) || []).length, 1)

// Nested groups: a child workspace's fill must be opaque so it wins over the parent.
const child = api.buildCss({
  workspaces: [{ workspaceId: 'child', path: '/work/parent/child', sessionIds: [] }],
  base: [255, 255, 255],
})
check('child fill is opaque', /background-color:rgb\(\d+, \d+, \d+\)/.test(child.css), true)

// A workspace id that needs CSS escaping cannot break out of the attribute.
const quoted = api.buildCss({ workspaces: [{ workspaceId: 'a"b', path: '/x', sessionIds: [] }] })
includes('ids are escaped', quoted.css, 'workspace:a\\"b')

// Malformed input must not throw or emit half-made rules.
const empty = api.buildCss({ workspaces: [{ workspaceId: '' }, null, {}] })
check('junk workspaces are skipped', empty.css, '')
check('junk workspaces are not counted', empty.workspaces, 0)

// Every colour must be distinguishable in the real palette at the real alpha.
check('the palette is large enough for a team-sized sidebar', PALETTE.length >= 8, true)
check('palette colours are all six-digit hex', PALETTE.every(color => /^#[0-9a-f]{6}$/i.test(color)), true)

// The wash and the remote badge are separate switches: each one alone must still
// produce exactly the rules it owns and nothing else.
{
  const sample = [
    { workspaceId: 'local-a', path: '/Users/me/local-a' },
    { workspaceId: 'remote-a', path: '/Users/me/remote-workspaces/host/remote-a' },
  ]
  const marksOnly = api.buildCss({ workspaces: sample, marks: true, wash: false })
  check('marks only: no wash rules', marksOnly.css.includes('background-color:'), false)
  check('marks only: the badge is still drawn', marksOnly.css.includes('\u{1F6DC}'), true)

  const washOnly = api.buildCss({ workspaces: sample, wash: true, marks: false })
  check('wash only: groups are tinted', washOnly.css.includes('background-color:'), true)
  check('wash only: no badge', washOnly.css.includes('::after'), false)

  const neither = api.buildCss({ workspaces: sample, wash: false, marks: false })
  check('both off: nothing is painted', neither.css, '')
}

console.log(`OK — all ${checks.length} checks passed`)
for (const name of checks) console.log(`  • ${name}`)
