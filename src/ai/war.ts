// A computer player's army and Champion. It fights what its Team can see, and attacks what it last saw or the Core. Until that's found,
// it takes it to be opposite its own, as a person would.

import { distance, type Point } from '../sim/basics.ts'
import { ABILITIES } from '../sim/content/abilities.ts'
import { countOf, GOODS } from '../sim/content/items.ts'
import { buildingOf, kindOf } from '../sim/content/kinds.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { areaCentre, worldSize } from '../sim/map/shape.ts'
import type { Camp } from '../sim/map/types.ts'
import type { KnownStanding } from '../sim/shared/known.ts'
import { hasChampion, mayDo, takesRelics } from '../sim/shared/roles.ts'
import { grownBy } from '../sim/shared/strength.ts'
import type { Seen } from '../sim/view.ts'
import { fromHome } from './atlas.ts'
import { breaksBases, isChampion, useAbilities, useGear } from './heroes.ts'
import { placeToLook } from './explore.ts'
import { form, formOuting } from './formations.ts'
import { isArmy, populationOf, staysHome, type Look } from './mind.ts'
import { seekFind } from './finds.ts'
import { carryHome, goTo, outnumbered, seekRelic } from './relics.ts'
import { AI } from './tuning.ts'
import { meetWave, waitForWave } from './waves.ts'

const SAME = 1e-6

function enemyCore({ known, atlas }: Look): Point {
  const found = known.buildings.find((it) => it.kind === 'core' && it.team !== known.view.you.team)
  if (found) return { x: found.x, y: found.y }
  const { width, height } = worldSize(known.map)
  return { x: width - atlas.core.x, y: height - atlas.core.y }
}

/** The nearest of their buildings worth breaking, or late on their Core. With `round`, only those that near their Core. */
function attackTarget(look: Look, from: Point, round = Infinity): Point {
  const { known, seconds, atlas } = look
  const theirs = known.buildings.filter(
    (it) => it.team !== known.view.you.team && it.built && !buildingOf(it.kind).flat && !buildingOf(it.kind).ownPass,
  )
  const home = enemyCore(look)
  let best: KnownStanding | null = null
  let bestAway = Infinity
  for (const it of theirs) {
    if (round < Infinity ? distance(it, home) > round : seconds > AI.army.lateCore && it.kind !== 'core') continue
    const away = distance(it, from)
    if (away > bestAway + SAME || (best && away >= bestAway - SAME && atlas.before(it, best) >= 0)) continue
    best = it
    bestAway = away
  }
  return best ?? enemyCore(look)
}

