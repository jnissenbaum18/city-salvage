// What's worth knowing of something you clicked, worked out from the View: how strong it is, what makes it so, what beats it, and what it pays.

import { whyNotCollect } from '../sim/shared/placement.ts'
import { productName } from './commands.ts'
import { TICKS_PER_SECOND, type Point } from '../sim/basics.ts'
import { CAMPS, GATE_GUARDS } from '../sim/content/camps.ts'
import { FORMATIONS } from '../sim/content/formations.ts'
import { countOf, type Counts } from '../sim/content/items.ts'
import { againstKind, BODY_KINDS, BUILDING_KINDS, buildingOf, kindOf, type BodyKind, type BuildingKind, type Kind, collectedFrom, type Product } from '../sim/content/kinds.ts'
import { LORD } from '../sim/content/lord.ts'
import { TALENT_IDS, type TalentId } from '../sim/content/talents.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { Barrier, Camp, GameMap, Land, MapNode } from '../sim/map/types.ts'
import { strengthLevel } from '../sim/shared/levels.ts'
import type { Known } from '../sim/shared/known.ts'
import { itemsHeld, whyNotRemove, toLeave, whyNotSwitch } from '../sim/shared/removal.ts'
import { damageBy, healBy, healthOf, isTower, monsterDamage, rateBy, reachBy, speedBy, splashBy, type Strong } from '../sim/shared/strength.ts'
import { isBarrier } from '../sim/shared/land.ts'
import { barrierAt, DIRS, indexOf, onGrid, stepFrom, surveyOf, tileUnder, sameTile } from '../sim/shared/tiles.ts'
import { worthOf, type Worth } from '../sim/shared/worth.ts'
import type { Seen, View } from '../sim/view.ts'
import { bodyRole } from './look.ts'
import { mayDo } from '../sim/shared/roles.ts'
import { roleOf } from './panels.ts'

/** As far as this Team knows: another Team's Trophies and boosts aren't told. */
export function strongFrom(view: View, it: Seen): Strong {
  const owner = view.players.find((player) => player.id === it.owner)
  const ours = it.team === view.you.team
  return {
    kind: it.kind, role: owner?.role ?? null, teamLevel: it.team === null ? 1 : view.teamLevels[it.team], level: owner ? strengthLevel(owner.level, owner.role) : 1, picks: owner?.picks ?? [],
    gear: (it.gear ?? []).map((gear) => ({ gear })),
    trophies: ours ? view.base.trophies : 0, buff: ours && view.base.buffUntil > view.tick ? view.base.buffTimes : 1,
    formation: it.formed ? FORMATIONS[it.formed].effects : {}, upgrades: it.upgrades ?? 0,
  }
}

export type Numbers = { damage: number; every: number; reach: number; speed: number; splash: number }

export function numbersOf(view: View, it: Seen): Numbers {
  const stats = kindOf(it.kind)
  const strong = strongFrom(view, it)
  const monster = it.team === null && stats.shape === 'body'
  return {
    damage: monster ? monsterDamage(it.kind as BodyKind, view.tick / TICKS_PER_SECOND, view.bigMonster.fallen, it.tough === true) * (it.times?.damage ?? 1) : damageBy(strong),
    every: (stats.attack?.cooldown ?? 0) / rateBy(strong),
    reach: reachBy(strong),
    speed: speedBy(strong),
    splash: splashBy(strong),
  }
}

export type Change = { of: 'health' | 'damage' | 'attack speed' | 'range' | 'burst' | 'speed' | 'healing'; times: number }
export type Boost = { from: TalentId | 'teamLevel' | 'level' | 'trophies' | 'bigMonster' | 'upgrades'; changes: Change[] }

const measured = (it: Strong): Record<Change['of'], number> => ({
  health: it.kind === 'core' ? 1 : healthOf(it), damage: damageBy(it), 'attack speed': kindOf(it.kind).attack ? rateBy(it) : 1, range: reachBy(it), burst: splashBy(it), speed: speedBy(it), healing: healBy(it),
})

/** Each thing that makes it stronger, and by how much: what it would lose without it. Gear and formations show by themselves. */
export function boostsOf(strong: Strong): Boost[] {
  const now = measured(strong)
  const without = (from: Boost['from'], less: Partial<Strong>): Boost[] => {
    const then = measured({ ...strong, ...less })
    const changes = (Object.keys(now) as Change['of'][]).filter((of) => now[of] > then[of] * 1.001).map((of) => ({ of, times: now[of] / then[of] }))
    return changes.length ? [{ from, changes }] : []
  }
  return [
    ...without('level', { level: 1 }),
    ...without('teamLevel', { teamLevel: 1 }),
    ...TALENT_IDS.filter((id) => strong.picks.includes(id)).flatMap((id) => without(id, { picks: strong.picks.filter((it) => it !== id) })),
    ...without('upgrades', { upgrades: 0 }),
    ...without('trophies', { trophies: 0 }),
    ...without('bigMonster', { buff: 1 }),
  ]
}

