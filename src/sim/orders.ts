// Everything a Player can ask for. People and AI send the same Orders.
// `units` are the sender's own. Without them, an Order is for their Champion, and what's done by hand is for whoever does it: systems/hands.ts.

import type { EntityId, PlayerId, Point, TeamId } from './basics.ts'
import type { Slot } from './content/abilities.ts'
import type { GearButton, GearId } from './content/gear.ts'
import type { FormationKind } from './content/formations.ts'
import { bodyOf, buildingOf, type BodyKind, type BuildingKind, type Product } from './content/kinds.ts'
import type { Item } from './content/items.ts'
import type { SignalKind } from './content/signals.ts'
import type { TalentId } from './content/talents.ts'
import { TUNING } from './content/tuning.ts'
import type { UnitKind } from './content/upgrades.ts'
import { standingSpot } from './map/paths.ts'
import { keepsFacing, marchTogether, rowsFor, wayTo } from './shared/sending.ts'
import { abilityOn } from './shared/gear.ts'
import { nobodyThere } from './shared/placement.ts'
import { hasChampion, whyNotYours } from './shared/roles.ts'
import type { Need, Purpose } from './shared/requests.ts'
import { boughtOf } from './shared/upgrades.ts'
import type { Dir, Tile } from './shared/tiles.ts'
import { comeBackAt } from './systems/champions.ts'
import { cast, moves, pressGear } from './systems/abilities.ts'
import { castArmy } from './systems/army-abilities.ts'
import { build, buildLine, clearWreck, needsWork, remove, repair, setTo } from './systems/building.ts'
import { buyTalent, gift, setRally, train, untrain } from './systems/economy.ts'
import { buildersOf, handsFor, takeOn } from './systems/hands.ts'
import { make, reachesInto, trade } from './systems/inventory.ts'
import { snap, wins } from './systems/geometry.ts'
import { halt, setOff, type Trip } from './systems/movement.ts'
import { tellPlayer } from './systems/notices.ts'
import { answer, ask, askDefense, gotIt, unask } from './systems/requests.ts'
import { signal } from './systems/signals.ts'
import { asSent, changeFormation, lags } from './systems/regroup.ts'
import { buyGear, sellGear } from './systems/shop.ts'
import { buyUpgrade } from './systems/upgrades.ts'
import { recall } from './systems/recall.ts'
import { whyNotOpen } from './systems/relics.ts'
import { isBuilt } from './systems/stats.ts'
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
  /** An Army player's is done by these Units, or the whole army. */
  | { type: 'cast'; slot: Slot; to: Point; units?: EntityId[] }
  /** `first` is the first tile of its footprint, and `set` what it's to make or collect. A Collector without it takes what's nearest. */
  | { type: 'build'; kind: BuildingKind; first: Tile; dir: Dir; set?: Product; units?: EntityId[] }
  /** A drag. `turn` is the last Belt's way, if it was turned by hand. */
  | { type: 'line'; kind: BuildingKind; path: Tile[]; turn: Dir | null; units?: EntityId[] }
  | { type: 'remove'; target: EntityId }
  /** What one of their buildings makes or collects from now on. */
  | { type: 'set'; target: EntityId; make: Product }
  /** Wreckage, put right. */
  | { type: 'repair'; targets: EntityId[]; units?: EntityId[] }
  | { type: 'clearWreck'; target: EntityId }
  /** At their Team's Core or a Mini-Core of it. Without `at`, where the fewest are ahead of it. */
  | { type: 'train'; kind: BodyKind; at?: EntityId }
  /** Only what they ordered themselves. */
  | { type: 'untrain'; from: EntityId; job: number }
  /** Without `at`, for the Core and every Mini-Core that's theirs to send from. */
  | { type: 'rally'; to: Point; at?: EntityId }
  | { type: 'talent'; talent: TalentId }
  /** The next one for this kind of their Units, from anywhere. */
  | { type: 'upgrade'; kind: UnitKind }
  /** At the Shop, with every part it still lacks. */
  | { type: 'buyGear'; gear: GearId }
  | { type: 'sellGear'; gear: GearId }
  | { type: 'pressGear'; button: GearButton; to: Point }
  | { type: 'gift'; player: PlayerId; gold: number }
  /** For the Builders of theirs in `units`. Without any, for their Champion, or with Roles a Builder, as are the next three. */
  | { type: 'work'; target: EntityId; units?: EntityId[] }
  /** Everything there's a use for. */
  | { type: 'handIn'; target: EntityId; units?: EntityId[] }
  /** So many of one thing, into a building or out of it. */
  | { type: 'trade'; target: EntityId; item: Item; count: number; into: boolean; units?: EntityId[] }
  /** What's carried and set down, made into the inventory. */
  | { type: 'make'; kind: BuildingKind; count: number }
  | { type: 'pickUp'; to: Point; units?: EntityId[] }
  /** The chest of a Relic their Team knows of, for their Champion. */
  | { type: 'open'; target: EntityId }
  /** Their Champion, home. */
  /** Home, or to the flag on this tile, also while it's recalling already. */
  | { type: 'recall'; flag?: number }
  /** Where their Champion comes back from now on: this Mini-Core of their Team's, or without `at` the Core. */
  | { type: 'comeBack'; at?: EntityId }
  /** Of teammates: `count` is as many as it takes in all, or without `for`, how many more. */
  | { type: 'ask'; need: Need; count: number; for: Purpose | null }
  /** For defense of a place, or of a building of their Team's. A Belt stands for its whole line. */
  | { type: 'askDefense'; to: Point; at?: EntityId }
  /** On it, or can't. */
  | { type: 'answer'; request: number; can: boolean }
  /** Their own part of it. */
  | { type: 'unask'; request: number }
  /** To teammates, about a place. */
  | { type: 'signal'; kind: SignalKind; to: Point }

