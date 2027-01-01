// A computer player's base: what to build, train and buy.

import { distance, ticks, type Point } from '../sim/basics.ts'
import { GOODS, type Good, type Item } from '../sim/content/items.ts'
import { BUILDING_KINDS, bodyOf, buildingOf, type BodyKind, type BuildingKind } from '../sim/content/kinds.ts'
import type { HeroKind } from '../sim/content/heroes.ts'
import { BRANCHES, stepsOf, talentOf, type Branch, type Talent } from '../sim/content/talents.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { UNIT_KINDS, type UnitKind } from '../sim/content/upgrades.ts'
import { areaCentre } from '../sim/map/shape.ts'
import type { MapNode } from '../sim/map/types.ts'
import { whyNotPlace } from '../sim/shared/placement.ts'
import { addPrice, priced, priceOf, repairPrice, trainingPrice, whyShort, type Price } from '../sim/shared/prices.ts'
import type { GearId } from '../sim/content/gear.ts'
import { dealFor, goalFor, nextToward, shopperFrom, whyNoPlace, whyNotGear, type Shopper } from '../sim/shared/shop.ts'
import { mayDo, trainsAt, type Role } from '../sim/shared/roles.ts'
import { nextStep, stepsIn, whyLocked, whyNotBuy, whyUntrainable, type Picks } from '../sim/shared/talents.ts'
import { upgraderFrom, whyNotUpgrade } from '../sim/shared/upgrades.ts'
import type { KnownStanding } from '../sim/shared/known.ts'
import { areaOf, centreOf, indexOf, tilesOf, type Tile } from '../sim/shared/tiles.ts'
import type { Order } from '../sim/orders.ts'
import type { Inside } from '../sim/view.ts'
import { factoryGround, fromHome, nodesByDistance, openSpot } from './atlas.ts'
import { ordersFor, planDigger, planFeeder, planJoin, planPair, planTapped, splitLine, type Works } from './lines.ts'
import type { Look } from './mind.ts'
import { AI } from './tuning.ts'

/** Whether an Army player has to get what its better Units need by itself: its Team has next to no factory, and nothing that makes those. */
export function needsSpoils({ known, seconds }: Pick<Look, 'known' | 'seconds'>): boolean {
  const { from, machines } = AI.strictArmy.spoils
  if (known.me.role !== 'army' || seconds < from) return false
  const goods: readonly Item[] = TUNING.spoils.camp.goods
  const made = known.buildings.flatMap(({ kind, team }) => (team === known.view.you.team ? (buildingOf(kind).makes?.item ?? []) : []))
  return made.length < machines && !made.some((item) => goods.includes(item))
}

export function buyTalents(look: Look): void {
  const { mind, known, send, enemies } = look
  const { picks, hero, role } = known.me
  let { points } = known.view.you
  const bought = [...picks]
  if (needsSpoils(look) && whyNotBuy(hero, bought, points, 'spoils', role) === null) {
    send({ type: 'talent', talent: 'spoils' })
    bought.push('spoils')
    points -= talentOf('spoils').points
  }
  while (points > 0) {
    const planned = mind.steps.find((branch, i) => {
      const before = mind.steps.slice(0, i).filter((it) => it === branch).length
      return before === nextStep(hero, bought, branch, role) && canBuyNext(hero, bought, Infinity, branch, role)
    })
    let branch: Branch | undefined = planned
    // the plan done, or all it could want isn't built yet
    branch ??= BRANCHES.find((it) => canBuyNext(hero, bought, points, it, role))
    if (!branch) {
      // at the end of the tree, whatever of it is left
      const left = BRANCHES.flatMap((it) => stepsOf(hero, it, role).flatMap(({ options }) => options)).find(({ id }) => whyNotBuy(hero, bought, points, id, role) === null)
      if (!left) return
      send({ type: 'talent', talent: left.id })
      bought.push(left.id)
      points -= talentOf(left.id).points
      continue
    }
    const step = stepsOf(hero, branch, role)[nextStep(hero, bought, branch, role)]!
    if (step.points > points) return
    const talent = role === 'army' && siegeOf(step.options) || choose(step.options, known.view.players.filter((p) => p.team !== known.view.you.team).flatMap((p) => p.picks), enemies.length, mind.random.next())
    send({ type: 'talent', talent: talent.id })
    bought.push(talent.id)
    points -= step.points
  }
}

