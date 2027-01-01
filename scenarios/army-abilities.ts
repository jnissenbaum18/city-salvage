// The Army player's abilities, in a 3v3 with Roles: who can, what each does, one wait for the whole army, and what the other Team sees of it.

import { withComputers } from '../src/ai/computers.ts'
import { createCamera } from '../src/client/camera.ts'
import { numbersIn } from '../src/client/army-abilities.ts'
import { createControls } from '../src/client/controls.ts'
import { createMotion } from '../src/client/motion.ts'
import { createSelection } from '../src/client/selection.ts'
import { TEAMS, ticks, type PlayerId, type Point, type TeamId } from '../src/sim/basics.ts'
import { SLOTS, type Slot } from '../src/sim/content/abilities.ts'
import { ARMY_ABILITIES, ARMY_PAIRS, type ArmyAbility } from '../src/sim/content/army-abilities.ts'
import type { BodyKind } from '../src/sim/content/kinds.ts'
import { stepsOf } from '../src/sim/content/talents.ts'
import { matchFrom } from '../src/sim/match.ts'
import type { Order } from '../src/sim/orders.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { levelsFor } from '../src/sim/shared/levels.ts'
import { whyNotBuy } from '../src/sim/shared/talents.ts'
import { speedOf } from '../src/sim/systems/stats.ts'
import { tickVision } from '../src/sim/systems/vision.ts'
import type { View } from '../src/sim/view.ts'
import { addBody, addBuilding, createWorld, type Body, type Entity, type PlayerSetup } from '../src/sim/world.ts'
import { away, check, near, openWorld, person, same, steady, type Scenarios } from './harness.ts'

const ROLES = ['hero', 'army', 'engineer'] as const
const both = (ai = false): PlayerSetup[] => TEAMS.flatMap((team) => ROLES.map((role) => ({ ...person(team, role), ai, role })))
/** Who has each Team's army. */
const ARMY = [1, 4] as const

/** Bare ground, with both armies' players there and no army yet. Nobody hits anyone by themselves. */
function field() {
  const world = openWorld(both())
  const match = matchFrom(world)
  const middle = { x: (world.map.width * world.map.tile) / 2, y: (world.map.height * world.map.tile) / 2 }
  const player = (team: TeamId) => world.players.get(ARMY[team] as PlayerId)!
  return {
    world, match, middle, player,
    /** So many in a block, its middle so far from the map's. */
    units(kind: BodyKind, count: number, dx = 0, dy = 0, team: TeamId = 0): Body[] {
      const across = Math.ceil(Math.sqrt(count))
      return Array.from({ length: count }, (_, i) => {
        const body = addBody(world, kind, team, ARMY[team] as PlayerId, { x: middle.x + dx + ((i % across) - (across - 1) / 2) * 34, y: middle.y + dy + (Math.floor(i / across) - (across - 1) / 2) * 34 })
        body.readyAt = Infinity
        tickVision(world)
        return body
      })
    },
    has(...talents: (typeof ARMY_PAIRS)['w' | 'e' | 'r'][number][]): void {
      for (const team of TEAMS) for (const slot of ['w', 'e', 'r'] as const) player(team).abilities[slot] = ARMY_PAIRS[slot].find((it) => talents.includes(it as never)) ?? null
    },
    /** What they were told, if it was refused. */
    cast(slot: Slot, to: Point = middle, units?: readonly Body[], team: TeamId = 0): string[] {
      player(team).told = []
      match.send(ARMY[team] as PlayerId, { type: 'cast', slot, to, ...(units && { units: units.map(({ id }) => id) }) })
      match.tick()
      return player(team).told.map(({ text }) => text)
    },
    run(seconds: number): void { for (let i = 0; i < ticks(seconds); i++) match.tick() },
    view: (team: TeamId, of = 1): View => match.view((team * 3 + of) as PlayerId),
  }
}

type Field = ReturnType<typeof field>
/** What 10 from an enemy Archer takes from it, coming this way. */
function takes({ world, match }: Field, victim: Body, way: 'close' | 'afar' | 'volley', from: { team: TeamId; player: number } = { team: 1, player: 4 }): number {
  const before = victim.health
  world.hits.push({ victim: victim.id, amount: 10, team: from.team, player: from.player as PlayerId, by: victim.id, byKind: 'archer', way })
  match.tick()
  return before - victim.health
}
const lost = (those: readonly Entity[]): number[] => those.map((it) => Math.round(it.maxHealth - it.health))
const strong = (those: readonly Body[]): void => { for (const it of those) it.health = it.maxHealth = 1e4 }

