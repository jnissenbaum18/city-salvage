// Everything a Player can ask for. People and AI send the same Orders.
// `units` are the sender's own. Without them, an Order is for their Champion.

import type { EntityId, PlayerId, Point, TeamId } from './basics.ts'
import type { Slot } from './content/abilities.ts'
import { RELICS, type RelicId } from './content/relics.ts'
import type { FormationKind } from './content/formations.ts'
import { bodyOf, type BodyKind, type BuildingKind } from './content/kinds.ts'
import type { Item } from './content/items.ts'
import type { TalentId } from './content/talents.ts'
import { TUNING } from './content/tuning.ts'
import { standingSpot } from './map/paths.ts'
import { standInRows } from './shared/formation.ts'
import type { GearKind } from './shared/prices.ts'
import type { Dir, Tile } from './shared/tiles.ts'
import { cast, moves, useRelic } from './systems/abilities.ts'
import { build, buildLine, clearWreck, needsWork, remove, repair } from './systems/building.ts'
import { buyTalent, gift, setRally, train, untrain } from './systems/economy.ts'
import { make, reachesInto, trade } from './systems/inventory.ts'
import { isArmy } from './systems/formations.ts'
import { snap, wins } from './systems/geometry.ts'
import { halt, setOff, type Trip } from './systems/movement.ts'
import { tellPlayer } from './systems/notices.ts'
import { changeFormation, keepsFacing, lags, wayTo } from './systems/regroup.ts'
import { buyGear, buyRelic, sellRelic } from './systems/shop.ts'
import { canSee } from './systems/vision.ts'
import { championOf, type Body, type Player, type World } from './world.ts'

export type Order =
  /** With `from`, along the line drawn from there to `to`: shared/formation.ts. */
  | { type: 'move'; to: Point; from?: Point; units?: EntityId[] }
  | { type: 'attackMove'; to: Point; from?: Point; units?: EntityId[] }
  | { type: 'attack'; target: EntityId; units?: EntityId[] }
  | { type: 'stop'; units?: EntityId[] }
  /** Until another Order. */
  | { type: 'hold'; units?: EntityId[] }
  /** How army Units stand, and whether they march Together or each at its own speed. It interrupts nothing. */
  | { type: 'formation'; formation?: FormationKind; together?: boolean; units: EntityId[] }
  | { type: 'cast'; slot: Slot; to: Point }
  /** `first` is the first tile of its footprint. */
  | { type: 'build'; kind: BuildingKind; first: Tile; dir: Dir }
  /** A drag. `turn` is the last Belt's way, if it was turned by hand. */
  | { type: 'line'; kind: BuildingKind; path: Tile[]; turn: Dir | null }
  | { type: 'remove'; target: EntityId }
  /** Wreckage, put right. */
  | { type: 'repair'; targets: EntityId[] }
  | { type: 'clearWreck'; target: EntityId }
  /** At their Team's Core or a Barracks of theirs. Without `at`, where the fewest are ahead of it. */
  | { type: 'train'; kind: BodyKind; at?: EntityId }
  /** Only what they ordered themselves. */
  | { type: 'untrain'; from: EntityId; job: number }
  /** Without `at`, for the Core and all their Barracks. */
  | { type: 'rally'; to: Point; at?: EntityId }
  | { type: 'talent'; talent: TalentId }
  /** The next level, at the shop. */
  | { type: 'gear'; gear: GearKind }
  | { type: 'buyRelic'; relic: RelicId }
  | { type: 'sellRelic'; relic: RelicId }
  /** Its ability. */
  | { type: 'useRelic'; relic: RelicId; to: Point }
  | { type: 'gift'; player: PlayerId; gold: number }
  /** For their Champion. */
  | { type: 'work'; target: EntityId }
  /** Everything there's a use for. */
  | { type: 'handIn'; target: EntityId }
  /** So many of one thing, into a building or out of it. */
  | { type: 'trade'; target: EntityId; item: Item; count: number; into: boolean }
  /** What's carried and set down, made into the inventory. */
  | { type: 'make'; kind: BuildingKind; count: number }
  | { type: 'pickUp'; to: Point }

/** Orders with the same key replace each other within a tick. Null never replaces. */
export function orderKey(order: Order): string | null {
  switch (order.type) {
    case 'cast':
      return `cast ${order.slot}`
    case 'useRelic':
      return `use ${order.relic}`
    case 'move':
    case 'attackMove':
    case 'attack':
    case 'stop':
    case 'hold':
      return order.units ? [...order.units].sort((a, b) => a - b).join() : 'champion'
    case 'work':
    case 'handIn':
    case 'pickUp':
      return 'champion'
    default:
      return null
  }
}

