// After the first View, only what changed is sent (ADR 0009). This is a step after viewFor,
// so it can't tell a Player anything viewFor didn't allow.

import type { EntityId } from './sim/basics.ts'
import type { Seen, View } from './sim/view.ts'

export type Changes = {
  tick: number
  you?: View['you']
  players?: View['players']
  teamLevels?: View['teamLevels']
  remembered?: View['remembered']
  bolts?: View['bolts']
  meteors?: View['meteors']
  result?: View['result']
  /** Not what changed, but what was witnessed since the last update. */
  events?: View['events']
  /** A new entity in full, or only the fields of a known one that changed. */
  entities?: ({ id: EntityId } & Partial<Seen>)[]
  gone?: EntityId[]
  /** Tiles that came into sight. */
  shown?: number[]
  /** Tiles that left it. */
  hidden?: number[]
  explored?: number[]
}

export function changesBetween(before: View, after: View): Changes {
  const changes: Changes = { tick: after.tick }
  if (!alike(before.you, after.you)) changes.you = after.you
  if (!alike(before.players, after.players)) changes.players = after.players
  if (!alike(before.teamLevels, after.teamLevels)) changes.teamLevels = after.teamLevels
  if (!alike(before.remembered, after.remembered)) changes.remembered = after.remembered
  if (!alike(before.bolts, after.bolts)) changes.bolts = after.bolts
  if (!alike(before.meteors, after.meteors)) changes.meteors = after.meteors
  if (!alike(before.result, after.result)) changes.result = after.result
  if (after.events.length) changes.events = after.events

  const known = new Map(before.entities.map((e) => [e.id, e]))
  const updated: ({ id: EntityId } & Partial<Seen>)[] = []
  for (const entity of after.entities) {
    const old = known.get(entity.id)
    known.delete(entity.id)
    if (!old) {
      updated.push(entity)
      continue
    }
    const fields = (Object.keys(entity) as (keyof Seen)[]).filter((key) => entity[key] !== old[key])
    if (fields.length) updated.push({ id: entity.id, ...Object.fromEntries(fields.map((key) => [key, entity[key]])) })
  }
  if (updated.length) changes.entities = updated
  if (known.size) changes.gone = [...known.keys()]

  const shown = missingFrom(before.visible, after.visible)
  const hidden = missingFrom(after.visible, before.visible)
  const explored = missingFrom(before.explored, after.explored)
  if (shown.length) changes.shown = shown
  if (hidden.length) changes.hidden = hidden
  if (explored.length) changes.explored = explored
  return changes
}

export function applyChanges(before: View, changes: Changes): View {
  const entities = new Map(before.entities.map((e) => [e.id, e]))
  for (const id of changes.gone ?? []) entities.delete(id)
  for (const update of changes.entities ?? []) entities.set(update.id, { ...entities.get(update.id), ...update } as Seen)
  return {
    tick: changes.tick,
    test: before.test,
    you: changes.you ?? before.you,
    players: changes.players ?? before.players,
    teamLevels: changes.teamLevels ?? before.teamLevels,
    entities: [...entities.values()].sort((a, b) => a.id - b.id),
    remembered: changes.remembered ?? before.remembered,
    bolts: changes.bolts ?? before.bolts,
    meteors: changes.meteors ?? before.meteors,
    events: changes.events ?? [],
    result: changes.result ?? before.result,
    visible: edited(before.visible, changes.shown, changes.hidden),
    explored: edited(before.explored, changes.explored),
  }
}

const alike = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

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
