// Camps that stay cleared (content/camps.ts): how much tougher one is, and what more it pays, by how far it is from the nearer Core.

import type { Point } from '../basics.ts'
import { OWN_CAMPS } from '../content/camps.ts'
import type { GameMap } from '../map/types.ts'

export type CampTimes = { health: number; damage: number; xp: number }
type Whose = Pick<GameMap, 'width' | 'height' | 'tile' | 'cores'>

/** In tiles, from the nearer Core. One Core is enough to know: the other is opposite. */
function fromCore({ width, height, tile, cores }: Whose, at: Point): number {
  const { x, y, w, h } = cores[0]!
  const [across, down] = [at.x / tile, at.y / tile]
  return Math.min(Math.hypot(across - x - w / 2, down - y - h / 2), Math.hypot(width - across - x - w / 2, height - down - y - h / 2))
}

/** From 0 near a home to 1 far out. */
export function farOut(map: Whose, at: Point): number {
  const { from, to } = OWN_CAMPS
  return Math.min(1, Math.max(0, (fromCore(map, at) - from) / (to - from)))
}

/** To two decimals, as it's told to whoever sees them. */
export function campTimes(map: Whose, at: Point): CampTimes {
  const far = farOut(map, at)
  const times = (of: { near: number; far: number }): number => Math.round((of.near + (of.far - of.near) * far) * 100) / 100
  return { health: times(OWN_CAMPS.health), damage: times(OWN_CAMPS.damage), xp: times(OWN_CAMPS.xp) }
}

/** Swaps Beast Camps as a match begins, so that the smallest are those nearest home: the generator puts them anywhere. */
export function easyFirst(map: GameMap): void {
  const pairs: { camps: GameMap['camps']; away: number }[] = []
  // it lists each Camp with its twin on the other side
  for (let i = 0; i + 1 < map.camps.length; i += 2) {
    const camps = map.camps.slice(i, i + 2)
    const { kind, x, y } = camps[0]!
    if (kind !== 'brute') pairs.push({ camps, away: fromCore(map, { x: (x + 0.5) * map.tile, y: (y + 0.5) * map.tile }) })
  }
  pairs.sort((a, b) => a.away - b.away)
  const small = pairs.filter(({ camps }) => camps[0]!.kind === 'beasts2').length
  pairs.forEach(({ camps }, i) => { for (const camp of camps) camp.kind = i < small ? 'beasts2' : 'beasts3' })
}
