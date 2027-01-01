// A computer player's army and Champion. It fights what its Team can see, and attacks what it last saw or the Core. Until that's found,
// it takes it to be opposite its own, as a person would.

import { distance, type Point } from '../sim/basics.ts'
import { grownBy, isTower } from '../sim/shared/strength.ts'
import { ABILITIES } from '../sim/content/abilities.ts'
import { countOf, GOODS } from '../sim/content/items.ts'
import { buildingOf, isBossKind, kindOf } from '../sim/content/kinds.ts'
import { MINION } from '../sim/content/lord.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { areaCentre, worldSize } from '../sim/map/shape.ts'
import type { Camp } from '../sim/map/types.ts'
import type { KnownStanding } from '../sim/shared/known.ts'
import { bossHere } from '../sim/shared/lord.ts'
import { hasChampion, mayDo, takesRelics } from '../sim/shared/roles.ts'
import type { Seen } from '../sim/view.ts'
import { fromHome } from './atlas.ts'
import { needsSpoils, siegeToCome } from './base.ts'
import { legTo, monsterAt } from './route.ts'
import { sendScout } from './scout.ts'
import { AT_FLAG, flagToTake, goesFor, isEmpty, levelsMore, strongerBy } from './camps.ts'
import { breaksBases, isChampion, useAbilities, useGear } from './heroes.ts'
import { placeToLook } from './explore.ts'
import { form, formOuting } from './formations.ts'
import { armyOpens, byGuards, canGetTo, enemyCore, gateToOpen, isOut, mightGetTo, seeksWay, strays, theirsIsOpen, wayTo } from './gates.ts'
import { isArmy, populationOf, staysHome, type Look } from './mind.ts'
import { seekFind } from './finds.ts'
import { carryHome, championWorth, goTo, outnumbered, seekRelic } from './relics.ts'
import { AI } from './tuning.ts'
import { amongOurs, behindTower, meetWave, minionToFight, waitForWave } from './waves.ts'

const SAME = 1e-6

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

/** Where it sends Units on their way to a place. */
const wayFor = (look: Look, from: Point, to: Point): Point => (look.known.me.role === 'army' ? legTo(look, from, to) : roundMonster(look, from, to))

/**
 * Sends Units with Roles their next leg. Attack-moving, they'd go for every Camp they see on the way, so they only do where they're to fight:
 * at the end of it, and near the other Team.
 */
function march(look: Look, units: readonly Seen[], to: Point): void {
  const { known, enemies, send } = look
  if (!units.length) return
  const lead = units[0]!
  const leg = legTo(look, lead, to)
  const wary = AI.strictArmy.wary
  const theirs = known.buildings.some((it) => it.team !== known.view.you.team && !buildingOf(it.kind).flat && (distance(it, leg) < wary || distance(it, lead) < wary))
  const fights = (leg.x === to.x && leg.y === to.y) || theirs || enemies.some((it) => distance(it, lead) < wary)
  send({ type: fights ? 'attackMove' : 'move', to: leg, units: units.map(({ id }) => id) })
}

