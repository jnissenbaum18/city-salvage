import { distance, TEAMS, ticks, type Area, type PlayerId, type Point } from '../src/sim/basics.ts'
import { buildingOf } from '../src/sim/content/kinds.ts'
import { BIG_FROM, BIG_MAP, MAP, OPEN_MAP, type MapPlan } from '../src/sim/content/map.ts'
import { TUNING } from '../src/sim/content/tuning.ts'
import { generateMap, touches, turned } from '../src/sim/map/generate.ts'
import { areaCentre } from '../src/sim/map/shape.ts'
import { connected, createTerrain } from '../src/sim/map/terrain.ts'
import type { GameMap } from '../src/sim/map/types.ts'
import { createRandom } from '../src/sim/random.ts'
import { matchFrom } from '../src/sim/match.ts'
import { isNode } from '../src/sim/shared/land.ts'
import { whyNotPlace, type Site } from '../src/sim/shared/placement.ts'
import { centreOf, indexOf, surveyOf, tilesOf } from '../src/sim/shared/tiles.ts'
import { createWorld } from '../src/sim/world.ts'
import { check, mapsFor, person, same, type Scenarios } from './harness.ts'

/** 500 of each size. */
const bySize = (): GameMap[][] => [1, BIG_FROM].map((many) => mapsFor(many, 500))
const maps = (): GameMap[] => bySize().flat()
const isBig = (m: GameMap): boolean => m.width === BIG_MAP.width
const planOf = (m: GameMap): MapPlan => (isBig(m) ? BIG_MAP : MAP)
/** Everything there is on a map, a Camp being the three by three tiles it's given. */
const everythingOn = (m: GameMap): Area[] => [...m.nodes, ...m.rocks, ...m.cores, ...m.camps.map((c) => ({ x: c.x - 1, y: c.y - 1, w: 3, h: 3 }))]
const key = (a: Area): string => `${a.x},${a.y},${a.w},${a.h}`

/** Where a Mini-Core could go from the start, near enough to a Node. */
const miniCoresToward = (site: Site, node: Area): Point[] =>
  tilesOf({ x: node.x - 9, y: node.y - 9, w: node.w + 18, h: node.h + 18 }).filter((first) => whyNotPlace(site, 'miniCore', first) === null)
    .map((first) => centreOf(site.map, 'miniCore', first)).filter((at) => distance(at, areaCentre(site.map, node)) <= 8 * site.map.tile)