/** Whether it moves its own Champion at once, by an ability. Those go before every other Order. */
export const movesChampion = (player: Player, order: Order): boolean =>
  order.type === 'cast' ? moves(player.abilities[order.slot]) : order.type === 'useRelic' && moves(RELICS[order.relic].ability)

/**
 * One tick's Orders from one Player, without what later ones overrule: each Unit walks only where the last
 * Order to move it says, so overlapping groups can't ask for a search each.
 */
export function withoutOverruled(world: World, player: Player, orders: readonly Order[]): Order[] {
  const claimed = new Set<EntityId>()
  const kept: Order[] = []
  for (let i = orders.length - 1; i >= 0; i--) {
    const order = orders[i]!
    if (order.type !== 'move' && order.type !== 'attackMove' && order.type !== 'stop' && order.type !== 'hold') {
      kept.push(order)
      continue
    }
    const named = order.units ?? [player.champion]
    const left = named.filter((id) => !claimed.has(id))
    if (left.length === 0) continue
    kept.push(left.length === named.length ? order : { ...order, units: left })
    for (const id of left) {
      const body = world.entities.get(id)
      if (body?.shape !== 'body' || body.owner !== player.id) continue
      // Builders don't attack-move or hold, so an earlier move of theirs stands
      if ((order.type === 'attackMove' || order.type === 'hold') && bodyOf(body.kind).role === 'builder') continue
      claimed.add(id)
    }
  }
  return kept.reverse()
}

export function applyOrder(world: World, from: PlayerId, order: Order): void {
  const player = world.players.get(from)
  if (!player) return
  if (order.type === 'cast') {
    cast(world, player, order.slot, order.to)
    return
  }
  if (order.type === 'useRelic') {
    useRelic(world, player, order.relic, order.to)
    return
  }
  if (order.type !== 'move' && order.type !== 'attackMove' && order.type !== 'attack' && order.type !== 'stop' && order.type !== 'hold') {
    const why = doOther(world, player, order)
    if (why) tellPlayer(world, from, why)
    return
  }
  let bodies = whoFor(world, from, order.units)
  if (order.type === 'attack' || order.type === 'attackMove' || order.type === 'hold') bodies = bodies.filter((body) => bodyOf(body.kind).role !== 'builder')
  if (bodies.length === 0) return

  switch (order.type) {
    case 'move':
    case 'attackMove':
      march(world, player.team, bodies, order)
      return
    case 'attack': {
      const team = world.teams[player.team]
      const target = world.entities.get(order.target)
      const seen = target !== undefined && target.team !== player.team && canSee(world.map, team, target)
      // nothing can be attacked by guessing ids: only what's seen, and buildings that are remembered
      if (!seen && !team.remembered.has(order.target)) return
      const at = seen ? target : team.remembered.get(order.target)!
      const far = marchTogether(bodies) ? lags(bodies, at) : null
      const ahead = keepsFacing(bodies, at, true) ?? wayTo(bodies, at).way
      const march = ++world.marches
      bodies.forEach((body, i) => {
        tell(body, far ? { do: 'attack', target: order.target, march, lag: far[i]! } : { do: 'attack', target: order.target })
        body.searchAt = 0
        body.rows = bodies.length > 1 ? { march, ahead, to: null } : null
      })
      return
    }
    case 'stop':
    case 'hold':
      for (const body of bodies) {
        // one still finding its place in a row holds that place
        const settling = order.type === 'hold' && body.task.do === 'idle' && body.task.tidyUntil !== undefined && !body.chasing
        if (!settling) body.post = { x: body.x, y: body.y }
        // its place in a row is where it stands now
        if (body.rows && body.task.do !== 'idle' && body.task.do !== 'hold') body.rows = { ...body.rows, to: null }
        tell(body, { do: order.type === 'hold' ? 'hold' : 'idle' })
      }
  }
}

/** What a Champion keeps in mind on its way to one building. */
const MOST_MOVES = 20

type OtherOrder = Exclude<Order, { type: 'move' | 'attackMove' | 'attack' | 'stop' | 'hold' | 'cast' | 'useRelic' }>

