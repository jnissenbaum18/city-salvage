// What clicking something shows, and that it's what the rules do.

import { readFileSync, readdirSync } from 'node:fs'
import { createCamera, lookAt, toScreen, useMap } from '../src/client/camera.ts'
import { createControls } from '../src/client/controls.ts'
import { boostsOf, groundSays, guardsWorth, matchupsOf, mayRemove, numbersOf, patchOf, spotAt, strongFrom, userOf, whyItStays, type Rival } from '../src/client/details.ts'
import { bodyRole } from '../src/client/look.ts'
import { createMotion } from '../src/client/motion.ts'
import { createSelection } from '../src/client/selection.ts'
import { levelProgress, levelRows } from '../src/client/team-level.ts'
import { TICKS_PER_SECOND, type PlayerId, type Point } from '../src/sim/basics.ts'
import { CAMPS } from '../src/sim/content/camps.ts'
import { GOODS } from '../src/sim/content/items.ts'
import { BODY_KINDS, bodyOf, BUILDING_KINDS, buildingOf, kindOf, type Kind } from '../src/sim/content/kinds.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { matchFrom } from '../src/sim/match.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { priced } from '../src/sim/shared/prices.ts'
import { healthOf } from '../src/sim/shared/strength.ts'
import { centreOf, type Tile } from '../src/sim/shared/tiles.ts'
import { bigMonsterBonus, worthOf } from '../src/sim/shared/worth.ts'
import { landHits } from '../src/sim/systems/combat.ts'
import { giveXp, rewardBigMonster } from '../src/sim/systems/rewards.ts'
import { damageOf, maxHealthOf, reachOf, refreshHealth, speedOf, splashOf } from '../src/sim/systems/stats.ts'
import { tickVision } from '../src/sim/systems/vision.ts'
import { addBody, addBuilding, refreshTerrain, removeBuilding } from '../src/sim/world.ts'
import { check, near, openWorld, person, same, type Scenarios } from './harness.ts'
import { BLUE, yard, type Yard } from './yard.ts'

const RED = 1 as PlayerId
const middle = (it: Yard, { x, y }: Tile): Point => ({ x: (x + 0.5) * it.world.map.tile, y: (y + 0.5) * it.world.map.tile })
const knownTo = (it: Yard, player: PlayerId = BLUE) => knownFrom(it.match.view(player), it.world.map)

/** The browser's clicks, on a yard. */
function clicking(it: Yard) {
  const camera = { ...createCamera(), width: 1280, height: 720 }
  useMap(camera, it.world.map)
  const selection = createSelection()
  const controls = createControls({ known: () => knownTo(it), camera, motion: createMotion(), selection, send: () => {}, say: () => {} })
  return {
    selection,
    click(at: Point): void {
      lookAt(camera, at)
      controls.selectAt(toScreen(camera, at), false)
      selection.update(it.match.view(BLUE))
    },
  }
}