function canBuyNext(hero: HeroKind, picks: Picks, points: number, branch: Branch, role: Role | null): boolean {
  const step = stepsOf(hero, branch, role)[nextStep(hero, picks, branch, role)]
  return step !== undefined && step.options.some((talent) => whyNotBuy(hero, picks, points, talent.id, role) === null)
}

/** With Roles, nobody else on its Team can have siege engines. */
const siegeOf = (options: readonly Talent[]): Talent | undefined => options.find(({ id }) => WANTED.some(({ kind }) => bodyOf(kind).needs === id && bodyOf(kind).prefers === 'buildings'))

/** It answers what the other Team has, and otherwise it's chance. */
function choose(options: readonly Talent[], theirs: readonly string[], enemiesSeen: number, chance: number): Talent {
  const first = options[0]!
  const second = options[1]
  if (!second) return first
  switch (first.id) {
    case 'bigCrew': return first
    case 'masterBuilder': return first
    case 'healers':
      if (theirs.includes('strongWalls') || theirs.includes('frostTowers')) return second
      break
    // a base only falls to something that breaks it, if there's anyone to make the parts
    case 'levies': return second
    case 'brawler':
      if (enemiesSeen > 7) return first
      break
    case 'strongWalls':
      if (enemiesSeen > 9) return second
      break
  }
  return chance < 0.5 ? first : second
}

const REFINES = new Map<Item, BuildingKind>()
for (const kind of BUILDING_KINDS) {
  const { makes, needs } = buildingOf(kind)
  if (!makes || needs !== 'engineer') continue
  for (const item of Object.keys(makes.from) as Item[]) if (item === 'rock' || item === 'wood') REFINES.set(item, kind)
}
const refineryFor = (item: Item): BuildingKind | null => REFINES.get(item) ?? null

/** Ahead of the Core and aside, by a Player's place. */
const BARRACKS_AT = [[-190, -120], [-200, 100], [-40, -260], [-60, 250], [190, 20]] as const
const TOWERS_AT = [[370, -60], [370, 130], [250, -300], [250, 310], [450, 30]] as const
const HOUSES_AT = [-330, 0] as const

type Wish =
  | { is: 'single'; kind: BuildingKind; first: Tile }
  | { is: 'works'; works: Works }

