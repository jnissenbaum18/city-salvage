// Upgrades for the army: buying them beside training, what each one does, and who may know.

import { upgradeOffers } from '../src/client/upgrades.ts'
import { createCamera } from '../src/client/camera.ts'
import { offersFor } from '../src/client/commands.ts'
import { createControls } from '../src/client/controls.ts'
import { createMotion } from '../src/client/motion.ts'
import { armyNumber, coreOpens, numberOf } from '../src/client/panels.ts'
import { createSelection } from '../src/client/selection.ts'
import { buyUpgrades, trainUnits } from '../src/ai/base.ts'
import type { Look } from '../src/ai/mind.ts'
import { AI } from '../src/ai/tuning.ts'
import { parseToServer } from '../src/protocol.ts'
import { ticks, type PlayerId, type Point, type TeamId } from '../src/sim/basics.ts'
import { GOODS } from '../src/sim/content/items.ts'
import { BODIES, BODY_KINDS, bodyOf, type BodyKind } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { MOST_UPGRADES, UNIT_KINDS, UPGRADED, UPGRADES, type UnitKind } from '../src/sim/content/upgrades.ts'
import type { Order } from '../src/sim/orders.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { priced, priceOf } from '../src/sim/shared/prices.ts'
import { nextUpgrade, saysOf, upgradePrice, upgradesOf } from '../src/sim/shared/upgrades.ts'
import { strike } from '../src/sim/systems/combat.ts'
import { damageOf, maxHealthOf, reachOf, speedOf, splashOf } from '../src/sim/systems/stats.ts'
import { setUpgrades } from '../src/sim/systems/upgrades.ts'
import { tickVision } from '../src/sim/systems/vision.ts'
import { addBody, type Body, type Hit, type World } from '../src/sim/world.ts'
import { champion, check, MIDDLE, near, person, put, same, type Scenarios } from './harness.ts'
import { BLUE, yard, type Yard } from './yard.ts'

const RED = 1 as PlayerId
const at = (dx: number, dy = 0): Point => ({ x: MIDDLE.x + dx, y: MIDDLE.y + dy })
const ARMY_TALENTS = UNIT_KINDS.flatMap((kind) => bodyOf(kind).needs ?? [])

/** Everything anyone could pay with, every Unit unlocked, and a Forge. */
function rich(setup = [person(0), person(1)]) {
  const it = yard(setup)
  for (const player of it.world.players.values()) player.gold = 9000
  for (const team of [0, 1] as const) for (const good of GOODS) it.world.teams[team].goods[good] = 60
  it.learn(0, ...ARMY_TALENTS)
  return { ...it, forge: it.stand('forge', it.spot(1, 0)), buy: (kind: UnitKind, from = 0): string[] => it.ask({ type: 'upgrade', kind }, from) }
}

const unit = (world: World, kind: BodyKind, team: TeamId, to: Point, owner = team as number): Body => {
  const body = addBody(world, kind, team, owner as PlayerId, to)
  body.readyAt = Infinity
  return body
}

/** One of Blue's with this many upgrades, on bare ground in the middle, and nothing hitting anything by itself. */
function one(kind: UnitKind, bought: number) {
  const it = yard()
  setUpgrades(it.world, it.player(), kind, bought)
  const me = unit(it.world, kind, 0, MIDDLE)
  /** Whom its next attack hits, for how much. */
  const blow = (victim: Body): Hit[] => {
    tickVision(it.world)
    it.world.hits = []
    me.readyAt = 0
    strike(it.world, me, victim)
    me.readyAt = Infinity
    const { hits } = it.world
    it.world.hits = []
    return hits
  }
  return { ...it, me, blow }
}

function screen(it: Yard) {
  const sent: Order[] = []
  const said: string[] = []
  const known = () => knownFrom(it.match.view(BLUE), it.world.map)
  const selection = createSelection()
  const controls = createControls({ known, camera: createCamera(), motion: createMotion(), selection, send: (order) => void sent.push(order), say: (text) => void said.push(text) })
  return { sent, said, known, controls }
}

