// The game's numbers, by name, for dev mode: which can change while a match runs, how far, and putting them back.
//
// The rules read their numbers from src/sim/content/ wherever they need them, and know nothing of this. A dev match puts its own
// in place just before it runs and the usual ones back right after, so no other match on the same server ever sees them.
// The page puts them in place too, or its tooltips and previews would be wrong.

import * as abilities from './sim/content/abilities.ts'
import * as armyAbilities from './sim/content/army-abilities.ts'
import * as finds from './sim/content/finds.ts'
import * as formations from './sim/content/formations.ts'
import * as signals from './sim/content/signals.ts'
import * as gear from './sim/content/gear.ts'
import { GEAR } from './sim/content/gear.ts'
import * as items from './sim/content/items.ts'
import { ITEM_NAMES, type Item } from './sim/content/items.ts'
import * as kinds from './sim/content/kinds.ts'
import { BODIES, BUILDINGS, kindOf, type Kind } from './sim/content/kinds.ts'
import * as relics from './sim/content/relics.ts'
import * as tuning from './sim/content/tuning.ts'
import * as upgrades from './sim/content/upgrades.ts'
import * as waves from './sim/content/waves.ts'
import * as lord from './sim/content/lord.ts'
import { WAVES } from './sim/content/waves.ts'

/**
 * Every table each of these files exports is searched for numbers, so a new table, or a new line in one, needs nothing here.
 * A new file needs a line. Those left out: map.ts and combat-test.ts are only for starting a match, heroes.ts has no numbers,
 * and talents.ts keeps a second copy of its own.
 */
export const CONTENT: Readonly<Record<string, object>> = {
  // before abilities.ts, which lists the buttons' and the Army's abilities too
  'gear.ts': gear, 'finds.ts': finds, 'kinds.ts': kinds, 'army-abilities.ts': armyAbilities, 'abilities.ts': abilities, 'items.ts': items, 'waves.ts': waves, 'lord.ts': lord, 'formations.ts': formations, 'relics.ts': relics, 'signals.ts': signals, 'upgrades.ts': upgrades, 'tuning.ts': tuning,
}
export const NOT_TUNED: readonly string[] = ['camps.ts', 'map.ts', 'combat-test.ts', 'heroes.ts', 'talents.ts']

/** Only the numbers that differ from the usual, by path. */
export type Numbers = Readonly<Record<string, number>>

export type GameNumber = {
  /** As it's written in the code: `BODIES.grunt.health`. */
  path: string
  /** `Grunt: health`. */
  label: string
  file: string
  /** Whose it is, for a Unit's, monster's or building's. */
  kind: Kind | null
  usual: number
  low: number
  high: number
  whole: boolean
}

type Holder = Record<string, unknown>
type Place = { holder: Holder; key: string }

const PLACES = new Map<string, Place>()
const FOUND: GameNumber[] = []

/** Read only as a match begins, or by the messages' own checks. Changing one while it runs would do nothing, or break it. */
const FIXED = [
  /^TUNING\.(maxTeamSize|spawnAside|startingArmy|coreForEachTeammate|limits|start|rally)\b/, /^TUNING\.bigMonster\.first$/, /^TUNING\.gates\.(health|ring|first\w+)$/,
  /^TUNING\.inventory\.holds$/, /^RELICS\.earlyCamps$/, /^FINDS\.(eachSide|onBigMaps\.(tiles|eachSide))$/, /^WAVES\.(first$|from\.sides\b)/, /^LORD\.(places\b|minions\.first$|little\.at$|lord\.latest$)/, /^BUILDINGS\.\w+\.size$/,
]