/** Builds the next thing, and gives what it's saving for, if it is. */
export function buildBase(look: Look): Price | null {
  const { mind, known, atlas, send } = look
  const { view, me } = known
  const { you, base } = view
  if (mind.pending.length) {
    sendPending(look)
    return mind.saving
  }
  const sites = atlas.ours.filter((it) => !it.built && it.owner === you.player)
  const builders = view.entities.some((it) => it.team === you.team && it.kind === 'builder')
  if (sites.length && !builders) {
    mind.visit = null // its Champion is busy with those
    return null
  }
  if (view.tick < mind.planAt) return mind.saving
  if (mind.team.lead === you.player) {
    const wreck = view.wrecks.find((it) => it.team === you.team && tilesOf(areaOf(known.map, it.kind, it)).every((tile) => known.canSee(indexOf(known.map, tile))) && !whyLocked(me.picks, it.kind) && !whyShort(you.gold, base, repairPrice(me.picks, it.kind)))
    if (wreck) {
      send({ type: 'repair', targets: [wreck.id] })
      mind.planAt = view.tick + ticks(AI.planEvery)
      return repairPrice(me.picks, wreck.kind)
    }
  }
  mind.visit = null
  mind.saving = null
  mind.planAt = view.tick + ticks(AI.planEvery)

  if (!mind.team.keptClear || mind.team.clearFor !== known.map.nodes.length) {
    // what's found later wants room for its lines as well
    mind.team.keptClear = factoryGround(atlas)
    mind.team.clearFor = known.map.nodes.length
  }
  const wish = nextWish(look)
  if (!wish) return null
  const works: Works = wish.is === 'works' ? wish.works : { pieces: [{ kind: wish.kind, first: wish.first, dir: atlas.dirs[0]! }], ways: [] }
  const price = worksPrice(works, me.picks)
  if (whyShort(you.gold, base, price)) {
    mind.saving = price
    return price
  }
  // building needs sight: go and look
  const site = known.site()
  const all = [
    ...works.pieces.map((piece) => ({ kind: piece.kind, first: piece.first as Tile })),
    ...works.ways.flatMap((way) => way.tiles.map((first) => ({ kind: 'belt' as BuildingKind, first }))),
  ]
  for (const { kind, first } of all) {
    const { size } = buildingOf(kind)
    if (tilesOf({ x: first.x, y: first.y, w: size, h: size }).every((tile) => known.canSee(indexOf(known.map, tile)))) continue
    if (wish.is === 'works') {
      // its ends may be too far apart to see at once, so each goes down as the Champion gets there
      mind.pending = ordersFor(works)
      mind.pendingUntil = view.tick + ticks(AI.build.walkFor)
      mind.saving = price
      sendPending(look)
      return price
    }
    mind.visit = centreOf(known.map, kind, first)
    mind.planAt = view.tick
    return price // or it's spent on Units on the way
  }
  if (works.pieces.some((piece) => whyNotPlace(site, piece.kind, piece.first))) return null
  mind.pending = ordersFor(works)
  mind.pendingUntil = view.tick + ticks(AI.build.walkFor)
  sendPending(look)
  return price // spent, though this View doesn't show it yet
}

/** As many as a tick takes, of those in sight. It goes to where the next one is. */
function sendPending({ mind, known, send }: Look): void {
  const most = AI.build.ordersALook
  const { map } = known
  mind.visit = null
  if (known.view.tick > mind.pendingUntil) mind.pending = []
  const seen = (tile: Tile): boolean => known.canSee(indexOf(map, tile))
  let lines = 0
  for (let sent = 0; sent < most.all && mind.pending.length; sent++) {
    const next = mind.pending[0]!
    if (next.type === 'build') {
      const { size } = buildingOf(next.kind)
      if (!tilesOf({ ...next.first, w: size, h: size }).every(seen)) {
        mind.visit = centreOf(map, next.kind, next.first)
        return
      }
    }
    if (next.type === 'line') {
      if (++lines > most.lines) return
      const unseen = next.path.findIndex((tile) => !seen(tile))
      if (unseen >= 0) {
        mind.visit = centreOf(map, next.kind, next.path[unseen]!)
        if (unseen >= AI.build.linePart) {
          const [part, rest] = splitLine(next, unseen)
          mind.pending[0] = rest
          send(part)
        }
        return
      }
    }
    send(mind.pending.shift()!)
  }
}

function worksPrice({ pieces, ways }: Works, picks: Look['known']['me']['picks']): Price {
  const total = priced({ gold: 0 })
  for (const { kind } of pieces) addPrice(total, priceOf(picks, kind))
  for (const { tiles, crosses } of ways) {
    addPrice(total, priceOf(picks, 'belt'), tiles.length)
    addPrice(total, priceOf(picks, 'underpass'), crosses.length)
  }
  return total
}

