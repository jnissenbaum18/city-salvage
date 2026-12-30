// Everything that walks, and how its upgrades show on it (Peter's rule: big enough to tell which upgrade it was).
// Team colors never change, and neither does the rough outline, so a Grunt always reads as a Grunt.

import { bodyOf, type BodyKind } from '../sim/content/kinds.ts'
import type { RelicId } from '../sim/content/relics.ts'
import type { TalentId } from '../sim/content/talents.ts'
import { hasMark } from '../sim/shared/looks.ts'
import { bulwark, longshot, mender, mortar, tinker, turret } from './hero-shapes.ts'
import type { Look } from './look.ts'
import { block, dot, drum, flag, polygon, shade, stroke, type G } from './paint.ts'
import { drawRelics } from './relic-pictures.ts'
import { stamp, type Box } from './stamps.ts'

const SKIN = '#f0c9a0'
const IRON = '#d5dae3'
const GOLD = '#ffd23f'
const ICE = '#aeeaff'
const ARMOR = ['', '#8a6a44', '#9aa3b2', '#d5dae3', '#9fb3c8']
const WEAPON = ['', '#a9a69c', '#d5dae3', '#fff1b8', '#9fb3c8']

export type Gear = { weapon: number; armor: number }
const NO_GEAR: Gear = { weapon: 0, armor: 0 }

export type Has = (id: TalentId) => boolean
export type Painter = (g: G, look: Look, has: Has, tier: number, gear: Gear) => void

/** A Champion's Level shows in five grades, the last the most ornate. */
const gradeOf = (level: number): number => (level >= 14 ? 4 : level >= 10 ? 3 : level >= 7 ? 2 : level >= 4 ? 1 : 0)

function champion(g: G, { color, dark }: Look, has: Has, tier: number, gear: Gear): void {
  const grade = gradeOf(tier)
  if (has('warden')) {
    g.fillStyle = dark
    polygon(g, [[-10, -25], [10, -25], [21, 6], [-21, 6]])
    g.strokeStyle = IRON
    g.lineWidth = 2
    g.stroke()
  }
  if (has('dash')) {
    for (const side of [-1, 1]) {
      g.fillStyle = '#f4f1e4'
      polygon(g, [[side * 8, 2], [side * 23, -10], [side * 19, -1], [side * 22, 3]])
    }
  }
  drum(g, 0, 0, has('brawler') ? 13 : 11, 20, color, dark)
  if (has('brawler')) for (const side of [-1, 1]) dot(g, side * 14, -20, 7, IRON)
  if (grade >= 1) block(g, 0, -8, 9, 2, 4, grade >= 3 ? GOLD : IRON)
  if (grade >= 2) for (const side of [-1, 1]) dot(g, side * 10, -21, 4, GOLD)
  if (has('earthquake')) {
    stroke(g, [[-13, -2], [-19, -30]], 4, '#5b4630')
    block(g, -19, -29, 8, 5, 9, '#8d8f96')
  }
  if (has('sharpshooter')) {
    stroke(g, [[8, -4], [22, -40]], 4, '#3a2b20')
    dot(g, 18, -28, 4, ICE)
  }
  if (has('hunter')) {
    g.fillStyle = '#f2e6c8'
    for (let i = -2; i <= 2; i++) polygon(g, [[i * 4 - 2, -19], [i * 4 + 2, -19], [i * 4, -12]])
  }
  dot(g, 0, -29, 7.5, SKIN)
  g.fillStyle = GOLD
  const top = -42 - grade * 2
  polygon(g, [[-7, -33], [-7, top], [-3, -37], [0, top - 2], [3, -37], [7, top], [7, -33]])
  if (grade >= 4) for (const x of [-7, 0, 7]) dot(g, x, top - 2, 2.5, '#ff5ca8')
  drawGear(g, gear)
  if (has('rage')) {
    g.fillStyle = '#e8362b'
    for (const side of [-1, 1]) polygon(g, [[side * 6, -34], [side * 19, -46], [side * 8, -28]])
  }
  if (has('warCry')) {
    g.fillStyle = '#d9a84e'
    polygon(g, [[7, -25], [22, -22], [22, -13]])
  }
  if (has('tripleBolt')) for (const x of [-14, 0, 14]) dot(g, x, x ? -44 : -55, 3.5, '#9fe0ff')
  if (has('meteor')) {
    g.fillStyle = '#ff8a3c'
    polygon(g, [[-22, -34], [-17, -52], [-11, -34]])
    dot(g, -16.5, -34, 5.5, GOLD)
  }
  if (has('secondWind')) {
    g.strokeStyle = '#fff7c0'
    g.lineWidth = 3
    g.beginPath()
    g.ellipse(0, -51, 12, 4, 0, 0, Math.PI * 2)
    g.stroke()
  }
}

