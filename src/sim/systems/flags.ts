// Camps that stay cleared (Peter, 31 Dec): with Roles, on a map with crossings. Whose Team lands the last kill has its flag there and sees
// round it, and the other Team takes it by standing there for a while with nobody of the owner's near. While both are there nothing moves.
// Where a crossing's guards stood counts as a big Camp. It stays open whoever has the flag.

import { distance, TEAMS, ticks, type Point, type TeamId } from '../basics.ts'
import { FLAGS } from '../content/camps.ts'
import { bodyOf } from '../content/kinds.ts'
import { indexOf, tileUnder } from '../shared/tiles.ts'
import { explore, type Body, type Entity, type Flag, type KnownFlag, type LastKill, type Team, type World } from '../world.ts'
import { tellTeam } from './grabbing.ts'
import { canSeePoint } from './vision.ts'

/** Remembers whose kill it was, if it guarded a place. */
export function campFell(world: World, victim: Entity, team: TeamId | null): void {
  if (victim.shape !== 'body' || victim.team !== null || team === null) return
  const place = world.camps.find(({ monsters }) => monsters.includes(victim.id)) ?? world.gates.find(({ guards }) => guards.includes(victim.id))
  if (!place) return
  if (place.last?.tick !== world.tick) place.last = { tick: world.tick, teams: [] }
  place.last.teams.push(team)
  for (const player of victim.hurtByArmyOf ?? []) (place.helped ??= new Set()).add(player)
}

/** Whose Team cleared it. Of two whose kills were the last in the same tick, it's chance. */
export function whose(world: World, last: LastKill | undefined): TeamId | null {
  const teams = TEAMS.filter((team) => last?.teams.includes(team))
  return teams.length > 1 ? teams[world.secret() % teams.length]! : (teams[0] ?? null)
}

export function raiseFlag(world: World, { at }: { at: Point }, big: boolean, owner: TeamId | null): void {
  world.flags.push({ x: at.x, y: at.y, tile: indexOf(world.map, tileUnder(world.map, at)), big, owner, taking: null, warnedAt: -Infinity })
  if (owner !== null) world.happened.push({ type: 'flag', what: 'up', big, at: { x: at.x, y: at.y }, team: owner })
}

/** Whether it counts for a flag: a Champion or an army Unit. */
const holds = (it: Entity): it is Body => it.shape === 'body' && it.team !== null && ['champion', 'army'].includes(bodyOf(it.kind).role)

export function tickFlags(world: World): void {
  if (!world.flags.length) return
  const bodies = [...world.entities.values()].filter(holds)
  for (const flag of world.flags) {
    const here = TEAMS.filter((team) => bodies.some((it) => it.team === team && distance(it, flag) <= FLAGS.reach))
    if (here.every((team) => team === flag.owner)) flag.taking = null
    // both: nothing moves
    if (here.length !== 1 || here[0] === flag.owner) continue
    const team = here[0]!
    if (flag.taking?.team !== team) begin(world, flag, team)
    if (++flag.taking!.done >= ticks(FLAGS.takes)) take(world, flag, team)
  }
}

const nameOf = ({ big }: Flag): string => (big ? 'crossing' : 'Camp')

function begin(world: World, flag: Flag, team: TeamId): void {
  flag.taking = { team, done: 0 }
  world.happened.push({ type: 'flag', what: 'taking', big: flag.big, at: { x: flag.x, y: flag.y }, team })
  if (flag.owner === null || world.tick - flag.warnedAt < ticks(FLAGS.warnEvery)) return
  flag.warnedAt = world.tick
  tellTeam(world, flag.owner, `The enemy is taking a ${nameOf(flag)}`, true)
}

function take(world: World, flag: Flag, team: TeamId): void {
  const had = flag.owner
  flag.owner = team
  flag.taking = null
  flag.warnedAt = -Infinity
  world.happened.push({ type: 'flag', what: 'taken', big: flag.big, at: { x: flag.x, y: flag.y }, team })
  if (had === null) return
  // it saw it until now
  world.teams[had].knownFlags.set(flag.tile, knownAs(flag))
  tellTeam(world, had, `You lost a ${nameOf(flag)}`, true)
}

const knownAs = ({ x, y, big, owner }: Flag): KnownFlag => ({ x, y, big, owner })

/** Neither a flag nor a mountain ever moves, so what's seen from one is worked out once. */
const inSight = new WeakMap<Flag, number[]>()

function seenFrom(world: World, flag: Flag): number[] {
  let tiles = inSight.get(flag)
  if (!tiles) {
    const { map } = world
    const visible = new Uint8Array(map.width * map.height)
    explore(map, { visible, explored: new Uint8Array(visible.length) }, flag, FLAGS.sight, true)
    tiles = [...visible.keys()].filter((tile) => visible[tile])
    inSight.set(flag, tiles)
  }
  return tiles
}

/** Each Team sees round its own. */
export function flagsSee(world: World): void {
  for (const flag of world.flags) {
    if (flag.owner === null) continue
    const { visible, explored } = world.teams[flag.owner]
    for (const tile of seenFrom(world, flag)) visible[tile] = explored[tile] = 1
  }
}

/** Whose each is, as far as a Team sees. The rest stay as it last saw them. */
export function noticeFlags(world: World, team: Team): void {
  for (const flag of world.flags) if (canSeePoint(world.map, team, flag)) team.knownFlags.set(flag.tile, knownAs(flag))
}