/** Used as counts or steps, so halves make no sense. */
const COUNTS = /\.(cost|prices|from|goods)\.|\.(amount|atOnce|holds|each|most|first|count|across|population|pushes|queue|burns|withoutForge|bolts|bigCrew|thrifty|masterBuilder|start|house|horde|eachTeamLevel|loot|needs|extra|waves)$/
/** Shares and multipliers that happen to have the names of counts. */
const PARTS = /^TUNING\.(prices|training\.drill|monsters|income|xp|factory|champion)\b|^ARMY_ABILITIES\.\w+\.more\./

/** What a number may be, so that a slip can't stop the match: nothing the rules divide by or count down is ever 0. */
function limitsOf(path: string, usual: number): { low: number; high: number } {
  const name = path.split('.').findLast((part) => !/^\d+$/.test(part))!
  if (/^aside$|Aside$/.test(name)) return { low: -2000, high: 2000 }
  if (name === 'radius' && path.startsWith('BODIES.')) return { low: 3, high: 20 }
  // a building's share is one divided by it
  if (/^TUNING\.withRoles\.times\.\w+\.damage$/.test(path)) return { low: 0.01, high: 100 }
  if (name === 'girth') return { low: 3, high: 100 }
  // how wide for how deep, which places are divided by
  if (/^FORMATIONS\.\w+\.spacing\.wide$/.test(path)) return { low: 0.2, high: 20 }
  if (path.startsWith('FORMATIONS.') && path.includes('.spacing.')) return { low: 0, high: 300 }
  if (name === 'pushes') return { low: 1, high: 8 }
  if (name === 'across') return { low: 1, high: 40 }
  // each of these makes Units or monsters, without end
  if (path === 'WAVES.every' || path === 'LORD.minions.every' || name === 'levySeconds') return { low: 5, high: 3600 }
  if (path === 'SHOP.holds' || /^TIERS\.\w+\.most$/.test(path)) return { low: 1, high: 8 }
  if (name === 'sooner') return { low: 0, high: 0.9 }
  if (path.startsWith('GEAR.') && path.includes('.gains.')) return { low: 0, high: 10 }
  if (/^UPGRADES\.\w+\.\d\.does\.(damage|heals|health|speed|reach|wider)$/.test(path)) return { low: 0, high: 10 }
  if (path === 'TUNING.xp.level.most' || path === 'TUNING.xp.levelWithRoles.most') return { low: 1, high: 50 }
  if (path.startsWith('WAVES.monsters.') || /^LORD\.minions\.(count|atOnce)$/.test(path)) return { low: 0, high: 60 }
  if (path.startsWith('ARMY_ABILITIES.') && /^(count|waves)$/.test(name)) return { low: 1, high: 100 }
  if (path.startsWith('ARMY_ABILITIES.') && /^(lasts|delay)$/.test(name)) return { low: 0.1, high: 600 }
  if (/^(BUILDINGS|ABILITIES)\./.test(path) && /^(amount|holds|each|most|bolts)$/.test(name)) return { low: 1, high: 100 }
  if (/^TUNING\.training\.(bigCrew|thrifty|masterBuilder)$/.test(path)) return { low: 0, high: 60 }
  if (name === 'speed' && path.startsWith('BODIES.')) return { low: 0, high: 600 }
  if (/speed$|rate$/i.test(name) && usual < 5) return { low: 0.05, high: 10 }
  if (name === 'beltTilesPerSecond') return { low: 0.1, high: 30 }
  if (/^(reach|sight|travel|place|jump|distance|range)$/.test(name)) return { low: 0, high: 2500 }
  if (/health$/i.test(name)) return { low: usual > 5 ? 1 : 0.01, high: usual > 5 ? 100_000 : 100 }
  // times, and what something is divided by
  if (/cooldown|seconds|^time$|every$|^retry$|over$|^works$|fastWorks|speed$|drill/i.test(name) || /^TUNING\.(xp|rows)\b/.test(path)) return { low: 0.05, high: Math.max(3600, usual * 100) }
  if (usual < 0) return { low: usual * 100, high: -usual * 100 }
  return { low: 0, high: usual <= 5 ? 1000 : Math.max(1000, usual * 100) }
}