function nextWish(look: Look): Wish | null {
  const { mind, known, atlas, seconds } = look
  const { view, me, map } = known
  const { you } = view
  const clear = mind.team.keptClear!
  const count = (kind: BuildingKind): number => atlas.ours.filter((it) => it.kind === kind).length
  const myBarracks = atlas.ours.filter((it) => it.kind === 'barracks' && it.owner === you.player)
  const mates = view.players.filter((player) => player.team === you.team)
  const place = mates.findIndex((player) => player.id === you.player)
  const lead = mind.team.lead === you.player
  const engineer = stepsIn(me.picks, 'engineer') > 0
  const single = (kind: BuildingKind, at: Point, kept: ReadonlySet<number> = clear): Wish | null => {
    const first = openSpot(atlas, kind, at, kept)
    return first ? { is: 'single', kind, first } : null
  }
  const search = (job: string, plan: () => Works | null): Works | null => {
    if (view.tick < (mind.retryAt.get(job) ?? 0)) return null
    const works = plan()
    if (!works) mind.retryAt.set(job, view.tick + ticks(AI.retryJob))
    return works
  }
  const home = AI.build.homeNodes * map.tile
  const mineOn = (node: { x: number; y: number }): Wish | null =>
    whyNotPlace(atlas.planning, 'goldMine', node) ? null : { is: 'single', kind: 'goldMine', first: { x: node.x, y: node.y } }
  const homeVeins = nodesByDistance(atlas, atlas.core, (node) => node.kind === 'gold' && !node.contested && distance(areaCentre(map, node), atlas.core) <= home)
  const mines = count('goldMine')
  const near = AI.build.nearNodes * map.tile
  /** A Storage toward something that can't be reached yet, unless one is there already. Without the planks it goes on with the rest. */
  const storageFor = (node: MapNode): Wish | null => {
    const at = areaCentre(map, node)
    const { aroundCore } = TUNING.building
    const most = AI.build.storageReach * map.tile
    const away = distance(at, atlas.core)
    if (away <= aroundCore[view.teamLevels[you.team] - 1]! || count('storage') >= AI.build.mostStorages) return null
    if (atlas.ours.some((it) => it.kind === 'storage' && distance(it, at) <= most)) return null
    if (whyShort(Infinity, view.base, priceOf(me.picks, 'storage'))) return null
    const back = (AI.build.storageBack * map.tile) / away
    const first = openSpot(atlas, 'storage', { x: at.x + (atlas.core.x - at.x) * back, y: at.y + (atlas.core.y - at.y) * back }, clear, { of: at, most })
    return first && { is: 'single', kind: 'storage', first }
  }

  if (lead && mines === 0 && homeVeins[0]) {
    const wish = mineOn(homeVeins[0])
    if (wish) return wish
  }
  if (myBarracks.length === 0) {
    const [ahead, aside] = BARRACKS_AT[place] ?? BARRACKS_AT[0]
    const wish = single('barracks', fromHome(atlas, ahead, aside))
    if (wish || !lead) return wish
  }
  if (
    you.population > you.populationRoom - AI.build.houseWhenRoom &&
    you.populationRoom < AI.build.houseUntil &&
    !whyShort(you.gold, view.base, priceOf(me.picks, 'house')) &&
    !atlas.ours.some((it) => it.kind === 'house' && it.owner === you.player && !it.built)
  ) {
    const wish = single('house', fromHome(atlas, HOUSES_AT[0], HOUSES_AT[1] + (place % 2 ? 160 : -40)))
    if (wish) return wish
  }
  if (!lead) {
    const most = AI.build.mostBarracks[mates.length - 1]!
    return you.gold > AI.build.barracksWith && myBarracks.length < most ? single('barracks', fromHome(atlas, -150, place % 2 ? 190 : -190)) : null
  }

  const veins = nodesByDistance(atlas, atlas.core, (node) => {
    const at = areaCentre(map, node)
    return node.kind === 'gold' && (at.x - (map.width * map.tile) / 2) * atlas.forward <= map.tile * 2
      && !atlas.ours.some((it) => it.kind === 'goldMine' && distance(it, at) < map.tile)
  })
  const nearVeins = veins.filter((node) => !node.contested && distance(areaCentre(map, node), atlas.core) <= near)
  // a second mine as soon as one can be reached
  if (mines < 2) {
    for (const node of nearVeins) {
      const wish = mineOn(node)
      if (wish) return wish
    }
  }
  if (engineer) {
    const joined = search('join', () => planJoin(atlas, refineryFor))
    if (joined) return { is: 'works', works: joined }
    for (const [digger, refinery, nodeKind] of [['quarry', 'masonry', 'rock'], ['lumberCamp', 'sawmill', 'forest']] as const) {
      if (count(digger) > 0) continue
      // a Tower comes between the two lines
      if (digger === 'lumberCamp' && count('tower') === 0 && view.base.stone >= 20) break
      const nodes = nodesByDistance(atlas, atlas.core, (node) => node.kind === nodeKind && distance(areaCentre(map, node), atlas.core) <= near)
      for (const node of nodes) {
        const works = search(`${digger} ${node.x} ${node.y}`, () => planDigger(atlas, digger, node, refinery))
        if (works) return { is: 'works', works }
        const storage = storageFor(node)
        if (storage) return storage
      }
    }
  }
  const towers = count('tower')
  if (towers < Math.min(AI.build.mostTowers, Math.floor(seconds / AI.build.towerEvery) + 1) && view.base.stone >= priceOf(me.picks, 'tower').stone) {
    const [ahead, aside] = TOWERS_AT[towers]!
    const wish = single('tower', fromHome(atlas, ahead, aside))
    if (wish) return wish
  }
  // The next vein out comes before the rest of the factory, which would always spend the gold first. Out of reach, it wants a Storage
  const next = (mines < 2 || seconds > AI.build.expandAfter) && nearVeins[0]
  if (next) {
    const wish = mineOn(next)
    if (wish) return wish
    const storage = storageFor(next)
    if (storage) return storage
  }
  if (engineer && count('quarry') && count('lumberCamp') && seconds > AI.build.advanceAfter) {
    // arrows from the plank line, then steel from both
    if (count('archerTower') === 0 && !whyShort(you.gold, view.base, priceOf(me.picks, 'archerTower'))) {
      const spot = single('archerTower', fromHome(atlas, 210, place % 2 ? -120 : 120))
      if (spot) return spot
    }
    if (count('forge') === 0 && !whyShort(you.gold, view.base, priceOf(me.picks, 'forge'))) {
      const spot = single('forge', fromHome(atlas, -260, 120))
      if (spot) return spot
    }
    const stores = atlas.ours.filter((it) => it.kind === 'core' || it.kind === 'storage')
    if (count('smelter') === 0 && seconds > AI.build.metalAfter) {
      const nearest = (kind: 'iron' | 'coal') => nodesByDistance(atlas, atlas.core, (node) => node.kind === kind && !node.contested)[0]
      const [iron, coal] = [nearest('iron'), nearest('coal')]
      const works = iron && coal && search('smelter', () => planPair(atlas, 'smelter', ['ironMine', 'coalPit'], [iron, coal], stores))
      if (works) return { is: 'works', works }
      const storage = (iron && storageFor(iron)) ?? (coal && storageFor(coal))
      if (storage) return storage
    }
    // each taps the lines before it, so they come in the order of the chain
    for (const kind of ['fletcher', 'siegeWorks', 'gearworks', 'weaponsmith', 'steelworks', 'armorer', 'shellworks'] as const) {
      // siege parts are only for those who can use them
      if (kind === 'siegeWorks' && !mates.some(({ picks }) => picks.includes('catapults') || picks.includes('trebuchets'))) continue
      if (count(kind) || whyLocked(me.picks, kind) || whyShort(you.gold, view.base, priceOf(me.picks, kind))) continue
      if (kind === 'shellworks' && count('cannonTower') === 0) {
        if (!count('smelter') || whyShort(you.gold, view.base, priceOf(me.picks, 'cannonTower'))) continue
        const spot = single('cannonTower', fromHome(atlas, 230, place % 2 ? 60 : -60))
        if (spot) return spot
      }
      const feeds = { fletcher: 'archerTower', shellworks: 'cannonTower' } as const
      const fed = kind in feeds ? feeds[kind as keyof typeof feeds] : null
      const dests = fed ? atlas.ours.filter((it) => it.kind === fed) : stores
      const part = mind.tapped.get(kind) ?? 0
      const works = search(kind, () => {
        if (kind !== 'gearworks') return planTapped(atlas, kind, dests, part, kind === 'siegeWorks' ? { without: 'gears' } : {})
        const machine = atlas.ours.find((it) => it.kind === 'siegeWorks')
        return machine ? planFeeder(atlas, kind, machine, part) : null
      })
      if (works) return { is: 'works', works }
      if (mind.retryAt.get(kind) !== view.tick + ticks(AI.retryJob)) continue // it wasn't its turn
      mind.tapped.set(kind, (part + 1) % AI.build.taps)
      if (part + 1 < AI.build.taps) mind.retryAt.set(kind, view.tick)
      break // one search like this a look, and what comes after it still has its turn
    }
  }
  if (seconds > AI.build.expandAfter && you.gold > AI.build.expandWith) {
    // home's first, then those round a Storage, and the middle's are worth fighting for
    for (const node of veins) {
      const wish = mineOn(node)
      if (wish) return wish
    }
  }
  const most = AI.build.mostBarracks[mates.length - 1]!
  if (you.gold > AI.build.barracksWith && myBarracks.length < most) return single('barracks', fromHome(atlas, -150, place % 2 ? 190 : -190))
  return null
}

