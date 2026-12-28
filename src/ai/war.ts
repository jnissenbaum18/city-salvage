// A computer player's army and Champion. It fights what its Team can see, and attacks what it last saw or the Core, whose place is public.

import { distance, type Point } from '../sim/basics.ts'
import { ABILITIES } from '../sim/content/abilities.ts'
import { countOf, GOODS } from '../sim/content/items.ts'
import { buildingOf, kindOf } from '../sim/content/kinds.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { areaCentre, worldSize } from '../sim/map/shape.ts'
import type { KnownStanding } from '../sim/shared/known.ts'
import { fromHome } from './atlas.ts'
import { isChampion, useAbilities } from './heroes.ts'
import { populationOf, staysHome, type Look } from './mind.ts'
import { AI } from './tuning.ts'

const SAME = 1e-6

function enemyCore({ known }: Look): Point {
  const { map, view } = known
  return areaCentre(map, map.cores.find((core) => core.team !== view.you.team)!)
}

/** The nearest of their buildings worth breaking, or late on their Core. */
function attackTarget(look: Look, from: Point): Point {
  const { known, seconds, atlas } = look
  const theirs = known.buildings.filter(
    (it) => it.team !== known.view.you.team && it.built && !buildingOf(it.kind).flat && !buildingOf(it.kind).ownPass,
  )
  let best: KnownStanding | null = null
  let bestAway = Infinity
  for (const it of theirs) {
    if (seconds > AI.army.lateCore && it.kind !== 'core') continue
    const away = distance(it, from)
    if (away > bestAway + SAME || (best && away >= bestAway - SAME && atlas.before(it, best) >= 0)) continue
    best = it
    bestAway = away
  }
  return best ?? enemyCore(look)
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

export function commandArmy(look: Look): void {
  const { mind, known, atlas, seconds, send, army, threatSize } = look
  const threat = threatFor(look)
  noticePersonsAttack(look)
  const home = staysHome(look) && seconds < AI.roles.engineerHomeUntil
  const { team, pace } = mind
  const rules = AI.army
  for (const id of mind.out) if (!known.byId.has(id)) mind.out.delete(id)
  const outing = army.filter((unit) => mind.out.has(unit.id))
  const resting = army.filter((unit) => !mind.out.has(unit.id))
  const inTeam = known.view.players.filter((player) => player.team === known.view.you.team).length > 1

  if (threat) {
    const free = resting.filter(look.idle)
    if (free.length) send({ type: 'attackMove', to: { x: threat.x, y: threat.y }, units: free.map((unit) => unit.id) })
    if (threatSize > rules.smallRaid + 2 && outing.length && distance(outing[0]!, atlas.core) < 1300) mind.out.clear()
  }

  const strength = resting.reduce((sum, unit) => sum + populationOf(unit), 0)
  const war = team.war && team.war.until > seconds ? team.war : null
  const joins = inTeam && !threat && !home && war !== null && mind.joined !== war.id && resting.length > 0
  const wave = (rules.firstWave + rules.eachWave * mind.waves) * pace
  const most = Math.max(rules.firstWave * pace, known.view.you.populationRoom * 0.6)

  let starts = false
  if (!outing.length && !threat && !home && strength > 0 && seconds > mind.nextAttack) {
    let seen = 0
    for (const { population } of team.lastSeen.values()) seen += population
    const overdue = seconds > mind.nextAttack + (inTeam ? 70 : 100) * pace
    starts = strength >= Math.min(wave, most) * (mind.roles ? AI.roles.push : 1) && (strength >= seen * 0.8 || overdue)
    starts ||= overdue && strength >= (inTeam ? 3 : 5)
  }
  const reinforces = outing.length > 0 && !threat && strength >= Math.min(wave, most)

  const big = rules.bigMonster
  const middle = { x: (known.map.width * known.map.tile) / 2, y: (known.map.height * known.map.tile) / 2 }
  const hunts =
    known.view.bigMonster.here && !threat && !home && !outing.length && known.champion !== null &&
    known.champion.health > known.champion.maxHealth * big.healthy &&
    strength >= big.base + big.each * known.view.bigMonster.fallen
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

  if (starts || joins || reinforces) {
    if (starts) {
      if (!war) team.war = { id: ++team.wars, until: seconds + rules.warLasts, at: enemyCore(look) }
      mind.waves++
    }
    if (team.war) mind.joined = team.war.id
    for (const unit of resting) mind.out.add(unit.id)
    mind.sent = [...outing, ...resting].reduce((sum, unit) => sum + populationOf(unit), 0)
    mind.nextAttack = seconds + rules.between * pace
    mind.monster = mind.monster || (joins && war.at.x === middle.x && known.view.bigMonster.here)
    const target = mind.monster ? middle : attackTarget(look, resting[0]!)
    send({ type: 'attackMove', to: { x: target.x - atlas.forward * rules.shortBy, y: target.y }, units: resting.map((unit) => unit.id) })
    return
  }
  if (!outing.length) {
    // between attacks an army hunts
    if (mind.roles && mind.lean === 'army' && inTeam && !threat && strength >= AI.roles.huntWith) {
      const free = resting.filter(look.idle)
      if (free.length < resting.length * 0.6) return
      const camp = campToHunt(look, free[0]!, strength >= AI.roles.bruteWith)
      if (camp) send({ type: 'attackMove', to: camp, units: free.map((unit) => unit.id) })
    }
    return
  }

  if (outing.reduce((sum, unit) => sum + populationOf(unit), 0) < mind.sent * rules.retreatBelow) {
    send({ type: 'move', to: known.view.you.rally, units: outing.map((unit) => unit.id) })
    mind.out.clear()
    return
  }
  const stopped = outing.filter(look.idle)
  if (!stopped.length) return
  const target = mind.monster ? middle : attackTarget(look, outing[0]!)
  const close = { x: target.x - atlas.forward * rules.shortBy, y: target.y }
  send({ type: 'attackMove', to: close, units: stopped.map((unit) => unit.id) })
}

export function commandChampion(look: Look): void {
  const { mind, known, atlas, seconds, send, enemies } = look
  const threat = threatFor(look)
  const { champion, view, map } = known
  if (!champion) return
  const rules = AI.champion
  const { you } = view

  const low = champion.health < champion.maxHealth * (mind.healing ? rules.healedTo : rules.lowHealth)
  mind.healing = low
  castWell(look, low)
  if (low) {
    if (distance(champion, atlas.core) > rules.homeWithin) send({ type: 'move', to: fromHome(atlas, 120, 0) })
    return
  }
  if (threat) {
    if (look.idle(champion)) send({ type: 'attackMove', to: { x: threat.x, y: threat.y } })
    return
  }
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
  const goal = whereTo(look)
  if (goal && distance(champion, goal) > 60) send({ type: 'attackMove', to: goal })

  function whereTo(look: Look): Point | null {
    const out = look.army.filter((unit) => mind.out.has(unit.id))
    const { forward } = atlas
    if (out.length) {
      const lead = out.reduce((best, unit) => (distance(unit, champion!) < distance(best, champion!) ? unit : best))
      return { x: lead.x - 30 * forward, y: lead.y }
    }
    const world = worldSize(map)
    if (seconds > mind.scoutAt && !staysHome(look)) {
      // someone has to go and see
      if (distance(champion!, { x: world.width / 2, y: world.height / 2 }) < rules.nearby) mind.scoutAt = seconds + rules.scoutEvery
      else return { x: world.width / 2, y: world.height / 2 }
    }
    return campToHunt(look, champion!, known.me.level >= rules.bruteFromLevel) ?? you.rally
  }
}

/** The nearest Camp on its side that may have monsters. */
function campToHunt(look: Look, from: Point, brute: boolean): Point | null {
  const { mind, known, atlas, seconds } = look
  const { map, view } = known
  const { forward } = atlas
  const world = worldSize(map)
  const home = staysHome(look)
  let best: Point | null = null
  let bestAway = Infinity
  map.camps.forEach((camp, index) => {
    const at = areaCentre(map, { x: camp.x, y: camp.y, w: 1, h: 1 })
    if ((at.x - world.width * (forward > 0 ? 0.55 : 0.45)) * forward > 0) return
    if (home && distance(at, atlas.core) >= AI.roles.engineerCamps) return
    const monsters = view.entities.some((it) => it.team === null && distance(it, at) < TUNING.monsters.leash)
    if (!monsters && known.canSee(camp.y * map.width + camp.x)) mind.team.camps.set(index, seconds + TUNING.monsters.campBack)
    else if (monsters) mind.team.camps.delete(index)
    if ((mind.team.camps.get(index) ?? 0) > seconds) return
    if (camp.kind === 'brute' && !brute) return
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
  if (!champion) return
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