const capital = (text: string): string => text[0]!.toUpperCase() + text.slice(1)
const words = (name: string): string => name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase()
const SMALL: Record<string, string> = {
  attack: '', makes: '', cooldown: 'cooldown', gains: '', time: 'seconds to make', xp: 'XP', sooner: 'shorter waits',
  effects: '', spacing: '', space: 'space between Units', deep: 'space between rows', widest: 'most space along a line', wide: 'times as wide as deep',
  shootersRate: 'shooters hit, times as fast', takesClose: 'damage from up close, times', takesAfar: 'damage from afar, times',
  cost: '', does: '', heals: 'healing', sweep: 'also hits this near', slows: 'seconds it slows', wider: 'wider bursts', extra: 'how many more',
  needs: 'Units it needs', nudge: 'sent less than this, they keep facing',
  opener: 'first attack', rest: 'left alone', stride: 'walk after an ability', leech: 'healing from attacks', followUp: 'attack after an ability', guard: 'barrier when low',
}
/** A button's ability is said with the Gear that has it. */
const wearers = (ability: string): string => Object.values(GEAR).filter(({ button }) => button?.ability === ability).map(({ name }) => name).join(' and ')

/** `attack.against.archer` is said as `damage against Archer, times`. */
function said(keys: readonly string[]): string {
  const against = keys.indexOf('against')
  if (against >= 0) return `damage against ${named(keys[against + 1]!)}, times`
  if (keys[0] === 'monsters' && /^\d$/.test(keys[1] ?? '')) return `${named(WAVES.monsters[Number(keys[1])]!.kind)}s, ${words(keys[2]!)}`
  if (keys.at(-1) === 'againstBuildings') return 'damage against buildings, times'
  return keys.map((key) => (key in ITEM_NAMES ? ITEM_NAMES[key as Item] : /^\d+$/.test(key) ? `${Number(key) + 1}` : (SMALL[key] ?? words(key)))).filter(Boolean).join(', ')
}
/** Good against the Captain is good against every Champion (kinds.ts). */
const named = (kind: string): string => (kind === 'champion' ? 'Champions' : kind in BODIES || kind in BUILDINGS ? kindOf(kind as Kind).name : words(kind))

type About = { file: string; kind: Kind | null; name: string; from: number }
const seen = new Set<object>()

function collect(value: unknown, path: string, about: About): void {
  if (typeof value !== 'object' || value === null || seen.has(value)) return
  seen.add(value) // some tables are made of others
  for (const [key, it] of Object.entries(value)) {
    const at = `${path}.${key}`
    if (typeof it === 'object') collect(it, at, about)
    if (typeof it === 'number') note(value as Holder, key, at, about)
  }
}

function note(holder: Holder, key: string, path: string, about: About): void {
  if (FIXED.some((rule) => rule.test(path))) return
  const usual = holder[key] as number
  PLACES.set(path, { holder, key })
  const text = said(path.split('.').slice(about.from))
  FOUND.push({
    path, file: about.file, kind: about.kind, usual, ...limitsOf(path, usual),
    label: about.name ? `${about.name}: ${text}` : capital(text),
    whole: Number.isInteger(usual) && COUNTS.test(path) && !PARTS.test(path),
  })
}

