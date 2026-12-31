// After the first View, only what changed is sent (ADR 0009). This is a step after viewFor,
// so it can't tell a Player anything viewFor didn't allow.

import type { EntityId } from './sim/basics.ts'
import type { Seen, View } from './sim/view.ts'

export type Changes = {
  tick: number
  /** Only the fields of it that changed. */
  you?: Partial<View['you']>
  base?: Partial<View['base']>
  lying?: View['lying']
  wrecks?: View['wrecks']
  relics?: View['relics']
  finds?: View['finds']
  flags?: View['flags']
  bigFind?: View['bigFind']
  requests?: View['requests']
  signals?: View['signals']
  players?: View['players']
  teamLevels?: View['teamLevels']
  bigMonster?: View['bigMonster']
  lord?: View['lord']
  wave?: View['wave']
  remembered?: View['remembered']
  bolts?: View['bolts']
  meteors?: View['meteors']
  zones?: View['zones']
  result?: View['result']
  /** Not what changed, but what was witnessed since the last update. */
  events?: View['events']
  told?: View['told']
  /** A new entity in full, or only the fields of a known one that changed. */
  entities?: ({ id: EntityId } & Partial<Seen>)[]
  gone?: EntityId[]
  /** Tiles that came into sight. */
  shown?: number[]
  /** Tiles that left it. */
  hidden?: number[]
  explored?: number[]
  /** What was found on the ground. It only ever adds. */
  land?: View['land']
  thorns?: View['thorns']
}

export function changesBetween(before: View, after: View): Changes {
  const changes: Changes = { tick: after.tick }
  const you = changedIn(before.you, after.you)
  if (you) changes.you = you
  const base = changedIn(before.base, after.base)
  if (base) changes.base = base
  if (!alike(before.wrecks, after.wrecks)) changes.wrecks = after.wrecks
  if (!alike(before.relics, after.relics)) changes.relics = after.relics
  if (!alike(before.finds, after.finds)) changes.finds = after.finds
  if (!alike(before.flags, after.flags)) changes.flags = after.flags
  if (!alike(before.bigFind, after.bigFind)) changes.bigFind = after.bigFind
  if (!alike(before.requests, after.requests)) changes.requests = after.requests
  if (!alike(before.signals, after.signals)) changes.signals = after.signals
  if (!alike(before.lying, after.lying)) changes.lying = after.lying
  if (!alike(before.players, after.players)) changes.players = after.players
  if (!alike(before.bigMonster, after.bigMonster)) changes.bigMonster = after.bigMonster
  if (!alike(before.lord, after.lord)) changes.lord = after.lord
  if (!alike(before.wave, after.wave)) changes.wave = after.wave
  if (!alike(before.teamLevels, after.teamLevels)) changes.teamLevels = after.teamLevels
  if (!alike(before.remembered, after.remembered)) changes.remembered = after.remembered
  if (!alike(before.bolts, after.bolts)) changes.bolts = after.bolts
  if (!alike(before.meteors, after.meteors)) changes.meteors = after.meteors
  if (!alike(before.zones, after.zones)) changes.zones = after.zones
  if (!alike(before.result, after.result)) changes.result = after.result
  if (after.events.length) changes.events = after.events
  if (after.told.length) changes.told = after.told

  const known = new Map(before.entities.map((e) => [e.id, e]))
  const updated: ({ id: EntityId } & Partial<Seen>)[] = []
  for (const entity of after.entities) {
    const old = known.get(entity.id)
    known.delete(entity.id)
    if (!old) {
      updated.push(entity)
      continue
    }
    const fields = changedIn(old, entity)
    if (fields) updated.push({ ...fields, id: entity.id })
  }
  if (updated.length) changes.entities = updated
  if (known.size) changes.gone = [...known.keys()]

  const shown = missingFrom(before.visible, after.visible)
  const hidden = missingFrom(after.visible, before.visible)
  const explored = missingFrom(before.explored, after.explored)
  if (shown.length) changes.shown = shown
  if (hidden.length) changes.hidden = hidden
  if (explored.length) changes.explored = explored
  if (before.thorns !== after.thorns && !alike(before.thorns, after.thorns)) changes.thorns = after.thorns
  if (before.land !== after.land) {
    const had = new Set(before.land.map(({ tile }) => tile))
    const land = after.land.filter(({ tile }) => !had.has(tile))
    if (land.length) changes.land = land
  }
  return changes
}

export function applyChanges(before: View, changes: Changes): View {
  const entities = new Map(before.entities.map((e) => [e.id, e]))
  for (const id of changes.gone ?? []) entities.delete(id)
  for (const update of changes.entities ?? []) entities.set(update.id, { ...entities.get(update.id), ...update } as Seen)
  return {
    tick: changes.tick,
    test: before.test,
    you: changes.you ? { ...before.you, ...changes.you } : before.you,
    base: changes.base ? { ...before.base, ...changes.base } : before.base,
    bigMonster: changes.bigMonster ?? before.bigMonster,
    lord: changes.lord ?? before.lord,
    wave: changes.wave ?? before.wave,
    players: changes.players ?? before.players,
    teamLevels: changes.teamLevels ?? before.teamLevels,
    entities: [...entities.values()].sort((a, b) => a.id - b.id),
    remembered: changes.remembered ?? before.remembered,
    lying: changes.lying ?? before.lying,
    wrecks: changes.wrecks ?? before.wrecks,
    relics: changes.relics ?? before.relics,
    finds: changes.finds ?? before.finds,
    flags: changes.flags ?? before.flags,
    bigFind: changes.bigFind === undefined ? before.bigFind : changes.bigFind,
    requests: changes.requests ?? before.requests,
    signals: changes.signals ?? before.signals,
    bolts: changes.bolts ?? before.bolts,
    meteors: changes.meteors ?? before.meteors,
    zones: changes.zones ?? before.zones,
    events: changes.events ?? [],
    told: changes.told ?? [],
    result: changes.result ?? before.result,
    visible: edited(before.visible, changes.shown, changes.hidden),
    explored: edited(before.explored, changes.explored),
    land: changes.land ? [...before.land, ...changes.land].sort((a, b) => a.tile - b.tile) : before.land,
    thorns: changes.thorns ?? before.thorns,
  }
}

const alike = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/** The fields that differ, or null if none do. Both have the same fields. */
function changedIn<T extends object>(before: T, after: T): Partial<T> | null {
  let changed: Partial<T> | null = null
  for (const key of Object.keys(after) as (keyof T)[]) {
    const was = before[key]
    const now = after[key]
    if (was === now || (typeof now === 'object' && alike(was, now))) continue
    changed ??= {}
    changed[key] = now
  }
  return changed
}

/** What's in `list` and not in `from`. */
function missingFrom(from: number[], list: number[]): number[] {
  const have = new Set(from)
  return list.filter((item) => !have.has(item))
}

function edited(list: number[], add?: number[], remove?: number[]): number[] {
  if (!add?.length && !remove?.length) return list
  const items = new Set(list)
  for (const item of remove ?? []) items.delete(item)
  for (const item of add ?? []) items.add(item)
  return [...items].sort((a, b) => a - b)
}
