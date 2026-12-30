// The Shop at the Core: Relics, what they do, and where Gear and Relics are bought and sold.

import { ticks, type PlayerId, type Point } from '../src/sim/basics.ts'
import { ABILITIES } from '../src/sim/content/abilities.ts'
import { HERO, HEROES } from '../src/sim/content/heroes.ts'
import { bodyOf } from '../src/sim/content/kinds.ts'
import { RELICS, RELIC_IDS, type RelicId } from '../src/sim/content/relics.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { RELIC_KEYS } from '../src/client/commands.ts'
import { RELIC_PICTURES, relicAbout, relicLabel } from '../src/client/relic-pictures.ts'
import { parseToServer } from '../src/protocol.ts'
import { matchFrom } from '../src/sim/match.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { shopperFrom, whyNotRelic } from '../src/sim/shared/shop.ts'
import { giveRelic } from '../src/sim/systems/shop.ts'
import { damageOf, maxHealthOf, rateOf, speedOf } from '../src/sim/systems/stats.ts'
import { addBody, type Body, type World } from '../src/sim/world.ts'
import { champion, check, MIDDLE, near, openWorld, person, put, same, type Scenarios } from './harness.ts'
import { BLUE, yard, type Yard } from './yard.ts'

const AWAY = 'Your Champion has to be beside your Core'
const held = (it: Yard, player = 0): RelicId[] => it.player(player).relics.map(({ relic }) => relic)
const give = (it: Yard, ...relics: RelicId[]): void => { for (const relic of relics) same(relic, giveRelic(it.world, it.player(), relic, RELICS[relic].gold), null) }
const coreOf = (world: World, team: 0 | 1 = 0): Point => world.entities.get(world.teams[team].core)!
const aside = (dx: number, dy = 0): Point => ({ x: MIDDLE.x + dx, y: MIDDLE.y + dy })

/** Blue's Champion in the middle of a bare map, hitting nothing by itself. */
function middle() {
  const it = yard()
  const me = champion(it.world, 0)
  put(me, MIDDLE)
  me.readyAt = Infinity
  return { ...it, me }
}