for (const [name, exported] of Object.entries(CONTENT)) {
  const file = `src/sim/content/${name}`
  for (const [table, value] of Object.entries(exported)) {
    if (typeof value !== 'object' || value === null || Array.isArray(value) && value.every((it) => typeof it !== 'object')) continue
    if (table === 'TUNING') collect(value, table, { file, kind: null, name: '', from: 1 })
    else if (table === 'WAVES') collect(value, table, { file, kind: null, name: 'Waves', from: 1 })
    else if (table === 'LORD') collect(value, table, { file, kind: null, name: 'Monster lord', from: 1 })
    else {
      // numbers of its own
      const called = table === 'FORMING' ? 'Formations' : capital(words(table.toLowerCase().replace('_', ' ')))
      for (const [key, it] of Object.entries(value)) if (typeof it === 'number') note(value as Holder, key, `${table}.${key}`, { file, kind: null, name: called, from: 1 })
      // a line each, said by its own name if it has one
      for (const [key, line] of Object.entries(value)) {
        const { name: called, talent, item } = (line ?? {}) as Record<string, unknown>
        const own = called ?? talent ?? item
        const kind = table === 'BODIES' || table === 'BUILDINGS' || table === 'UPGRADES' || table === 'UPGRADED' ? (key as Kind) : null
        const by = table === 'FORMATIONS' ? `${key} formation` : table === 'UPGRADES' ? `${kindOf(kind!).name} upgrade` : table === 'UPGRADED' ? `${kindOf(kind!).name}, once upgraded` : table === 'GEAR_ABILITIES' ? `${wearers(key)}, ${String(called).toLowerCase()}` : typeof own === 'string' ? (own === called ? own : words(own)) : `${words(table)} ${/^\d+$/.test(key) ? Number(key) + 1 : words(key)}`
        collect(line, `${table}.${key}`, { file, kind, name: capital(by), from: 2 })
      }
    }
  }
}

/** Every number that can change, in the order they're written. */
export const GAME_NUMBERS: readonly GameNumber[] = FOUND
const BY_PATH = new Map(FOUND.map((it) => [it.path, it]))
export const numberAt = (path: string): GameNumber | undefined => BY_PATH.get(path)

/** `value` made one this number can be. */
export function allowed({ low, high, whole }: GameNumber, value: number): number {
  const inside = Math.min(high, Math.max(low, value))
  return whole ? Math.round(inside) : inside
}

let now: Numbers = {}

/** Puts these in place and everything else back. For a page, which only ever shows one match. */
export function useNumbers(next: Numbers): void {
  if (next === now) return
  for (const path of Object.keys(now)) if (!(path in next)) put(path, BY_PATH.get(path)!.usual)
  for (const [path, value] of Object.entries(next)) if (BY_PATH.has(path)) put(path, value)
  now = next
}

function put(path: string, value: number): void {
  const { holder, key } = PLACES.get(path)!
  holder[key] = value
}

/** Runs something with these in place, and puts back what was there, whatever happens. */
export function withNumbers<T>(numbers: Numbers, run: () => T): T {
  const before = now
  useNumbers(numbers)
  try {
    return run()
  } finally {
    useNumbers(before)
  }
}

/** The numbers with every word of `text` in their name or path, the ones that start with it first. */
export function findNumbers(text: string, most = 60): GameNumber[] {
  const wanted = text.toLowerCase().split(/[\s:.,]+/).filter(Boolean)
  if (wanted.length === 0) return []
  const score = ({ label, path }: GameNumber): number => {
    const name = label.toLowerCase()
    const all = `${name} ${words(path)} ${path.toLowerCase()}`
    if (!wanted.every((word) => all.includes(word))) return -1
    return wanted.reduce((sum, word) => sum + (name.startsWith(word) ? 3 : name.includes(` ${word}`) ? 2 : name.includes(word) ? 1 : 0), 0)
  }
  return FOUND.map((it) => ({ it, by: score(it) })).filter(({ by }) => by >= 0).sort((a, b) => b.by - a.by).slice(0, most).map(({ it }) => it)
}

/** What changed, with where it's written, to paste to Claude. */
export function numbersAsText(numbers: Numbers): string {
  const lines = Object.entries(numbers).flatMap(([path, value]) => {
    const it = BY_PATH.get(path)
    return it ? [`- ${it.label}: ${it.usual} -> ${value}  (${it.path} in ${it.file})`] : []
  })
  return ['Please change these numbers in Hero, Army, Factory. I tried them in dev mode:', ...lines].join('\n')
}
