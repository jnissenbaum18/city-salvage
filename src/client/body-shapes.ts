// Everything that walks, and how its upgrades show on it (Peter's rule: big enough to tell which upgrade it was).
// Team colors never change, and neither does the rough outline, so a Grunt always reads as a Grunt.

import { bodyOf, type BodyKind } from '../sim/content/kinds.ts'
import type { TalentId } from '../sim/content/talents.ts'
import { hasMark } from '../sim/shared/looks.ts'
import type { Look } from './look.ts'
import { block, dot, drum, flag, polygon, shade, stroke, type G } from './paint.ts'

const SKIN = '#f0c9a0'
const IRON = '#d5dae3'
const GOLD = '#ffd23f'
const ICE = '#aeeaff'

type Has = (id: TalentId) => boolean
type Painter = (g: G, look: Look, has: Has, tier: number) => void

/** A Champion's Level shows in five grades, the last the most ornate. */
const gradeOf = (level: number): number => (level >= 14 ? 4 : level >= 10 ? 3 : level >= 7 ? 2 : level >= 4 ? 1 : 0)

function champion(g: G, { color, dark }: Look, has: Has, tier: number): void {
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
    const { radius } = bodyOf(kind)
    drum(g, 0, 0, radius, radius, color, dark)
    dot(g, 0, -radius * 1.5, radius * 0.85, color)
    for (const side of [-1, 1]) {
      g.fillStyle = '#f2e6c8'
      polygon(g, [[side * radius * 0.45, -radius * 2.2], [side * radius * 0.95, -radius * 2.8], [side * radius * 0.8, -radius * 1.8]])
      dot(g, side * radius * 0.35, -radius * 1.5, radius * 0.2, shade(color, 0.2))
    }
  }
}

const PAINTERS: Record<BodyKind, Painter> = { champion, grunt, builder, beast: monster('beast'), brute: monster('brute') }

const STAMP = { width: 80, height: 110, foot: 90, detail: 2 }
const stamps = new Map<string, HTMLCanvasElement>()

/** Painted once for each look, and stamped: a big fight is hundreds a frame. */
export function drawBody(g: G, kind: BodyKind, look: Look, tier: number, marks: number, x: number, base: number): void {
  const shown = bodyOf(kind).role === 'champion' ? gradeOf(tier) : tier
  const key = `${kind} ${look.color} ${shown} ${marks}`
  let stamp = stamps.get(key)
  if (!stamp) {
    stamp = document.createElement('canvas')
    stamp.width = STAMP.width * STAMP.detail
    stamp.height = STAMP.height * STAMP.detail
    const s = stamp.getContext('2d')!
    s.scale(STAMP.detail, STAMP.detail)
    s.translate(STAMP.width / 2, STAMP.foot)
    PAINTERS[kind](s, look, (id) => hasMark(kind, marks, id), tier)
    stamps.set(key, stamp)
  }
  g.drawImage(stamp, x - STAMP.width / 2, base - STAMP.foot, STAMP.width, STAMP.height)
}