/** Returns why it didn't happen, or null. */
function doOther(world: World, player: Player, order: OtherOrder): string | null {
  switch (order.type) {
    case 'build': return build(world, player, order.kind, order.first, order.dir)
    case 'line': return buildLine(world, player, order.kind, order.path, order.turn)
    case 'remove': return remove(world, player, order.target)
    case 'repair': return repair(world, player, order.targets)
    case 'clearWreck': return clearWreck(world, player, order.target)
    case 'train': return train(world, player, order.kind, order.at)
    case 'untrain': return untrain(world, player, order.from, order.job)
    case 'rally': return setRally(world, player, order.to, order.at)
    case 'talent': return buyTalent(world, player, order.talent)
    case 'gear': return buyGear(world, player, order.gear)
    case 'buyRelic': return buyRelic(world, player, order.relic)
    case 'sellRelic': return sellRelic(world, player, order.relic)
    case 'make': return make(world, player, order.kind, order.count)
    case 'formation': {
      changeFormation(world, player.team, whoFor(world, player.id, order.units), order.formation, order.together)
      return null
    }
    case 'gift': return gift(world, player, order.player, order.gold)
    case 'work':
    case 'handIn': {
      const champion = championOf(world, player.id)
      const building = world.entities.get(order.target)
      if (!champion || building?.shape !== 'building' || building.team !== player.team) return null
      if (order.type === 'work' && !needsWork(building)) return null
      tell(champion, { do: order.type, target: building.id })
      champion.searchAt = 0
      return null
    }
    case 'trade': {
      const champion = championOf(world, player.id)
      const building = world.entities.get(order.target)
      if (building?.shape !== 'building' || building.team !== player.team) return null
      if (!champion) return 'Your Champion is down'
      const move = { item: order.item, count: order.count, into: order.into }
      if (reachesInto(world, champion, building)) {
        trade(world, player, building, move) // and whatever it was doing carries on
        return null
      }
      const { task } = champion
      if (task.do === 'trade' && task.target === building.id && task.moves.length < MOST_MOVES) task.moves.push(move)
      else {
        tell(champion, { do: 'trade', target: building.id, moves: [move] })
        champion.searchAt = 0
      }
      return null
    }
    case 'pickUp': {
      const champion = championOf(world, player.id)
      if (!champion) return null
      tell(champion, { do: 'pickUp', to: order.to })
      champion.searchAt = 0
      return null
    }
  }
}

/** Only ever the sender's own: an Order can't move someone else's. */
function whoFor(world: World, from: PlayerId, units: EntityId[] | undefined): Body[] {
  if (!units) {
    const champion = championOf(world, from)
    return champion ? [champion] : []
  }
  const found: Body[] = []
  for (const id of new Set(units)) {
    const entity = world.entities.get(id)
    if (entity?.shape === 'body' && entity.owner === from && bodyOf(entity.kind).role !== 'turret') found.push(entity)
  }
  return found
}

function tell(body: Body, task: Body['task']): void {
  halt(body)
  body.task = task
  body.target = null
  body.job = null
  body.chasing = null
  body.lookAt = 0
}

const marchTogether = (bodies: readonly Body[]): boolean => bodies.filter((body) => body.together && isArmy(body)).length > 1

/** Sends a group off, each to a place of its own: in rows to fight, Together or along a line, and otherwise in a square. */
function march(world: World, team: TeamId, bodies: Body[], { type, to, from }: Extract<Order, { type: 'move' | 'attackMove' }>): void {
  const { forward, ground } = world.teams[team]
  const inRows = type === 'attackMove' || from !== undefined || marchTogether(bodies)
  const rows = inRows ? standInRows(ground, bodies, to, from, forward, from ? undefined : keepsFacing(bodies, to, type === 'attackMove')) : null
  const places = rows?.places ?? inSquare(world, team, bodies, to)
  const march = ++world.marches
  const trips = bodies.map((body, i): Trip => {
    const spot = places[i]!
    // alone, it stays facing the way it came
    tell(body, rows && bodies.length > 1 ? { do: type, to: spot, march, facing: rows.facing } : { do: type, to: spot, march })
    body.rows = rows && bodies.length > 1 ? { march, ahead: rows.ahead, to, ...(from && { from }) } : null
    return { body, to: spot, errand: 'task', shared: 'order' }
  })
  setOff(world, trips)
}

/** Facing its Team's way, so both Teams' groups stand the same. */
function inSquare(world: World, team: TeamId, bodies: Body[], to: Point): Point[] {
  const { forward, ground } = world.teams[team]
  // by where they stand, and never by how they were listed: ids are scattered, so that would favor a Team at random
  const sorted = [...bodies].sort(
    (a, b) => bodyOf(a.kind).radius - bodyOf(b.kind).radius || (wins(a, b, forward) ? -1 : wins(b, a, forward) ? 1 : 0),
  )
  const across = Math.ceil(Math.sqrt(sorted.length))
  const gap = TUNING.formation * forward
  const places = new Map<Body, Point>()
  sorted.forEach((body, i) => {
    const wanted = {
      x: sorted.length > 1 ? to.x + ((i % across) - (across - 1) / 2) * gap : to.x,
      y: sorted.length > 1 ? to.y + (Math.floor(i / across) - (across - 1) / 2) * gap : to.y,
    }
    snap(world.map, wanted)
    places.set(body, standingSpot(ground, wanted, bodyOf(body.kind).radius, body))
  })
  return bodies.map((body) => places.get(body)!)
}
