// The computer players in a match. They're given what a person is, a View, and send what a person can, Orders.

import type { Difficulty } from '../difficulty.ts'
import { TEAMS, ticks, type PlayerId, type Point, type TeamId } from '../sim/basics.ts'
import { BRANCHES, type Branch } from '../sim/content/talents.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { GameMap } from '../sim/map/types.ts'
import type { Match } from '../sim/match.ts'
import type { View } from '../sim/view.ts'
import { createRandom } from '../sim/random.ts'
import { knownFrom } from '../sim/shared/known.ts'
import { hasChampion, leadsUnits, mayDo, whyNotYours, type Role } from '../sim/shared/roles.ts'
import { stepsIn } from '../sim/shared/talents.ts'
import { useArmyAbilities } from './army-abilities.ts'
import { atlasOf } from './atlas.ts'
import { buildBase, buyAtShop, buyTalents, buyUpgrades, trainBuilders, trainUnits } from './base.ts'
import { commandBuilders } from './builders.ts'
import { learnGates } from './gates.ts'
import { createMind, createTeamMind, lookAround, type Mind, type TeamMind } from './mind.ts'
import { answerRequests } from './requests.ts'
import { AI, DIFFICULTY } from './tuning.ts'
import { commandArmy, commandChampion } from './war.ts'

export type { Difficulty }

export type ComputerSetup = { team: TeamId; ai: boolean; lean?: Branch | null; role?: Role | null }

/** Computer players beside people always play roles. The setting gives roles to a Team without any (Peter's question 7 of 23 Dec). */
export function playsRoles(players: readonly ComputerSetup[], team: TeamId, everyTeam: boolean): boolean {
  return everyTeam || players.some((player) => player.team === team && (!player.ai || player.role))
}

/** Difficulty is for a Team with no people. With people on both, every computer player is even. */
export function levelFor(players: readonly ComputerSetup[], team: TeamId, difficulty: Difficulty): Difficulty {
  return players.some((player) => player.team === team && !player.ai) ? 'normal' : difficulty
}

/** Ids are scattered, so everything is listed by where it is as the Team faces: both Teams then read a mirrored View alike. */
function asFaced(view: View, map: GameMap): View {
  const core = map.cores.find((it) => it.team === view.you.team)!
  const forward = core.x < map.width / 2 ? 1 : -1
  const order = (a: Point, b: Point): number => (a.x - b.x) * forward || (a.y - b.y) * forward
  return { ...view, entities: [...view.entities].sort(order), remembered: [...view.remembered].sort(order), wrecks: [...view.wrecks].sort(order) }
}

