// A bare map to build on, for the economy's scenarios.

import { ticks, type PlayerId, type TeamId } from '../src/sim/basics.ts'
import { makerOf, PRODUCTS, type BuildingKind, type Product } from '../src/sim/content/kinds.ts'
import type { NodeKind } from '../src/sim/content/map.ts'
import type { TalentId } from '../src/sim/content/talents.ts'
import { matchFrom, type Match } from '../src/sim/match.ts'
import type { Order } from '../src/sim/orders.ts'
import { centreOf, indexOf, type Dir, type Tile } from '../src/sim/shared/tiles.ts'
import { tickVision } from '../src/sim/systems/vision.ts'
import { addBuilding, createWorld, refreshTerrain, type Building, type Player, type PlayerSetup, type World } from '../src/sim/world.ts'
import { peaceful, person } from './harness.ts'

export const BLUE = 0 as PlayerId

export function yard(setup: PlayerSetup[] = [person(0), person(1)]) {
  const world: World = peaceful(createWorld(7, setup))
  world.map.rocks = []
  world.map.mountains = []
  world.map.rivers = []
  world.map.nodes = []
  refreshTerrain(world)
  for (const player of world.players.values()) player.income = 1
  const match: Match = matchFrom(world)
  const player = (id: number = 0): Player => world.players.get(id as PlayerId)!
  const { width, height } = world.map

  /** A place beside Blue's Core, in sight and in its build area, or the same turned round for Red. */
  const spot = (dx: number, dy: number, team: TeamId = 0, size = 1): Tile => {
    const core = world.map.cores.find((area) => area.team === 0)!
    const at = { x: core.x + core.w + dx, y: core.y + dy }
    return team === 0 ? at : { x: width - at.x - size, y: height - at.y - size }
  }

  return {
    world,
    match,
    player,
    spot,
    /** Standing, finished, for free. By what it makes, it's the building for that, set to it. */
    stand(what: BuildingKind | Product, first: Tile, dir: Dir = 0, owner = 0): Building {
      const set = PRODUCTS.find((made) => made === what) ?? null
      const kind = set ? makerOf(set)! : (what as BuildingKind)
      const building = addBuilding(world, kind, player(owner).team, owner as PlayerId, centreOf(world.map, kind, first), { dir, set })
      tickVision(world)
      return building
    },
    node(kind: NodeKind, first: Tile, w = 4, h = 3, contested = false): void {
      world.map.rocks = [] // so that the map is surveyed again
      world.map.nodes.push({ kind, contested, ...first, w, h })
    },
    /** Everything an Engineer's talents open. */
    openAll(owner = 0): void {
      player(owner).picks.push('woodAndStone', 'ironAndWeapons', 'steelAndShells', 'siege')
      tickVision(world)
    },
    learn(owner: number, ...talents: TalentId[]): void {
      player(owner).picks.push(...talents)
      tickVision(world)
    },
    at: (tile: Tile): Building | null => world.standing[indexOf(world.map, tile)] ?? null,
    run(seconds: number): void {
      for (let i = 0; i < ticks(seconds); i++) match.tick()
    },
    /** Sends one Order, plays a tick, and gives what that Player was told. */
    ask(order: Order, from = 0): string[] {
      player(from).told = []
      match.send(from as PlayerId, order)
      match.tick()
      const said = player(from).told.filter((told) => told.bad).map((told) => told.text)
      player(from).told = []
      return said
    },
  }
}

export type Yard = ReturnType<typeof yard>