export const armyAbilities: Scenarios = {
  'Rush: six Units run 35% faster for 4 seconds, and five are told that one is missing': () => {
    const it = field()
    const five = it.units('grunt', 5)
    same('refused', it.cast('q'), ['Rush needs 6 Units: 1 more'])
    same('and it costs nothing', it.player(0).ready.q, 0)
    const all = [...five, ...it.units('archer', 1, 120)]
    const walk = all.map((unit) => speedOf(it.world, unit))
    same('six', it.cast('q'), [])
    all.forEach((unit, i) => near('speed', speedOf(it.world, unit) / walk[i]!, 1.35, 1e-9))
    it.run(3.9)
    check('still', speedOf(it.world, all[0]!) > walk[0]!)
    it.run(0.2)
    same('over', speedOf(it.world, all[0]!), walk[0])
  },

  'the Units picked do it, or the whole army with none picked, and there is one wait for all of them': () => {
    const it = field()
    const one = it.units('grunt', 6, -150)
    const other = it.units('grunt', 6, 150)
    const rushing = (those: readonly Body[]): boolean[] => [...new Set(those.map((unit) => unit.under.rush > it.world.tick))]
    it.cast('q', it.middle, one)
    same('only those picked', [rushing(one), rushing(other)], [[true], [false]])
    it.cast('q', it.middle, other)
    same('the others get none of their own', rushing(other), [false])
    it.run(ARMY_ABILITIES.rush.cooldown)
    it.cast('q')
    same('all of them', [rushing(one), rushing(other)], [[true], [true]])
  },

  "only your own living Units count, and nobody else's can be named": () => {
    const it = field()
    const mine = it.units('grunt', 5)
    const theirs = it.units('grunt', 3, 100, 0, 1)
    same('refused', it.cast('q', it.middle, [...mine, ...theirs]), ['Rush needs 6 Units: 1 more'])
    check('and nothing happens to them', theirs.every((unit) => unit.under.rush === 0))
  },

  'the three Steps are only in the tree with Roles: a choice of two each, and 20 points reach the end': () => {
    const steps = stepsOf('champion', 'army', 'army')
    same('one of each Step', steps.reduce((sum, { points }) => sum + points, 0), 16)
    same('to earn', levelsFor('army').most, 20)
    same('pairs', steps.flatMap(({ points, options }) => (options.some(({ id }) => id in ARMY_ABILITIES) ? [[points, ...options.map(({ id }) => id)]] : [])),
      [[1, 'skyward', 'patchUp'], [1, 'standFast', 'markTarget'], [2, 'volley', 'breakthrough']])
    same('today’s', stepsOf('champion', 'army').flatMap(({ options }) => options).filter(({ id }) => id in ARMY_ABILITIES), [])
    same('without Roles', whyNotBuy('champion', ['drill', 'giants'], 9, 'skyward', null), 'Shields skyward is only in a 3v3 with Roles')
    same('today’s next Step is as it was', whyNotBuy('champion', ['drill', 'giants'], 9, 'outriders', null), null)
  },

  'Rush comes with the Role, and each Step bought gives its key': () => {
    const it = field()
    const player = it.player(0)
    same('to begin with', player.abilities, { q: 'rush', w: null, e: null, r: null })
    player.points = 16
    for (const { options } of stepsOf('champion', 'army', 'army')) {
      it.match.send(player.id, { type: 'talent', talent: options[0]!.id })
      it.match.tick()
    }
    same('bought', player.abilities, { q: 'rush', w: 'skyward', e: 'standFast', r: 'volley' })
    const today = matchFrom(createWorld(3, [person(0), person(1)]))
    same('today’s Champion keeps its own', today.view(0 as PlayerId).you.abilities, { q: 'bolt', w: 'slam', e: null, r: null })
  },

  'Shields skyward: 75% less from afar and from a Volley, nothing less up close, and half speed': () => {
    const it = field()
    it.has('skyward')
    const [unit] = it.units('grunt', 6)
    it.units('archer', 8, -200)
    const usual = (['close', 'afar', 'volley'] as const).map((way) => takes(it, unit!, way))
    const walk = speedOf(it.world, unit!)
    it.cast('w')
    ;(['close', 'afar', 'volley'] as const).forEach((way, i) => near(way, takes(it, unit!, way) / usual[i]!, way === 'close' ? 1 : 0.25, 1e-6))
    near('speed', speedOf(it.world, unit!) / walk, 0.5, 1e-9)
    check('Archers have none', [...it.world.entities.values()].every((other) => other.kind !== 'archer' || (other as Body).under.skyward === 0))
    it.run(4)
    near('over', takes(it, unit!, 'afar'), usual[1]!, 1e-6)
  },

  'Shieldbearers make Shields skyward stronger, up to a limit': () => {
    const share = (bearers: number): number => {
      const it = field()
      it.has('skyward')
      const [unit] = it.units('grunt', 6)
      if (bearers) it.units('shieldbearer', bearers, 200)
      it.cast('w')
      return unit!.under.takesAfar
    }
    ;([[0, 0.25], [2, 0.21], [5, 0.15], [9, 0.15]] as const).forEach(([bearers, wanted]) => near(`${bearers}`, share(bearers), wanted, 1e-9))
  },

  'Patch up: a quarter of their health over 5 seconds, and more with Healers': () => {
    const healed = (healers: number, seconds: number): number => {
      const it = field()
      it.has('patchUp')
      const units = it.units('giant', 6)
      if (healers) it.units('healer', healers, 700)
      for (const unit of units) unit.health = 100
      it.cast('w')
      it.run(seconds)
      return (units[0]!.health - 100) / units[0]!.maxHealth
    }
    near('halfway', healed(0, 2.5), 0.125, 0.003)
    near('all of it', healed(0, 7), 0.25, 1e-6)
    near('two Healers', healed(2, 7), 0.31, 1e-6)
    near('no more than', healed(9, 7), 0.37, 1e-6)
  },

  "Stand fast: they can't move or be crowded aside, take 40% less up close, and hit what's in reach": () => {
    const it = field()
    it.has('standFast')
    const units = it.units('grunt', 6)
    const [unit] = units
    const usual = (['close', 'afar'] as const).map((way) => takes(it, unit!, way))
    it.cast('e')
    const stood = units.map(({ x, y }) => ({ x, y }))
    it.match.send(ARMY[0] as PlayerId, { type: 'move', to: { x: it.middle.x + 400, y: it.middle.y }, units: units.map(({ id }) => id) })
    // someone big walks into them
    const [big] = it.units('giant', 1, -90, 0, 1)
    it.match.send(ARMY[1] as PlayerId, { type: 'move', to: { x: it.middle.x + 200, y: it.middle.y }, units: [big!.id] })
    near('close', takes(it, unit!, 'close') / usual[0]!, 0.6, 1e-6)
    near('afar', takes(it, unit!, 'afar') / usual[1]!, 1, 1e-6)
    unit!.readyAt = 0
    it.run(2)
    same('where they stood', units.map(({ x, y }) => ({ x, y })), stood)
    check('it hit back', unit!.struckAt > 0)
    it.run(5)
    check('then they go where they were told', away(unit!, stood[0]!) > 100)
  },

  'an enemy who rushes into those who stand fast is slowed to a walk': () => {
    for (const stands of [true, false]) {
      const it = field()
      it.has('standFast')
      strong(it.units('grunt', 6, 120))
      const rushing = it.units('outrider', 6, -160, 0, 1)
      if (stands) it.cast('e')
      it.match.send(ARMY[1] as PlayerId, { type: 'move', to: { x: it.middle.x + 500, y: it.middle.y }, units: rushing.map(({ id }) => id) })
      it.cast('q', it.middle, rushing, 1)
      it.run(2)
      same(stands ? 'some are stopped' : 'nobody is', rushing.some((unit) => unit.under.rush === 0), stands)
    }
  },

  'Mark: one enemy, the nearest to the pointer, takes 25% more from your whole Team and from nobody else': () => {
    const it = field()
    it.has('markTarget')
    it.units('archer', 5, -150)
    const [far, close] = [it.units('giant', 1, 40, 0, 1)[0]!, it.units('giant', 1, 90, 0, 1)[0]!]
    const at = { x: close.x + 5, y: close.y }
    same('five', it.cast('e', at), ['Mark needs 6 Units that shoot: 1 more'])
    it.units('archer', 1, -220)
    same('nobody there', it.cast('e', { x: at.x, y: at.y + 300 }), ['Mark needs an enemy where you point'])
    same('no wait for that', it.player(0).ready.e, 0)
    const byHero = { team: 0 as TeamId, player: 0 }
    const usual = takes(it, close, 'afar', byHero)
    same('done', it.cast('e', at), [])
    near('a teammate’s hits', takes(it, close, 'afar', byHero) / usual, 1.25, 1e-6)
    near('not the other one', takes(it, far, 'afar', byHero) / usual, 1, 1e-6)
    near('nor from others', takes(it, close, 'afar') / usual, 1, 1e-6)
    it.run(6)
    near('over', takes(it, close, 'afar', byHero) / usual, 1, 1e-6)
  },

  'Volley: 80 in three waves after 2 seconds, on enemies and monsters, and never on friends': () => {
    const it = field()
    it.has('volley')
    it.units('archer', 8, -200)
    const theirs = it.units('giant', 2, 0, 0, 1)
    const mine = it.units('giant', 1, 60)
    const monster = addBody(it.world, 'brute', null, null, { x: it.middle.x, y: it.middle.y + 70 })
    monster.readyAt = Infinity
    monster.stunUntil = Infinity
    it.cast('r')
    it.run(1.9)
    same('the warning', lost(theirs), [0, 0])
    const seen: number[] = []
    for (let i = 0; i < 4; i++) {
      it.run(i ? 0.5 : 0.2)
      seen.push(lost(theirs)[0]!)
    }
    same('three waves', seen, [27, 53, 80, 80])
    same('a monster too, and no friend', [lost([monster])[0], lost(mine)[0]], [80, 0])
  },

  'more Archers make a Volley stronger, up to 120, and only those in reach count': () => {
    const volley = (close: number, far: number): number | string => {
      const it = field()
      it.has('volley')
      it.units('archer', close, -190)
      if (far) it.units('archer', far, -900)
      const [victim] = it.units('giant', 1, 0, 0, 1)
      victim!.stunUntil = Infinity
      const told = it.cast('r')
      it.run(4)
      return told[0] ?? lost([victim!])[0]!
    }
    same('seven near', volley(7, 5), 'Volley needs 8 Archers in reach of there: 1 more')
    same('12, then 20', [volley(12, 0), volley(20, 0)], [100, 120])
  },

  'a Volley barely hurts buildings': () => {
    const it = field()
    it.has('volley')
    it.units('archer', 8, -200)
    const house = addBuilding(it.world, 'house', 1, ARMY[1] as PlayerId, { x: it.middle.x, y: it.middle.y })
    it.cast('r')
    it.run(4)
    same('a tenth', lost([house]), [8])
  },

  'Breakthrough: after 1.2 seconds they charge, and everyone in the strip takes 70 and is stunned for a second': () => {
    const it = field()
    it.has('breakthrough')
    same('two Giants', (it.units('giant', 2, -200), it.cast('r')), ['Breakthrough needs 3 Giants or 4 Outriders close together: 1 more of the Giants'])
    const giants = [...it.units('giant', 1, -200, 60), ...[...it.world.entities.values()].filter((unit): unit is Body => unit.shape === 'body' && unit.kind === 'giant' && unit.y < it.middle.y + 40)]
    const victims = it.units('giant', 4, 0, 0, 1)
    const beside = it.units('giant', 1, 0, 170, 1)
    const stood = giants.map(({ x }) => x)
    same('done', it.cast('r'), [])
    it.match.send(ARMY[0] as PlayerId, { type: 'move', to: { x: 200, y: 200 }, units: giants.map(({ id }) => id) })
    it.run(1.1)
    same('getting ready, they stay', giants.map(({ x }, i) => Math.round(x - stood[i]!)), giants.map(() => 0))
    it.run(0.1)
    same('hit', lost(victims), [70, 70, 70, 70])
    same('beside it', lost(beside), [0])
    check('they went through', giants.every(({ x }, i) => x - stood[i]! > 200))
    check('stunned', victims.every((unit) => unit.stunUntil > it.world.tick && unit.stunUntil <= it.world.tick + ticks(1)))
  },

  'four Outriders can do it too, but not Giants and Outriders added up': () => {
    const it = field()
    it.has('breakthrough')
    it.units('giant', 2, -200)
    const riders = it.units('outrider', 3, -200, 60)
    check('2 and 3', it.cast('r').length === 1)
    riders.push(...it.units('outrider', 1, -230, 90))
    same('four', it.cast('r'), [])
    same('and the Giants beside them go too', it.world.strikes[0]!.those.length, 6)
  },

  'raised shields take a Breakthrough twice as hard, and whoever stands fast stops it unhurt': () => {
    const charge = (does: ArmyAbility | null): { front: number[]; behind: number[]; went: number } => {
      const it = field()
      it.has('breakthrough')
      const player = it.player(1)
      player.abilities.w = 'skyward'
      player.abilities.e = 'standFast'
      const giants = it.units('giant', 3, -200)
      const front = it.units('shieldbearer', 1, 0, -20, 1).concat(it.units('shieldbearer', 1, 0, 20, 1), it.units('shieldbearer', 4, 0, 300, 1))
      const behind = it.units('archer', 1, 70, 0, 1)
      if (does) same('answered', it.cast(does === 'skyward' ? 'w' : 'e', it.middle, front, 1), [])
      const from = giants[0]!.x
      it.cast('r')
      it.run(1.3)
      return { front: lost(front.slice(0, 2)), behind: lost(behind), went: giants[0]!.x - from }
    }
    const usual = charge(null)
    same('usual', [usual.front, usual.behind], [[70, 70], [70]])
    same('shields up', charge('skyward').front, [140, 140])
    const stopped = charge('standFast')
    same('standing fast', [stopped.front, stopped.behind], [[0, 0], [0]])
    check('it stops in front of them', stopped.went > 60 && stopped.went < usual.went - 60)
  },

  "a Breakthrough doesn't go through a wall": () => {
    const it = field()
    it.has('breakthrough')
    const giants = it.units('giant', 3, -200)
    const { tile } = it.world.map
    const row = Math.floor(it.middle.y / tile)
    const wall = Array.from({ length: 9 }, (_, i) => addBuilding(it.world, 'house', 1, ARMY[1] as PlayerId, { x: it.middle.x - tile, y: (row - 8 + i * 2) * tile }))
    const [behind] = it.units('archer', 1, 60, 0, 1)
    it.cast('r')
    it.run(1.3)
    check('they stay on this side', giants.every(({ x }) => x < wall[0]!.x))
    same('behind it', lost([behind!]), [0])
    check('the wall is barely hurt', lost(wall).some((amount) => amount === 7) && lost(wall).every((amount) => amount <= 7))
  },

  'a stunned charger stays behind, and with nobody left there is no charge': () => {
    const it = field()
    it.has('breakthrough')
    const giants = it.units('giant', 3, -200)
    const [victim] = it.units('giant', 1, 0, 0, 1)
    it.cast('r')
    it.run(1)
    for (const giant of giants) giant.stunUntil = it.world.tick + 60
    it.run(1)
    same('nothing', lost([victim!]), [0])
  },

  'who rushes leaves the rest of a group marching Together, and nobody waits for those who stand fast': () => {
    const it = field()
    it.has('standFast')
    const [rush, stand, rest] = [it.units('grunt', 6, -300, -150), it.units('grunt', 6, -300, 150), it.units('grunt', 6, -300)]
    const all = [...rush, ...stand, ...rest]
    it.match.send(ARMY[0] as PlayerId, { type: 'attackMove', to: { x: it.middle.x + 500, y: it.middle.y }, units: all.map(({ id }) => id) })
    it.cast('q', it.middle, rush)
    it.cast('e', it.middle, stand)
    const before = all.map(({ x }) => x)
    it.run(3)
    const gone = (those: readonly Body[]): number => those.reduce((sum, unit) => sum + unit.x - before[all.indexOf(unit)]!, 0) / those.length
    near('they stand', gone(stand), 0, 0.001)
    check(`the rest walk on: ${gone(rest)}`, gone(rest) > 180)
    check(`and those who rush are ahead: ${gone(rush)}`, gone(rush) > gone(rest) * 1.2)
  },

  "an enemy sees a Volley's circle only where it can see, and of a Breakthrough's strip only that part": () => {
    const it = field()
    it.has('volley')
    it.units('archer', 8, -200)
    it.cast('r')
    same('its own Team', [0, 1, 2].map((of) => it.view(0, of).zones.map(({ ability }) => ability)), [['volley'], ['volley'], ['volley']])
    same('out of their sight', it.view(1).zones, [])
    it.units('archer', 1, 100, 0, 1)
    same('in it', it.view(1).zones.map(({ ability, team, radius }) => [ability, team, radius]), [['volley', 0, ARMY_ABILITIES.volley.radius]])

    const other = field()
    other.has('breakthrough')
    other.units('giant', 3, -200)
    other.cast('r')
    const [whole] = other.view(0).zones
    same('nothing', other.view(1).zones, [])
    other.units('grunt', 1, 300, 0, 1)
    const [part] = other.view(1).zones
    check('a part', part?.to !== undefined && whole?.to !== undefined)
    check('shorter', away(part!, part!.to!) < away(whole!, whole!.to!) - 50 && away(part!, part!.to!) > 0)
    for (const end of [part!, part!.to!]) check('both ends in sight', other.view(1).visible.includes(Math.floor(end.y / other.world.map.tile) * other.world.map.width + Math.floor(end.x / other.world.map.tile)))
  },

  'what is done to a Unit shows on it to whoever sees it, and in today’s match nothing is added': () => {
    const it = field()
    it.has('patchUp', 'markTarget')
    const units = it.units('archer', 6)
    const [enemy] = it.units('giant', 1, 60, 0, 1)
    it.cast('q')
    it.cast('w')
    it.cast('e', enemy!)
    const of = (team: TeamId, id: number) => it.view(team).entities.find((seen) => seen.id === id)?.under
    same('both see', [of(0, units[0]!.id), of(1, units[0]!.id)], [['rush', 'patchUp'], ['rush', 'patchUp']])
    same('the Mark', [of(0, enemy!.id), of(1, enemy!.id)], [['marked'], ['marked']])
    it.run(8)
    same('gone again', [of(0, units[0]!.id), of(0, enemy!.id)], [[], []])
    const today = matchFrom(createWorld(3, [person(0), person(1)])).view(0 as PlayerId)
    check('today’s', today.entities.every((seen) => !('under' in seen)))
  },

  'the keys send whoever is picked, and say what is missing before anything is sent': () => {
    const it = field()
    it.has('volley')
    const sent: Order[] = []
    const said: string[] = []
    const selection = createSelection()
    const known = () => knownFrom(it.view(0), it.world.map)
    const controls = createControls({ known, camera: createCamera(), motion: createMotion(), selection, send: (order) => void sent.push(order), say: (text) => void said.push(text) })
    const units = it.units('grunt', 5)
    controls.castAt('q', { x: 5, y: 5 })
    controls.castAt('w', { x: 5, y: 5 })
    controls.castButton('r')
    same('said', said, ['Rush needs 6 Units: 1 more', 'W needs an Army talent (Tab)', 'Volley needs 8 Archers: 8 more'])
    same('nothing sent or aimed', [sent, controls.mode()], [[], null])
    units.push(...it.units('grunt', 3, 200))
    controls.castAt('q', { x: 5, y: 5 })
    same('the whole army', sent.map((order) => (order.type === 'cast' ? [order.slot, order.units ?? null] : [])), [['q', null]])
    for (const { id } of units.slice(0, 6)) selection.toggle(id)
    controls.castAt('q', { x: 5, y: 5 })
    same('those picked', sent.at(-1)?.type === 'cast' && [...(sent.at(-1) as { units?: number[] }).units!].sort(), units.slice(0, 6).map(({ id }) => id).sort())
    it.units('archer', 8, -100)
    for (const { id } of units.slice(0, 6)) selection.toggle(id)
    controls.castButton('r')
    same('its button asks where', controls.mode(), { aim: 'cast', by: 'r' })
  },

  'the tooltips say the numbers in the data': () => {
    same('Rush', numbersIn('rush'), '35% faster for 4s')
    same('Volley', numbersIn('volley'), '80 damage in 3 waves, after 2s. Up to 120 with more Archers')
    for (const ability of Object.keys(ARMY_ABILITIES) as ArmyAbility[]) check(`${ability}: ${numbersIn(ability)}`, !/NaN|undefined/.test(numbersIn(ability)))
  },

  'an AI Army buys the three Steps, and uses what it has in a fight': () => {
    const used = new Set<string>()
    for (const seed of [2, 5]) {
      const world = openWorld(both(true), seed)
      const inner = matchFrom(world)
      const middle = { x: (world.map.width * world.map.tile) / 2, y: (world.map.height * world.map.tile) / 2 }
      const match = withComputers({ ...inner, send(player, order) {
        if (order.type === 'cast' && world.players.get(player)!.role === 'army') used.add(world.players.get(player)!.abilities[order.slot] ?? 'none')
        inner.send(player, order)
      } }, both(true), 'normal', seed)
      for (const team of TEAMS) {
        const player = world.players.get(ARMY[team] as PlayerId)!
        player.points = 14
        for (const [kind, count] of [['grunt', 10], ['archer', 12], ['giant', 4], ['shieldbearer', 3]] as const)
          for (let i = 0; i < count; i++) addBody(world, kind, team, player.id, { x: middle.x + (team ? 1 : -1) * (kind === 'archer' ? 230 : 130) + (i % 3) * 30, y: middle.y - 150 + i * 28 })
      }
      for (let i = 0; i < ticks(25); i++) match.tick()
      for (const team of TEAMS) {
        const { abilities } = world.players.get(ARMY[team] as PlayerId)!
        check('it has all four', SLOTS.every((slot) => abilities[slot] !== null))
      }
    }
    check(`it used ${[...used].join(', ')}`, used.size >= 4 && !used.has('none'))
  },

  'an AI Army uses its abilities on monsters as well': () => {
    const world = openWorld(both())
    const setup = both().map((player, i) => ({ ...player, ai: i === ARMY[0] }))
    const used = new Set<string>()
    const inner = matchFrom(world)
    const player = world.players.get(ARMY[0] as PlayerId)!
    const match = withComputers({ ...inner, send(id, order) {
      if (order.type === 'cast' && id === player.id) used.add(player.abilities[order.slot] ?? 'none')
      inner.send(id, order)
    } }, setup, 'normal', 4)
    const middle = { x: (world.map.width * world.map.tile) / 2, y: (world.map.height * world.map.tile) / 2 }
    Object.assign(player.abilities, { r: 'volley' })
    for (let i = 0; i < 12; i++) addBody(world, 'archer', 0, player.id, { x: middle.x - 130 + (i % 3) * 25, y: middle.y - 60 + Math.floor(i / 3) * 34 })
    for (let i = 0; i < 6; i++) addBody(world, 'brute', null, null, { x: middle.x + 60 + (i % 2) * 34, y: middle.y - 40 + Math.floor(i / 2) * 34 })
    tickVision(world)
    for (let i = 0; i < ticks(8); i++) match.tick()
    check(`it used ${[...used].join(', ')}`, used.has('volley'))
  },

  'an AI Army steps out of a Volley it sees': () => {
    const world = openWorld(both())
    const setup = both().map((player, i) => ({ ...player, ai: i === ARMY[1] }))
    const match = withComputers(matchFrom(world), setup, 'normal', 4)
    const middle = { x: (world.map.width * world.map.tile) / 2, y: (world.map.height * world.map.tile) / 2 }
    const player = world.players.get(ARMY[0] as PlayerId)!
    player.abilities.r = 'volley'
    const block = (kind: BodyKind, count: number, x: number, team: TeamId): Body[] => Array.from({ length: count }, (_, i) => addBody(world, kind, team, ARMY[team] as PlayerId, { x: middle.x + x + (i % 3) * 30, y: middle.y - 40 + Math.floor(i / 3) * 34 }))
    for (const unit of block('archer', 9, -250, 0)) unit.readyAt = Infinity
    const theirs = block('grunt', 6, 0, 1)
    tickVision(world)
    match.send(player.id, { type: 'cast', slot: 'r', to: { x: middle.x + 30, y: middle.y } })
    for (let i = 0; i < ticks(4); i++) match.tick()
    const hurt = lost(theirs)
    check(`most of it missed: ${hurt.join()}`, hurt.reduce((sum, amount) => sum + amount, 0) / hurt.length < 40)
  },

  'dev mode’s Ready now ends the Army’s waits as well': () => {
    const it = field()
    it.units('grunt', 6)
    it.cast('q')
    check('waits', it.player(0).ready.q > it.world.tick)
    same('done', steady(it.world).dev.act(ARMY[0] as PlayerId, { type: 'ready', who: [ARMY[0] as PlayerId] }).why, null)
    same('ready', it.player(0).ready.q <= it.world.tick, true)
  },
}