/** With a boss on the straight way between the bases, it goes round by the nearer side. */
function roundMonster({ known }: Look, from: Point, to: Point): Point {
  const middle = monsterAt(known)
  if (!middle) return to
  const clear = AI.army.roundMonster
  const length = Math.max(1, distance(from, to))
  const along = { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
  const past = (middle.x - from.x) * along.x + (middle.y - from.y) * along.y
  if (past <= 0 || past >= length) return to
  // which side of it it would pass, and how near
  const aside = (from.x - middle.x) * -along.y + (from.y - middle.y) * along.x
  if (Math.abs(aside) >= clear) return to
  const side = Math.abs(aside) > SAME ? Math.sign(aside) : 1 // turned round with the way itself
  return { x: middle.x - along.y * side * (clear + 90), y: middle.y + along.x * side * (clear + 90) }
}

/** What counts as a threat to this one: in their roles, a small raid is the Engineer's and the Towers'. */
function threatFor(look: Look): Look['threat'] {
  const { mind, known, threat, threatSize } = look
  // a Hero who's grown and far away leaves minions to the army and the Towers
  if (threat?.kind === MINION && known.me.role === 'hero' && known.me.level >= AI.gates.heroFrom && known.champion && distance(known.champion, threat) > AI.waves.minionsLater) return null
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

/** What it attacks, or the shut crossing on the way there. Null if it knows of no way, or isn't strong enough to open one. */
function objective(look: Look, from: Point, strength: number, round = Infinity): { to: Point; opens: boolean; holds?: boolean } | null {
  const target = attackTarget(look, from, round)
  // with Roles, an army that can't get to their base yet holds the middle, where the other's comes as well
  if (look.known.me.role === 'army' && isOut(look) && !theirsIsOpen(look) && !armyOpens(look, strength)) return { to: middlePost(look), opens: false, holds: true }
  const way = wayTo(look, from, target)
  if (way === 'free') return { to: target, opens: false }
  if (way === null && look.known.me.role === 'army' && seeksWay(look) && armyOpens(look, strength)) return { to: target, opens: true }
  return way && armyOpens(look, strength) ? { to: way.at, opens: true } : null
}

/** The siege engine the others go with: the one nearest what they're attacking. */
function leadSiege(look: Look, siege: readonly Seen[]): { lead: Seen; target: Point } {
  const wanted = attackTarget(look, siege[0]!, AI.army.siegeRound)
  const shut = wayTo(look, siege[0]!, wanted)
  const target = shut && shut !== 'free' ? shut.at : wanted
  return { lead: siege.reduce((best, it) => (distance(it, target) < distance(best, target) ? it : best)), target }
}

/** The middle, or in front of it while the big monster stands in it. Now and then it goes to see whether the other Team's army waits on the far side. */
function middlePost({ known, atlas, mind }: Look): Point {
  const { width, height } = worldSize(known.map)
  const middle = { x: width / 2, y: height / 2 }
  const boss = monsterAt(known)
  const back = boss && distance(boss, middle) < AI.strictArmy.beforeMonster ? AI.strictArmy.beforeMonster * (mind.crosses ? -1 : 1) : 0
  return { x: middle.x - atlas.forward * back, y: middle.y }
}

/** The nearest of the other Team's army that it sees, if that's no stronger than this one: it's here for them. */
function theirArmy({ enemies, atlas, known }: Look, outing: readonly Seen[]): Point | null {
  const { within, noStronger, clear } = AI.strictArmy.chases
  const lead = outing[0]!
  const near = enemies.filter((it) => isArmy(it) && distance(it, lead) < within)
  const mine = outing.reduce((sum, unit) => sum + fighting(unit), 0)
  if (!near.length || near.reduce((sum, it) => sum + fighting(it), 0) > mine * noStronger) return null
  const best = near.reduce((a, b) => {
    const by = distance(b, lead) - distance(a, lead)
    return by < -SAME || (by <= SAME && atlas.before(b, a) < 0) ? b : a
  })
  // not under their Towers
  if (known.buildings.some((it) => it.team !== null && it.team !== known.view.you.team && isTower(it.kind) && distance(it, best) < clear)) return null
  return { x: best.x, y: best.y }
}

/** A monster that has come after them, by the first of them it's near. */
function monsterOn({ known }: Look, outing: readonly Seen[]): Point | null {
  const near = known.view.entities.filter((it) => it.team === null && kindOf(it.kind).shape === 'body' && !isBossKind(it.kind))
  for (const unit of outing) {
    const by = near.filter((it) => distance(it, unit) < AI.strictArmy.caught)
    if (by.length) {
      const { x, y } = by.reduce((best, it) => (distance(it, unit) < distance(best, unit) ? it : best))
      return { x, y }
    }
  }
  return null
}

/** Whether there's one near enough to be fighting it. */
const hasMonster = ({ known }: Look, unit: Point): boolean => known.view.entities.some((it) => it.team === null && kindOf(it.kind).shape === 'body' && distance(it, unit) < TUNING.fight.notice)

/** An army with siege engines goes at their speed, between them and what they're breaking. */
function escort(look: Look, outing: readonly Seen[], siege: readonly Seen[]): void {
  const { send } = look
  const { lead, target } = leadSiege(look, siege)
  const halted = siege.filter((it) => look.idle(it) && !hasMonster(look, it))
  const way = wayFor(look, lead, target)
  if (halted.length) send({ type: 'attackMove', to: way, units: halted.map((it) => it.id) })
  const away = Math.max(1, distance(lead, way))
  const ahead = Math.min(AI.army.escort, away)
  const post = { x: lead.x + ((way.x - lead.x) / away) * ahead, y: lead.y + ((way.y - lead.y) / away) * ahead }
  // whoever has run on, or fallen behind with nothing to fight
  const loose = outing.filter((it) => {
    if (siege.includes(it)) return false
    return distance(it, way) < away - AI.army.escort * 2 || (look.idle(it) && !hasMonster(look, it) && distance(it, post) > AI.army.escort * 0.6)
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

export function commandArmy(whole: Look): void {
  const scout = whole.known.me.role === 'army' ? sendScout(whole) : null
  const look = scout === null ? whole : { ...whole, army: whole.army.filter(({ id }) => id !== scout) }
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

  // with Roles, Camps are the Hero's, and against a wave it lets the Towers do their part
  const strict = known.me.role === 'army'
  if (threat && strict && threat.team === null && !amongOurs(look, threat)) waitForWave(look, behindTower(look, threat), resting)
  else if (threat) {
    const free = resting.filter(look.idle)
    if (free.length) send({ type: 'attackMove', to: { x: threat.x, y: threat.y }, units: free.map((unit) => unit.id) })
    if (threatSize > rules.smallRaid + 2 && outing.length && distance(outing[0]!, atlas.core) < 1300) mind.out.clear()
  }

  // nobody sets out as a wave comes
  const meet = meetWave(look)
  if (meet && !threat) waitForWave(look, strict ? behindTower(look, known.view.wave.coming!.from) : meet, resting)

  if (strict && !threat && !meet) {
    // and nobody walks off from a fight
    const fights = (unit: Seen): boolean => hasMonster(look, unit) || look.enemies.some((it) => distance(it, unit) < AI.strictArmy.wary)
    const far = resting.filter((unit) => look.idle(unit) && distance(unit, known.view.you.rally) > AI.strictArmy.farOff && !fights(unit))
    if (far.length) send({ type: 'move', to: legTo(look, far[0]!, known.view.you.rally), units: far.map((unit) => unit.id) })
  }

  const strength = resting.reduce((sum, unit) => sum + populationOf(unit), 0)
  const war = team.war && team.war.until > seconds ? team.war : null
  const goal = resting.length ? objective(look, resting[0]!, strength) : null
  const joins = inTeam && !threat && !home && war !== null && mind.joined !== war.id && goal !== null
  const bigger = Math.min(rules.longWay.most, Math.max(1, distance(atlas.core, enemyCore(look)) / rules.longWay.from))
  const wave = strict ? (AI.strictArmy.setsOut + AI.strictArmy.eachTime * mind.waves) * pace : (rules.firstWave + rules.eachWave * mind.waves) * pace * bigger
  const most = strict ? known.view.you.populationRoom * AI.strictArmy.mostOfRoom : Math.max(rules.firstWave * pace, known.view.you.populationRoom * rules.mostOfRoom * bigger)

  let starts = false
  if (!outing.length && !threat && !meet && !home && strength > 0 && seconds > mind.nextAttack) {
    let seen = 0
    for (const { population } of team.lastSeen.values()) seen += population
    const overdue = seconds > mind.nextAttack + (inTeam ? 70 : 100) * pace
    starts = strength >= Math.min(wave, most) * (mind.roles && !strict ? AI.roles.push : 1) && (strength >= seen * 0.8 || overdue)
    if (strict) starts &&= seconds > AI.gates.armyFrom && (engines.length > 0 || siegeToCome(known.me.picks, known.view.base) === null || seconds > mind.nextAttack + AI.strictArmy.waitsForSiege * pace)
    else starts ||= overdue && strength >= (inTeam ? 3 : 5)
    // the big monster's gift is for breaking buildings, and doesn't last
    starts ||= known.view.base.breakingUntil > 0 && strength >= rules.firstWave
    // a crossing takes what its guards do, however big an attack would be by now
    starts = goal !== null && (starts || goal.opens)
  }
  const reinforces = outing.length > 0 && !threat && !meet && goal !== null && strength >= Math.min(wave, most)

  const big = rules.bigMonster
  const boss = monsterAt(known)
  const hunts =
    boss !== null && !threat && !meet && !home && !outing.length && isOut(look) && mightGetTo(look, boss) &&
    (!hasChampion(known.me.role) || (known.champion !== null && known.champion.health > known.champion.maxHealth * big.healthy)) &&
    (strict ? beatsBig(look, strength) : strength >= big.base + big.each * known.view.bigMonster.fallen + mind.wary)
  if (hunts && !joins) {
    if (!war) team.war = { id: ++team.wars, until: seconds + rules.warLasts, at: boss }
    if (team.war) mind.joined = team.war.id
    for (const unit of resting) mind.out.add(unit.id)
    mind.sent = strength
    mind.monster = true
    if (strict) march(look, resting, boss)
    else send({ type: 'attackMove', to: boss, units: resting.map((unit) => unit.id) })
    return
  }
  if (!boss) mind.monster = false
  else if (mind.monster && !outing.length) {
    mind.wary += big.wary
    mind.monster = false
  }

  if (starts || joins || reinforces) {
    const monster = mind.monster || (joins && war !== null && boss !== null && distance(war.at, boss) <= SAME)
    const opens = !monster && goal?.opens === true
    const going = !monster && !opens && (starts || joins) ? [...resting, ...engines] : resting
    if (starts) {
      if (!war) team.war = { id: ++team.wars, until: seconds + rules.warLasts, at: opens ? goal!.to : enemyCore(look) }
      if (!opens) mind.waves++
    }
    if (team.war) mind.joined = team.war.id
    for (const unit of going) mind.out.add(unit.id)
    mind.sent = [...outing, ...going].reduce((sum, unit) => sum + fighting(unit), 0)
    mind.nextAttack = seconds + rules.between * pace
    mind.monster = monster
    mind.opening = opens
    const target = mind.monster && boss ? boss : goal!.to
    const close = { x: target.x - atlas.forward * rules.shortBy, y: target.y }
    form(look, going, null, true)
    if (strict) march(look, going, close)
    else send({ type: 'attackMove', to: monster ? close : roundMonster(look, going[0]!, close), units: going.map((unit) => unit.id) })
    return
  }
  if (!outing.length) {
    // between attacks an army hunts, but with Roles it builds up
    // unless it has to live off them
    const pillages = strict && known.me.picks.includes('spoils') && needsSpoils(look) && strength >= AI.strictArmy.spoils.with
    if ((pillages || (!strict && mind.roles && mind.lean === 'army' && strength >= AI.roles.huntWith)) && inTeam && !threat && !meet) {
      const free = resting.filter(look.idle)
      if (free.length < resting.length * 0.6) return
      const camp = campToHunt(look, free[0]!, (kind) => kind !== 'brute' || strength >= AI.roles.bruteWith)
      if (camp) send({ type: 'attackMove', to: camp, units: free.map((unit) => unit.id) })
    }
    return
  }

  const alone = outing.some(breaksBases) ? rules.retreatWithSiege : rules.retreatBelow
  if (outing.reduce((sum, unit) => sum + fighting(unit), 0) < mind.sent * alone) {
    if (mind.monster) mind.wary += big.wary
    goHome()
    return
  }
  const next = mind.monster ? null : objective(look, outing[0]!, Math.max(mind.sent, outing.reduce((sum, unit) => sum + fighting(unit), 0)))
  // one crossing opened isn't an attack yet, nobody has seen what lies past it, and there may be no way on that it knows of or is strong enough for
  if (!mind.monster && (next === null || (mind.opening && !next.opens && (strict || mind.sent < Math.min(wave, most))))) {
    goHome()
    return
  }
  if (next?.opens) {
    mind.opening = true
    // the Hero comes along for as long as it takes
    if (inTeam) team.war = { id: war?.id ?? ++team.wars, until: seconds + rules.warLasts, at: next.to }
    mind.joined = team.war?.id ?? mind.joined
  } else mind.opening = false
  if (next?.holds && boss && beatsBig(look, outing.reduce((sum, unit) => sum + fighting(unit), 0))) {
    mind.monster = true
    march(look, outing, boss)
    return
  }
  const siege = mind.monster || next?.holds ? [] : outing.filter(breaksBases)
  if (siege.length) {
    escort(look, outing, siege)
    return
  }
  const foe = strict ? theirArmy(look, outing) : null
  if (foe) {
    if (seconds < mind.chasedAt + AI.strictArmy.chases.every) return
    mind.chasedAt = seconds
    send({ type: 'attackMove', to: foe, units: outing.filter((unit) => !breaksBases(unit)).map((unit) => unit.id) })
    return
  }
  const caught = strict ? monsterOn(look, outing) : null
  if (caught) {
    if (seconds < mind.chasedAt + AI.strictArmy.chases.every) return
    mind.chasedAt = seconds
    // walking, nobody hits back
    send({ type: 'attackMove', to: caught, units: outing.filter((unit) => !breaksBases(unit)).map((unit) => unit.id) })
    return
  }
  const flag = strict && !mind.monster && !mind.opening ? flagToTake(look, outing[0]!, AI.flags.army) : null
  const already = mind.flags.army?.tile === flag?.tile
  if (goesFor(look, 'army', flag)) {
    const going = already ? outing.filter((unit) => look.idle(unit) && distance(unit, flag!) > AT_FLAG * 2) : outing
    if (going.length) send({ type: 'attackMove', to: { x: flag!.x, y: flag!.y }, units: going.map((unit) => unit.id) })
    return
  }
  // what it finds on the way changes the way
  const found = known.map.camps.length + team.gates.length
  const turns = strict && found !== mind.found
  mind.found = found
  const stopped = turns ? outing : outing.filter((unit) => look.idle(unit) && !(strict && hasMonster(look, unit)))
  if (!stopped.length || (strict && stopped.length < outing.length * AI.strictArmy.together)) return
  const target = next?.to ?? boss
  if (!target) return
  const close = { x: target.x - atlas.forward * (next?.holds ? 0 : rules.shortBy), y: target.y }
  if (next?.holds && !turns && distance(stopped[0]!, close) < AI.strictArmy.atPost) {
    if (mind.heldFrom === null) mind.heldFrom = seconds
    if (seconds < mind.heldFrom + AI.strictArmy.holdsFor) return
    mind.heldFrom = null
    // by chance, or two armies would go round the big monster at once and miss each other
    if (mind.random.next() < 0.5) mind.crosses = !mind.crosses
    return
  }
  mind.heldFrom = null
  if (strict) march(look, stopped, close)
  else send({ type: 'attackMove', to: mind.monster ? close : roundMonster(look, stopped[0]!, close), units: stopped.map((unit) => unit.id) })

  function goHome(): void {
    mind.monster = mind.opening = mind.crosses = false
    form(look, outing, null, false)
    send({ type: 'move', to: strict ? legTo(look, outing[0]!, known.view.you.rally) : known.view.you.rally, units: outing.map((unit) => unit.id) })
    mind.out.clear()
  }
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
  // nor stays near guards it isn't there to beat
  const opens = gateToOpen(look)
  mind.opensAlone = opens !== null
  if (opens === null && !threat && !mind.helping && !(mind.team.war && mind.team.war.until > seconds) && mind.out.size === 0 && strays(look)) {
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
  if (!mind.opensAlone) {
    if (takesRelics(known.me.role) && seekRelic(look)) return
    if (seekFind(look)) return
    const flag = staysHome(look) ? null : flagToTake(look, champion, AI.flags.champion)
    // whoever is fighting there goes first
    if (goesFor(look, 'champion', flag) && !enemies.some((it) => distance(it, champion) < rules.nearby)) {
      goTo(you.destination, champion, flag!, AT_FLAG, (to) => send({ type: 'attackMove', to }))
      return
    }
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
    if (opens) return opens
    const minion = minionToFight(look, champion!, AI.gates.heroFrom)
    if (seconds > mind.scoutAt && !staysHome(look) && wayTo(look, champion!, { x: world.width / 2, y: world.height / 2 }) === 'free') {
      // someone has to go and see
      if (distance(champion!, { x: world.width / 2, y: world.height / 2 }) < rules.nearby) mind.scoutAt = seconds + rules.scoutEvery
      else return { x: world.width / 2, y: world.height / 2 }
    }
    const camp = campToHunt(look, champion!, (kind, it) => championTakes(look, kind, it))
    const unseen = placeToLook(look, champion!)
    // the nearest of what it gains Levels from
    if (minion && (!camp || distance(minion, champion!) < distance(camp, champion!))) return minion
    if (camp && unseen) return distance(camp, champion!) < distance(unseen, champion!) ? camp : unseen
    return camp ?? unseen ?? you.rally
  }
}

/** How strong an army has to be to clear it by itself. */
export function armyFor(look: Look, kind: Camp['kind'], camp: Camp | null = null): number {
  const { known, seconds } = look
  if (known.me.role === null) return kind === 'brute' ? AI.roles.bruteWith : 0
  return AI.demigod.armyHunts[kind] * grownBy(seconds, true) * strongerBy(look, camp)
}

/** Whether an army this strong beats the boss that's here, with a Hero of its Team who is up: without one it never does. */
function beatsBig({ known, mind }: Look, strength: number): boolean {
  const { view } = known
  const heroes = view.entities.filter((it) => it.team === view.you.team && isChampion(it))
  const { bigMonster: { base, each }, littleBoss } = AI.strictArmy
  return heroes.length > 0 && strength + heroes.reduce((sum, it) => sum + championWorth(known, it), 0) >= (bossHere(view, known.map)?.kind === 'littleBoss' ? littleBoss : base + each * view.bigMonster.fallen) + mind.wary
}

/** Whether its Champion does. */
export function championTakes(look: Look, kind: Camp['kind'], camp: Camp | null = null): boolean {
  const { level, role } = look.known.me
  return role === null ? kind !== 'brute' || level >= AI.champion.bruteFromLevel : level >= AI.demigod.huntsFrom[kind] + levelsMore(look, camp)
}

/** The nearest Camp it has found on its side that may have monsters. */
function campToHunt(look: Look, from: Point, takes: (kind: Camp['kind'], camp: Camp) => boolean): Point | null {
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
    if (isEmpty(look, camp)) return
    if (!takes(camp.kind, camp) || !canGetTo(look, at) || byGuards(look, at)) return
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