/** What it would train, best first, with no more of each than this share of its army. */
const WANTED: readonly { kind: BodyKind; share: number; least: number }[] = [
  { kind: 'trebuchet', share: 0.08, least: 1 },
  { kind: 'catapult', share: 0.1, least: 1 },
  { kind: 'healer', share: 0.14, least: 0 },
  { kind: 'shieldbearer', share: 0.25, least: 1 },
  { kind: 'outrider', share: 0.25, least: 1 },
  { kind: 'giant', share: 1, least: 99 },
  { kind: 'archer', share: 0.6, least: 1 },
  { kind: 'grunt', share: 1, least: 99 },
]

const spareOf = ({ lean }: Look['mind']): number => (lean === 'hero' ? AI.shop.spareAsHero : AI.shop.spare)

/** Whether what it holds leaves no place to make its next piece in. */
const isFull = ({ held, relics, opened }: Shopper, next: GearId): boolean => whyNoPlace(held, relics - dealFor(held, next, opened).uses.length) !== null

/**
 * What it would do at the Shop next: buy the next part of the top Gear suggested for its hero, as the Shop points out to anyone.
 * Parts need places of their own, so with none left it sells a weak Relic, which nothing is made of.
 */
function nextBuy({ mind, known }: Look, shopper: Shopper): Order | null {
  const goal = goalFor(known.me.hero, shopper.held)
  if (!goal) return null
  const having = { ...shopper, gold: shopper.gold - spareOf(mind) }
  const gear = nextToward(having, goal)
  if (isFull(shopper, gear) && shopper.held.some((it) => it.gear === 'weakRelic')) return { type: 'sellGear', gear: 'weakRelic' }
  return whyNotGear(having, gear) ? null : { type: 'buyGear', gear }
}