/** A match in which computer players play the AI seats, and for anyone who has dropped out until they're back. */
export function withComputers(
  match: Match,
  players: readonly ComputerSetup[],
  difficulty: Difficulty,
  seed: number,
  /** For fairness checks: both Teams' computer players make the same choices, so a mirrored match stays one. */
  alike = false,
  rolesForEveryTeam = false,
): Match {
  const teamMinds: Record<TeamId, TeamMind> = { 0: createTeamMind(), 1: createTeamMind() }
  const leans = new Map<PlayerId, Branch>()
  for (const [id, { role }] of players.entries()) if (role) leans.set(id as PlayerId, role)
  for (const team of TEAMS) {
    const members = players.map((player, id) => ({ ...player, id: id as PlayerId })).filter((player) => player.team === team)
    const bots = members.filter((player) => player.ai && !player.role)
    const random = createRandom((seed ^ 0x2c1b3c6d) + (alike ? 0 : team * 104729))
    const taken = new Set<Branch>(bots.flatMap((bot) => (bot.lean ? [bot.lean] : [])))
    for (const bot of bots) {
      let lean = bot.lean ?? null
      if (!lean) {
        // chance, but first what the Team is missing, and a factory before anything
        const missing = BRANCHES.filter((branch) => !taken.has(branch))
        if (members.length === 1) lean = random.pick(BRANCHES)
        else lean = missing.includes('engineer') ? 'engineer' : random.pick(missing.length ? missing : (['hero', 'army'] as const))
        taken.add(lean)
      }
      leans.set(bot.id, lean)
    }
  }

  const minds = new Map<PlayerId, Mind>()
  const away = new Map<PlayerId, number>()
  const awayFor = (id: PlayerId): number => {
    const since = away.get(id)
    return since === undefined ? -1 : tick - since
  }
  const plays = (id: PlayerId): boolean => players[id]!.ai || awayFor(id) >= ticks(players[id]!.role ? AI.takeover.afterWithRole : AI.takeover.after)
  const placeOf = (id: PlayerId): number => players.slice(0, id).filter((player) => player.team === players[id]!.team).length
  const every = ticks(AI.thinkEvery)
  let tick = 0

  function leadOf(team: TeamId): PlayerId | null {
    const ids = players.map((_, id) => id as PlayerId).filter((id) => players[id]!.team === team && plays(id))
    const engineer = ids.find((id) => leans.get(id) === 'engineer')
    // with Roles nobody can stand in for a person who's the Engineer
    return engineer ?? (players.some((player) => player.role) ? null : ids[0]) ?? null
  }

  function think(id: PlayerId): void {
    const view = match.view(id)
    if (view.result) return
    const start = match.mapFor(id)
    const known = knownFrom(asFaced(view, start), start)
    let mind = minds.get(id)
    if (!mind) {
      const place = placeOf(id)
      const random = createRandom(seed + (alike ? place : id + TUNING.maxTeamSize) * 7919)
      // someone who dropped out is played as they were playing
      const lean = leans.get(id) ?? BRANCHES.reduce((best, branch) => (stepsIn(known.me.picks, branch) > stepsIn(known.me.picks, best) ? branch : best))
      const team = players[id]!.team
      const pace = DIFFICULTY[levelFor(players, team, difficulty)].pace
      mind = createMind(id, random, lean, pace, playsRoles(players, team, rolesForEveryTeam), teamMinds[team])
      const alone = players.filter((player) => player.team === team).length === 1
      mind.steps = [...AI.leans[alone ? 'alone' : 'inTeam'][lean]]
      minds.set(id, mind)
    }
    mind.team.lead = leadOf(view.you.team)
    // somebody has to run the factory
    if (mind.team.lead === id && stepsIn(known.me.picks, 'engineer') === 0 && mind.steps[0] !== 'engineer') {
      const engineered = view.players.some((player) => player.team === view.you.team && stepsIn(player.picks, 'engineer') > 0)
      if (!engineered) mind.steps.unshift(...AI.leans.factory)
    }
    const atlas = atlasOf(known)
    if (!atlas) return
    const { role } = known.me
    // whatever it thinks of, only its Role's is sent
    const look = lookAround(mind, known, atlas, (order) => { if (!whyNotYours(role, order)) match.send(id, order) })
    learnGates(look)
    if (players[id]!.ai || awayFor(id) >= ticks(AI.takeover.talentsAfter)) buyTalents(look)
    // before it spends anything itself
    answerRequests(look)
    const saving = mayDo(role, 'build') ? buildBase(look) : null
    if (role === 'engineer' || (role === null && mind.team.lead === id)) trainBuilders(look)
    const keeping = mayDo(role, 'buyGear') ? buyAtShop(look, saving) : saving
    if (leadsUnits(role)) {
      trainUnits(look, keeping)
      buyUpgrades(look, keeping)
      commandArmy(look)
      if (role === 'army') useArmyAbilities(look)
    }
    if (hasChampion(role)) commandChampion(look)
    else if (role === 'engineer') commandBuilders(look)
  }

  return {
    ...match,
    setConnected(id, connected) {
      if (connected) {
        away.delete(id)
        minds.delete(id)
      } else if (players[id] && !away.has(id)) {
        away.set(id, tick)
      }
      match.setConnected(id, connected)
    },
    tick() {
      players.forEach((_, index) => {
        const id = index as PlayerId
        if (!plays(id)) return
        // spread out, and the same place in both Teams thinks in the same tick
        if ((tick + placeOf(id) * 2) % every === 0) think(id)
      })
      tick++
      match.tick()
    },
  }
}
