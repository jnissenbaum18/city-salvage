// The Shop at the Core: Gear, how it's bought, combined and sold, and what each piece does.

import { ticks, type PlayerId, type Point } from '../src/sim/basics.ts'
import { ABILITIES, MADE } from '../src/sim/content/abilities.ts'
import { GAINS, GEAR, GEAR_IDS, SHOP, SHOP_GEAR, SUGGESTED, TOP_GEAR, type Effects, type GearId, type Held } from '../src/sim/content/gear.ts'
import { HERO, HEROES } from '../src/sim/content/heroes.ts'
import { bodyOf } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { GEAR_KEYS } from '../src/client/commands.ts'
import { effectTexts, gainText, GEAR_PICTURES, GEAR_SHORT, gearSays } from '../src/client/gear-pictures.ts'
import { createGoal } from '../src/client/goal.ts'
import { feedsOf, goesInto, nextFor, shelves } from '../src/client/shop.ts'
import { parseToServer } from '../src/protocol.ts'
import { matchFrom } from '../src/sim/match.ts'
import { effectIn, effectOf, gainOf, waitOf } from '../src/sim/shared/gear.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { dealFor, goalFor, nextToward, openedBy, shopperFrom, whyNotGear, wholePrice } from '../src/sim/shared/shop.ts'
import { strike } from '../src/sim/systems/combat.ts'
import { giveGear } from '../src/sim/systems/shop.ts'
import { damageOf, maxHealthOf, rateOf, speedOf } from '../src/sim/systems/stats.ts'
import { addBody, type Body, type World } from '../src/sim/world.ts'
import { champion, check, MIDDLE, near, openWorld, person, put, same, type Scenarios } from './harness.ts'
import { BLUE, yard, type Yard } from './yard.ts'

const RED = 1 as PlayerId
const AWAY = 'Your Champion has to be beside your Core'
const held = (it: Yard, player = 0): GearId[] => it.player(player).gear.map(({ gear }) => gear)
const having = (...gear: GearId[]): Held[] => gear.map((it) => ({ gear: it, paid: 0 }))
const give = (it: Yard, ...gear: GearId[]): void => { for (const id of gear) same(id, giveGear(it.world, it.player(), id), null) }
const coreOf = (world: World, team: 0 | 1 = 0): Point => world.entities.get(world.teams[team].core)!
const aside = (dx: number, dy = 0): Point => ({ x: MIDDLE.x + dx, y: MIDDLE.y + dy })

/** Blue's Champion in the middle of a bare map, hitting nothing by itself. */
function middle(...gear: GearId[]) {
  const it = yard()
  const me = champion(it.world, 0)
  put(me, MIDDLE)
  me.readyAt = Infinity
  give(it, ...gear)
  return { ...it, me }
}

/** Everything a Team could need. */
function rich(it: Yard, gold = 9000): void {
  it.player().gold = gold
  Object.assign(it.world.teams[0].goods, { iron: 200, planks: 200, plates: 50, weapons: 50, steel: 100 })
}

/** The hit it would land on that now, before it does. */
function blow(it: Yard & { me: Body }, victim: Body) {
  it.me.readyAt = 0
  it.world.hits = []
  strike(it.world, it.me, victim)
  it.me.readyAt = Infinity
  const [hit] = it.world.hits
  it.world.hits = []
  return hit!
}

const foe = (it: Yard, at: Point, kind: 'grunt' | 'giant' | 'catapult' = 'giant'): Body => {
  const body = addBody(it.world, kind, 1, RED, at)
  body.readyAt = Infinity
  return body
}