/**
 * Buys one thing a look beside its Core. From further off, its Champion goes there when it has nothing better to do (war.ts).
 * Gives what it's saving for now: a Hero puts its next piece of Gear before a bigger army.
 */
export function buyAtShop(look: Look, saving: Price | null): Price | null {
  const shopper = shopperFrom(look.known)
  const buy = saving ? null : nextBuy(look, { ...shopper, near: true })
  if (buy && shopper.near) look.send(buy)
  look.mind.shops = buy !== null && !shopper.near
  if (saving || look.mind.lean !== 'hero') return saving
  const goal = goalFor(look.known.me.hero, shopper.held)
  if (!goal) return null
  const next = nextToward(shopper, goal)
  // more gold makes no place
  if (isFull(shopper, next)) return null
  const { price } = dealFor(shopper.held, next, shopper.opened)
  // without the goods, more gold wouldn't help
  return GOODS.some((good) => shopper.goods[good] < price[good]) ? null : priced({ gold: price.gold + spareOf(look.mind) })
}

/** Once it has an army, and with gold to spare, so that training comes first: the next upgrade for the kind it has most of. */
export function buyUpgrades({ known, send, army }: Look, saving: Price | null): void {
  const size = (kind: UnitKind): number => army.filter((unit) => unit.kind === kind).length * (bodyOf(kind).population ?? 0)
  if (saving || known.view.you.population < AI.upgrades.population) return
  const upgrader = upgraderFrom(known)
  const having = { ...upgrader, gold: upgrader.gold - AI.upgrades.spare }
  const may = UNIT_KINDS.filter((kind) => size(kind) >= AI.upgrades.ofKind && !whyNotUpgrade(having, kind))
  if (may.length) send({ type: 'upgrade', kind: may.reduce((best, kind) => (size(kind) > size(best) ? kind : best)) })
}

