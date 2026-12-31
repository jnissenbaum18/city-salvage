// Which picture of a monster shows, from what it's doing. A fight goes: up with the claw, down as the damage lands, and back.

export type MonsterPose = { x: number; y: number; walked: number; movedAt: number; row: number; struckAt: number }

export const DIRECTIONS = 8
const STAND = { first: 0, count: 4, ms: 320 }
const WALK = { first: 4, count: 8 }
const WIND = 12
const STRIKE = 14
export const MOMENTS = 18
/** Damage lands as the strike starts, so the claws are already on their way down. */
const STRIKE_MS = [45, 130, 90, 110] as const
const STRIKE_FOR = STRIKE_MS.reduce((sum, ms) => sum + ms, 0)
/** How long before its next hit is due the claw goes up, and how long it waits there for one that doesn't come. */
const WIND_MS = 420
const RISE_MS = 110
const WAIT_MS = 350
const STILL_MS = 120

export const newPose = (x: number, y: number): MonsterPose => ({ x, y, walked: 0, movedAt: -1e9, row: -1, struckAt: -1e9 })

/** `stride` is how far it goes in two steps, and `every` how long its attack takes to be ready again, in milliseconds. */
export function momentOf(pose: MonsterPose, now: number, stride: number, every: number): number {
  let since = now - pose.struckAt
  if (since < STRIKE_FOR) return STRIKE + STRIKE_MS.findIndex((ms) => (since -= ms) < 0)
  // it's walked off since, so it isn't about to hit
  if (now - pose.movedAt < STILL_MS) return WALK.first + (Math.floor((pose.walked / stride) * WALK.count) % WALK.count)
  const wound = since - Math.max(STRIKE_FOR, every - WIND_MS)
  if (wound >= 0 && since < every + WAIT_MS) return wound < RISE_MS ? WIND : WIND + 1
  return STAND.first + (Math.floor(now / STAND.ms) % STAND.count)
}

/** It turns only once it's well past halfway to the next direction, or it would flicker between two. */
export function rowFor(row: number, facing: number): number {
  const eighth = (Math.PI * 2) / DIRECTIONS
  const turned = facing - row * eighth
  const off = Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned)))
  return row < 0 || off > eighth * 0.6 ? (Math.round(facing / eighth) + DIRECTIONS) % DIRECTIONS : row
}