/** Orders with the same key replace each other within a tick. Null never replaces. */
export function orderKey(order: Order): string | null {
  switch (order.type) {
    case 'cast':
      return `cast ${order.slot}`
    case 'pressGear':
      return `press ${order.button}`
    case 'move':
    case 'attackMove':
    case 'attack':
    case 'stop':
    case 'hold':
    case 'work':
    case 'handIn':
    case 'pickUp':
      return order.units ? [...order.units].sort((a, b) => a - b).join() : 'champion'
    case 'open':
    case 'recall':
      return 'champion'
    default:
      return null
  }
}

/** Whether it moves its own Champion at once, by an ability. Those go before every other Order. */
export const movesChampion = (player: Player, order: Order): boolean =>
  order.type === 'cast' ? moves(player.abilities[order.slot]) : order.type === 'pressGear' && moves(abilityOn(player.gear, order.button))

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
    const named = order.units ?? (player.champion === null ? [] : [player.champion])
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
  const notYours = whyNotYours(player.role, order)
  if (notYours) {
    tellPlayer(world, from, notYours)
    return
  }
  if (order.type === 'cast' && player.role === 'army') {
    const why = castArmy(world, player, order.slot, order.to, order.units ? whoFor(world, from, order.units) : null)
    if (why) tellPlayer(world, from, why)
    return
  }
  if (order.type === 'cast') {
    cast(world, player, order.slot, order.to)
    return
  }
  if (order.type === 'pressGear') {
    pressGear(world, player, order.button, order.to)
    return
  }
  if (order.type !== 'move' && order.type !== 'attackMove' && order.type !== 'attack' && order.type !== 'stop' && order.type !== 'hold') {
    const why = doOther(world, player, order)
    if (why) tellPlayer(world, from, why)
    else gotFor(world, player, order)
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
      const ahead = keepsFacing(bodies.map(asSent), at, true) ?? wayTo(bodies, at).way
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

/** What was just paid for needs no more asking for. A building's is ended where it's put down: systems/building.ts. */
function gotFor(world: World, player: Player, order: Order): void {
  if (order.type === 'train') gotIt(world, player, { type: 'train', kind: order.kind })
  else if (order.type === 'upgrade') gotIt(world, player, { type: 'upgrade', kind: order.kind, which: boughtOf(player.upgrades, order.kind) - 1 })
  else if (order.type === 'buyGear') gotIt(world, player, { type: 'gear', gear: order.gear })
  else if (order.type === 'make') gotIt(world, player, { type: 'build', kind: order.kind })
}

/** What anyone keeps in mind on their way to one building. */
const MOST_MOVES = 20

type OtherOrder = Exclude<Order, { type: 'move' | 'attackMove' | 'attack' | 'stop' | 'hold' | 'cast' | 'pressGear' }>

/** Returns why it didn't happen, or null. */
function doOther(world: World, player: Player, order: OtherOrder): string | null {
  switch (order.type) {
    case 'build': return build(world, player, order.kind, order.first, order.dir, order.units, order.set)
    case 'set': return setTo(world, player, order.target, order.make)
    case 'line': return buildLine(world, player, order.kind, order.path, order.turn, order.units)
    case 'remove': return remove(world, player, order.target)
    case 'repair': return repair(world, player, order.targets, order.units)
    case 'clearWreck': return clearWreck(world, player, order.target)
    case 'train': return train(world, player, order.kind, order.at)
    case 'untrain': return untrain(world, player, order.from, order.job)
    case 'rally': return setRally(world, player, order.to, order.at)
    case 'talent': return buyTalent(world, player, order.talent)
    case 'upgrade': return buyUpgrade(world, player, order.kind)
    case 'buyGear': return buyGear(world, player, order.gear)
    case 'sellGear': return sellGear(world, player, order.gear)
    case 'make': return make(world, player, order.kind, order.count)
    case 'formation': {
      changeFormation(world, player.team, whoFor(world, player.id, order.units), order.formation, order.together)
      return null
    }
    case 'ask': return ask(world, player, order.need, order.count, order.for)
    case 'askDefense': return askDefense(world, player, order.to, order.at)
    case 'answer': return answer(world, player, order.request, order.can)
    case 'unask': return unask(world, player, order.request)
    case 'signal': return signal(world, player, order.kind, order.to)
    case 'recall': return recall(world, player, order.flag)
    case 'comeBack': return comeBackAt(world, player, order.at)
    case 'gift': return gift(world, player, order.player, order.gold)
    case 'work':
    case 'handIn': {
      const building = world.entities.get(order.target)
      if (building?.shape !== 'building' || building.team !== player.team) return null
      // what goes up by itself wants nobody
      const picked = order.type === 'work' && order.units ? buildersOf(world, player).filter((body) => order.units!.includes(body.id)) : []
      if (picked.length) {
        if (needsWork(building) && (isBuilt(building) || !buildingOf(building.kind).item)) for (const body of picked) takeOn(body, building)
        return null
      }
      const hands = handsFor(world, player, order.units, building)
      if (!hands[0]) return hasChampion(player.role) ? null : nobodyThere(player.role)
      if (order.type === 'work' && !needsWork(building)) return null
      if (order.type === 'work' && !hasChampion(player.role)) {
        if (isBuilt(building) || !buildingOf(building.kind).item) takeOn(hands[0], building)
        return null
      }
      // Builders asked twice still go on one errand
      if (order.type === 'handIn' && !hasChampion(player.role) && hands.some(({ task }) => task.do === 'handIn' && task.target === building.id)) return null
      tell(hands[0], { do: order.type, target: building.id })
      hands[0].searchAt = 0
      return null
    }
    case 'trade': {
      const building = world.entities.get(order.target)
      if (building?.shape !== 'building' || building.team !== player.team) return null
      const hands = handsFor(world, player, order.units, building)
      if (!hands[0]) return nobodyThere(player.role)
      const move = { item: order.item, count: order.count, into: order.into }
      if (hands.some((body) => reachesInto(world, body, building))) {
        trade(world, player, building, move) // and whatever it was doing carries on
        return null
      }
      // one on its way there already takes this along
      for (const { task } of hands) {
        if (task.do !== 'trade' || task.target !== building.id || task.moves.length >= MOST_MOVES) continue
        task.moves.push(move)
        return null
      }
      tell(hands[0], { do: 'trade', target: building.id, moves: [move] })
      hands[0].searchAt = 0
      return null
    }
    case 'pickUp': {
      const [body] = handsFor(world, player, order.units, order.to)
      if (!body) return hasChampion(player.role) ? null : nobodyThere(player.role)
      tell(body, { do: 'pickUp', to: order.to })
      body.searchAt = 0
      return null
    }
    case 'open': {
      const champion = championOf(world, player.id)
      const known = world.teams[player.team].knownRelics.get(order.target)
      if (!champion || !known) return null
      // clicked again: it goes on, and doesn't start over
      if (champion.task.do === 'open' && champion.task.relic === order.target) return null
      const why = whyNotOpen(player, known)
      if (why) return why
      tell(champion, { do: 'open', relic: order.target, told: false })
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

/** Sends a group off, each to a place of its own: in rows to fight, Together or along a line, and otherwise in a square. */
function march(world: World, team: TeamId, bodies: Body[], { type, to, from }: Extract<Order, { type: 'move' | 'attackMove' }>): void {
  const { forward, ground } = world.teams[team]
  const rows = rowsFor(ground, bodies.map(asSent), { type, to, from }, forward)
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