export const shop: Scenarios = {
  'every Relic makes a Champion stronger or has an ability, and costs gold': () => {
    for (const relic of RELIC_IDS) {
      const { gold, gains, ability } = RELICS[relic]
      check(`${relic} does something`, ability !== undefined || Object.values(gains ?? {}).some((gain) => gain > 0))
      check(`${relic} costs gold, and half of it is whole`, gold > 0 && gold % 2 === 0)
    }
    const abilities = RELIC_IDS.flatMap((relic) => RELICS[relic].ability ?? [])
    same('no ability twice', new Set(abilities).size, abilities.length)
  },

  'Relics are bought with gold beside your own Core, and nowhere else': () => {
    const it = yard()
    it.player().gold = 1000
    const me = champion(it.world, 0)
    const core = coreOf(it.world)
    for (const from of [{ x: core.x + TUNING.shop.within + 2, y: core.y }, coreOf(it.world, 1)]) {
      put(me, from)
      same('too far', it.ask({ type: 'buyRelic', relic: 'boots' }), [AWAY])
      same('nothing', [held(it), it.player().gold >= 1000], [[], true])
    }
    put(me, { x: core.x + TUNING.shop.within - 2, y: core.y })
    same('near', it.ask({ type: 'buyRelic', relic: 'boots' }), [])
    same('held', held(it), ['boots'])
    near('paid', it.player().gold, 1000 - RELICS.boots.gold, 1)
    it.player().gold = 10
    same('too poor', it.ask({ type: 'buyRelic', relic: 'flask' }), ['Not enough gold: 220 needed'])
  },

  'the sword and armor are bought beside your Core too': () => {
    const it = yard()
    put(champion(it.world, 0), MIDDLE)
    same('too far', it.ask({ type: 'gear', gear: 'armor' }), [AWAY])
    put(champion(it.world, 0), { x: coreOf(it.world).x + 150, y: coreOf(it.world).y })
    same('near', it.ask({ type: 'gear', gear: 'armor' }), [])
    same('level', it.player().gear.armor, 1)
  },

  'a Champion that is down can shop, and comes back with what it bought': () => {
    const it = middle()
    it.player().gold = 1000
    it.world.hits.push({ victim: it.me.id, amount: 1e6, team: 1, player: 1 as PlayerId, by: it.me.id, byKind: 'champion' })
    it.match.tick()
    check('down', it.player().respawnAt !== null)
    same('bought', it.ask({ type: 'buyRelic', relic: 'heartwood' }), [])
    it.run(12)
    const back = champion(it.world, 0)
    near('stronger', back.maxHealth, bodyOf('champion').health * 1.12, 1e-6)
    near('and whole', back.health, back.maxHealth, 1e-6)
  },

  'a Champion holds one of each and no more than six': () => {
    const it = yard()
    it.player().gold = 5000
    same('six', TUNING.shop.holds, 6)
    same('first', it.ask({ type: 'buyRelic', relic: RELIC_IDS[0]! }), [])
    same('again', it.ask({ type: 'buyRelic', relic: RELIC_IDS[0]! }), ['You have it already'])
    for (const relic of RELIC_IDS.slice(1, 6)) same(relic, it.ask({ type: 'buyRelic', relic }), [])
    const { gold } = it.player()
    same('a seventh', it.ask({ type: 'buyRelic', relic: RELIC_IDS[6]! }), ['You can only hold 6 Relics. Sell one first'])
    near('not paid', it.player().gold, gold, 1)
    it.world.teams[0].goods.stone = 100
    same('Gear has a place of its own', it.ask({ type: 'gear', gear: 'weapon' }), [])
  },

  'a Relic sells for half of what was paid, beside your Core, and what it gave is gone': () => {
    const it = yard()
    const me = champion(it.world, 0)
    const home = { x: me.x, y: me.y }
    it.player().gold = 160
    it.ask({ type: 'buyRelic', relic: 'heartwood' })
    put(me, MIDDLE)
    same('too far', it.ask({ type: 'sellRelic', relic: 'heartwood' }), [AWAY])
    put(me, home)
    me.health = me.maxHealth / 2
    it.player().gold = 0
    same('sold', it.ask({ type: 'sellRelic', relic: 'heartwood' }), [])
    near('half', it.player().gold, 80, 1)
    same('gone', [held(it), me.maxHealth], [[], bodyOf('champion').health])
    near('its share of health stays', me.health / me.maxHealth, 0.5, 0.02)
    same('not twice', it.ask({ type: 'sellRelic', relic: 'heartwood' }), [])
    near('no more gold', it.player().gold, 80, 1)
  },

  'a Relic can be given without being bought, to the same limits, and is worth what was paid for it': () => {
    const it = yard()
    const { gold } = it.player()
    same('found', giveRelic(it.world, it.player(), 'whetstone', 0), null)
    same('free', it.player().gold, gold)
    same('one of each', giveRelic(it.world, it.player(), 'whetstone', 0), 'You have it already')
    it.ask({ type: 'sellRelic', relic: 'whetstone' })
    near('worth nothing', it.player().gold, gold, 1)
  },

  'each Relic adds the share it says, on top of Gear': () => {
    const it = middle()
    const now = () => [damageOf(it.world, it.me), maxHealthOf(it.world, it.me), speedOf(it.world, it.me), rateOf(it.world, it.me)]
    it.player().gear = { weapon: 1, armor: 1 }
    const before = now()
    give(it, 'whetstone', 'heartwood', 'boots', 'bracers')
    now().forEach((value, i) => near(['damage', 'health', 'speed', 'rate'][i]!, value / before[i]!, [1.12, 1.12, 1.12, 1.15][i]!, 1e-9))
    const grunt = addBody(it.world, 'grunt', 0, BLUE, aside(60))
    near('and nothing for its Units', damageOf(it.world, grunt), bodyOf('grunt').attack!.damage, 1e-9)
  },

  'an Hourglass shortens the wait for every ability, a Relic\'s as well': () => {
    for (const hero of HEROES) {
      const it = yard([{ ...person(0), hero }, person(1)])
      put(champion(it.world, 0), MIDDLE)
      give(it, 'hourglass', 'flask')
      for (const slot of ['q', 'w'] as const) {
        it.ask({ type: 'cast', slot, to: aside(100) })
        near(`${hero} ${slot}`, it.player().ready[slot] - it.world.tick, ticks(ABILITIES[HERO[hero][slot]].cooldown * 0.85), 1)
      }
      it.ask({ type: 'useRelic', relic: 'flask', to: MIDDLE })
      near('flask', it.player().relicReady.flask! - it.world.tick, ticks(ABILITIES.drink.cooldown * 0.85), 1)
    }
  },

  'Healing flask: 30% of your health at once, and nobody else\'s': () => {
    const it = middle()
    give(it, 'flask')
    const friend = addBody(it.world, 'grunt', 0, BLUE, aside(25))
    friend.health = 10
    it.me.health = 100
    it.ask({ type: 'useRelic', relic: 'flask', to: MIDDLE })
    near('healed', it.me.health, 100 + it.me.maxHealth * 0.3, 1)
    same('not the friend', friend.health, 10)
    it.ask({ type: 'useRelic', relic: 'flask', to: MIDDLE })
    near('not again yet', it.me.health, 100 + it.me.maxHealth * 0.3, 1)
  },

  'Ward stone: a barrier worth 20% of your health, for 5 seconds': () => {
    const it = middle()
    give(it, 'wardStone')
    it.ask({ type: 'useRelic', relic: 'wardStone', to: MIDDLE })
    near('barrier', it.me.barrier, it.me.maxHealth * 0.2, 1e-6)
    near('until', it.me.barrierUntil - it.world.tick, ticks(5), 1)
  },

  'Blink stone: toward the mouse, no further than it reaches': () => {
    const it = middle()
    give(it, 'blinkStone')
    it.ask({ type: 'useRelic', relic: 'blinkStone', to: aside(900) })
    near('there', it.me.x - MIDDLE.x, 200, 1)
  },

  'Blink goes before every other ability in its tick, whoever is listed first': () => {
    for (const blinker of [0, 1] as const) {
      const world = openWorld()
      const match = matchFrom(world)
      const [runs, slams] = [champion(world, blinker), champion(world, 1 - blinker)]
      put(runs, MIDDLE)
      put(slams, aside(60))
      runs.readyAt = slams.readyAt = Infinity
      giveRelic(world, world.players.get(blinker as PlayerId)!, 'blinkStone', 0)
      match.send((1 - blinker) as PlayerId, { type: 'cast', slot: 'w', to: MIDDLE })
      match.send(blinker as PlayerId, { type: 'useRelic', relic: 'blinkStone', to: aside(-300) })
      match.tick()
      same(`Team ${blinker} got away`, runs.health, runs.maxHealth)
    }
  },

  'an ability needs its Relic, and selling and buying it back does not skip the wait': () => {
    const it = yard()
    const me: Body = champion(it.world, 0)
    it.player().gold = 1000
    me.health = 100
    me.hitAt = it.world.tick // so that its Core heals it slowly
    it.ask({ type: 'useRelic', relic: 'flask', to: MIDDLE })
    check('nothing without it', me.health < 110)
    it.ask({ type: 'buyRelic', relic: 'flask' })
    it.ask({ type: 'useRelic', relic: 'whetstone', to: MIDDLE })
    it.ask({ type: 'useRelic', relic: 'flask', to: MIDDLE })
    const ready = it.player().relicReady.flask
    check('used', me.health > 250 && ready !== undefined)
    it.ask({ type: 'sellRelic', relic: 'flask' })
    it.ask({ type: 'buyRelic', relic: 'flask' })
    it.ask({ type: 'useRelic', relic: 'flask', to: MIDDLE })
    same('the same wait', it.player().relicReady.flask, ready)
  },

  'the server takes only Relics there are': () => {
    const order = (relic: string) => JSON.stringify({ type: 'order', order: { type: 'buyRelic', relic } })
    check('one', parseToServer(order('boots')) !== null)
    for (const made of ['toString', 'crown', '']) same(made, parseToServer(order(made)), null)
  },

  'every Relic looks like no other, and says what it does with its own numbers': () => {
    const looks = RELIC_IDS.map((relic) => RELIC_PICTURES[relic])
    same('signs', new Set(looks.map(({ sign }) => sign)).size, RELIC_IDS.length)
    same('colors', new Set(looks.map(({ color }) => color)).size, RELIC_IDS.length)
    for (const relic of RELIC_IDS) {
      const number = relicLabel(relic).text.match(/\d+%/)?.[0]
      check(relic, relicAbout(relic).length > 0 && (!number || relicAbout(relic).includes(number)))
    }
    const withAbility = RELIC_IDS.filter((relic) => RELICS[relic].ability)
    same('a key for each ability', Object.keys(RELIC_KEYS).sort(), [...withAbility].sort())
    same('of its own', new Set(Object.values(RELIC_KEYS)).size, withAbility.length)
  },

  'the browser and the server say the same of everything in the Shop': () => {
    for (const [gold, far] of [[5, false], [170, false], [3000, false], [3000, true]] as const) {
      for (const relic of RELIC_IDS) {
        const it = yard()
        if (far) put(champion(it.world, 0), MIDDLE)
        it.match.tick()
        it.player().gold = gold
        const said = whyNotRelic(shopperFrom(knownFrom(it.match.view(BLUE), it.world.map)), relic)
        same(`${relic} with ${gold}`, it.ask({ type: 'buyRelic', relic }), said ? [said] : [])
      }
    }
  },
}