/** With Roles, for an Engineer: in the place of those it has lost. */
export function trainBuilders({ known, send }: Look): void {
  const { me } = known
  const { you, base } = known.view
  const core = known.buildings.find((it) => it.kind === 'core' && it.team === you.team)
  const has = known.builders.length + known.training
  if (!core || has >= AI.build.builders) return
  if (!whyUntrainable(me.picks, 'builder', me.role) && !whyShort(you.gold, base, trainingPrice(me.role, me.picks, 'builder', you.upgrades, has))) send({ type: 'train', kind: 'builder', at: core.id })
}

/** Trains with what isn't being saved. */
/** The siege engine it can make, once there are the parts for one. */
export function siegeToCome(picks: Picks, goods: Record<Good, number>): BodyKind | null {
  return WANTED.find(({ kind }) => bodyOf(kind).prefers === 'buildings' && !whyUntrainable(picks, kind, 'army') && !whyShort(Infinity, goods, priceOf(picks, kind)))?.kind ?? null
}

export function trainUnits({ known, seconds, send, army }: Look, saving: Price | null): void {
  const { you, base } = known.view
  const barracks = known.buildings.filter((it) => it.kind === 'barracks' && trainsAt(known.me, it))
  const queue = (it: KnownStanding): Inside['jobs'] => it.seen?.inside?.jobs ?? []
  const built = barracks.filter((it) => it.built).sort((a, b) => queue(a).length - queue(b).length)
  const open = built.reduce((sum, it) => sum + queue(it).length, 0) < AI.army.queued * built.length ? built[0] : undefined
  // the Core is for before its first Barracks is up, and for gold to spare
  const core = built.length === 0 || you.gold > AI.army.atCoreWith ? known.buildings.find((it) => it.kind === 'core' && it.team === you.team) : undefined
  // but that Barracks, and what it's saving for, come before any Unit
  const first = barracks.length === 0 && mayDo(known.me.role, 'build')
  const keep = first ? priceOf(known.me.picks, 'barracks') : (saving ?? priced({ gold: 0 }))
  if (first && saving) addPrice(keep, saving)
  const room = you.populationRoom - you.population
  const minimum = first ? 0 : Math.min(you.populationRoom * 0.8, AI.army.minimum + (seconds / 60) * AI.army.minimumEachMinute)
  for (const { kind, share, least } of WANTED) {
    // not before there's a base worth breaking, and an army to go with it
    if (kind === 'trebuchet' && (seconds < AI.army.siegeFrom || army.length < AI.army.siegeWith)) continue
    const most = kind === 'trebuchet' && seconds > AI.army.siegeLate.after ? AI.army.siegeLate.share : share
    if (whyUntrainable(known.me.picks, kind, known.me.role) || army.filter((unit) => unit.kind === kind).length >= army.length * most + least) continue
    if ((bodyOf(kind).population ?? 0) > room) continue
    // at the Core it never waits behind anyone, so that a person isn't far down the queue
    const at = open ?? (core && !queue(core).some((job) => job.kind === kind) ? core : null)
    if (!at) continue
    const price = priceOf(known.me.picks, kind, you.upgrades)
    if (whyShort(you.gold, base, price)) {
      // with Roles there's nobody else to break a base, so once the goods are there it saves up for what does
      const { attack } = bodyOf(kind)
      if (known.me.role === 'army' && attack && (attack.againstBuildings ?? 1) > 1 && !whyShort(Infinity, base, price) && army.length >= AI.army.siegeWith
        && army.filter((unit) => unit.kind === kind).length < army.length * AI.strictArmy.breakers) return
      continue
    }
    if (you.population >= minimum && (you.gold - price.gold < keep.gold || GOODS.some((good) => price[good] > 0 && base[good] - price[good] < keep[good])))
      continue
    send({ type: 'train', kind, at: at.id })
    return
  }
}