/** The straight way between the bases goes through the middle. With the big monster there, it goes round by the nearer side. */
function roundMonster({ known }: Look, from: Point, to: Point): Point {
  if (!known.view.bigMonster.here) return to
  const { width, height } = worldSize(known.map)
  const middle = { x: width / 2, y: height / 2 }
  const clear = AI.army.roundMonster
  const length = Math.max(1, distance(from, to))
  const along = { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
  const past = (middle.x - from.x) * along.x + (middle.y - from.y) * along.y
  if (past <= 0 || past >= length) return to
  // which side of the middle it would pass, and how near
  const aside = (from.x - middle.x) * -along.y + (from.y - middle.y) * along.x
  if (Math.abs(aside) >= clear) return to
  const side = Math.abs(aside) > SAME ? Math.sign(aside) : 1 // turned round with the way itself
  return { x: middle.x - along.y * side * (clear + 90), y: middle.y + along.x * side * (clear + 90) }
}

/** What counts as a threat to this one: in their roles, a small raid is the Engineer's and the Towers'. */
function threatFor(look: Look): Look['threat'] {
  const { mind, known, threat, threatSize } = look
  if (!threat || !mind.roles || mind.lean === 'engineer' || threatSize >= AI.army.smallRaid) return threat
  return known.view.players.some((player) => player.team === known.view.you.team && player.id !== mind.id) ? null : threat
}

/** A teammate who's a person attacks by walking there. */
function noticePersonsAttack(look: Look): void {
  const { mind, known, atlas, seconds } = look
  if (!mind.roles || (mind.team.war && mind.team.war.until > seconds - 60)) return
  const { view, map } = known
  const middle = (map.width * map.tile) / 2
  for (const player of view.players) {
    if (player.team !== view.you.team || player.ai) continue
    let over = 0
    for (const it of view.entities) {
      if (it.owner !== player.id || kindOf(it.kind).shape !== 'body' || populationOf(it) === 0) continue
      if ((it.x - middle) * atlas.forward > middle * 0.1) over++
    }
    if (over < AI.roles.joinsPerson) continue
    mind.team.war = { id: ++mind.team.wars, until: seconds + AI.army.warLasts, at: enemyCore(look) }
    return
  }
}

/** What it's worth in a fight, which a siege engine isn't. */
const fighting = (it: Seen): number => (breaksBases(it) ? 0 : populationOf(it))

/** The siege engine the others go with: the one nearest what they're attacking. */
function leadSiege(look: Look, siege: readonly Seen[]): { lead: Seen; target: Point } {
  const target = attackTarget(look, siege[0]!, AI.army.siegeRound)
  return { lead: siege.reduce((best, it) => (distance(it, target) < distance(best, target) ? it : best)), target }
}

/** An army with siege engines goes at their speed, between them and what they're breaking. */
function escort(look: Look, outing: readonly Seen[], siege: readonly Seen[]): void {
  const { send } = look
  const { lead, target } = leadSiege(look, siege)
  const halted = siege.filter(look.idle)
  const way = roundMonster(look, lead, target)
  if (halted.length) send({ type: 'attackMove', to: way, units: halted.map((it) => it.id) })
  const away = Math.max(1, distance(lead, way))
  const ahead = Math.min(AI.army.escort, away)
  const post = { x: lead.x + ((way.x - lead.x) / away) * ahead, y: lead.y + ((way.y - lead.y) / away) * ahead }
  // whoever has run on, or fallen behind with nothing to fight
  const loose = outing.filter((it) => {
    if (siege.includes(it)) return false
    return distance(it, way) < away - AI.army.escort * 2 || (look.idle(it) && distance(it, post) > AI.army.escort * 0.6)
  })
  if (loose.length) send({ type: 'attackMove', to: post, units: loose.map((it) => it.id) })
}

/** To the place a teammate asked for. Whoever is out attacking comes to an attack, and to defend only if there are too few at home. False if nobody can. */
function goHelp({ mind, army, idle, send }: Look, helping: NonNullable<Look['mind']['helping']>, resting: readonly Seen[]): boolean {
  let going = resting
  if (helping.attack || resting.reduce((sum, unit) => sum + populationOf(unit), 0) < AI.requests.leastArmy) {
    mind.out.clear()
    mind.monster = false
    going = army.filter((unit) => helping.attack === 'all' || !breaksBases(unit))
  }
  const late = going.filter((unit) => !helping.set || (idle(unit) && distance(unit, helping.at) > AI.requests.there))
  helping.set = true
  if (late.length) send({ type: 'attackMove', to: helping.at, units: late.map((unit) => unit.id) })
  return going.length > 0
}

export function commandArmy(look: Look): void {
  const { mind, known, atlas, seconds, send, army, threatSize } = look
  const threat = threatFor(look)
  noticePersonsAttack(look)
  const home = staysHome(look) && seconds < AI.roles.engineerHomeUntil
  const { team, pace } = mind
  const rules = AI.army
  for (const id of mind.out) if (!known.byId.has(id)) mind.out.delete(id)
  const outing = army.filter((unit) => mind.out.has(unit.id))
  const atHome = army.filter((unit) => !mind.out.has(unit.id))
  formOuting(look, outing)
  // back from a retreat
  form(look, atHome.filter(look.idle), null, true)
  // siege engines wait at home for an attack on a base: they're no use against a raid or a monster, or alone
  const engines = atHome.filter(breaksBases)
  const resting = atHome.filter((unit) => !breaksBases(unit))
  if (mind.helping && goHelp(look, mind.helping, resting)) return
  const inTeam = known.view.players.filter((player) => player.team === known.view.you.team).length > 1

  if (threat) {
    const free = resting.filter(look.idle)
    if (free.length) send({ type: 'attackMove', to: { x: threat.x, y: threat.y }, units: free.map((unit) => unit.id) })
    if (threatSize > rules.smallRaid + 2 && outing.length && distance(outing[0]!, atlas.core) < 1300) mind.out.clear()
  }

  // nobody sets out as a wave comes
  const meet = meetWave(look)
  if (meet && !threat) waitForWave(look, meet, resting)

  const strength = resting.reduce((sum, unit) => sum + populationOf(unit), 0)
  const war = team.war && team.war.until > seconds ? team.war : null
  const joins = inTeam && !threat && !home && war !== null && mind.joined !== war.id && resting.length > 0
  const bigger = Math.min(rules.longWay.most, Math.max(1, distance(atlas.core, enemyCore(look)) / rules.longWay.from))
  const wave = (rules.firstWave + rules.eachWave * mind.waves) * pace * bigger
  const most = Math.max(rules.firstWave * pace, known.view.you.populationRoom * rules.mostOfRoom * bigger)

  let starts = false
  if (!outing.length && !threat && !meet && !home && strength > 0 && seconds > mind.nextAttack) {
    let seen = 0
    for (const { population } of team.lastSeen.values()) seen += population
    const overdue = seconds > mind.nextAttack + (inTeam ? 70 : 100) * pace
    starts = strength >= Math.min(wave, most) * (mind.roles ? AI.roles.push : 1) && (strength >= seen * 0.8 || overdue)
    starts ||= overdue && strength >= (inTeam ? 3 : 5)
    // the big monster's gift is for breaking buildings, and doesn't last
    starts ||= known.view.base.breakingUntil > 0 && strength >= rules.firstWave
  }
  const reinforces = outing.length > 0 && !threat && !meet && strength >= Math.min(wave, most)

  const big = rules.bigMonster
  const middle = { x: (known.map.width * known.map.tile) / 2, y: (known.map.height * known.map.tile) / 2 }
  const hunts =
    known.view.bigMonster.here && !threat && !meet && !home && !outing.length &&
    (!hasChampion(known.me.role) || (known.champion !== null && known.champion.health > known.champion.maxHealth * big.healthy)) &&
    strength >= big.base + big.each * known.view.bigMonster.fallen + mind.wary
  if (hunts && !joins) {
    if (!war) team.war = { id: ++team.wars, until: seconds + rules.warLasts, at: middle }
    if (team.war) mind.joined = team.war.id
    for (const unit of resting) mind.out.add(unit.id)
    mind.sent = strength
    mind.monster = true
    send({ type: 'attackMove', to: middle, units: resting.map((unit) => unit.id) })
    return
  }
  if (!known.view.bigMonster.here) mind.monster = false
  else if (mind.monster && !outing.length) {
    mind.wary += big.wary
    mind.monster = false
  }

  if (starts || joins || reinforces) {
    const monster = mind.monster || (joins && war !== null && war.at.x === middle.x && known.view.bigMonster.here)
    const going = !monster && (starts || joins) ? [...resting, ...engines] : resting
    if (starts) {
      if (!war) team.war = { id: ++team.wars, until: seconds + rules.warLasts, at: enemyCore(look) }
      mind.waves++
    }
    if (team.war) mind.joined = team.war.id
    for (const unit of going) mind.out.add(unit.id)
    mind.sent = [...outing, ...going].reduce((sum, unit) => sum + fighting(unit), 0)
    mind.nextAttack = seconds + rules.between * pace
    mind.monster = monster
    const target = mind.monster ? middle : attackTarget(look, resting[0]!)
    const close = { x: target.x - atlas.forward * rules.shortBy, y: target.y }
    form(look, going, null, true)
    send({ type: 'attackMove', to: monster ? close : roundMonster(look, going[0]!, close), units: going.map((unit) => unit.id) })
    return
  }
  if (!outing.length) {
    // between attacks an army hunts
    if (mind.roles && mind.lean === 'army' && inTeam && !threat && !meet && strength >= AI.roles.huntWith) {
      const free = resting.filter(look.idle)
      if (free.length < resting.length * 0.6) return
      const camp = campToHunt(look, free[0]!, (kind) => armyTakes(look, kind, strength))
      if (camp) send({ type: 'attackMove', to: camp, units: free.map((unit) => unit.id) })
    }
    return
  }

  const alone = outing.some(breaksBases) ? rules.retreatWithSiege : rules.retreatBelow
  if (outing.reduce((sum, unit) => sum + fighting(unit), 0) < mind.sent * alone) {
    if (mind.monster) mind.wary += big.wary
    mind.monster = false
    form(look, outing, null, false)
    send({ type: 'move', to: known.view.you.rally, units: outing.map((unit) => unit.id) })
    mind.out.clear()
    return
  }
  const siege = mind.monster ? [] : outing.filter(breaksBases)
  if (siege.length) {
    escort(look, outing, siege)
    return
  }
  const stopped = outing.filter(look.idle)
  if (!stopped.length) return
  const target = mind.monster ? middle : attackTarget(look, outing[0]!)
  const close = { x: target.x - atlas.forward * rules.shortBy, y: target.y }
  send({ type: 'attackMove', to: mind.monster ? close : roundMonster(look, stopped[0]!, close), units: stopped.map((unit) => unit.id) })
}

export function commandChampion(look: Look): void {
  const { mind, known, atlas, seconds, send, enemies } = look
  const threat = threatFor(look)
  const { champion, view, map } = known
  if (!champion) return
  const rules = AI.champion
  const { you } = view

  // a Hero with Roles goes into its next fight rested
  const demigod = known.me.role === 'hero'
  const quiet = !threat && !view.entities.some((it) => (it.team === null || it.team !== you.team) && kindOf(it.kind).shape === 'body' && distance(it, champion) < rules.nearby)
  const low = champion.health < champion.maxHealth * (mind.healing ? rules.healedTo : demigod && quiet ? AI.demigod.restsBelow : rules.lowHealth)
  mind.healing = low
  // nobody near, so nothing stops it
  const alone = !view.entities.some((it) => (it.team === null || it.team !== you.team) && kindOf(it.kind).shape === 'body' && distance(it, champion) < rules.nearby)
  if (champion.recalling != null && alone) return
  const recalls = demigod && alone && you.relics === 0 && you.recallReady <= view.tick && distance(champion, atlas.core) > rules.recallFrom
  if (recalls && (low || (threat && distance(threat, atlas.core) < distance(threat, champion)))) {
    send({ type: 'recall' })
    return
  }
  castWell(look, low)
  if (low) {
    if (distance(champion, atlas.core) > rules.homeWithin) send({ type: 'move', to: fromHome(atlas, 120, 0) })
    return
  }
  if (carryHome(look)) return
  // and out of one it can't win, unless it's for its own base
  if (demigod && !threat && !mind.helping && outnumbered(look, champion)) {
    goTo(you.destination, champion, fromHome(atlas, 120, 0), rules.homeWithin, (to) => send({ type: 'move', to }))
    return
  }
  if (mind.helping) {
    const { at } = mind.helping
    const going = view.you.destination !== null && distance(view.you.destination, at) <= AI.requests.there
    if (distance(champion, at) > AI.requests.there && (!going || look.idle(champion))) send({ type: 'attackMove', to: at })
    return
  }
  if (threat) {
    if (look.idle(champion)) send({ type: 'attackMove', to: { x: threat.x, y: threat.y } })
    return
  }
  if (takesRelics(known.me.role) && seekRelic(look)) return
  if (seekFind(look)) return
  const builders = view.entities.some((it) => it.team === you.team && it.kind === 'builder')
  const fighting = enemies.some((it) => distance(it, champion) < rules.nearby)
  if (!builders && !fighting) {
    const site = atlas.ours.find((it) => !it.built && it.owner === you.player)
    if (site) {
      if (look.idle(champion)) send({ type: 'work', target: site.id })
      return
    }
  }
  if (countOf(you.inventory) >= AI.build.handInAt && GOODS.some((good) => (you.inventory[good] ?? 0) > 0 && view.base[good] < view.base.room)) {
    if (look.idle(champion)) send({ type: 'handIn', target: atlas.core.id })
    return
  }
  if (mind.visit) {
    if (look.idle(champion) || distance(champion, mind.visit) > rules.nearby) send({ type: 'attackMove', to: mind.visit })
    return
  }
  if (!look.idle(champion)) return
  if (mind.shops && mind.out.size === 0) {
    if (recalls) {
      send({ type: 'recall' })
      return
    }
    send({ type: 'move', to: fromHome(atlas, 120, 0) })
    return
  }
  const goal = whereTo(look)
  if (goal && distance(champion, goal) > rules.atPlace) send({ type: 'attackMove', to: goal })

  function whereTo(look: Look): Point | null {
    const out = look.army.filter((unit) => mind.out.has(unit.id))
    const { forward } = atlas
    const siege = out.filter(breaksBases)
    if (siege.length && !mind.monster) {
      const { lead, target } = leadSiege(look, siege)
      const way = roundMonster(look, lead, target)
      const away = Math.max(1, distance(lead, way))
      const ahead = Math.min(rules.withSiege, away)
      return { x: lead.x + ((way.x - lead.x) / away) * ahead, y: lead.y + ((way.y - lead.y) / away) * ahead }
    }
    if (out.length) {
      const lead = out.reduce((best, unit) => (distance(unit, champion!) < distance(best, champion!) ? unit : best))
      return { x: lead.x - 30 * forward, y: lead.y }
    }
    // with Roles, a Hero has no Units of its own to go with
    if (known.me.role === 'hero' && (mind.team.war?.until ?? 0) > seconds) {
      const { at } = mind.team.war!
      const units = view.entities.filter((it) => it.team === you.team && isArmy(it))
      if (units.length) return units.reduce((best, it) => (distance(it, at) < distance(best, at) ? it : best))
    }
    const meet = meetWave(look)
    if (meet) return meet
    const world = worldSize(map)
    if (seconds > mind.scoutAt && !staysHome(look)) {
      // someone has to go and see
      if (distance(champion!, { x: world.width / 2, y: world.height / 2 }) < rules.nearby) mind.scoutAt = seconds + rules.scoutEvery
      else return { x: world.width / 2, y: world.height / 2 }
    }
    const camp = campToHunt(look, champion!, (kind) => championTakes(look, kind))
    const unseen = placeToLook(look, champion!)
    if (camp && unseen) return distance(camp, champion!) < distance(unseen, champion!) ? camp : unseen
    return camp ?? unseen ?? you.rally
  }
}

/** How strong an army has to be to clear it by itself. */
export function armyFor({ known, seconds }: Look, kind: Camp['kind']): number {
  if (known.me.role === null) return kind === 'brute' ? AI.roles.bruteWith : 0
  return AI.demigod.armyHunts[kind] * grownBy(seconds, true)
}
const armyTakes = (look: Look, kind: Camp['kind'], strength: number): boolean => strength >= armyFor(look, kind)

/** Whether its Champion does. */
export function championTakes({ known }: Look, kind: Camp['kind']): boolean {
  const { level, role } = known.me
  return role === null ? kind !== 'brute' || level >= AI.champion.bruteFromLevel : level >= AI.demigod.huntsFrom[kind]
}

/** The nearest Camp it has found on its side that may have monsters. */
function campToHunt(look: Look, from: Point, takes: (kind: Camp['kind']) => boolean): Point | null {
  const { mind, known, atlas, seconds } = look
  const { map, view } = known
  const { forward } = atlas
  const world = worldSize(map)
  const home = staysHome(look)
  let best: Point | null = null
  let bestAway = Infinity
  const places = map.camps.map((camp) => areaCentre(map, { x: camp.x, y: camp.y, w: 1, h: 1 }))
  map.camps.forEach((camp) => {
    const index = camp.y * map.width + camp.x
    const at = areaCentre(map, { x: camp.x, y: camp.y, w: 1, h: 1 })
    if ((at.x - world.width * (forward > 0 ? 0.55 : 0.45)) * forward > 0) return
    if (home && distance(at, atlas.core) >= AI.roles.engineerCamps) return
    // Camps can be so near each other that one's monsters are within the other's leash. If it's standing there with nothing to fight, they're another's
    const nearest = (it: Point): boolean => places.every((place) => distance(it, at) <= distance(it, place) + SAME)
    const monsters = distance(from, at) > AI.champion.atPlace && view.entities.some((it) => it.team === null && distance(it, at) < TUNING.monsters.leash && nearest(it))
    if (!monsters && known.canSee(index)) mind.team.camps.set(index, seconds + TUNING.monsters.campBack)
    else if (monsters) mind.team.camps.delete(index)
    if ((mind.team.camps.get(index) ?? 0) > seconds) return
    if (!takes(camp.kind)) return
    const away = distance(at, from)
    if (away > bestAway + SAME || (best && away >= bestAway - SAME && atlas.before(at, best) >= 0)) return
    best = at
    bestAway = away
  })
  return best
}

function castWell(look: Look, low: boolean): void {
  const { known, atlas, send, enemies } = look
  const { champion, view } = known
  if (!champion || !mayDo(known.me.role, 'cast')) return
  useGear(look, low)
  if (known.me.hero !== 'champion') {
    useAbilities(look, low)
    return
  }
  const rules = AI.champion
  const { abilities, ready } = view.you
  const can = (slot: 'q' | 'w' | 'e' | 'r'): boolean => abilities[slot] !== null && ready[slot] <= view.tick
  // enemies first, then monsters that are already hurt or right by it
  const targets = [
    ...enemies,
    ...view.entities.filter((it) => it.team === null && kindOf(it.kind).shape === 'body' && (it.health < it.maxHealth || distance(it, champion) < 140)),
  ].filter((it) => distance(it, champion) < rules.meteor)
  if (low) {
    if (can('e') && abilities.e === 'dash' && targets.length) send({ type: 'cast', slot: 'e', to: { x: atlas.core.x, y: atlas.core.y } })
    return
  }
  if (targets.length === 0) return
  const nearest = targets.reduce((best, it) => (distance(it, champion) < distance(best, champion) ? it : best))
  const away = distance(nearest, champion)
  const at = { x: nearest.x, y: nearest.y }
  if (can('q') && away < rules.bolt) send({ type: 'cast', slot: 'q', to: at })
  const quake = known.me.picks.includes('earthquake')
  const slams = quake ? TUNING.growth.earthquakeRadius - 15 : rules.slam
  const close = targets.filter((it) => distance(it, champion) < slams)
  if (can('w') && (close.length >= 2 || close.some((it) => isChampion(it) || it.team === null))) send({ type: 'cast', slot: 'w', to: at })
  if (can('e') && abilities.e === 'warCry' && targets.filter((it) => distance(it, champion) < ABILITIES.warCry.radius).length > 2)
    send({ type: 'cast', slot: 'e', to: at })
  const worth = targets.filter((it) => it.team !== null)
  if (can('r') && (worth.length > 4 || worth.some(isChampion)))
    send({ type: 'cast', slot: 'r', to: at })
}