export const map: Scenarios = {
  'the same seed makes the same map': () => {
    for (const many of [1, BIG_FROM]) same('map', generateMap(createRandom(99), many), generateMap(createRandom(99), many))
  },

  'maps differ from match to match': () => {
    for (const some of bySize()) check('over 450 different maps in 500', new Set(some.map((m) => JSON.stringify(m))).size > 450)
  },

  '3v3 and up is played on a bigger map, 240 by 150, and up to 2v2 on the usual 96 by 60': () => {
    const size = (blue: number, red: number): number[] => {
      const { map: m, standing, teams } = createWorld(5, [...Array.from({ length: blue }, () => person(0)), ...Array.from({ length: red }, () => person(1))])
      same('everything kept by tile fits it', [standing.length, ...TEAMS.map((team) => teams[team].visible.length)], Array.from({ length: 3 }, () => m.width * m.height))
      return [m.width, m.height]
    }
    for (const [blue, red] of [[1, 1], [2, 1], [2, 2]] as const) same(`${blue}v${red}`, size(blue, red), [96, 60])
    // it's the bigger Team that needs the room, whichever that is
    for (const [blue, red] of [[3, 3], [5, 5], [3, 1], [1, 3]] as const) same(`${blue}v${red}`, size(blue, red), [240, 150])
  },

  'open land is the bigger map of 30 Dec: 136 by 85, fair, with a way everywhere and nothing to go round, and its matches go as they did': () => {
    for (let seed = 1; seed <= 200; seed++) {
      const m = generateMap(createRandom(seed), BIG_FROM, 'open')
      same('size', [m.width, m.height], [OPEN_MAP.width, OPEN_MAP.height])
      same('no rivers or mountains', [m.rivers.length, m.mountains.length], [0, 0])
      check('Camps', m.camps.length >= 2 * OPEN_MAP.campsNeeded)
      const all = new Set(everythingOn(m).map(key))
      for (const area of everythingOn(m)) check(`a twin for ${key(area)}`, all.has(key(turned(m, area))))
      check('a way everywhere', connected(m, createTerrain(m)))
    }
    const world = createWorld(5, [person(0), person(0), person(0), person(1), person(1), person(1)].map((it, i) => ({ ...it, role: (['hero', 'army', 'engineer'] as const)[i % 3]! })), undefined, 'off', 'open')
    same('no crossing is shut', world.gates.length, 0)
    same('the first big monster', world.bigMonster.backAt, ticks(TUNING.bigMonster.first))
  },

  'every size of map has the shape of the minimap, 8 by 5': () => {
    for (const { width, height } of [MAP, OPEN_MAP, BIG_MAP]) same(`${width} by ${height}`, width / height, 8 / 5)
  },

  'every map is the same for both Teams, turned half round': () => {
    for (const m of maps()) {
      for (const list of [m.rocks, m.cores, m.mountains, m.rivers]) {
        const all = new Set(list.map(key))
        for (const area of list) check(`a twin for ${key(area)}`, all.has(key(turned(m, area))))
      }
      const nodes = new Set(m.nodes.map((n) => `${n.kind}${n.contested}${key(n)}`))
      for (const n of m.nodes) check(`a twin Node for ${key(n)}`, nodes.has(`${n.kind}${n.contested}${key(turned(m, n))}`))
      const camps = new Set(m.camps.map((c) => `${c.kind}${c.x},${c.y}`))
      for (const c of m.camps) check('a twin Camp', camps.has(`${c.kind}${m.width - 1 - c.x},${m.height - 1 - c.y}`))
    }
  },

  'every map has 30 to 44 Nodes and 16 to 18 Camps, and the bigger one 52 to 58 and 38 to 44': () => {
    for (const m of maps()) {
      const [fewestNodes, mostNodes, fewestCamps, mostCamps] = isBig(m) ? [52, 58, 38, 44] as const : [30, 44, 16, 18] as const
      check(`${fewestNodes} to ${mostNodes} Nodes, not ${m.nodes.length}`, m.nodes.length >= fewestNodes && m.nodes.length <= mostNodes)
      check(`${fewestCamps} to ${mostCamps} Camps, not ${m.camps.length}`, m.camps.length >= fewestCamps && m.camps.length <= mostCamps)
    }
  },

  'no large part of a map is empty: from anywhere but the strip behind a Core, something is within 15 tiles, or 20 on the bigger': () => {
    for (const some of bySize()) {
      for (const m of some.slice(0, 60)) {
        const within = isBig(m) ? 20 : 15
        const all = [...everythingOn(m), ...m.mountains, ...m.rivers]
        for (let y = 0; y < m.height; y++) {
          for (let x = planOf(m).core.x + 4; x < m.width - planOf(m).core.x - 4; x += isBig(m) ? 3 : 1) {
            const near = all.some((a) => Math.hypot(Math.max(0, a.x - x, x - a.x - a.w + 1), Math.max(0, a.y - y, y - a.y - a.h + 1)) <= within)
            if (!near) throw new Error(`nothing within ${within} tiles of ${x},${y} on a map ${m.width} wide`)
          }
        }
      }
    }
  },

  'six Nodes are contested: gold, rock and forest on each side of the middle. The bigger map has two more, of gold': () => {
    for (const m of maps())
      same('contested', m.nodes.filter((n) => n.contested).map((n) => n.kind).sort(), ['forest', 'forest', ...Array.from({ length: isBig(m) ? 4 : 2 }, () => 'gold'), 'rock', 'rock'])
  },

  'contested Nodes lie between the Teams: all of them are nearer the middle than either Core': () => {
    for (const m of maps()) {
      for (const node of m.nodes) {
        if (!node.contested) continue
        const from = (x: number, y: number): number => Math.hypot(node.x + node.w / 2 - x, node.y + node.h / 2 - y)
        const out = from(m.width / 2, m.height / 2)
        for (const core of m.cores) check(`${node.kind} at ${key(node)}`, out < from(core.x + core.w / 2, core.y + core.h / 2))
      }
    }
  },

  'home has one gold vein and one forest, 6 to 8 tiles from the Core: in reach from the start, with room to build': () => {
    for (const m of maps()) {
      const core = m.cores.find((area) => area.team === 0)!
      const near = m.nodes.filter((node) => !node.contested && touches(node, planOf(m).home, -1))
      same('at home', near.map(({ kind }) => kind).sort(), ['forest', 'gold'])
      for (const node of near) {
        const away = Math.max(node.x - core.x - core.w, core.x - node.x - node.w, node.y - core.y - core.h, core.y - node.y - node.h)
        check(`${node.kind} is ${away} away`, away >= 6 && away <= 8)
      }
    }
  },

  'all a Team knows at the start is that vein, whole, and its forest: the rest has to be found': () => {
    const teams = (many: number) => TEAMS.flatMap((team) => Array.from({ length: many }, () => person(team)))
    for (let seed = 0; seed < 60; seed++) {
      const many = [1, 2, 3, 5][seed % 4]!
      const world = createWorld(seed, teams(many))
      const match = matchFrom(world)
      match.tick()
      for (const id of TEAMS) {
        const { land } = match.view((id === 0 ? 0 : many) as PlayerId)
        const tiles = (kind: string): number => land.filter(({ is }) => is === kind).length
        const where = `map ${seed}, ${many} a side, Team ${id}`
        same(`${where}: the kinds`, [...new Set(land.map(({ is }) => is).filter(isNode))].sort(), ['forest', 'gold'])
        same(`${where}: one vein, whole`, tiles('gold'), 4)
        check(`${where}: one forest, ${tiles('forest')} tiles of it`, tiles('forest') >= 10 && tiles('forest') <= 12)
      }
    }
  },

  'stone, iron, coal and two more veins are just out of sight, somewhere else each match, and a first Mini-Core reaches each': () => {
    for (const some of bySize()) {
      const places = new Set<string>()
      for (const m of some.slice(0, 150)) {
        const core = areaCentre(m, m.cores.find((area) => area.team === 0)!)
        const away = (node: Area): number => distance(areaCentre(m, node), core) / m.tile
        const near = m.nodes.filter((node) => !node.contested && !touches(node, planOf(m).home, -1) && away(node) <= 21.6)
        for (const [kind, many] of [['rock', 1], ['iron', 1], ['coal', 1], ['gold', 2]] as const) check(`${many} ${kind}`, near.filter((node) => node.kind === kind).length >= many)
        for (const node of near) check(`${node.kind} is out of the Core's sight`, tilesOf(node).every((tile) => distance({ x: (tile.x + 0.5) * m.tile, y: (tile.y + 0.5) * m.tile }, core) > buildingOf('core').sight))
        places.add(key(near.find((node) => node.kind === 'rock')!))
        // as a Team would that has seen it all, for the first of each that the plan promises
        const site: Site = {
          map: m, team: 0, player: 0 as PlayerId, picks: ['bigCrew'], role: null, teamLevel: 1, core, miniCores: [], hands: [],
          explored: () => true, canSee: () => true, standingOn: () => null,
        }
        for (const kind of ['rock', 'iron', 'coal', 'gold'] as const) {
          const digger = ({ rock: 'quarry', iron: 'ironMine', coal: 'coalPit', gold: 'goldMine' } as const)[kind]
          const reached = near.some((node) => node.kind === kind && miniCoresToward(site, node).some((at) =>
            tilesOf({ x: node.x - 2, y: node.y - 2, w: node.w + 4, h: node.h + 4 }).some((first) => whyNotPlace({ ...site, miniCores: [at] }, digger, first) === null)))
          check(`${kind} can be dug`, reached)
        }
      }
      check(`${places.size} places for the rock in 150 maps`, places.size > 75)
    }
  },

  'nothing on a map overlaps or hangs off the edge': () => {
    for (const m of maps()) {
      const all = everythingOn(m)
      all.forEach((a, i) => {
        check(`${key(a)} is on the map`, a.x >= 0 && a.y >= 0 && a.x + a.w <= m.width && a.y + a.h <= m.height)
        for (const b of all.slice(i + 1)) check(`${key(a)} and ${key(b)} are apart`, !touches(a, b))
      })
      const { barrier } = surveyOf(m)
      for (const a of all) if (!m.rocks.includes(a)) check(`${key(a)} is on dry, level ground`, tilesOf(a).every((tile) => !barrier[indexOf(m, tile)]))
    }
  },

  'both Cores, every Node and every Camp can be walked to': () => {
    for (const m of maps()) check('connected', connected(m, createTerrain(m)))
  },
}
