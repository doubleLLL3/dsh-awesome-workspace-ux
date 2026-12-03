// Assembles client.js from template.client.js + the three feature sources.
//
// A DSH client plugin is one file: the browser module loader resolves only the
// modules in its own seed table, so there is no relative import for `src/*.js`.
// Each source keeps the shape of a standalone client half (a
// `__ModuleLoader__.load` wrapper around `factory(require)` returning a plugin),
// and this build lifts the factory bodies into one bundle, one IIFE per feature
// so their helpers cannot collide.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))

const FEATURES = [
  { key: 'ordering', file: 'recency.js' },
  { key: 'colors', file: 'identity.js' },
  { key: 'composer', file: 'composer.js' },
]

/** The `factory(require) { … }` body of one source, minus its returned plugin. */
function factoryBody(file) {
  const text = readFileSync(join(here, 'src', file), 'utf8')
  const start = text.indexOf('factory(require) {')
  if (start === -1) throw new Error(`${file}: no factory(require)`)
  const body = text
    .slice(start + 'factory(require) {'.length)
    .replace(/\n\s*\}\s*,\s*\}\)\s*$/, '')
  const cut = body.lastIndexOf('\n    return ')
  if (cut === -1) throw new Error(`${file}: no factory return`)
  const head = body.slice(0, cut)
  let tail = body.slice(cut).trim()
  if (tail.startsWith('return {')) tail = `const plugin = {${tail.slice('return {'.length)}`
  else if (tail !== 'return plugin') throw new Error(`${file}: unexpected factory tail`)
  return `${head}\n\n    ${tail}`
}

const blocks = FEATURES.map(({ key, file }) => `
    // ── ${key}: src/${file} ─────────────────────────────────────────────────────
    function ${key}Feature() {${factoryBody(file)}
      return plugin
    }`).join('\n')

const template = readFileSync(join(here, 'template.client.js'), 'utf8')
if (!template.includes('/*__FEATURES__*/')) throw new Error('template.client.js lost its placeholder')
const bundle = template.replace('/*__FEATURES__*/', blocks)

writeFileSync(join(here, 'client.js'), bundle)
console.log(`client.js written (${bundle.split('\n').length} lines, ${bundle.length} bytes)`)