/** Every hero counts as one, and so does every building without a gun. */
export type Rival = BodyKind | BuildingKind | 'champions' | 'buildings'
const RIVALS: readonly Kind[] = ['champion', ...BODY_KINDS.filter((kind) => ['army', 'builder'].includes(bodyRole(kind)!)), ...BUILDING_KINDS.filter(isTower)]

export type Matchups = { good: Rival[]; bad: Rival[] }

/** Worth saying from here, as a share of an ordinary hit. */
const MUCH = 1.15
const LITTLE = 0.7
/** Counted for bursts against small Units, which come in crowds. */
const CROWD = 1.25

/** How well `a` does against `b`: 1 is as well as anyone. */
function edge(a: Kind, b: Kind): number {
  const { attack } = kindOf(a)
  const other = kindOf(b)
  const back = other.attack ? againstKind(other.attack, a) : 1
  // what's made to break buildings hits everyone weakly, so that says nothing
  const shrugs = attack && back < LITTLE && !(other.shape === 'body' && other.prefers === 'buildings') ? 1 / back : 1
  if (!attack) return shrugs
  // a Tower made for it beats what breaks buildings
  const hits = other.shape === 'body' ? againstKind(attack, b) : back > MUCH ? 1 : (attack.againstBuildings ?? 1)
  const bursts = attack.splash && hits >= 1 && other.shape === 'body' && other.role === 'army' && other.population === 1 ? CROWD : 1
  return Math.max(shrugs, hits * bursts)
}

function beats(a: Kind, b: Kind): boolean {
  const [good, back] = [edge(a, b), edge(b, a)]
  return good >= MUCH && (back <= 1 || good >= back * CROWD)
}

/** What it's good against, and what's good against it. Read from the numbers it fights with, so it's true after they change. */
export function matchupsOf(kind: Kind): Matchups {
  const stats = kindOf(kind)
  const role = bodyRole(kind)
  if (role === 'monster' || (role === null && !isTower(kind))) return { good: [], bad: [] }
  const me: Kind = role === 'champion' ? 'champion' : kind
  const named = (it: Kind): Rival => (it === 'champion' ? 'champions' : (it as Rival))
  const breaks = (stats.attack?.againstBuildings ?? 1) >= MUCH
  const good = RIVALS.filter((it) => it !== me && beats(me, it) && !(breaks && kindOf(it).shape === 'building')).map(named)
  return { good: breaks ? [...good, 'buildings'] : good, bad: RIVALS.filter((it) => it !== me && beats(it, me)).map(named) }
}

/** What stands in the way of removing one of your own buildings, or null. */
export function whyItStays({ view }: Known, it: Seen): string | null {
  const { inside, health, maxHealth, built = 1 } = it
  if (!inside) return null
  const kind = it.kind as BuildingKind
  return whyNotRemove({
    kind, items: heldIn(it),
    space: TUNING.inventory.holds - countOf(view.you.inventory),
    locked: Math.max(0, Math.ceil((inside.lockedUntil - view.tick) / TICKS_PER_SECOND)),
    whole: built < 1 || health >= maxHealth * TUNING.building.repairBelow,
  })
}

/** What one of your own holds, what's on its way through it included. */
function heldIn({ kind, set = null, inside, carrying, crossing = [] }: Seen): Counts {
  if (!inside) return {}
  const carried = [...(carrying ? [carrying] : []), ...crossing].map(({ item }) => item)
  return itemsHeld({ kind: kind as BuildingKind, set, stock: inside.stock, ready: inside.ready, working: inside.busy, carried })
}

/** Why one of your own can't be set to this where it stands, or null. Whether you have the talent for it is another matter. */
export function whyNotSetHere(known: Known, it: Seen, made: Product): string | null {
  const kind = it.kind as BuildingKind
  if (kind === 'collector') {
    const site = known.site()
    const { first } = known.buildings.find(({ id }) => id === it.id)!
    const not = whyNotCollect({ ...site, collectors: site.collectors.filter((other) => !sameTile(other.first, first)) }, first, made)
    if (not) return not
  }
  return whyNotSwitch(toLeave(heldIn(it), { kind, set: made }), TUNING.inventory.holds - countOf(known.view.you.inventory))
}

/** Yours to remove: anything you built. A Core has no owner. */
export const mayRemove = (view: View, it: Seen): boolean => kindOf(it.kind).shape === 'building' && it.owner === view.you.player

