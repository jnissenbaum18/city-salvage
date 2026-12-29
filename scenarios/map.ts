import type { Area } from '../src/sim/basics.ts'
import { MAP } from '../src/sim/content/map.ts'
import { generateMap, touches, turned } from '../src/sim/map/generate.ts'
import { connected, createTerrain } from '../src/sim/map/terrain.ts'
import type { GameMap } from '../src/sim/map/types.ts'
import { createRandom } from '../src/sim/random.ts'
import type { PlayerId } from '../src/sim/basics.ts'
import { matchFrom } from '../src/sim/match.ts'
import { knownFrom } from '../src/sim/shared/known.ts'
import { whyNotPlace } from '../src/sim/shared/placement.ts'
import { tilesOf } from '../src/sim/shared/tiles.ts'
import { createWorld } from '../src/sim/world.ts'
import { check, person, same, type Scenarios } from './harness.ts'

let made: GameMap[] | null = null
const maps = (): GameMap[] => (made ??= Array.from({ length: 500 }, (_, seed) => generateMap(createRandom(seed))))
const key = (a: Area): string => `${a.x},${a.y},${a.w},${a.h}`

export const map: Scenarios = {
  'the same seed makes the same map': () => {
    same('map', generateMap(createRandom(99)), generateMap(createRandom(99)))
  },

  'maps differ from match to match': () => {
    check('over 450 different maps in 500', new Set(maps().map((m) => JSON.stringify(m))).size > 450)
  },

  'every map is the same for both Teams, turned half round': () => {
    for (const m of maps()) {
      for (const list of [m.rocks, m.cores]) {
        const all = new Set(list.map(key))
        for (const area of list) check(`a twin for ${key(area)}`, all.has(key(turned(area))))
      }
      const nodes = new Set(m.nodes.map((n) => `${n.kind}${n.contested}${key(n)}`))
      for (const n of m.nodes) check(`a twin Node for ${key(n)}`, nodes.has(`${n.kind}${n.contested}${key(turned(n))}`))
      const camps = new Set(m.camps.map((c) => `${c.kind}${c.x},${c.y}`))
      for (const c of m.camps) check('a twin Camp', camps.has(`${c.kind}${MAP.width - 1 - c.x},${MAP.height - 1 - c.y}`))
    }
  },

  'every map has 26 to 38 Nodes and 16 to 18 Camps': () => {
    for (const m of maps()) {
      check(`26 to 38 Nodes, not ${m.nodes.length}`, m.nodes.length >= 26 && m.nodes.length <= 38)
      check(`16 to 18 Camps, not ${m.camps.length}`, m.camps.length >= 16 && m.camps.length <= 18)
    }
  },

  'six Nodes are contested: gold, rock and forest on each side of the middle': () => {
    for (const m of maps()) same('contested', m.nodes.filter((n) => n.contested).map((n) => n.kind).sort(), ['forest', 'forest', 'gold', 'gold', 'rock', 'rock'])
  },

  'each Team has two gold veins, rock, a forest, iron and coal at home': () => {
    for (const m of maps()) {
      for (const core of m.cores) {
        const home = core.team === 0 ? MAP.home : turned(MAP.home)
        const kinds = m.nodes.filter((n) => !n.contested && touches(n, home)).map((n) => n.kind)
        check(`home has what it needs: ${kinds}`, kinds.filter((k) => k === 'gold').length >= 2 && (['rock', 'forest', 'iron', 'coal'] as const).every((kind) => kinds.includes(kind)))
      }
    }
  },

  'from the start a Team sees enough of its iron and coal to dig there': () => {
    for (let seed = 0; seed < 40; seed++) {
      const world = createWorld(seed, [person(0), person(1)])
      const match = matchFrom(world)
      for (const id of [0, 1] as const) {
        const known = knownFrom(match.view(id as number as PlayerId), world.map)
        known.me.picks.push('bigCrew')
        for (const [kind, digger] of [['iron', 'ironMine'], ['coal', 'coalPit']] as const) {
          const spots = world.map.nodes.filter((node) => node.kind === kind).flatMap((node) => tilesOf(node))
          check(`map ${seed}, Team ${id}: ${digger}`, spots.some((first) => whyNotPlace(known.site(), digger, first) === null))
        }
      }
    }
  },

  'nothing on a map overlaps or hangs off the edge': () => {
    for (const m of maps()) {
      const all: Area[] = [...m.nodes, ...m.rocks, ...m.cores, ...m.camps.map((c) => ({ x: c.x - 1, y: c.y - 1, w: 3, h: 3 }))]
      all.forEach((a, i) => {
        check(`${key(a)} is on the map`, a.x >= 0 && a.y >= 0 && a.x + a.w <= m.width && a.y + a.h <= m.height)
        for (const b of all.slice(i + 1)) check(`${key(a)} and ${key(b)} are apart`, !touches(a, b))
      })
    }
  },

  'both Cores, every Node and every Camp can be walked to': () => {
    for (const m of maps()) check('connected', connected(m, createTerrain(m)))
  },
}