/** A new suit and weapon at each level, the last the most ornate. */
function drawGear(g: G, { weapon, armor }: Gear): void {
  if (armor >= 1) block(g, 0, -3, 11, 2, armor >= 2 ? 14 : 7, ARMOR[armor]!)
  if (armor >= 2) for (const side of [-1, 1]) dot(g, side * 12, -20, 3 + armor, ARMOR[armor]!)
  if (armor >= 3) stroke(g, [[-7, -27], [0, -22], [7, -27]], 3, GOLD)
  if (armor >= 4) for (const side of [-1, 1]) stroke(g, [[side * 12, -24], [side * 19, -36]], 3.5, GOLD)
  if (weapon === 0) return
  const long = 18 + weapon * 6
  stroke(g, [[14, -8], [14, -8 - long]], 2 + weapon, WEAPON[weapon]!)
  stroke(g, [[10, -13], [18, -13]], 2.5, weapon >= 3 ? GOLD : '#5b4630')
  if (weapon >= 4) dot(g, 14, -10 - long, 4.5, '#7fe3ff')
}

/** What every Army Unit shows, round whatever shape it has. */
function armyUpgrades(g: G, { color }: Look, has: Has, tier: number): void {
  if (has('raiders')) {
    g.fillStyle = '#e8362b'
    polygon(g, [[-3, -17], [-17, -8], [-11, 2]])
  }
  if (has('horde')) flag(g, -9, 0, 36, color, 13)
  if (has('looters')) {
    dot(g, -9, -4, 5.5, GOLD)
    stroke(g, [[-11, -9], [-7, -9]], 2, '#7a4c22')
  }
  if (has('elite')) {
    g.fillStyle = IRON
    polygon(g, [[4, -19], [15, -19], [15, -8], [9.5, 1], [4, -8]])
    dot(g, 9.5, -11, 3, color)
  }
  if (has('drill')) {
    g.fillStyle = '#fff'
    polygon(g, [[-2, -22], [-6, -35], [1, -31], [4, -35], [3, -22]])
  }
  if (tier >= 2) block(g, 0, -7, 6, 1, 2.5, tier >= 4 ? GOLD : IRON)
  if (tier >= 3) for (const side of [-1, 1]) dot(g, side * 6, -14, 2.6, tier >= 4 ? GOLD : IRON)
}

function grunt(g: G, look: Look, has: Has, tier: number): void {
  drum(g, 0, 0, 7.5, 13, look.color, look.dark)
  dot(g, 0, -18, 5.4, SKIN)
  g.fillStyle = look.dark
  g.beginPath()
  g.arc(0, -19, 5.6, Math.PI, 0)
  g.fill()
  armyUpgrades(g, look, has, tier)
}

function builder(g: G, { color, dark }: Look, has: Has): void {
  drum(g, 0, 0, 6.5, 11, color, dark)
  if (has('steelworks')) block(g, 0, -1, 5, 2, 8, '#9fb3c8')
  if (has('thrifty')) dot(g, -8, -5, 4.5, '#b98f2a')
  if (has('bigCrew')) {
    stroke(g, [[7, 0], [13, -17]], 3, '#5b4630')
    block(g, 13, -16, 5, 2, 4, IRON)
  }
  if (has('salvageCrews')) stroke(g, [[-7, 0], [-13, -18], [-8, -21], [-6, -16]], 2.5, '#ff9d5c')
  dot(g, 0, -15, 4.8, SKIN)
  const helmet = has('masterBuilder') ? '#fff7c0' : '#ffb52e'
  g.fillStyle = helmet
  g.beginPath()
  g.arc(0, -16, has('masterBuilder') ? 6.5 : 5.4, Math.PI, 0)
  g.fill()
  g.fillRect(-8, -17, 16, 2.5)
  if (has('masterBuilder')) dot(g, 0, -24, 3, GOLD)
  if (has('underpass')) dot(g, 0, -18, 2.5, ICE)
}