/** Whether this Player removes buildings at all: with Roles, only an Engineer does. */
export const removes = (view: View): boolean => mayDo(roleOf(view), 'remove')

type NodeKind = MapNode['kind']
/** Something of the ground that was clicked, and the tile it was clicked on. A Camp's is its middle. */
export type Spot = { tile: number; is: Land['is'] | 'thorns' }
export const isCamp = (is: Spot['is']): is is Camp['kind'] => Object.hasOwn(CAMPS, is)

export const GROUND_NAMES: Readonly<Record<NodeKind | Barrier | 'lair', string>> = { lair: 'Lair', gold: 'Gold vein', rock: 'Rock', forest: 'Forest', iron: 'Iron ore', coal: 'Coal', rocks: 'Boulders', mountain: 'Mountain', river: 'River', thorns: 'Thorns' }

export const BARRIER_SAYS: Readonly<Record<Barrier, string>> = {
  rocks: 'In the way. Nobody can use or clear them',
  mountain: 'Nobody gets over it, or sees past it',
  river: 'Nobody gets over it, except at a crossing. Shots do',
  thorns: 'Nobody gets through while its guards live. After that it stays open',
}

/** Nothing hurts a Lair. */
export const LAIR_SAYS: readonly string[] = [
  "The monster lord's minions come out of here, and go for your base", 'It can\'t be destroyed. They stop when he comes himself',
]

/** Who guards a Camp or a crossing: `1 Brute and 2 Beasts`. */
export function guardsSay(members: readonly BodyKind[]): string {
  const counts = [...new Set(members)].map((kind) => ({ kind, count: members.filter((it) => it === kind).length }))
  return counts.map(({ kind, count }) => `${count} ${kindOf(kind).name}${count > 1 ? 's' : ''}`).join(' and ')
}

/** What a patch of ground is, for pointing at it. The rest is a click away. A Camp's monsters speak for themselves. */
export function groundSays(is: Spot['is']): { name: string; lines: string[] } | null {
  if (isCamp(is)) return null
  const name = GROUND_NAMES[is]
  if (is === 'lair') return { name, lines: [...LAIR_SAYS] }
  if (is === 'thorns') return { name, lines: [guardsSay(GATE_GUARDS), BARRIER_SAYS.thorns] }
  if (isBarrier(is)) return { name, lines: [BARRIER_SAYS[is]] }
  return { name, lines: [`Build a ${buildingOf('collector').name} beside it to get ${productName(collectedFrom(is))}`] }
}

/** A Camp is this many tiles across, to click on. */
const CAMP_ACROSS = 3

/** What lies there, as far as your Team knows. A building there hides it. */
export function spotAt({ map, standingOn }: Pick<Known, 'map' | 'standingOn'>, at: Point): Spot | null {
  const under = tileUnder(map, at)
  if (!onGrid(map, under)) return null
  const tile = indexOf(map, under)
  if (standingOn(tile)) return null
  const survey = surveyOf(map)
  const is = survey.node[tile] ?? barrierAt(survey, tile)
  if (is) return { tile, is }
  const lair = map.lairs.find((it) => Math.max(Math.abs(it.x - under.x), Math.abs(it.y - under.y)) <= LORD.lairAcross >> 1)
  if (lair) return { tile: indexOf(map, lair), is: 'lair' }
  const camp = map.camps.find((it) => Math.max(Math.abs(it.x - under.x), Math.abs(it.y - under.y)) <= CAMP_ACROSS >> 1)
  return camp ? { tile: indexOf(map, camp), is: camp.kind } : null
}

/** Every tile of the same patch, for a line round it. Of a mountain or river only the one, as they go right across the map. */
export function patchOf(map: GameMap, { tile, is }: Spot): ReadonlySet<number> {
  if (is === 'mountain' || is === 'river' || is === 'lair') return new Set([tile])
  const survey = surveyOf(map)
  const same = (at: number): boolean => (survey.node[at] ?? barrierAt(survey, at)) === is
  const found = new Set<number>()
  const next = [tile]
  for (let at = next.pop(); at !== undefined; at = next.pop()) {
    if (found.has(at) || !same(at)) continue
    found.add(at)
    const from = { x: at % map.width, y: Math.floor(at / map.width) }
    for (const dir of DIRS) {
      const to = stepFrom(from, dir)
      if (onGrid(map, to)) next.push(indexOf(map, to))
    }
  }
  return found
}

/** What beating these guards pays your Team. */
export function guardsWorth(members: readonly BodyKind[], xpTimes = 1): Worth {
  const each = members.map((kind) => worthOf(kind, xpTimes))
  return { gold: each.reduce((sum, { gold }) => sum + gold, 0), xp: each.reduce((sum, { xp }) => sum + xp, 0) }
}