export const upgrades: Scenarios = {
  'every kind of Unit has three: it hits harder or heals more, then it is tougher, then something of its own': () => {
    same('for each kind', [...UNIT_KINDS].sort(), BODY_KINDS.filter((kind) => bodyOf(kind).role === 'army').sort())
    const names = new Set<string>()
    for (const kind of UNIT_KINDS) {
      const all = upgradesOf(kind)
      same(kind, all.length, MOST_UPGRADES)
      check(`${kind}: first`, (all[0]!.does.damage ?? all[0]!.does.heals ?? 0) > 0)
      check(`${kind}: second`, (all[1]!.does.health ?? 0) > 0)
      check(`${kind}: third`, Object.keys(all[2]!.does).length > 0 && !('damage' in all[2]!.does || 'heals' in all[2]!.does || 'health' in all[2]!.does))
      check(`${kind}: each costs more gold than the last`, all[0]!.cost.gold < all[1]!.cost.gold && all[1]!.cost.gold < all[2]!.cost.gold)
      for (const it of all) {
        names.add(`${kind} ${it.name}`)
        check(`${it.name} is said`, saysOf(kind, it).length > `${bodyOf(kind).name}s  `.length && !saysOf(kind, it).includes('undefined'))
      }
    }
    same('names', names.size, UNIT_KINDS.length * MOST_UPGRADES)
  },

  'they are bought in order, from anywhere, with your gold and your Team’s goods, and work at once': () => {
    const it = rich()
    put(champion(it.world, 0), at(600))
    for (const kind of UNIT_KINDS) {
      for (let bought = 0; bought < MOST_UPGRADES; bought++) {
        Object.assign(it.world.teams[0].goods, Object.fromEntries(GOODS.map((good) => [good, 60])))
        it.player().gold = 1000
        const price = upgradePrice(nextUpgrade(it.player().upgrades, kind)!)
        same(`${kind} ${bought + 1}`, it.buy(kind), [])
        same('has it', it.player().upgrades[kind], bought + 1)
        near('gold', it.player().gold, 1000 - price.gold, 1)
        for (const good of GOODS) same(good, it.world.teams[0].goods[good], 60 - price[good])
      }
      same('and no more', it.buy(kind), [`${bodyOf(kind).name}s have all 3 upgrades`])
    }
  },

  'without the gold, the goods, the Unit’s talent or a finished Forge there is nothing to buy, and it says so': () => {
    const it = yard()
    const buy = (kind: UnitKind): string[] => it.ask({ type: 'upgrade', kind })
    it.player().gold = 1000
    same('no Forge', buy('grunt'), ['Needs a Forge, an Engineer building'])
    const forge = it.stand('forge', it.spot(1, 0))
    forge.built = 0.9
    same('a site', buy('grunt'), ['Needs a Forge, an Engineer building'])
    forge.built = 1
    same('locked', buy('giant'), ['Giants need the Giants talent (Tab)'])
    same('goods', buy('archer'), it.world.teams[0].goods.planks >= 15 ? [] : ['Not enough planks: 15 needed'])
    it.player().gold = 10
    same('gold', buy('grunt'), ['Not enough gold: 80 needed'])
    same('nothing bought', it.player().upgrades.grunt, undefined)
  },

  'the other Team’s Forge is no use, and a teammate’s is': () => {
    const it = yard([person(0), person(0), person(1)])
    for (const player of it.world.players.values()) player.gold = 1000
    const theirs = it.stand('forge', it.spot(1, 0, 1, 2), 0, 2)
    same('theirs', it.ask({ type: 'upgrade', kind: 'grunt' }), ['Needs a Forge, an Engineer building'])
    it.world.entities.delete(theirs.id)
    it.stand('forge', it.spot(1, 0), 0, 1)
    same('a teammate’s', it.ask({ type: 'upgrade', kind: 'grunt' }), [])
  },

  'losing the Forge keeps what was bought, and stops more': () => {
    const it = rich()
    const grunt = unit(it.world, 'grunt', 0, MIDDLE)
    same('one', it.buy('grunt'), [])
    const strong = damageOf(it.world, grunt)
    it.world.entities.delete(it.forge.id)
    same('no more', it.buy('grunt'), ['Needs a Forge, an Engineer building'])
    same('kept', [it.player().upgrades.grunt, damageOf(it.world, grunt)], [1, strong])
  },

  'it makes every Unit of that kind better at once, and those trained later, and no other kind': () => {
    const it = rich()
    const [far, close] = [unit(it.world, 'grunt', 0, at(500)), unit(it.world, 'grunt', 0, MIDDLE)]
    const archer = unit(it.world, 'archer', 0, at(0, 80))
    const before = [maxHealthOf(it.world, archer), damageOf(it.world, archer)]
    it.buy('grunt')
    it.buy('grunt')
    const later = unit(it.world, 'grunt', 0, at(0, 40))
    for (const grunt of [far, close, later]) {
      near('health', grunt.maxHealth, BODIES.grunt.health * 1.25, 0.01)
      near('damage', damageOf(it.world, grunt), BODIES.grunt.attack.damage * 1.2, 0.01)
    }
    same('an Archer', [maxHealthOf(it.world, archer), damageOf(it.world, archer)], before)
  },

  'a Unit that is already out keeps its share of health': () => {
    const it = rich()
    const grunt = unit(it.world, 'grunt', 0, MIDDLE)
    grunt.health = grunt.maxHealth * 0.4
    it.buy('grunt')
    it.buy('grunt')
    near('share', grunt.health / grunt.maxHealth, 0.4, 1e-9)
    near('of more', grunt.maxHealth, BODIES.grunt.health * 1.25, 0.01)
  },

  'they belong to whoever bought them: not to a teammate, nor to the other Team': () => {
    const it = rich([person(0), person(0), person(1)])
    const [mine, mate, foe] = [unit(it.world, 'grunt', 0, MIDDLE, 0), unit(it.world, 'grunt', 0, at(40), 1), unit(it.world, 'grunt', 1, at(80), 2)]
    it.buy('grunt')
    check('mine', damageOf(it.world, mine) > damageOf(it.world, mate))
    same('theirs', damageOf(it.world, mate), damageOf(it.world, foe))
    same('nobody else has any', [it.player(1).upgrades, it.player(2).upgrades], [{}, {}])
  },

  'they add to what talents and Team levels do': () => {
    for (const kind of UNIT_KINDS.filter((it) => bodyOf(it).attack)) {
      const of = (bought: number, elite: boolean): number[] => {
        const it = one(kind, bought)
        if (elite) it.learn(0, 'elite')
        it.world.teams[0].xp = TUNING.xp.teamLevels[0]!
        return [damageOf(it.world, it.me), maxHealthOf(it.world, it.me)]
      }
      const [plain, talent, both] = [of(0, false), of(0, true), of(2, true)]
      const { damage } = upgradesOf(kind)[0]!.does
      const { health } = upgradesOf(kind)[1]!.does
      check(`${kind}: the talent still counts`, talent[0]! > plain[0]! && talent[1]! > plain[1]!)
      near(`${kind}: damage`, both[0]! / talent[0]!, 1 + damage!, 1e-9)
      near(`${kind}: health`, both[1]! / talent[1]!, 1 + health!, 1e-9)
    }
  },

  'an Archer costs only gold until Archers are upgraded, and nothing else changes price': () => {
    same('before', priceOf([], 'archer'), priced({ gold: 45 }))
    for (const bought of [1, 2, 3]) same(`with ${bought}`, priceOf([], 'archer', { archer: bought }), priced({ gold: 50, planks: 1 }))
    same('and with Drill', priceOf(['drill'], 'archer', { archer: 1 }).gold, Math.round(50 * TUNING.prices.drill))
    for (const kind of UNIT_KINDS) if (!UPGRADED[kind]) same(kind, priceOf([], kind, { [kind]: 3 }), priceOf([], kind))
    const it = rich()
    it.player().gold = 1000
    it.buy('archer')
    const [gold, planks] = [it.player().gold, it.world.teams[0].goods.planks]
    same('trained', it.ask({ type: 'train', kind: 'archer' }), [])
    near('gold', gold - it.player().gold, 50, 1)
    same('and a plank', planks - it.world.teams[0].goods.planks, 1)
    it.world.teams[0].goods.planks = 0
    same('none without one', it.ask({ type: 'train', kind: 'archer' }), ['Not enough planks: 1 needed'])
    const core = it.world.entities.get(it.world.teams[0].core)!
    if (core.shape === 'building') it.ask({ type: 'untrain', from: core.id, job: core.jobs[0]!.id })
    same('paid back', it.world.teams[0].goods.planks, 1)
  },

  'Healers heal more, and with their third two at a time, the most hurt first': () => {
    const healed = (bought: number): number[] => {
      const it = one('healer', bought)
      const hurt = [at(30), at(0, 50), at(-60)].map((to, i) => {
        const grunt = unit(it.world, 'grunt', 0, to)
        grunt.health = grunt.maxHealth * (0.3 + i * 0.1)
        return { grunt, was: grunt.health }
      })
      it.me.readyAt = 0
      it.match.tick()
      return hurt.map(({ grunt, was }) => Math.round((grunt.health - was) * 10) / 10)
    }
    const { amount } = BODIES.healer.heal
    same('before', healed(0), [amount, 0, 0])
    same('stronger', healed(1), [amount * 1.2, 0, 0])
    same('two at once', healed(3), [amount * 1.2, amount * 1.2, 0])
  },

  'Wide swing: a Grunt also hits whoever is beside the one it hits': () => {
    const hits = (bought: number): number => {
      const it = one('grunt', bought)
      const victim = unit(it.world, 'grunt', 1, at(40))
      unit(it.world, 'grunt', 1, at(40, 22))
      unit(it.world, 'grunt', 1, at(40, 90))
      return it.blow(victim).length
    }
    same('one, then two', [hits(2), hits(3)], [1, 2])
  },

  'Triple shot: an Archer also hits the two nearest others it can see in reach, and wakes no Camp': () => {
    const it = one('archer', 3)
    const [victim, close, next, last] = [150, 60, 100, 140].map((dx, i) => unit(it.world, 'grunt', 1, at(dx, i * 20)))
    const far = unit(it.world, 'grunt', 1, at(-400))
    const hits = it.blow(victim!)
    same('whom', hits.map((hit) => hit.victim).sort(), [victim!.id, close!.id, next!.id].sort())
    const of = (body: Body): number => hits.find((hit) => hit.victim === body.id)!.amount
    near('a share of the damage', of(close!) / of(victim!), UPGRADES.archer[2].does.arrows.share, 1e-9)
    check('not the others', ![last!, far].some((body) => hits.some((hit) => hit.victim === body.id)))
    for (const body of [close!, next!, last!]) it.world.entities.delete(body.id)
    unit(it.world, 'beast', 0, at(50)).team = null
    same('a sleeping Beast is let be', it.blow(victim!).map((hit) => hit.victim), [victim!.id])
    same('before it, one', (() => { const plain = one('archer', 2); unit(plain.world, 'grunt', 1, at(60)); return plain.blow(unit(plain.world, 'grunt', 1, at(100))).length })(), 1)
  },

  'Triple shot breaks ties as its Team faces, so both Teams choose alike': () => {
    const chosen = [0, 1].map((team) => {
      const it = yard()
      const [me, foe, turn] = [team as TeamId, (1 - team) as TeamId, team ? -1 : 1]
      setUpgrades(it.world, it.player(team), 'archer', 3)
      const archer = unit(it.world, 'archer', me, MIDDLE)
      const spots = [[100, 0], [0, 100], [0, -100], [-100, 0]] as const
      // listed the other way round for the other Team
      const foes = (team ? [...spots].reverse() : spots).map(([dx, dy]) => ({ spot: `${dx},${dy}`, body: unit(it.world, 'grunt', foe, at(dx * turn, dy * turn)) }))
      const victim = foes.find(({ spot }) => spot === '-100,0')!.body
      tickVision(it.world)
      it.world.hits = []
      archer.readyAt = 0
      strike(it.world, archer, victim)
      return it.world.hits.map((hit) => foes.find(({ body }) => body.id === hit.victim)!.spot)
    })
    same('the same places', chosen[1], chosen[0])
    same('three', chosen[0]!.length, 3)
  },

  'Stomp: Giants slow what they hit': () => {
    const slowed = [2, 3].map((bought) => {
      const it = one('giant', bought)
      const victim = unit(it.world, 'shieldbearer', 1, at(50))
      const usual = speedOf(it.world, victim)
      it.world.hits = it.blow(victim)
      it.match.tick()
      return speedOf(it.world, victim) < usual
    })
    same('with it only', slowed, [false, true])
  },

  'Swift horses are faster, a Big blast is wider, and a Long arm reaches further': () => {
    const ratio = (kind: UnitKind, of: (world: World, body: Body) => number): number => {
      const [before, after] = [2, 3].map((bought) => { const it = one(kind, bought); return of(it.world, it.me) })
      return after! / before!
    }
    near('Outriders', ratio('outrider', speedOf), 1 + UPGRADES.outrider[2].does.speed, 1e-9)
    near('Catapults', ratio('catapult', splashOf), 1 + UPGRADES.catapult[2].does.wider, 1e-9)
    near('Trebuchets', ratio('trebuchet', reachOf), 1 + UPGRADES.trebuchet[2].does.reach, 1e-9)
  },

  'Shield wall: a Shieldbearer that is hurt puts a barrier on itself and friends near it, and then waits': () => {
    const { radius, barrier, every } = UPGRADES.shieldbearer[2].does.cover
    const it = one('shieldbearer', 3)
    const [friend, far] = [unit(it.world, 'grunt', 0, at(radius - 5)), unit(it.world, 'grunt', 0, at(radius + 30))]
    const foe = unit(it.world, 'grunt', 1, at(0, 300))
    const hurt = (): void => {
      it.world.hits.push({ victim: it.me.id, amount: 5, team: 1, player: RED, by: foe.id, byKind: 'grunt' })
      it.match.tick()
    }
    const barriers = (): number[] => [it.me, friend, far, foe].map((body) => (body.barrierUntil > it.world.tick ? body.barrier : 0))
    same('none yet', barriers(), [0, 0, 0, 0])
    hurt()
    same('covered', barriers(), [barrier, barrier, 0, 0])
    for (const body of [it.me, friend]) body.barrier = 0
    hurt()
    same('not again so soon', barriers(), [0, 0, 0, 0])
    it.world.tick += ticks(every)
    hurt()
    same('and then again', barriers(), [barrier, barrier, 0, 0])
    const without = one('shieldbearer', 2)
    without.world.hits.push({ victim: without.me.id, amount: 5, team: 1, player: RED, by: foe.id, byKind: 'grunt' })
    without.match.tick()
    same('only with it', without.me.barrier, 0)
  },

  'Shield wall comes after a tick’s hits, so it never matters who was hit first': () => {
    const left = [false, true].map((friendFirst) => {
      const it = one('shieldbearer', 3)
      const friend = unit(it.world, 'grunt', 0, at(40))
      const foe = unit(it.world, 'grunt', 1, at(0, 300))
      const hits = [it.me, friend].map((body): Hit => ({ victim: body.id, amount: 20, team: 1, player: RED, by: foe.id, byKind: 'grunt' }))
      it.world.hits.push(...(friendFirst ? hits.reverse() : hits))
      it.match.tick()
      return [friend.health, friend.barrier]
    })
    same('the same', left[0], left[1])
  },

  'everyone who sees a Unit sees how many upgrades it has, and only its owner is told what they bought': () => {
    const it = rich([person(0), person(0), person(1)])
    const [mine, foe] = [unit(it.world, 'grunt', 0, MIDDLE, 0), unit(it.world, 'grunt', 1, at(100), 2)]
    it.buy('grunt')
    it.buy('archer')
    const seen = (id: number, body: Body): number | undefined => it.match.view(id as PlayerId).entities.find((e) => e.id === body.id)?.upgrades
    same('on the Unit', [seen(0, mine), seen(1, mine), seen(2, mine), seen(0, foe)], [1, 1, 1, 0])
    same('what was bought', [0, 1, 2].map((id) => it.match.view(id as PlayerId).you.upgrades), [{ grunt: 1, archer: 1 }, {}, {}])
    check('nobody else’s are listed', it.match.view(RED).players.every((player) => !('upgrades' in player)))
  },

  'the Order takes a kind of Unit and nothing else': () => {
    const parse = (kind: string) => parseToServer(JSON.stringify({ type: 'order', order: { type: 'upgrade', kind } }))
    check('a Grunt', parse('grunt') !== null)
    for (const kind of ['builder', 'champion', 'tower', 'toString', '']) same(kind, parse(kind), null)
  },

  'with the list open, Shift and a kind’s number buys its next, and says why when it can’t': () => {
    const it = rich()
    it.match.tick()
    const { sent, said, controls } = screen(it)
    const digit = numberOf(null, 'giant')
    controls.showPanel('army')
    same('not while the list is shut', [controls.upgradeDigit(digit), sent], [false, []])
    controls.toggleMenu('army')
    same('Giants', [controls.upgradeDigit(digit), sent], [true, [{ type: 'upgrade', kind: 'giant' }]])
    same('the whole army’s number is no kind', controls.upgradeDigit(armyNumber(null)), false)
    it.world.entities.delete(it.forge.id)
    it.match.tick()
    controls.upgradeDigit(digit)
    same('and why not', [sent.length, said], [1, ['Needs a Forge, an Engineer building']])
  },

  'the list shows each kind’s next upgrade, what it costs and what is in the way': () => {
    const it = rich()
    it.player().picks = []
    it.world.teams[0].goods.planks = 0
    it.match.tick()
    const { known } = screen(it)
    const offer = (kind: UnitKind) => upgradeOffers(known()).find((one) => one.kind === kind)!
    same('one for each', upgradeOffers(known()).map(({ kind }) => kind), UNIT_KINDS)
    same('can', [offer('grunt').next?.name, offer('grunt').why], ['Sharp spears', null])
    same('lacks', offer('archer').why, 'Not enough planks: 15 needed')
    check('locked', offer('giant').locked !== null)
    it.buy('grunt')
    same('the next', [offer('grunt').bought, offer('grunt').next?.name], [1, 'Padded coats'])
    setUpgrades(it.world, it.player(), 'grunt', 3)
    same('all of them', [offer('grunt').next, offer('grunt').price], [null, null])
    setUpgrades(it.world, it.player(), 'archer', 1)
    same('and what an Archer costs now', offersFor(known()).find(({ kind }) => kind === 'archer')?.price, priced({ gold: 50, planks: 1 }))
    it.world.entities.delete(it.forge.id)
    it.match.tick()
    same('no Forge', [offer('archer').forge, offer('archer').why], [false, 'Needs a Forge, an Engineer building'])
  },

  'clicking the Core opens the Shop, or for an Army player the list of training and upgrades': () => {
    same('by Role', ([null, 'hero', 'army', 'engineer'] as const).map(coreOpens), ['shop', 'shop', 'army', null])
  },

  'a computer player buys for the kind it has most of, once training has had what it needs': () => {
    const bought = (gold: number, { grunts = 10, archers = 3, forge = true, saving = false } = {}): string[] => {
      const it = rich()
      if (!forge) it.world.entities.delete(it.forge.id)
      for (let i = 0; i < grunts; i++) unit(it.world, 'grunt', 0, at(i * 20))
      for (let i = 0; i < archers; i++) unit(it.world, 'archer', 0, at(i * 20, 40))
      it.player().gold = gold
      it.match.tick()
      const known = knownFrom(it.match.view(BLUE), it.world.map)
      const sent: Order[] = []
      const army = known.view.entities.filter((e) => e.owner === BLUE && bodyOf(e.kind as BodyKind)?.role === 'army')
      buyUpgrades({ known, army, send: (order: Order) => void sent.push(order) } as unknown as Look, saving ? priced({ gold: 100 }) : null)
      return sent.map((order) => (order.type === 'upgrade' ? order.kind : order.type))
    }
    const { gold } = UPGRADES.grunt[0].cost
    same('Grunts', bought(1000), ['grunt'])
    same('Archers', bought(1000, { grunts: 5, archers: 8 }), ['archer'])
    same('not without a Forge', bought(1000, { forge: false }), [])
    same('nor with gold it needs to train', bought(gold + AI.upgrades.spare - 5), [])
    same('nor while it saves', bought(1000, { saving: true }), [])
    same('nor with hardly an army', bought(1000, { grunts: 3, archers: 1 }), [])
  },

  'a computer player without planks trains Archers until they are upgraded, and then something else': () => {
    const trained = (bought: number): string | undefined => {
      const it = rich()
      it.player().picks = []
      it.world.teams[0].goods.planks = 0
      it.stand('miniCore', it.spot(1, 3))
      setUpgrades(it.world, it.player(), 'archer', bought)
      it.match.tick()
      const known = knownFrom(it.match.view(BLUE), it.world.map)
      const sent: Order[] = []
      trainUnits({ known, army: [], seconds: 60, send: (order: Order) => void sent.push(order) } as unknown as Look, null)
      return sent.map((order) => (order.type === 'train' ? order.kind : order.type))[0]
    }
    same('trains', [trained(0), trained(1)], ['archer', 'grunt'])
  },
}