export const shop: Scenarios = {
  'every piece of Gear is made of two of the tier below, makes a Champion stronger, and does something besides': () => {
    const below = { basic: [], middle: ['basic', 'basic'], top: ['middle', 'middle'], found: [] }
    for (const id of SHOP_GEAR) {
      const { tier, from, gold, gains, effects, button, goods } = GEAR[id]
      same(`${id} is made of`, from.map((part) => GEAR[part].tier), below[tier])
      check(`${id} is after its parts`, from.every((part) => GEAR_IDS.indexOf(part) < GEAR_IDS.indexOf(id)))
      check(`${id} adds something`, GAINS.some((gain) => (gains[gain] ?? 0) > 0) && Object.keys(effects ?? {}).length + Number(button !== undefined) + from.length > 0)
      check(`${id} costs gold, and goods past the basic ones`, gold > 0 && (tier === 'basic') === (goods === undefined))
    }
    same('how many', GEAR_IDS.map((id) => GEAR[id].tier).filter((tier) => tier === 'top').length, TOP_GEAR.length)
  },

  'Gear is bought beside your own Core, and nowhere else': () => {
    const it = yard()
    it.player().gold = 1000
    const me = champion(it.world, 0)
    const core = coreOf(it.world)
    for (const from of [{ x: core.x + SHOP.within + 2, y: core.y }, coreOf(it.world, 1)]) {
      put(me, from)
      same('too far', it.ask({ type: 'buyGear', gear: 'quickBand' }), [AWAY])
      same('nothing', [held(it), it.player().gold >= 1000], [[], true])
    }
    put(me, { x: core.x + SHOP.within - 2, y: core.y })
    same('near', it.ask({ type: 'buyGear', gear: 'quickBand' }), [])
    same('held', held(it), ['quickBand'])
    near('paid', it.player().gold, 1000 - GEAR.quickBand.gold, 1)
    it.player().gold = 10
    same('too poor', it.ask({ type: 'buyGear', gear: 'sharpEdge' }), ['Not enough gold: 200 needed'])
  },

  'a Champion that is down can shop, and comes back with what it bought': () => {
    const it = middle()
    it.player().gold = 1000
    it.world.hits.push({ victim: it.me.id, amount: 1e6, team: 1, player: RED, by: it.me.id, byKind: 'champion' })
    it.match.tick()
    check('down', it.player().respawnAt !== null)
    same('bought', it.ask({ type: 'buyGear', gear: 'thickCoat' }), [])
    it.run(12)
    const back = champion(it.world, 0)
    near('stronger', back.maxHealth, bodyOf('champion').health * 1.12, 1e-6)
    near('and whole', back.health, back.maxHealth, 1e-6)
  },

  'a piece can only be bought by whoever holds all its parts, and only ever costs its own price': () => {
    const it = yard()
    rich(it, 5000)
    it.stand('forge', it.spot(1, 1))
    const first = (gear: GearId, ...names: string[]) => same(`${gear} with ${held(it).join() || 'nothing'}`, it.ask({ type: 'buyGear', gear }), [`Needs ${names.join(' and ')} first`])
    first('redGrip', 'Sharp Edge', 'Thick Coat')
    first('stepBoots', '2 Quick Bands')
    first('emberShell', 'Red Grip', 'Guard Plate')
    it.ask({ type: 'buyGear', gear: 'thickCoat' })
    it.ask({ type: 'buyGear', gear: 'quickBand' })
    first('redGrip', 'Sharp Edge')
    first('stepBoots', 'another Quick Band')
    // what its parts are made of isn't enough
    first('emberShell', 'Red Grip', 'Guard Plate')
    same('nothing paid or lost', [held(it), Math.round(5000 - it.player().gold), it.world.teams[0].goods.iron], [['thickCoat', 'quickBand'], 400, 200])
    for (const gear of SHOP_GEAR) {
      const { price } = dealFor([], gear)
      same(`${gear} costs its own`, [price.gold, price.iron, price.steel], [GEAR[gear].gold, GEAR[gear].goods?.iron ?? 0, GEAR[gear].tier === 'top' ? 20 : 0])
      same('whatever is held', dealFor(having(...GEAR[gear].from), gear).price, price)
    }
  },

  'a bigger piece uses up its parts': () => {
    same('with both', dealFor(having('sharpEdge', 'thickCoat'), 'redGrip'), { price: { ...dealFor([], 'sharpEdge').price, gold: 250, iron: 15 }, uses: [0, 1], missing: [], along: null })
    same('all that is left to pay for one', [wholePrice([], 'redGrip').gold, wholePrice(having('quickBand', 'redGrip', 'thickCoat'), 'emberShell').gold], [650, 850])

    const it = yard()
    rich(it, 1000)
    it.ask({ type: 'buyGear', gear: 'sharpEdge' })
    it.ask({ type: 'buyGear', gear: 'thickCoat' })
    same('bought', it.ask({ type: 'buyGear', gear: 'redGrip' }), [])
    same('the parts are gone', held(it), ['redGrip'])
    near('paid', it.player().gold, 1000 - 650, 1)
    same('goods', it.world.teams[0].goods.iron, 185)
    same('all of it counts for selling', it.player().gear[0]!.paid, 650)
  },

  'Step Boots take two Quick Bands': () => {
    const it = yard()
    rich(it, 1000)
    it.ask({ type: 'buyGear', gear: 'quickBand' })
    same('one of the two', dealFor(it.player().gear, 'stepBoots').missing, ['quickBand'])
    it.ask({ type: 'buyGear', gear: 'quickBand' })
    same('two of the same basic', held(it), ['quickBand', 'quickBand'])
    same('both', dealFor(it.player().gear, 'stepBoots').missing, [])
    it.ask({ type: 'buyGear', gear: 'stepBoots' })
    same('made', held(it), ['stepBoots'])
  },

  'two of the same basic piece may be held, but not three, nor two of a middle or a top one': () => {
    const it = yard()
    rich(it)
    it.stand('forge', it.spot(1, 1))
    for (const gear of ['quickBand', 'quickBand'] as const) same(gear, it.ask({ type: 'buyGear', gear }), [])
    same('a third', it.ask({ type: 'buyGear', gear: 'quickBand' }), ['You have 2 already'])
    it.player().gear = having('guardPlate')
    same('a middle', it.ask({ type: 'buyGear', gear: 'guardPlate' }), ['You have it already'])
    it.player().gear = having('emberShell', 'thickCoat', 'quickBand')
    same('a top', it.ask({ type: 'buyGear', gear: 'emberShell' }), ['You have it already'])
    same('but its part', it.ask({ type: 'buyGear', gear: 'guardPlate' }), [])
  },

  'with all four places full, only what its parts make room for can be bought': () => {
    const it = yard()
    rich(it)
    same('four', SHOP.holds, 4)
    give(it, 'sharpEdge', 'sharpEdge', 'thickCoat', 'thickCoat')
    const { gold } = it.player()
    const full = ['You can only hold 4. Combine or sell some first']
    same('a fifth', it.ask({ type: 'buyGear', gear: 'quickBand' }), full)
    near('not paid', it.player().gold, gold, 1)
    same('one made of two', it.ask({ type: 'buyGear', gear: 'redGrip' }), [])
    same('and then the fifth', it.ask({ type: 'buyGear', gear: 'quickBand' }), [])
    same('now', held(it), ['sharpEdge', 'thickCoat', 'redGrip', 'quickBand'])
  },

  'middle and top Gear costs goods, and a top one needs a Forge': () => {
    const it = yard()
    rich(it)
    const { goods } = it.world.teams[0]
    goods.iron = 0
    it.player().gear = having('sharpEdge', 'thickCoat')
    same('a middle one', it.ask({ type: 'buyGear', gear: 'redGrip' }), ['Not enough iron: 15 needed'])
    goods.iron = 200
    it.player().gear = having('redGrip', 'guardPlate')
    same('no Forge', it.ask({ type: 'buyGear', gear: 'emberShell' }), ['Needs a Forge, an Engineer building'])
    it.stand('forge', it.spot(1, 1))
    same('with one', it.ask({ type: 'buyGear', gear: 'emberShell' }), [])
    same('goods', [goods.iron, goods.plates, goods.steel], [200 - 30, 42, 80])
    near('gold', it.player().gold, 9000 - 600, 1)
  },

  'a top one is opened by 20 steel, in one place, without a strong Relic': () => {
    for (const id of GEAR_IDS) same(id, openedBy(id), GEAR[id].tier === 'top' ? { steel: 20 } : {})
    check('and no recipe asks for it itself', GEAR_IDS.every((id) => !GEAR[id].goods?.steel))
    const it = yard()
    rich(it)
    it.stand('forge', it.spot(1, 1))
    it.world.teams[0].goods.steel = 19
    it.player().gear = having('guardPlate', 'stepBoots')
    same('without', it.ask({ type: 'buyGear', gear: 'teamBanner' }), ['Not enough steel: 20 needed'])
  },

  'Gear sells for half of all the gold paid, beside your Core, and what it gave is gone': () => {
    const it = yard()
    const me = champion(it.world, 0)
    const home = { x: me.x, y: me.y }
    rich(it, 650)
    for (const gear of ['sharpEdge', 'thickCoat', 'redGrip'] as const) it.ask({ type: 'buyGear', gear })
    const { iron } = it.world.teams[0].goods
    put(me, MIDDLE)
    same('too far', it.ask({ type: 'sellGear', gear: 'redGrip' }), [AWAY])
    put(me, home)
    me.health = me.maxHealth / 2
    it.player().gold = 0
    same('sold', it.ask({ type: 'sellGear', gear: 'redGrip' }), [])
    near('half', it.player().gold, 325, 1)
    same('no goods back', it.world.teams[0].goods.iron, iron)
    same('gone', [held(it), me.maxHealth], [[], bodyOf('champion').health])
    near('its share of health stays', me.health / me.maxHealth, 0.5, 0.02)
    it.ask({ type: 'sellGear', gear: 'redGrip' })
    near('not twice', it.player().gold, 325, 1)
  },

  'Gear can be given without being bought, to the same limits, and is worth what was paid for it': () => {
    const it = yard()
    const { gold } = it.player()
    same('found', giveGear(it.world, it.player(), 'emberShell'), null)
    same('free', it.player().gold, gold)
    same('one of each', giveGear(it.world, it.player(), 'emberShell'), 'You have it already')
    it.ask({ type: 'sellGear', gear: 'emberShell' })
    near('worth nothing', it.player().gold, gold, 1)
  },

  'each piece adds the shares it says, and those of several add up': () => {
    for (const id of GEAR_IDS) {
      const it = middle()
      const now = () => ({ damage: damageOf(it.world, it.me), health: maxHealthOf(it.world, it.me), speed: speedOf(it.world, it.me), rate: rateOf(it.world, it.me) })
      const before = now()
      give(it, id)
      const after = now()
      for (const gain of ['damage', 'health', 'speed', 'rate'] as const) near(`${id} ${gain}`, after[gain] / before[gain], 1 + (GEAR[id].gains[gain] ?? 0), 1e-9)
    }
    const it = middle('sharpEdge', 'sharpEdge')
    near('two', damageOf(it.world, it.me), bodyOf('champion').attack!.damage * 1.24, 1e-9)
    const grunt = addBody(it.world, 'grunt', 0, BLUE, aside(60))
    near('and nothing for its Units', damageOf(it.world, grunt), bodyOf('grunt').attack!.damage, 1e-9)
  },

  'abilities are ready sooner, a button of Gear as well, but never by more than 40%': () => {
    for (const hero of HEROES) {
      const it = yard([{ ...person(0), hero }, person(1)])
      put(champion(it.world, 0), MIDDLE)
      give(it, 'stepBoots')
      for (const slot of ['q', 'w'] as const) {
        it.ask({ type: 'cast', slot, to: aside(100) })
        near(`${hero} ${slot}`, it.player().ready[slot] - it.world.tick, ticks(ABILITIES[HERO[hero][slot]].cooldown * 0.9), 1)
      }
      it.ask({ type: 'pressGear', button: 'jump', to: aside(100) })
      near('jump', it.player().gearReady.jump! - it.world.tick, ticks(40 * 0.9), 1)
    }
    same('at most', gainOf(having('teamBanner', 'swiftTalon', 'guardPlate', 'stepBoots'), 'sooner'), 0.4)
    near('so', waitOf('stepJump', [], having('teamBanner', 'swiftTalon', 'guardPlate')), 24, 1e-9)
  },

  'an upgrade does all that its parts did, and theirs, and the same effect never counts twice': () => {
    same('Ember Shell heals', effectIn('emberShell', 'leech'), GEAR.redGrip.effects!.leech)
    same('and guards', effectIn('emberShell', 'guard'), GEAR.guardPlate.effects!.guard)
    same('Swift Talon follows up', effectIn('swiftTalon', 'followUp'), GEAR.twinBlade.effects!.followUp)
    same('Team Banner guards', effectIn('teamBanner', 'guard'), GEAR.guardPlate.effects!.guard)
    for (const id of GEAR_IDS) for (const part of GEAR[id].from) {
      for (const effect of Object.keys(GEAR[part].effects ?? {}) as (keyof Effects)[]) check(`${id} keeps the ${effect} of ${part}`, effectIn(id, effect) !== undefined)
      if (GEAR[part].button) same(`${id} keeps the button of ${part}`, GEAR[id].button?.of, GEAR[part].button!.of)
    }
    same('of a part of a part', effectIn('emberShell', 'opener'), GEAR.sharpEdge.effects!.opener)
    same('and nothing else', effectIn('teamBanner', 'leech'), undefined)
    same('twice the same is once', effectOf(having('sharpEdge', 'sharpEdge'), 'opener'), GEAR.sharpEdge.effects!.opener)
  },

  'Sharp Edge: after 5 seconds without attacking, the next attack does 60% more': () => {
    const it = middle('sharpEdge')
    const giant = foe(it, aside(40))
    const plain = damageOf(it.world, it.me)
    near('the first', blow(it, giant).amount, plain * 1.6, 1e-6)
    near('the next', blow(it, giant).amount, plain, 1e-6)
    it.world.tick += ticks(5) - 1
    near('too soon', blow(it, giant).amount, plain, 1e-6)
    it.world.tick += ticks(5)
    near('after 5 seconds', blow(it, giant).amount, plain * 1.6, 1e-6)
  },

  'Thick Coat: left alone, you heal 3% a second instead of 1%': () => {
    const healed = (...gear: GearId[]): number => {
      const it = middle(...gear)
      it.me.health = 100
      it.me.hitAt = it.world.tick
      it.run(TUNING.champion.awayAfter - 0.2)
      near('not yet', it.me.health, 100, 1e-6)
      it.run(0.2)
      const from = it.me.health
      it.run(5)
      return (it.me.health - from) / it.me.maxHealth
    }
    near('without', healed(), 0.05, 0.002)
    near('with', healed('thickCoat'), 0.15, 0.002)
  },

  'Quick Band: using an ability makes you walk 15% faster for 2 seconds': () => {
    const it = middle('quickBand')
    const plain = speedOf(it.world, it.me)
    it.ask({ type: 'cast', slot: 'w', to: MIDDLE })
    near('faster', speedOf(it.world, it.me), plain * 1.15, 1e-6)
    it.run(1.9)
    near('still', speedOf(it.world, it.me), plain * 1.15, 1e-6)
    it.run(0.2)
    near('over', speedOf(it.world, it.me), plain, 1e-6)
  },

  'Red Grip: your attacks heal you for 12% of their damage, when they land': () => {
    const it = middle('redGrip')
    const giant = foe(it, aside(40))
    it.me.health = 100
    it.me.hitAt = it.world.tick
    it.me.readyAt = 0
    // or the Sharp Edge in it would count too
    it.me.struckAt = it.world.tick
    strike(it.world, it.me, giant)
    it.me.readyAt = Infinity
    same('not before', it.me.health, 100)
    it.match.tick()
    near('healed', it.me.health, 100 + damageOf(it.world, it.me) * 0.12, 1e-6)
  },

  'Twin Blade: after an ability, the next attack does 80% more and slows for a second': () => {
    const it = middle('twinBlade')
    const giant = foe(it, aside(40))
    const plain = damageOf(it.world, it.me)
    // or the Sharp Edge in it would count too
    it.me.struckAt = it.world.tick
    same('without one', [blow(it, giant).amount, blow(it, giant).slows], [plain, undefined])
    it.ask({ type: 'cast', slot: 'w', to: MIDDLE })
    const hit = blow(it, giant)
    near('stronger', hit.amount, plain * 1.8, 1e-6)
    same('slows', hit.slows, 1)
    near('only one', blow(it, giant).amount, plain, 1e-6)
    it.player().ready.w = 0
    it.ask({ type: 'cast', slot: 'w', to: MIDDLE })
    it.world.tick += ticks(4)
    near('not after 4 seconds', blow(it, giant).amount, plain, 1e-6)
    // the Sharp Edge in it as well, and both shares add up
    it.player().ready.w = 0
    it.ask({ type: 'cast', slot: 'w', to: MIDDLE })
    it.world.tick += ticks(5) - ticks(1.5)
    it.me.struckAt = -Infinity
    near('both', blow(it, giant).amount, damageOf(it.world, it.me) * 2.4, 1e-6)
  },

  'Guard Plate: hurt to below 40%, you get a barrier worth 25% for 4 seconds, once every 40': () => {
    const it = middle('guardPlate')
    const { me } = it
    const hurtTo = (share: number): void => {
      me.health = me.maxHealth
      me.barrierUntil = 0
      it.world.hits.push({ victim: me.id, amount: me.maxHealth * (1 - share), team: 1, player: RED, by: me.id, byKind: 'grunt' })
      it.match.tick()
    }
    hurtTo(0.45)
    check('not yet', me.barrierUntil <= it.world.tick)
    hurtTo(0.35)
    near('barrier', me.barrier, me.maxHealth * 0.25, 1e-6)
    same('for', me.barrierUntil - it.world.tick, ticks(4))
    hurtTo(0.35)
    check('not again', me.barrierUntil <= it.world.tick)
    it.world.tick += ticks(40)
    hurtTo(0.35)
    check('after 40 seconds', me.barrierUntil > it.world.tick)
    it.world.tick += ticks(40)
    hurtTo(-0.1)
    check('it saves nobody from the killing blow', it.player().respawnAt !== null)
  },

  'selling, combining or falling does not skip the wait of Gear': () => {
    const it = yard()
    rich(it)
    it.stand('forge', it.spot(1, 1))
    give(it, 'stepBoots', 'twinBlade')
    const me = champion(it.world, 0)
    it.ask({ type: 'pressGear', button: 'jump', to: { x: me.x + 60, y: me.y } })
    const ready = it.player().gearReady.jump
    check('used', ready !== undefined && ready > it.world.tick)
    it.ask({ type: 'buyGear', gear: 'swiftTalon' })
    same('made', held(it), ['swiftTalon'])
    it.ask({ type: 'pressGear', button: 'jump', to: MIDDLE })
    same('the same wait', it.player().gearReady.jump, ready)
  },

  'Step Boots: a jump toward the mouse, no further than 200, and none without them': () => {
    const it = middle()
    it.ask({ type: 'pressGear', button: 'jump', to: aside(900) })
    near('without', it.me.x - MIDDLE.x, 0, 1e-6)
    give(it, 'stepBoots')
    it.ask({ type: 'pressGear', button: 'jump', to: aside(900) })
    near('there', it.me.x - MIDDLE.x, 200, 1)
  },

  'the jump goes before every other ability in its tick, whoever is listed first': () => {
    for (const jumper of [0, 1] as const) {
      const world = openWorld()
      const match = matchFrom(world)
      const [runs, slams] = [champion(world, jumper), champion(world, 1 - jumper)]
      put(runs, MIDDLE)
      put(slams, aside(60))
      runs.readyAt = slams.readyAt = Infinity
      giveGear(world, world.players.get(jumper as PlayerId)!, 'stepBoots')
      runs.health = runs.maxHealth
      match.send((1 - jumper) as PlayerId, { type: 'cast', slot: 'w', to: MIDDLE })
      match.send(jumper as PlayerId, { type: 'pressGear', button: 'jump', to: aside(-300) })
      match.tick()
      same(`Team ${jumper} got away`, runs.health, runs.maxHealth)
    }
  },

  'Ember Shell: every second, enemies within 120 take half your attack damage, and buildings none': () => {
    const it = middle('emberShell')
    const { me } = it
    const [close, far] = [foe(it, aside(80)), foe(it, aside(220))]
    const friend = addBody(it.world, 'grunt', 0, BLUE, aside(-60))
    const wall = it.stand('house', { x: Math.floor(MIDDLE.x / it.world.map.tile), y: Math.floor(MIDDLE.y / it.world.map.tile) + 1 }, 0, 1)
    const before = { close: close.health, far: far.health, friend: friend.health, wall: wall.health }
    friend.readyAt = Infinity
    for (let i = 0; i < ticks(3); i++) {
      put(close, aside(80))
      put(far, aside(220))
      put(me, MIDDLE)
      it.match.tick()
    }
    near('three times', before.close - close.health, damageOf(it.world, me) * 0.5 * 3, 1e-6)
    same('nobody else', [far.health, friend.health, wall.health], [before.far, before.friend, before.wall])
  },

  'Swift Talon: your killing blow on a Champion or a siege engine readies Q, W, E and the jump, but not R': () => {
    const after = (victim: 'champion' | 'catapult' | 'grunt', byKind: 'champion' | 'grunt' = 'champion'): boolean[] => {
      const it = middle('swiftTalon')
      const player = it.player()
      const later = it.world.tick + 900
      player.ready = { q: later, w: later, e: later, r: later }
      player.gearReady.jump = later
      const target = victim === 'champion' ? champion(it.world, 1) : foe(it, aside(60), victim)
      it.world.hits.push({ victim: target.id, amount: 1e6, team: 0, player: BLUE, by: it.me.id, byKind })
      it.match.tick()
      return [...(['q', 'w', 'e', 'r'] as const).map((slot) => player.ready[slot]), player.gearReady.jump!].map((at) => at <= it.world.tick)
    }
    same('a Champion', after('champion'), [true, true, true, false, true])
    same('a siege engine', after('catapult'), [true, true, true, false, true])
    same('a Grunt', after('grunt'), [false, false, false, false, false])
    same('a Unit\'s kill', after('champion', 'grunt'), [false, false, false, false, false])
  },

  'Team Banner: the jump gives you and every friend where you land a barrier and haste, turrets as well': () => {
    for (const hero of ['mender', 'tinker'] as const) {
      const it = yard([{ ...person(0), hero }, person(0), person(1)])
      const me = champion(it.world, 0)
      put(me, MIDDLE)
      me.readyAt = Infinity
      give(it, 'teamBanner')
      const mate = champion(it.world, 1)
      put(mate, aside(300, 60))
      const behind = addBody(it.world, 'grunt', 0, BLUE, aside(-200))
      const turret = addBody(it.world, 'turret', 0, BLUE, aside(200, 120))
      const enemy = addBody(it.world, 'grunt', 1, 2 as PlayerId, aside(230))
      it.ask({ type: 'pressGear', button: 'jump', to: aside(900) })
      const { tick } = it.world
      for (const [name, friend] of [['itself', me], ['its teammate', mate], ['its turret', turret]] as const) {
        near(`${hero}: ${name} has a barrier`, friend.barrier, me.maxHealth * 0.2, 1e-6)
        near('for 5 seconds', friend.barrierUntil - tick, ticks(5), 1)
        near('and haste for 3', friend.cryUntil - tick, ticks(3), 1)
      }
      same('nobody it left behind, and no enemy', [behind.barrier, enemy.barrier], [0, 0])
      const { health } = turret
      it.world.hits.push({ victim: turret.id, amount: 10, team: 1, player: 2 as PlayerId, by: enemy.id, byKind: 'grunt' })
      enemy.readyAt = Infinity
      it.match.tick()
      check('and the turret\'s takes the hit', turret.health >= health - 1)
    }
  },

  'of two pieces with the same button, the better one has it': () => {
    const it = middle('stepBoots', 'teamBanner')
    it.ask({ type: 'pressGear', button: 'jump', to: aside(100) })
    check('the Banner', it.me.barrierUntil > it.world.tick)
  },

  'a top piece is suggested for every hero, until one is pinned or it has them all': () => {
    for (const hero of HEROES) {
      same(`${hero} is told of every one`, [...SUGGESTED[hero]].sort(), [...TOP_GEAR].sort())
      same('the first', goalFor(hero, []), SUGGESTED[hero][0])
      same('then the next', goalFor(hero, having(SUGGESTED[hero][0]!)), SUGGESTED[hero][1])
    }
    same('its own', [goalFor('bulwark', []), goalFor('longshot', []), goalFor('mender', []), goalFor('tinker', [])], ['emberShell', 'swiftTalon', 'teamBanner', 'teamBanner'])
    same('pinned', goalFor('mender', [], 'swiftTalon'), 'swiftTalon')
    same('pinned and held', goalFor('mender', having('swiftTalon'), 'swiftTalon'), 'teamBanner')
    same('all of them', goalFor('mender', having(...TOP_GEAR)), null)

    const it = yard([{ ...person(0), hero: 'mender' }, person(1)])
    const goal = createGoal()
    const aim = () => goal.aim(knownFrom(it.match.view(BLUE), it.world.map))!
    same('suggested', [aim().goal, aim().pinned], ['teamBanner', false])
    goal.pin('swiftTalon')
    same('pinned', [aim().goal, aim().pinned], ['swiftTalon', true])
    goal.pin('swiftTalon')
    same('and let go', aim().goal, 'teamBanner')
  },

  'the next part is the biggest step that can be paid for, or else what to save for, and following it gets there': () => {
    const it = yard()
    it.stand('forge', it.spot(1, 1))
    const shopper = () => shopperFrom(knownFrom(it.match.view(BLUE), it.world.map))
    it.player().gold = 0
    same('to save for', nextToward(shopper(), 'emberShell'), 'sharpEdge')
    rich(it, 700)
    same('never one whose parts are missing', nextToward(shopper(), 'emberShell'), 'sharpEdge')
    it.player().gear = having('sharpEdge', 'thickCoat', 'quickBand')
    rich(it)
    same('a middle one before a basic one', nextToward(shopper(), 'emberShell'), 'redGrip')
    for (const top of TOP_GEAR) {
      for (const start of [[], ['stepBoots'], ['sharpEdge', 'thickCoat', 'quickBand'], ['weakRelic'], TOP_GEAR.filter((it) => it !== top).slice(0, 1), TOP_GEAR.filter((it) => it !== top)] as GearId[][]) {
        it.player().gear = having(...start)
        let bought = 0
        for (; bought < 9 && !held(it).includes(top); bought++) {
          rich(it, 200)
          let next = nextToward(shopper(), top)
          while (whyNotGear(shopper(), next)) {
            it.player().gold += 50
            it.match.tick()
            check('it can be saved for', it.player().gold < 2000)
            next = nextToward(shopper(), top)
          }
          same(`${top}: ${next}`, it.ask({ type: 'buyGear', gear: next }), [])
        }
        check(`${top} from ${start.join() || 'nothing'} in a few steps`, held(it).includes(top) && bought <= 7)
      }
    }
  },

  // both parts of a top one have to be held at once, and the second takes its own two parts besides the first: one place more than there is
  'with no place left for the last basic part, it is bought along with its piece, so all three top ones fit': () => {
    const it = yard()
    it.stand('forge', it.spot(1, 1))
    rich(it)
    it.player().gear = having('emberShell', 'swiftTalon', 'guardPlate', 'quickBand')
    const shopper = () => shopperFrom(knownFrom(it.match.view(BLUE), it.world.map))
    same('no place for it', it.ask({ type: 'buyGear', gear: 'quickBand' }), ['You can only hold 4. Combine or sell some first'])
    same('what to buy next', nextToward(shopper(), 'teamBanner'), 'stepBoots')
    const deal = dealFor(held(it).map((gear) => ({ gear, paid: 0 })), 'stepBoots')
    same('its price and the part', [deal.price.gold, deal.price.planks, deal.along], [GEAR.stepBoots.gold + GEAR.quickBand.gold, 20, 'quickBand'])
    it.player().gold = deal.price.gold - 50
    check('not without gold for both', whyNotGear(shopper(), 'stepBoots') !== null)
    rich(it)
    const { gold } = it.player()
    same('bought', it.ask({ type: 'buyGear', gear: 'stepBoots' }), [])
    near('both paid', it.player().gold, gold - deal.price.gold, 1)
    same('and the top one', it.ask({ type: 'buyGear', gear: 'teamBanner' }), [])
    same('all three', held(it), ['emberShell', 'swiftTalon', 'teamBanner'])

    it.player().gear = having('emberShell', 'swiftTalon', 'quickBand')
    same('with a place left it comes first', it.ask({ type: 'buyGear', gear: 'stepBoots' }), ['Needs another Quick Band first'])
    it.player().gear = having('emberShell', 'swiftTalon', 'guardPlate', 'thickCoat')
    same('with neither part, no', it.ask({ type: 'buyGear', gear: 'stepBoots' }), ['Needs 2 Quick Bands first'])
    it.player().gear = having('emberShell', 'swiftTalon', 'guardPlate', 'thickCoat')
    same('nor a middle part', it.ask({ type: 'buyGear', gear: 'teamBanner' }), ['Needs Step Boots first'])
  },

  'the server takes only Gear there is': () => {
    const order = (gear: string) => JSON.stringify({ type: 'order', order: { type: 'buyGear', gear } })
    check('one', parseToServer(order('stepBoots')) !== null)
    for (const made of ['toString', 'crown', '']) same(made, parseToServer(order(made)), null)
    const press = (button: string) => parseToServer(JSON.stringify({ type: 'order', order: { type: 'pressGear', button, to: MIDDLE } }))
    check('its button', press('jump') !== null)
    same('and no other', [press('guard'), press('q')], [null, null])
  },

  'every piece of Gear looks like no other, and says what it does with its own numbers': () => {
    const looks = GEAR_IDS.map((id) => GEAR_PICTURES[id])
    same('signs', new Set(looks.map(({ sign }) => sign)).size, GEAR_IDS.length)
    same('colors', new Set(looks.map(({ color }) => color)).size, GEAR_IDS.length)
    for (const id of GEAR_IDS) {
      for (const gain of GAINS) if (GEAR[id].gains[gain]) check(`${id} ${gain}`, gainText(id).includes(`${Math.round(GEAR[id].gains[gain]! * 100)}%`))
      if (SHOP_GEAR.includes(id)) check(`${id} says what it does`, effectTexts(id).length > 0 && effectTexts(id).every((text) => /\d/.test(text) || text.startsWith('Killing')))
    }
    check('a jump says how far', effectTexts('stepBoots').some((text) => text.includes(String(MADE.stepJump.jump))))
    for (const id of GEAR_IDS) check(`${id} in a few words`, GEAR_SHORT[id].length > 10 && GEAR_SHORT[id].length <= 60)
    check('one word for a barrier', GEAR_IDS.every((id) => ![GEAR_SHORT[id], ...effectTexts(id)].join().includes('shield')))
    const by = (id: GearId) => gearSays(id).map((it) => GEAR[it.by].name)
    same('each by the name of the piece that brings it', [by('sharpEdge'), by('stepBoots'), ...TOP_GEAR.map(by)], [
      ['Sharp Edge'], ['Step Boots', 'Quick Band'],
      ['Ember Shell', 'Red Grip', 'Guard Plate', 'Sharp Edge', 'Thick Coat', 'Quick Band'],
      ['Swift Talon', 'Twin Blade', 'Step Boots', 'Sharp Edge', 'Quick Band'],
      ['Team Banner', 'Guard Plate', 'Thick Coat', 'Quick Band'],
    ])
    same('its keys are its own', new Set(Object.values(GEAR_KEYS)).size, Object.keys(GEAR_KEYS).length)
  },

  'the Shop has every piece on a shelf with its tier, and knows what each goes into and is made of': () => {
    same('all, the best on top', shelves().map((shelf) => shelf.map((id) => GEAR[id].tier)), [Array(3).fill('top'), Array(4).fill('middle'), Array(3).fill('basic')])
    same('a basic one goes into', goesInto('quickBand'), ['twinBlade', 'guardPlate', 'stepBoots'])
    same('a middle one', goesInto('guardPlate'), ['emberShell', 'teamBanner'])
    same('a top one', goesInto('teamBanner'), [])

    const it = yard()
    Object.assign(it.world.teams[0].goods, { planks: 40, iron: 5, steel: 0 })
    it.player().gear = having('quickBand', 'guardPlate')
    const feeds = (gear: GearId) => {
      it.match.tick()
      return feedsOf(shopperFrom(knownFrom(it.match.view(BLUE), it.world.map)), gear).map((of) => [of.kind === 'part' ? of.gear : of.kind === 'good' ? `${of.good} ${of.have}/${of.need}` : 'relic', of.has])
    }
    same('nothing', feeds('quickBand'), [])
    same('one of two the same', feeds('stepBoots'), [['quickBand', true], ['quickBand', false], ['planks 40/20', true]])
    same('steel, or the Relic', feeds('teamBanner'), [['guardPlate', true], ['stepBoots', false], ['planks 40/40', true], ['iron 5/20', false], ['steel 0/20', false], ['relic', false]])
    it.world.teams[0].relics = 1
    same('with the Relic no steel', feeds('teamBanner').slice(-2), [['iron 5/20', false], ['relic', true]])
  },

  'the Shop shows your goal until you click a piece, and then that one, for the whole match': () => {
    const it = yard([{ ...person(0), hero: 'mender' }, person(1)])
    const goal = createGoal()
    const shown = () => goal.picked(goal.aim(knownFrom(it.match.view(BLUE), it.world.map)))
    same('suggested', shown(), 'teamBanner')
    goal.pin('swiftTalon')
    same('pinned', shown(), 'swiftTalon')
    goal.pick('redGrip')
    same('clicked', shown(), 'redGrip')
    same('which buys nothing, and leaves the goal', [held(it), goal.aim(knownFrom(it.match.view(BLUE), it.world.map))!.goal], [[], 'swiftTalon'])
    goal.reset()
    same('a new match', shown(), 'teamBanner')
    it.player().gear = having(...TOP_GEAR)
    it.match.tick()
    check('always something', GEAR_IDS.includes(shown()))
  },

  'Next buys the missing part of the piece shown, whatever the goal is': () => {
    const it = yard()
    rich(it)
    it.stand('forge', it.spot(1, 1))
    const next = (gear: GearId) => {
      it.match.tick()
      return nextFor(shopperFrom(knownFrom(it.match.view(BLUE), it.world.map)), gear)
    }
    same('nothing for a basic one, or one found', [next('sharpEdge'), next('weakRelic')], [null, null])
    const bought: GearId[] = []
    for (let part = next('swiftTalon'); part; part = next('swiftTalon')) {
      same(part, it.ask({ type: 'buyGear', gear: part }), [])
      bought.push(part)
    }
    same('in turn', bought, ['sharpEdge', 'quickBand', 'twinBlade', 'quickBand', 'quickBand', 'stepBoots'])
    same('then the piece itself', it.ask({ type: 'buyGear', gear: 'swiftTalon' }), [])
    same('and nothing once it is held', [held(it), next('swiftTalon')], [['swiftTalon'], null])
  },

  'the browser and the server say the same of everything in the Shop': () => {
    for (const [gold, far, forge] of [[5, false, false], [300, false, false], [3000, false, false], [3000, false, true], [3000, true, true]] as const) {
      for (const gear of GEAR_IDS) for (const parts of [false, true]) {
        const it = yard()
        if (far) put(champion(it.world, 0), MIDDLE)
        if (forge) it.stand('forge', it.spot(1, 1))
        rich(it, gold)
        // its own parts, or just one that few are made of
        it.player().gear = having(...(parts ? GEAR[gear].from : (['thickCoat'] as const)))
        it.match.tick()
        const said = whyNotGear(shopperFrom(knownFrom(it.match.view(BLUE), it.world.map)), gear)
        same(`${gear} with ${gold}`, it.ask({ type: 'buyGear', gear }), said ? [said] : [])
      }
    }
  },
}