export const details: Scenarios = {
  'the numbers shown are the ones it fights with, for both Teams and for monsters': () => {
    const it = yard()
    giveXp(it.world, 0, BLUE, 4000)
    giveXp(it.world, 1, RED, 12000)
    it.learn(0, 'elite', 'strongWalls', 'raiders', 'brawler', 'dash')
    it.learn(1, 'frostTowers', 'raiders', 'duelist')
    it.world.teams[0].trophies = 2
    it.world.teams[0].buffUntil = 9999
    it.world.tick = TICKS_PER_SECOND * 400
    const units = BODY_KINDS.filter((kind) => ['army', 'builder', 'turret'].includes(bodyOf(kind).role))
    const all = [
      ...units.flatMap((kind, i) => ([0, 1] as const).map((team) => addBody(it.world, kind, team, team as PlayerId, middle(it, it.spot(2 + (i % 6), team * 3 + (i > 5 ? 1 : 0)))))),
      ...(['beast', 'brute', 'bigMonster'] as const).map((kind, i) => addBody(it.world, kind, null, null, middle(it, it.spot(3 + i * 2, -3)))),
      it.stand('tower', it.spot(1, -6)), it.stand('archerTower', it.spot(4, -6), 0, 1), it.world.entities.get(it.world.teams[0].core)!,
      ...[...it.world.entities.values()].filter((e) => e.shape === 'body' && e.owner === BLUE && bodyOf(e.kind).role === 'champion'),
    ]
    for (const player of it.world.players.values()) player.upgrades = Object.fromEntries(units.map((kind, i) => [kind, i % 4]))
    refreshHealth(it.world)
    tickVision(it.world)
    const view = it.match.view(BLUE)
    for (const thing of all) {
      const seen = view.entities.find((e) => e.id === thing.id)
      check(`${thing.kind} is seen`, seen !== undefined)
      const shown = numbersOf(view, seen!)
      const name = `${thing.team} ${thing.kind}`
      near(`${name} damage`, shown.damage, damageOf(it.world, thing), 1e-6)
      near(`${name} range`, shown.reach, reachOf(it.world, thing), 1e-6)
      near(`${name} burst`, shown.splash, splashOf(it.world, thing), 1e-6)
      if (thing.shape === 'body') near(`${name} speed`, shown.speed, speedOf(it.world, thing), 1e-6)
      if (thing.team !== null && thing.kind !== 'core') near(`${name} health`, healthOf(strongFrom(view, seen!)), maxHealthOf(it.world, thing), 1e-6)
    }
  },

  'what makes it stronger names each source, by how much, and nothing that does not help it': () => {
    const it = yard()
    giveXp(it.world, 0, BLUE, 4000)
    it.learn(0, 'elite', 'strongWalls')
    it.world.teams[0].trophies = 1
    const grunt = addBody(it.world, 'grunt', 0, BLUE, middle(it, it.spot(3, 3)))
    const view = it.match.view(BLUE)
    const from = boostsOf(strongFrom(view, view.entities.find((e) => e.id === grunt.id)!))
    same('sources', from.map((boost) => boost.from), ['teamLevel', 'elite', 'trophies'])
    it.player().upgrades = { grunt: 3 }
    const upgraded = it.match.view(BLUE)
    const more = boostsOf(strongFrom(upgraded, upgraded.entities.find((e) => e.id === grunt.id)!)).find((boost) => boost.from === 'upgrades')
    same('Upgrades', more?.changes.map(({ of, times }) => [of, Math.round(times * 100)]), [['health', 125], ['damage', 120], ['burst', Infinity]])
    same('Elite', from[1]!.changes.map(({ of, times }) => [of, Math.round(times * 100)]), [['health', 130], ['damage', 130]])
    same('Team level', from[0]!.changes.map(({ of, times }) => [of, Math.round(times * 100)]), [['health', 125], ['damage', 110]])
  },

  "an enemy's Trophies and boost, which nobody tells you, are not shown": () => {
    const shown = [0, 3].map((trophies) => {
      const it = yard()
      it.world.teams[1].trophies = trophies
      it.world.teams[1].buffUntil = trophies ? 9999 : 0
      const foe = addBody(it.world, 'grunt', 1, RED, middle(it, it.spot(3, 3)))
      tickVision(it.world)
      const view = it.match.view(BLUE)
      return JSON.stringify([view, numbersOf(view, view.entities.find((e) => e.id === foe.id)!)])
    })
    same('the same', shown[1], shown[0])
  },

  "what it's good and bad against agrees with what each says of itself": () => {
    const says: [Kind, 'good' | 'bad', Rival[]][] = [
      ['grunt', 'bad', ['tower']], ['giant', 'good', ['buildings']], ['giant', 'bad', ['archer']],
      ['archer', 'good', ['giant', 'champions']], ['archer', 'bad', ['grunt']], ['outrider', 'good', ['builder']], ['outrider', 'bad', ['tower', 'shieldbearer']],
      ['shieldbearer', 'good', ['archer']], ['shieldbearer', 'bad', ['giant', 'grunt']], ['catapult', 'good', ['buildings']], ['catapult', 'bad', ['grunt']],
      ['tower', 'good', ['grunt']], ['tower', 'bad', ['giant']], ['cannonTower', 'good', ['giant', 'grunt']], ['longshot', 'bad', ['archer']],
    ]
    for (const [kind, which, rivals] of says) for (const rival of rivals) check(`${kind} is ${which} against ${rival}`, matchupsOf(kind)[which].includes(rival))
    for (const kind of [...BODY_KINDS, ...BUILDING_KINDS]) {
      const { good, bad } = matchupsOf(kind)
      check(`${kind} is never both`, good.every((rival) => !bad.includes(rival)))
      // and it's told the same from both sides
      for (const rival of good) if (rival !== 'champions' && rival !== 'buildings') check(`${rival} knows of ${kind}`, matchupsOf(rival).bad.includes(bodyRole(kind) === 'champion' ? 'champions' : (kind as Rival)) || bodyRole(kind) === 'turret')
    }
  },

  'every kind of Node can be clicked, and says which building uses it': () => {
    const it = yard()
    const { click, selection } = clicking(it)
    const uses = { gold: ['goldMine', null], rock: ['quarry', 'rock'], forest: ['lumberCamp', 'wood'], iron: ['ironMine', 'ore'], coal: ['coalPit', 'coal'] } as const
    const nodes = Object.keys(uses) as (keyof typeof uses)[]
    nodes.forEach((kind, i) => it.node(kind, it.spot(1 + (i % 3) * 3, -5 + Math.floor(i / 3) * 3), 2, 2))
    refreshTerrain(it.world)
    it.match.tick()
    nodes.forEach((kind, i) => {
      click(middle(it, it.spot(1 + (i % 3) * 3, -5 + Math.floor(i / 3) * 3)))
      const spot = selection.spot()
      same(kind, spot?.is, kind)
      same(`${kind}: the whole patch is lit`, patchOf(knownTo(it).map, spot!).size, 4)
      const { kind: building, item } = userOf(kind)
      same(`${kind}: its building`, [building, item], uses[kind])
    })
    // a Unit in front of it, or a building on it, is what's meant
    click(middle(it, it.spot(8, 2)))
    same('open ground is nothing', selection.spot(), null)
    it.stand('quarry', it.spot(4, -5))
    click(middle(it, it.spot(4, -5)))
    same('covered', [selection.spot(), selection.ids().length], [null, 1])
  },

  'pointing at gold, iron, coal, rock or a forest says what it is, and which building gets what from it': () => {
    const said = (['gold', 'iron', 'coal', 'rock', 'forest', 'rocks'] as const).map((is) => [is, groundSays(is)!.name])
    same('names', said, [['gold', 'Gold vein'], ['iron', 'Iron ore'], ['coal', 'Coal'], ['rock', 'Rock'], ['forest', 'Forest'], ['rocks', 'Boulders']])
    for (const is of ['gold', 'iron', 'coal', 'rock', 'forest'] as const) check(`${is} names its building`, groundSays(is)!.lines[0]!.includes(` ${buildingOf(userOf(is).kind).name} `))
    same('a Camp', groundSays('brute'), null)
  },

  'boulders and Camps can be clicked, and ground nobody has seen says nothing': () => {
    const it = yard()
    const { click, selection } = clicking(it)
    it.world.map.rocks = [{ ...it.spot(3, 3), w: 1, h: 1 }]
    it.world.map.camps = [{ ...it.spot(6, 1), kind: 'brute' }]
    const far = { x: it.world.map.width - 3, y: it.world.map.height - 3 }
    it.world.map.nodes = [{ kind: 'iron', contested: false, ...far, w: 2, h: 2 }]
    refreshTerrain(it.world)
    it.match.tick()
    click(middle(it, it.spot(3, 3)))
    same('boulder', selection.spot()?.is, 'rocks')
    click(middle(it, it.spot(7, 2)))
    same('near the middle of a Camp', selection.spot()?.is, 'brute')
    same('unseen', spotAt(knownTo(it), middle(it, far)), null)
    selection.set([])
    same('cleared with the rest', selection.spot(), null)
  },

  'a kill pays what its details said, and so does the big monster': () => {
    for (const kind of ['beast', 'brute'] as const) {
      const it = yard()
      const victim = addBody(it.world, kind, null, null, middle(it, it.spot(3, 3)))
      const grunt = addBody(it.world, 'grunt', 0, BLUE, middle(it, it.spot(3, 4)))
      victim.health = 1
      const before = { gold: it.player().gold, xp: it.world.teams[0].xp }
      it.world.hits.push({ victim: victim.id, amount: 99, team: 0, player: BLUE, by: grunt.id, byKind: 'grunt' })
      landHits(it.world)
      check(`${kind} fell`, !it.world.entities.has(victim.id))
      const worth = worthOf(kind)
      near(`${kind} XP`, it.world.teams[0].xp - before.xp, worth.xp, 1e-6)
      near(`${kind} gold`, it.player().gold - before.gold, worth.gold, 1e-6)
    }
    const camp = guardsWorth(CAMPS.beasts3)
    near('a Camp is all of its monsters', camp.xp, CAMPS.beasts3.length * worthOf('beast').xp, 1e-9)
    const it = yard([person(0), person(0), person(1)])
    it.world.bigMonster.fallen = 2
    const [bonus, before] = [bigMonsterBonus(2), it.player(1).gold]
    rewardBigMonster(it.world, 0, middle(it, it.spot(3, 3)))
    near('each of the Team', it.player(1).gold - before, bonus.gold, 1e-6)
  },

  'an enemy building out of sight can still be clicked, and shows nothing of how it is': () => {
    const it = yard()
    const { click, selection } = clicking(it)
    const far = it.spot(22, 0)
    const tower = it.stand('tower', far, 0, 1)
    const scout = addBody(it.world, 'grunt', 0, BLUE, { x: tower.x - 120, y: tower.y })
    tickVision(it.world)
    it.world.entities.delete(scout.id)
    tower.health = 10
    tickVision(it.world)
    const view = it.match.view(BLUE)
    check('only remembered', view.remembered.some((e) => e.id === tower.id) && !view.entities.some((e) => e.id === tower.id))
    check('no health', !('health' in view.remembered.find((e) => e.id === tower.id)!))
    click(tower)
    check('picked', selection.has(tower.id))
    removeBuilding(it.world, tower)
    addBody(it.world, 'grunt', 0, BLUE, { x: tower.x - 120, y: tower.y })
    tickVision(it.world)
    selection.update(it.match.view(BLUE))
    check('and let go once it is seen gone', !selection.has(tower.id))
  },

  'a building says what removing it gives back, and that is what comes back': () => {
    for (const [kind, built] of [['house', 1], ['tower', 1], ['belt', 1], ['miniCore', 0.5]] as const) {
      const it = yard()
      const building = addBuilding(it.world, kind, 0, BLUE, centreOf(it.world.map, kind, it.spot(1, 1)), { dir: 0 })
      building.paid = priced(kindOf(kind).cost!)
      if (built < 1) {
        building.built = built
        building.spent = { by: BLUE, price: building.paid }
      }
      const said = priced(it.match.view(BLUE).entities.find((e) => e.id === building.id)!.inside!.back ?? { gold: 0 })
      const before = { gold: it.player().gold, goods: { ...it.world.teams[0].goods } }
      same(`${kind} goes`, it.ask({ type: 'remove', target: building.id }), [])
      near(`${kind}: gold`, it.player().gold - before.gold, said.gold, 0.99)
      for (const good of GOODS) near(`${kind}: ${good}`, it.world.teams[0].goods[good] - before.goods[good], said[good], 0.99)
      if (built < 1) same('a site gives it all', said.gold, kindOf(kind).cost!.gold)
    }
  },

  'why it cannot be removed is said before asking, in the words of the server': () => {
    const it = yard()
    const mine = it.stand('ironMine', it.spot(1, 1))
    mine.ready = 3
    const smelter = it.stand('smelter', it.spot(4, 1))
    smelter.stock = { ore: 6 }
    const mixed = it.stand('smelter', it.spot(7, 1))
    mixed.stock = { ore: 5, coal: 4 }
    const wall = it.stand('wall', it.spot(1, 5))
    const hit = it.stand('house', it.spot(4, 5))
    hit.hitAt = it.world.tick
    const empty = it.stand('house', it.spot(7, 5))
    it.player().inventory = { rock: TUNING.inventory.holds }
    it.match.tick()
    const why = (id: number) => {
      const known = knownTo(it)
      return whyItStays(known, known.view.entities.find((e) => e.id === id)!)
    }
    check('one kind of item', /^Its \d iron ore won't fit in your Backpack$/.test(why(smelter.id) ?? ''))
    check('several', /^Its \d+ items won't fit in your Backpack$/.test(why(mixed.id) ?? ''))
    same('a Wall', why(wall.id), 'Your Backpack has no room for the Wall')
    check('hit', why(hit.id)?.startsWith('Under attack') === true)
    same('empty', why(empty.id), null)
    for (const { id } of [smelter, mixed, wall, hit, empty]) {
      const shown = why(id)
      same('the same words', it.ask({ type: 'remove', target: id }), shown ? [shown] : [])
    }
  },

  'only your own buildings can be removed, and only you are told what for': () => {
    const it = yard([person(0), person(0), person(1)])
    const house = it.stand('house', it.spot(1, 1))
    addBody(it.world, 'grunt', 1, 2 as PlayerId, { x: house.x + 90, y: house.y })
    tickVision(it.world)
    const [own, mate, enemy] = [0, 1, 2].map((id) => it.match.view(id as PlayerId))
    const seenBy = (view: typeof own) => view!.entities.find((e) => e.id === house.id)!
    check('its owner', mayRemove(own!, seenBy(own)) && seenBy(own).inside?.back !== undefined)
    check('a teammate', !mayRemove(mate!, seenBy(mate)) && seenBy(mate).inside !== undefined && !JSON.stringify(seenBy(mate)).includes('back'))
    check('an enemy', !mayRemove(enemy!, seenBy(enemy)) && seenBy(enemy).inside === undefined)
    const core = own!.entities.find((e) => e.kind === 'core' && e.team === 0)!
    check('never a Core', !mayRemove(own!, core))
  },

  'the Team level panel shows each level with what the rules give, and how far the next one is': () => {
    const world = openWorld([person(0), person(0), person(1)])
    const match = matchFrom(world)
    const rows = levelRows(2)
    same('levels', rows.map(({ level }) => level), [1, 2, 3, 4, 5])
    for (const [i, { level, xp, units, buildings, room }] of rows.entries()) {
      world.teams[0].xp = xp
      same(`the server says ${level} too`, match.view(BLUE).teamLevels[0], level)
      const at = { level: 1, picks: [], gear: [], upgrades: [] }
      near('Units', healthOf({ ...at, kind: 'grunt', teamLevel: level } as never) / healthOf({ ...at, kind: 'grunt', teamLevel: 1 } as never), 1 + units, 1e-6)
      near('buildings', healthOf({ ...at, kind: 'miniCore', teamLevel: level } as never) / healthOf({ ...at, kind: 'miniCore', teamLevel: 1 } as never), 1 + buildings, 1e-6)
      same('room', room, TUNING.population.eachTeamLevel * i)
      near('nothing yet of the next', levelProgress(match.view(BLUE), rows), i === rows.length - 1 ? 1 : 0, 1e-6)
    }
    world.teams[0].xp = (rows[1]!.xp + rows[2]!.xp) / 2
    near('half way', levelProgress(match.view(BLUE), rows), 0.5, 1e-6)
  },

  'a Team level says what got stronger, to the whole Team and nobody else': () => {
    const it = yard([person(0), person(0), person(1)])
    const grunt = addBody(it.world, 'grunt', 0, BLUE, middle(it, it.spot(3, 3)))
    const [health, damage] = [grunt.maxHealth, damageOf(it.world, grunt)]
    giveXp(it.world, 0, BLUE, TUNING.xp.teamLevels[0]! * 2)
    const told = (id: number) => it.player(id).told.map(({ text }) => text).find((text) => text.startsWith('Team level'))
    same('both', [told(0), told(1)].map((text) => text?.startsWith('Team level 2!')), [true, true])
    same('not the other', told(2), undefined)
    check('health', told(0)!.includes(`+${Math.round((grunt.maxHealth / health - 1) * 100)}% health`))
    check('damage', told(0)!.includes(`+${Math.round((damageOf(it.world, grunt) / damage - 1) * 100)}% damage`))
  },

  'what you carry is your Backpack, and what the Core holds is Team storage': () => {
    const files = ['src/client', 'src/sim/systems', 'src/sim/shared', 'src/sim/content', 'src/server/dev'].flatMap((dir) => readdirSync(dir).filter((name) => /\.(ts|html)$/.test(name)).map((name) => `${dir}/${name}`))
    for (const file of files) {
      const shown = readFileSync(file, 'utf8').split('\n').filter((line) => !/^\s*(\/\/|\/?\*)/.test(line))
      const old = shown.find((line) => /\b(your|the|an?) (inventory|store)\b|Team's store/i.test(line.replace(/\/\/.*|\/\*.*?\*\//g, '')))
      same(file, old, undefined)
    }
  },
}
