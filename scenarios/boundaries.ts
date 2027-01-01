// Who may use what. An agent that breaks a layer by accident fails here.

import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { check, same, type Scenarios } from './harness.ts'

const ROOT = fileURLToPath(new URL('../', import.meta.url))
const path = (file: string): string => relative(ROOT, file).split(sep).join('/')

/** The parts of the rules a browser may run: numbers, and sums over a map it was given. */
const CLIENT_MAY_RUN = [/^src\/sim\/basics\.ts$/, /^src\/sim\/content\/(?!map\.ts$)/, /^src\/sim\/map\/shape\.ts$/, /^src\/sim\/shared\//]
/** And whose types it may use: what it's sent, and what it sends. */
const CLIENT_MAY_NAME = [...CLIENT_MAY_RUN, /^src\/sim\/(view|orders)\.ts$/, /^src\/sim\/map\/types\.ts$/]

type Import = { from: string; to: string; typeOnly: boolean }

function allImports(): Import[] {
  const found: Import[] = []
  const files = readdirSync(join(ROOT, 'src'), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'))
  for (const name of files) {
    const file = join(ROOT, 'src', name)
    const code = readFileSync(file, 'utf8')
    const add = (to: string, typeOnly: boolean) => found.push({ from: path(file), to: to.startsWith('.') ? path(resolve(dirname(file), to)) : to, typeOnly })
    for (const [, type, to] of code.matchAll(/^(?:import|export) (type )?[^'"]*?from ['"]([^'"]+)['"]/gm)) add(to!, type !== undefined)
    for (const [, to] of code.matchAll(/^import ['"]([^'"]+)['"]|\bimport\(\s*['"]([^'"]+)['"]/gm)) if (to) add(to, false)
    check(`${path(file)} has no dynamic imports`, !/\bimport\(/.test(code))
  }
  return found
}

const broken = (imports: Import[]): string[] => imports.map(({ from, to }) => `${from} uses ${to}`)
const within = (file: string, folder: string): boolean => file.startsWith(`src/${folder}/`)

export const boundaries: Scenarios = {
  'the rules use only the rules': () => {
    same('broken', broken(allImports().filter((i) => within(i.from, 'sim') && !within(i.to, 'sim'))), [])
  },

  'the server never uses the browser': () => {
    same('broken', broken(allImports().filter((i) => within(i.from, 'server') && within(i.to, 'client'))), [])
  },

  'the browser never uses the server, even for a type': () => {
    same('broken', broken(allImports().filter((i) => within(i.from, 'client') && within(i.to, 'server'))), [])
  },

  'the browser never runs rules, or names the World': () => {
    const bad = allImports().filter((i) => within(i.from, 'client') && within(i.to, 'sim') && !(i.typeOnly ? CLIENT_MAY_NAME : CLIENT_MAY_RUN).some((rule) => rule.test(i.to)))
    same('broken', broken(bad), [])
  },

  'what both sides share uses neither side': () => {
    const shared = allImports().filter((i) => i.from.split('/').length === 2)
    same('broken', broken(shared.filter((i) => within(i.to, 'client') || within(i.to, 'server'))), [])
  },

  "only the generator reads the generator's map size": () => {
    const readers = allImports().filter((i) => i.to === 'src/sim/content/map.ts' && !i.typeOnly && i.from !== 'src/sim/map/generate.ts')
    same('broken', broken(readers), [])
  },

  'computer players use only what a person has: Views, Orders, and what is public': () => {
    const MAY_RUN = [...CLIENT_MAY_RUN, /^src\/sim\/random\.ts$/]
    const MAY_NAME = [...MAY_RUN, /^src\/sim\/(view|orders|match)\.ts$/, /^src\/sim\/map\/types\.ts$/]
    const bad = allImports().filter((i) => within(i.from, 'ai') && !within(i.to, 'ai') && i.to !== 'src/difficulty.ts' && !(i.typeOnly ? MAY_NAME : MAY_RUN).some((rule) => rule.test(i.to)))
    same('broken', broken(bad), [])
  },

  'what the browser shares with the rules never reaches into them': () => {
    const bad = allImports().filter((i) => within(i.from, 'sim/shared') && !(i.typeOnly ? CLIENT_MAY_NAME : CLIENT_MAY_RUN).some((rule) => rule.test(i.to)))
    same('broken', broken(bad), [])
  },

  'the browser never runs the computer players': () => {
    same('broken', broken(allImports().filter((i) => within(i.from, 'client') && within(i.to, 'ai'))), [])
  },

  'the rules and the computer players know nothing of dev mode: only what starts a match, and the page, do': () => {
    const mine = (file: string): boolean => /^src\/(server\/dev\/|client\/dev-|dev-)/.test(file)
    const MAY = ['src/protocol.ts', 'src/server/matches.ts', 'src/server/server.ts', 'src/client/main.ts', 'src/client/state.ts']
    same('broken', broken(allImports().filter((i) => mine(i.to) && !mine(i.from) && !MAY.includes(i.from))), [])
    same('the server itself only names it', broken(allImports().filter((i) => i.from === 'src/server/server.ts' && mine(i.to) && !i.typeOnly)), [])
  },

  'only the web server gets links, and what gets them knows nothing of the game': () => {
    const users = allImports().filter((i) => within(i.to, 'hosting') && !within(i.from, 'hosting') && !['src/server/web.ts', 'src/server/main.ts'].includes(i.from))
    same('broken', broken(users), [])
    const uses = allImports().filter((i) => within(i.from, 'hosting') && i.to.startsWith('src/') && !within(i.to, 'hosting') && !(i.typeOnly && i.to === 'src/sharing-state.ts'))
    same('broken', broken(uses), [])
  },

  'nothing in src uses a prototype': () => {
    same('broken', broken(allImports().filter((i) => i.to.startsWith('prototypes/'))), [])
  },
}