function monster(kind: BodyKind): Painter {
  return (g, { color, dark }) => {
    const stats = bodyOf(kind)
    const radius = stats.girth ?? stats.radius
    drum(g, 0, 0, radius, radius, color, dark)
    dot(g, 0, -radius * 1.5, radius * 0.85, color)
    for (const side of [-1, 1]) {
      g.fillStyle = '#f2e6c8'
      polygon(g, [[side * radius * 0.45, -radius * 2.2], [side * radius * 0.95, -radius * 2.8], [side * radius * 0.8, -radius * 1.8]])
      dot(g, side * radius * 0.35, -radius * 1.5, radius * 0.2, shade(color, 0.2))
    }
  }
}

function giant(g: G, look: Look, has: Has, tier: number): void {
  drum(g, 0, 0, 16, 26, look.color, look.dark)
  for (const side of [-1, 1]) dot(g, side * 18, -15, 7, look.dark)
  dot(g, 0, -35, 10, '#d9b48c')
  for (const side of [-1, 1]) dot(g, side * 4, -36, 1.8, '#23262e')
  block(g, 0, -10, 15, 3, 4, '#5b4630')
  stroke(g, [[-14, -40], [-4, -45], [4, -45], [14, -40]], 3, '#8d8f96')
  g.save()
  g.scale(1.7, 1.7)
  armyUpgrades(g, look, has, tier)
  g.restore()
}

function archer(g: G, look: Look, has: Has, tier: number): void {
  g.fillStyle = look.color
  polygon(g, [[-5, -14], [5, -14], [7.5, 2], [-7.5, 2]])
  dot(g, 0, -19, 5.2, SKIN)
  g.fillStyle = look.dark
  polygon(g, [[-6, -19], [0, -30], [6, -19]])
  g.strokeStyle = '#7a4c22'
  g.lineWidth = 2.6
  g.beginPath()
  g.arc(6, -12, 10, -1.3, 1.3)
  g.stroke()
  stroke(g, [[9, -22], [9, -2]], 1, '#fff')
  armyUpgrades(g, look, has, tier)
}

function outrider(g: G, look: Look, has: Has, tier: number): void {
  for (const x of [-10, -5, 7, 12]) stroke(g, [[x, 4], [x, -8]], 2.5, '#4a3320')
  block(g, 1, -6, 14, 5, 8, '#6b4a2c')
  dot(g, 17, -18, 5, '#7a5634')
  drum(g, -2, -14, 5.5, 11, look.color, look.dark)
  dot(g, -2, -30, 4.8, SKIN)
  g.fillStyle = look.dark
  g.beginPath()
  g.arc(-2, -31, 5, Math.PI, 0)
  g.fill()
  g.save()
  g.translate(-2, -11)
  armyUpgrades(g, look, has, tier)
  g.restore()
}

function shieldbearer(g: G, look: Look, has: Has, tier: number): void {
  drum(g, 0, 0, 9.5, 17, look.color, look.dark)
  dot(g, 0, -23, 5.8, SKIN)
  g.fillStyle = look.dark
  g.beginPath()
  g.arc(0, -24, 6, Math.PI, 0)
  g.fill()
  g.fillStyle = look.color
  g.beginPath()
  g.roundRect(-17, -24, 13, 24, 3)
  g.fill()
  g.strokeStyle = IRON
  g.lineWidth = 2.5
  g.stroke()
  armyUpgrades(g, look, has, tier)
}

function healer(g: G, look: Look, has: Has, tier: number): void {
  drum(g, 0, 0, 6.8, 14, '#e6e2d5')
  block(g, 0, -7, 6.5, 2, 3, look.color)
  dot(g, 0, -19, 5, SKIN)
  stroke(g, [[9, 0], [9, -26]], 2, '#8a6a44')
  g.fillStyle = '#5cc98a'
  g.fillRect(7.5, -34, 3, 9)
  g.fillRect(4.5, -31, 9, 3)
  armyUpgrades(g, look, has, tier)
}

function catapult(g: G, look: Look, has: Has, tier: number): void {
  for (const x of [-13, 13]) for (const y of [-6, 5]) dot(g, x, y - 4, 5.5, '#4a3320')
  block(g, 0, -5, 17, 10, 7, '#8a6a44')
  drum(g, 0, -12, 4.5, 6, look.color, look.dark)
  stroke(g, [[12, -14], [-14, -34]], 3.5, '#5b4630')
  dot(g, -15, -37, 4.5, '#8d8f96')
  g.save()
  g.translate(4, -8)
  armyUpgrades(g, look, has, tier)
  g.restore()
}

/** A catapult's big sister: a frame as tall as a Tower, a long arm and a box of rocks. */
function trebuchet(g: G, look: Look, has: Has, tier: number): void {
  for (const x of [-18, 0, 18]) dot(g, x, 4, 6, '#4a3320')
  block(g, 0, 0, 23, 11, 7, '#7a5634')
  for (const side of [-1, 1]) stroke(g, [[side * 17, 0], [0, -46]], 5, '#8a6a44')
  stroke(g, [[-11, -18], [11, -18]], 4, '#5b4630')
  drum(g, 0, -8, 6, 8, look.color, look.dark)
  // the arm, weight down and sling up
  stroke(g, [[15, -30], [-21, -72]], 5, '#5b4630')
  block(g, 17, -22, 8, 6, 13, '#5d6675')
  stroke(g, [[-21, -72], [-31, -58]], 1.5, '#e9d9b0')
  dot(g, -31, -56, 6, '#8d8f96')
  dot(g, 0, -46, 4.5, '#d5dae3')
  g.fillStyle = look.color
  polygon(g, [[0, -50], [17, -56], [0, -62]])
  g.save()
  g.translate(0, -6)
  g.scale(1.3, 1.3)
  armyUpgrades(g, look, has, tier)
  g.restore()
}

/** A hero, in five grades by Level, with its Gear. */
const hero = (paint: Painter): Painter => (g, look, has, tier, gear) => {
  paint(g, look, has, gradeOf(tier), gear)
  drawGear(g, gear)
}

const PAINTERS: Record<BodyKind, Painter> = {
  champion,
  bulwark: hero(bulwark), longshot: hero(longshot), mender: hero(mender), tinker: hero(tinker), turret, mortar,
  grunt, builder, giant, archer, outrider, shieldbearer, healer, catapult, trebuchet,
  beast: monster('beast'), brute: monster('brute'), bigMonster: monster('bigMonster'),
}

/** What each reaches, so that a Grunt's picture isn't as big as a Trebuchet's. */
const HERO: Box = { left: 46, up: 84, right: 46, down: 18 }
const UNIT: Box = { left: 26, up: 50, right: 26, down: 14 }
const BIG: Box = { left: 48, up: 96, right: 48, down: 30 }
const boxOf = (kind: BodyKind): Box => {
  const { role, radius } = bodyOf(kind)
  return role === 'champion' ? HERO : radius > 12 ? BIG : UNIT
}

export function drawBody(g: G, kind: BodyKind, look: Look, tier: number, marks: number, x: number, base: number, gear: Gear = NO_GEAR, relics: readonly RelicId[] = []): void {
  const shown = bodyOf(kind).role === 'champion' ? gradeOf(tier) : tier
  const key = `${kind} ${look.color} ${shown} ${marks} ${gear.weapon} ${gear.armor} ${[...relics].sort()}`
  stamp(g, key, boxOf(kind), 1.2, (to) => {
    PAINTERS[kind](to, look, (id) => hasMark(kind, marks, id), tier, gear)
    drawRelics(to, relics)
  }, x, base)
}
