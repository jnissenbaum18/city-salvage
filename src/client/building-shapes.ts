// Every building. An upgraded one keeps its footprint and gets a richer outside, and costlier ones start more intricate.

import type { Point } from '../sim/basics.ts'
import { buildingOf, type BuildingKind, type Product } from '../sim/content/kinds.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { hasMark } from '../sim/shared/looks.ts'
import { portsOf, stepFrom, type Dir, type Tile } from '../sim/shared/tiles.ts'
import type { TalentId } from '../sim/content/talents.ts'
import { drawItem } from './item-shapes.ts'
import { SLANT, type Look } from './look.ts'
import { block, dot, drum, flag, polygon, roof, shade, stroke, type G } from './paint.ts'
import { isSimple, stamp, turned, type Box } from './stamps.ts'

export type BuildingPicture = {
  kind: BuildingKind
  /** What it makes or collects: it looks the part, and has a picture of it. */
  set?: Product | null
  look: Look
  tier: number
  marks: number
  dir: Dir
  /** Whether it's working right now. */
  busy: boolean
}

type Has = (id: TalentId) => boolean
/** Painted round 0, 0 at the middle of its footprint, once for each look. */
type Painter = (g: G, look: Look, has: Has, picture: BuildingPicture) => void
/** What moves on it, drawn on top every frame, so only a few small stamps. `time` is in seconds. */
type Mover = (g: G, look: Look, has: Has, time: number, picture: BuildingPicture) => void

const GOLD = '#ffd23f'
const IRON = '#d5dae3'
const WOOD = '#a88358'
const INK = '#1b1d28'

/** From a chimney, while it works. */
const smoke = (x: number, y: number, always = false): Mover => (g, _look, _has, time, { busy }) => {
  if (!busy && !always) return
  const was = g.globalAlpha
  for (let i = 0; i < 4; i++) {
    const part = (time * 0.5 + i / 4) % 1
    const size = Math.round(4 + part * 9)
    g.globalAlpha = was * 0.6 * (1 - part)
    stamp(g, `puff ${size}`, { left: size + 1, up: size + 1, right: size + 1, down: size + 1 }, 0, (to) => {
      if (isSimple()) {
        dot(to, 0, 0, size, '#f0f0f0')
        return
      }
      const soft = to.createRadialGradient(0, 0, 0, 0, 0, size)
      soft.addColorStop(0, '#ffffff')
      soft.addColorStop(0.55, 'rgba(220,220,228,.8)')
      soft.addColorStop(1, 'rgba(190,190,204,0)')
      to.fillStyle = soft
      to.fillRect(-size, -size, size * 2, size * 2)
    }, x + part * 12, y - part * 34)
  }
  g.globalAlpha = was
}

function core(g: G, { color, dark }: Look, _has: Has, { tier }: BuildingPicture): void {
  drum(g, 0, 0, 62, 20, tier >= 4 ? '#f1dc9a' : '#c9cfda', '#7f8796')
  if (tier >= 2) for (const [x, y] of [[-50, -20], [50, -20], [-50, 22], [50, 22]] as const) drum(g, x, y * SLANT - 8, 9, 28, IRON)
  drum(g, 0, -20, 45, 18, color, dark)
  if (tier >= 3) drum(g, 0, -38, 30, 12, GOLD)
  if (tier >= 3) for (const x of [-50, 50]) flag(g, x, -30, 40, color)
}

/** The crystal over it. */
const crystal: Mover = (g, { color }, _has, time, { tier }) => {
  const y = -82 + Math.sin(time * 2) * 3
  stamp(g, `crystal ${color} ${tier}`, { left: 32, up: 50, right: 32, down: 34 }, 1.3, (to) => {
    const big = 1 + (tier - 1) * 0.18
    to.fillStyle = isSimple() ? color : shade(color, 0.8)
    polygon(to, [[0, -28 * big], [16 * big, 0], [0, 28], [-16 * big, 0]])
    if (!isSimple()) {
      to.fillStyle = shade(color, 1.15)
      polygon(to, [[0, -28 * big], [-16 * big, 0], [0, 28], [-3, 0]])
    }
    to.fillStyle = 'rgba(255,255,255,.45)'
    polygon(to, [[0, -28 * big], [-16 * big, 0], [-3, 0]])
  }, 0, y)
  if (tier >= 4) for (const x of [-28, 28]) ball(g, x, y + Math.sin(time * 3 + x) * 5, 6, GOLD)
}

/** A dot that moves. */
const ball = (g: G, x: number, y: number, radius: number, color: string): void =>
  stamp(g, `ball ${radius} ${color}`, { left: radius + 3, up: radius + 3, right: radius + 3, down: radius + 3 }, 1.3, (to) => dot(to, 0, 0, radius, color), x, y)

function tower(g: G, { color, dark }: Look, has: Has): void {
  const strong = has('strongWalls')
  drum(g, 0, 0, 25, 36, strong ? '#8e97a6' : '#b9b4a7', strong ? '#4b5262' : '#77736a')
  drum(g, 0, -36, 29, 9, color, dark)
  if (strong) for (let i = 0; i < 6; i++) block(g, -25 + i * 10, -44, 3.5, 4, 9, IRON)
  dot(g, 0, -54, 8, dark)
  if (has('frostTowers')) {
    g.fillStyle = '#aeeaff'
    for (const x of [-24, 0, 24]) polygon(g, [[x - 6, -44], [x, x ? -70 : -84], [x + 6, -44], [x, -38]])
  }
}

function goldMine(g: G, { color }: Look, has: Has): void {
  block(g, 0, 0, 27, 24, 16, '#7a6248')
  roof(g, 0, -16, 31, 27, 20, color)
  for (let i = 0; i < 4; i++) dot(g, -15 + i * 10, 14, 5.5, GOLD)
  if (!has('deepMines')) return
  stroke(g, [[-18, -20], [0, -66], [18, -20]], 5, '#4a3320')
  dot(g, 0, -64, 8, '#5b4630')
}

const bucket: Mover = (g, _look, has, time) => {
  if (!has('deepMines')) return
  stamp(g, 'bucket', { left: 14, up: 26, right: 14, down: 10 }, 1.3, (to) => {
    block(to, 0, 0, 8, 5, 10, '#3f444e')
    dot(to, 0, -12, 6, GOLD)
  }, 0, -34 + Math.sin(time * 2) * 9)
}

/** A Core in small, with what it stores beside it. */
function miniCore(g: G, { color, dark }: Look, has: Has): void {
  block(g, 0, 0, 31, 29, 14, '#b9b4a7')
  g.fillStyle = color
  g.fillRect(-31, 4, 62, 5)
  drum(g, 0, -12, 21, 12, color, dark)
  block(g, -22, 12, 8, 6, 12, WOOD)
  block(g, 22, 12, 8, 6, 9, '#dfe3ea')
  if (has('massTraining')) for (const x of [-25, 25]) roof(g, x, -14, 8, 7, 12, color)
  if (has('drill')) {
    stroke(g, [[0, 30], [0, 12]], 4, '#5b4630')
    stroke(g, [[-6, 17], [6, 17]], 4, '#5b4630')
    dot(g, 0, 11, 4, '#e9d9b0')
  }
  if (has('levies')) for (const x of [-24, 0, 24]) flag(g, x, -18, 20, GOLD, 10)
  if (has('trebuchets')) {
    // one half built behind it, arm up over the roof
    stroke(g, [[16, -24], [26, -52], [36, -24]], 4, '#8a6a44')
    stroke(g, [[37, -40], [12, -66]], 4, '#5b4630')
    block(g, 37, -35, 5, 4, 9, '#5d6675')
  }
  const trains: [TalentId, string][] = [
    ['giants', '#d9b48c'], ['outriders', '#7a5634'], ['shieldbearers', IRON], ['healers', '#8dffb6'], ['catapults', '#ff9d5c'],
  ]
  // a shield on the wall for each kind of Unit it has unlocked
  trains
    .filter(([id]) => has(id))
    .forEach(([, fill], i) => {
      const x = -24 + i * 16
      g.fillStyle = fill
      polygon(g, [[x - 6, -4], [x + 6, -4], [x + 6, 5], [x, 12], [x - 6, 5]])
    })
}

/** The Core's crystal, smaller. */
const smallCrystal: Mover = (g, { color }, _has, time) => {
  stamp(g, `small crystal ${color}`, { left: 14, up: 24, right: 14, down: 18 }, 1.3, (to) => {
    to.fillStyle = isSimple() ? color : shade(color, 1.1)
    polygon(to, [[0, -18], [10, 0], [0, 15], [-10, 0]])
    to.fillStyle = 'rgba(255,255,255,.45)'
    polygon(to, [[0, -18], [-10, 0], [-2, 0]])
  }, 0, -46 + Math.sin(time * 2) * 2)
}

function house(g: G, { color }: Look, has: Has): void {
  block(g, 0, 0, 25, 22, 18, '#e2d3ae')
  roof(g, 0, -18, 30, 26, 20, color)
  g.fillStyle = '#5b4630'
  g.fillRect(-5, 0, 10, 15)
  if (!has('horde')) return
  roof(g, -20, 14, 13, 12, 18, '#e9d9b0')
  roof(g, 20, 14, 13, 12, 18, '#e9d9b0')
  flag(g, 0, -30, 24, color)
}

function wall(g: G, { color }: Look, has: Has): void {
  const strong = has('strongWalls')
  block(g, 0, 0, 19, 19, 22, strong ? '#7f8796' : '#aaa597')
  g.fillStyle = color
  g.fillRect(-19, 19 * SLANT - 22, 38, 4)
  if (!strong) return
  g.fillStyle = IRON
  for (const x of [-12, 0, 12]) polygon(g, [[x - 5, -22], [x + 5, -22], [x, -39]])
}

function simpleBelt(g: G, arrows: string, fast: boolean, dir: Dir, part: number): void {
  g.fillStyle = fast ? '#7a3f22' : '#3f444e'
  g.fillRect(-19.5, -19.5 * SLANT, 39, 39 * SLANT)
  g.fillStyle = fast ? '#2c3038' : '#5a616e'
  g.fillRect(-16, -16 * SLANT, 32, 32 * SLANT)
  g.save()
  g.scale(1, SLANT)
  g.rotate((dir * Math.PI) / 2)
  g.beginPath()
  g.rect(-19, -19, 38, 38)
  g.clip()
  g.strokeStyle = arrows
  g.lineWidth = fast ? 4.5 : 3
  const gap = fast ? 10 : 20
  for (let at = -30 + ((part * 20) % gap); at < 30; at += gap) {
    g.beginPath()
    g.moveTo(at - 5, -8)
    g.lineTo(at + 3, 0)
    g.lineTo(at - 5, 8)
    g.stroke()
  }
  g.restore()
}

/** A belt comes round this often in the time an item takes to cross it, in this many pictures. */
const BELT_FRAMES = 12

function belt(g: G, { color }: Look, has: Has, { dir }: BuildingPicture, part: number): void {
  const fast = has('fastWorks')
  if (isSimple()) {
    simpleBelt(g, fast ? '#ff9d3c' : color, fast, dir, part)
    return
  }
  g.save()
  g.scale(1, SLANT)
  g.rotate((dir * Math.PI) / 2)
  g.fillStyle = fast ? '#7a4f38' : '#5d564d'
  g.fillRect(-20, -17, 40, 34)
  g.fillStyle = 'rgba(255,255,255,.14)'
  g.fillRect(-20, -17, 40, 1.5)
  g.fillStyle = '#36383f'
  g.fillRect(-20, -13, 40, 26)
  g.beginPath()
  g.rect(-20, -13, 40, 26)
  g.clip()
  g.fillStyle = '#2a2c32'
  for (let i = -1; i < 5; i++) g.fillRect(-20 + (i + ((part * 4) % 1)) * 10, -13, 2, 26)
  g.strokeStyle = fast ? '#ff9d3c' : color
  g.globalAlpha = fast ? 0.9 : 0.7
  g.lineWidth = fast ? 3.4 : 2.6
  for (const at of [-60, -40, -20, 0, 20].map((it) => it + part * 20)) {
    if (!fast && Math.round((at - part * 20) / 20) % 2) continue
    g.beginPath()
    g.moveTo(at - 4, -6)
    g.lineTo(at + 3, 0)
    g.lineTo(at - 4, 6)
    g.stroke()
  }
  g.restore()
}

function quarry(g: G, { color }: Look): void {
  block(g, 0, 0, 30, 28, 6, '#77736a')
  for (const x of [-22, 22]) stroke(g, [[x, 6], [x, -44]], 4, '#5b4630')
  g.fillStyle = color
  g.fillRect(-26, -50, 52, 7)
}

const drill: Mover = (g, _look, _has, time, { busy }) =>
  stamp(g, 'drill', { left: 10, up: 24, right: 10, down: 12 }, 1.3, (to) => {
    stroke(to, [[0, -18], [0, 2]], 7, '#4a4f5a')
    to.fillStyle = IRON
    polygon(to, [[-4.5, 1], [4.5, 1], [0, 9]])
  }, 0, -28 + (busy ? Math.abs(Math.sin(time * 3)) * 14 : 4))

function lumberCamp(g: G, { color }: Look): void {
  block(g, -6, -4, 22, 20, 18, WOOD)
  roof(g, -6, -22, 26, 22, 14, color)
  for (let i = 0; i < 3; i++) {
    g.fillStyle = '#8a5a2e'
    g.fillRect(10, 10 - i * 6, 18, 5)
    g.fillStyle = '#e9b872'
    g.fillRect(26, 10 - i * 6, 3, 5)
  }
}

function masonry(g: G, { color }: Look): void {
  block(g, 0, 0, 30, 28, 20, '#c2bfb6')
  g.fillStyle = '#dfe3ea'
  for (let i = 0; i < 3; i++) g.fillRect(-24 + i * 17, 4, 14, 9)
  block(g, 0, -20, 22, 14, 6, color)
  block(g, 14, -28, 5, 5, 20, '#8a4a3a')
}

function sawmill(g: G, { color }: Look): void {
  block(g, 0, 0, 30, 28, 18, WOOD)
  block(g, 0, -18, 27, 14, 6, color)
}

const saw: Mover = (g, _look, _has, time, { busy }) =>
  turned(g, 'saw', 18, 1.3, (to) => {
    to.fillStyle = IRON
    to.beginPath()
    for (let i = 0; i < 16; i++) to.lineTo(Math.cos((i / 8) * Math.PI) * (i % 2 ? 11 : 14), Math.sin((i / 8) * Math.PI) * (i % 2 ? 11 : 14))
    to.fill()
    dot(to, 0, 0, 3.5, '#5a616e')
  }, 8, -28, busy ? time * 9 : 0)

function splitter(g: G, { color }: Look): void {
  if (isSimple()) {
    block(g, 0, 0, 16, 16, 8, color)
    for (const angle of [-0.9, 0, 0.9]) stroke(g, [[-8, -8], [-8 + Math.cos(angle) * 16, -8 + Math.sin(angle) * 11]], 2.5, '#fff')
    return
  }
  block(g, 0, 0, 17, 17, 7, '#5b606c')
  g.fillStyle = '#36383f'
  g.fillRect(-14, -17, 28, 18)
  for (let i = 0; i < 3; i++) {
    const angle = -0.9 + i * 0.9
    stroke(g, [[-9, -8], [-9 + Math.cos(angle) * 18, -8 + Math.sin(angle) * 9]], 3, color)
  }
  dot(g, -9, -8, 3.5, '#e2e6ee')
}

function underpass(g: G, { color }: Look): void {
  block(g, 0, 0, 18, 18, 3, '#4b5262')
  g.fillStyle = '#9fb3c8'
  g.fillRect(-16, -5, 32, 4)
  g.fillRect(-2, -15, 4, 24)
  g.strokeStyle = color
  g.lineWidth = 2
  g.strokeRect(-17, -15, 34, 26)
}

function fletcher(g: G, { color }: Look): void {
  block(g, 0, 0, 30, 28, 16, '#9c7a52')
  block(g, 0, -16, 26, 14, 6, color)
  for (let i = 0; i < 4; i++) {
    const x = -15 + i * 10
    stroke(g, [[x, -14], [x, -42]], 2.5, '#e9d9b0')
    g.fillStyle = '#d9534a'
    polygon(g, [[x - 4, -38], [x, -48], [x + 4, -38]])
  }
}

function ballistaTower(g: G, { color, dark }: Look, has: Has): void {
  const strong = has('strongWalls')
  drum(g, 0, 0, 25, 48, strong ? '#7f8796' : '#8a6a44')
  for (const x of [-16, 0, 16]) stroke(g, [[x, 10], [x, -40]], 2, 'rgba(0,0,0,.25)')
  drum(g, 0, -48, 30, 9, color, dark)
  if (strong) for (let i = 0; i < 6; i++) block(g, -26 + i * 10.5, -56, 3.5, 4, 10, IRON)
  // the ballista: a stock on a stand, two arms, and the string drawn back to the bolt
  block(g, 0, -58, 5, 5, 7, '#5b4630')
  stroke(g, [[-20, -60], [18, -76]], 6, '#7a5a38')
  stroke(g, [[6, -96], [14, -75], [20, -52]], 5, '#5b4630')
  stroke(g, [[6, -96], [-12, -64], [20, -52]], 1.5, '#f1ead8')
  stroke(g, [[-12, -64], [30, -82]], 2.5, '#e2e6ee')
  g.fillStyle = IRON
  polygon(g, [[27, -86], [38, -85], [30, -77]])
  dot(g, 14, -75, 3.5, color)
  if (!has('frostTowers')) return
  g.fillStyle = '#aeeaff'
  for (const x of [-26, 26]) polygon(g, [[x - 6, -56], [x, -86], [x + 6, -56], [x, -50]])
}

function steelworks(g: G, { color }: Look, _has: Has, { busy }: BuildingPicture): void {
  block(g, 0, 0, 30, 28, 18, '#6e7685')
  block(g, 0, -18, 26, 18, 8, color)
  drum(g, 14, -28, 6, 26, '#4a4f5a')
  drum(g, -14, -30, 4, 18, '#4a4f5a')
  for (const x of [-24, 24]) stroke(g, [[x, 16], [x, -16]], 3, IRON)
  g.fillStyle = busy ? '#ff9d5c' : '#3a3f4a'
  g.fillRect(-18, 2, 16, 10)
}

/** Scorched ground and broken pieces, always the same for the same Wreckage, in one of a few ways. */
export function drawWreck(g: G, kind: BuildingKind, color: string, x: number, base: number, tile: number, seed: number): void {
  const { size } = buildingOf(kind)
  const half = (size * tile) / 2 - 2
  const way = seed % 8
  stamp(g, `wreck ${size} ${color} ${way}`, { left: half + 8, up: half * SLANT + 12, right: half + 8, down: half * SLANT + 8 }, 0, (to) => {
    to.fillStyle = 'rgba(24,20,18,.62)'
    to.beginPath()
    to.roundRect(-half, -half * SLANT, half * 2, half * 2 * SLANT, isSimple() ? 0 : 8)
    to.fill()
    let state = way * 7919 + 17
    const next = (): number => ((state = (Math.imul(state, 1103515245) + 12345) | 0) >>> 8 & 1023) / 1023
    const pieces = size === 1 ? 3 : size * 5
    for (let i = 0; i < pieces; i++) {
      const wide = 4 + next() * (size === 1 ? 5 : 11)
      const [px, py, high] = [-half + next() * (half * 2 - wide), (next() * 2 - 1) * (half - 6) * SLANT - 3, 3 + next() * 6]
      if (!isSimple()) {
        to.fillStyle = INK
        to.fillRect(px - 1, py - 1, wide + 2, high + 2)
      }
      to.fillStyle = ['#5a5248', '#3f3a34', '#6e6354', color][i % 4]!
      to.fillRect(px, py, wide, high)
    }
  }, x, base)
}

function forge(g: G, { color }: Look): void {
  block(g, 0, 0, 30, 28, 18, '#6d6a72')
  roof(g, 0, -18, 32, 27, 12, color)
  block(g, 18, -22, 6, 6, 26, '#4a4750')
  g.fillStyle = '#ff8a3c'
  g.fillRect(-20, 2, 15, 12)
  g.fillStyle = GOLD
  g.fillRect(-17, 7, 9, 7)
  block(g, 8, 16, 7, 4, 6, IRON)
}

function headframe(g: G, fill: string): void {
  block(g, 0, 0, 30, 28, 6, '#5d5148')
  for (const x of [-20, 20]) stroke(g, [[x, 10], [0, -52]], 4.5, '#5b4630')
  for (const [x, y] of [[-18, 12], [-9, 15], [0, 13]] as const) dot(g, x, y, 5.5, fill)
}

const ironMine: Painter = (g) => headframe(g, '#d8744a')

const wheel: Mover = (g, { color }, _has, time, { busy }) =>
  turned(g, `wheel ${color}`, 14, 1.3, (to) => {
    to.strokeStyle = color
    to.lineWidth = 4
    to.beginPath()
    to.arc(0, 0, 9, 0, Math.PI * 2)
    to.stroke()
    stroke(to, [[-9, 0], [9, 0]], 2.5, color)
    stroke(to, [[0, -9], [0, 9]], 2.5, color)
  }, 0, -50, busy ? time * 4 : 0)

function coalPit(g: G, { color }: Look): void {
  block(g, 0, 0, 30, 28, 5, '#3c3e44')
  g.fillStyle = '#14161b'
  g.fillRect(-17, -12, 26, 17)
  // a crane over the pit
  stroke(g, [[20, 10], [20, -44], [-10, -38]], 5, color)
  for (const x of [8, 16, 24]) dot(g, x, 14, 5, '#1d2027')
}

const grab: Mover = (g, _look, _has, time, { busy }) => {
  const y = -14 + (busy ? Math.sin(time * 2.5) * 9 : 4)
  stroke(g, [[-8, -38], [-8, y]], 1.5, IRON)
  ball(g, -8, y, 6, '#3a3d46')
}

function smelter(g: G, { color }: Look, _has: Has, { busy }: BuildingPicture): void {
  block(g, 0, 0, 30, 28, 12, '#7a5a4c')
  drum(g, 0, -12, 19, 30, '#8f6a58')
  drum(g, 0, -42, 13, 10, color)
  g.fillStyle = busy ? '#ffb347' : '#3a2a24'
  g.beginPath()
  g.arc(0, -8, 9, Math.PI, 0)
  g.fill()
}

const cog = (g: G, x: number, y: number, radius: number, turn: number, color: string): void =>
  turned(g, `cog ${radius} ${color}`, radius + 4, 1.3, (to) => {
    to.fillStyle = color
    to.beginPath()
    for (let i = 0; i < 20; i++) to.lineTo(Math.cos((i / 10) * Math.PI) * radius * (i % 2 ? 1 : 0.74), Math.sin((i / 10) * Math.PI) * radius * (i % 2 ? 1 : 0.74))
    to.fill()
    dot(to, 0, 0, radius * 0.55, color)
    dot(to, 0, 0, radius * 0.28, '#2c3038')
  }, x, y, turn)

function gearworks(g: G, { color }: Look): void {
  block(g, 0, 0, 30, 28, 20, '#6e6a5c')
  block(g, 0, -20, 26, 16, 6, color)
}

const cogs: Mover = (g, _look, _has, time, { busy }) => {
  const turn = busy ? time * 2 : 0
  cog(g, -9, -34, 14, turn, '#c9a24a')
  cog(g, 12, -30, 10, -turn * 1.4 + 0.3, '#e0be6a')
}

function shellworks(g: G, { color }: Look): void {
  block(g, 0, 0, 30, 28, 18, '#5c5f52')
  block(g, -6, -18, 20, 16, 8, color)
  drum(g, 20, -18, 5, 26, '#3f444e')
  for (const [x, y] of [[-20, 12], [-9, 12], [2, 12], [-14, 3], [-3, 3]] as const) dot(g, x, y, 6, '#343840')
}

function weaponsmith(g: G, { color }: Look, _has: Has, { busy }: BuildingPicture): void {
  block(g, 0, 0, 48, 44, 24, '#8a6f5a')
  roof(g, 0, -24, 52, 44, 22, color)
  block(g, 34, -30, 7, 7, 26, '#4a4750')
  // crossed blades over the door
  stroke(g, [[-26, 18], [2, -16]], 5, IRON)
  stroke(g, [[2, 18], [-26, -16]], 5, IRON)
  g.fillStyle = busy ? '#ff8a3c' : '#3a2a24'
  g.fillRect(18, 4, 18, 18)
}

function armorer(g: G, { color, dark }: Look): void {
  block(g, 0, 0, 48, 44, 30, '#5f6b80')
  for (const x of [-38, 38]) drum(g, x, 18, 9, 44, '#7d8aa2')
  block(g, 0, -30, 34, 26, 9, color)
  drum(g, 16, -40, 6, 20, '#3f444e')
  g.fillStyle = '#6f8fd0'
  polygon(g, [[-15, -16], [15, -16], [13, 8], [0, 20], [-13, 8]])
  g.strokeStyle = IRON
  g.lineWidth = 3
  g.stroke()
  dot(g, 0, -2, 4, dark)
}

function siegeWorks(g: G, { color }: Look): void {
  block(g, 0, 0, 50, 46, 8, '#7a6248')
  for (const x of [-44, 44]) for (const y of [-20, 26]) stroke(g, [[x, y], [x, y - 46]], 5, '#5b4630')
  roof(g, 0, -44, 52, 24, 14, color)
  // one half built in the yard, on its wheels
  stroke(g, [[-24, 4], [22, 4]], 7, '#a8764a')
  stroke(g, [[14, 0], [-18, -30]], 5, '#5b4630')
}

const cartwheels: Mover = (g, _look, _has, time, { busy }) => { for (const x of [-20, 18]) cog(g, x, 16, 11, busy ? time : 0, '#8a6a44') }

function cannonTower(g: G, { color, dark }: Look, has: Has): void {
  const strong = has('strongWalls')
  drum(g, 0, 0, 29, 34, strong ? '#5d6675' : '#7b7466')
  drum(g, 0, -34, 32, 10, color, dark)
  if (strong) for (let i = 0; i < 6; i++) block(g, -28 + i * 11, -42, 4, 4, 11, IRON)
  dot(g, 0, -50, 11, '#3f444e')
  stroke(g, [[0, -50], [27, -58]], 11, '#2c3038')
  stroke(g, [[22, -56.5], [28, -58.5]], 14, '#4a4f5a')
  if (!has('frostTowers')) return
  g.fillStyle = '#aeeaff'
  for (const x of [-28, 28]) polygon(g, [[x - 7, -42], [x, -72], [x + 7, -42], [x, -36]])
}

/** Before anyone picks what it makes. */
function refiner(g: G, { color }: Look): void {
  block(g, 0, 0, 30, 28, 18, '#7f8796')
  block(g, 0, -18, 24, 16, 8, color)
  drum(g, 14, -26, 6, 22, '#4a4f5a')
}

function fabricator(g: G, { color }: Look): void {
  block(g, 0, 0, 48, 44, 26, '#7d7a70')
  block(g, 0, -26, 40, 30, 8, color)
  for (const x of [-26, 0, 26]) roof(g, x, -34, 12, 20, 10, '#9fb3c8')
}

/** Drawn for two tiles, on a building of three. */
const larger = (paint: Painter): Painter => (g, look, has, picture) => {
  g.save()
  g.scale(1.5, 1.5)
  paint(g, look, has, picture)
  g.restore()
}
const moreOf = (move: Mover): Mover => (g, look, has, time, picture) => larger((to) => move(to, look, has, time, picture))(g, look, has, picture)

const PAINTERS: Record<Exclude<BuildingKind, 'belt'>, Painter> = {
  core, tower, miniCore, house, wall, splitter, underpass, ballistaTower, forge, cannonTower, collector: quarry, refiner, fabricator,
}

const MOVERS: Partial<Record<BuildingKind, Mover>> = { core: crystal, miniCore: smallCrystal, forge: smoke(18, -56, true) }

/** One that's set to something has the shape of what it does. */
const SET_PAINTERS: Record<Product, Painter> = {
  gold: goldMine, rock: quarry, wood: lumberCamp, ore: ironMine, coal: coalPit,
  stone: masonry, planks: sawmill, iron: smelter, steel: steelworks,
  bolt: larger(fletcher), weapons: weaponsmith, shell: larger(shellworks), plates: armorer, gears: larger(gearworks), parts: siegeWorks,
}

const SET_MOVERS: Partial<Record<Product, Mover>> = {
  gold: bucket, rock: drill, ore: wheel, coal: grab, stone: smoke(14, -54), planks: saw, iron: smoke(0, -56), steel: smoke(14, -62),
  weapons: smoke(34, -62), shell: moreOf(smoke(20, -48)), plates: smoke(16, -64), gears: moreOf(cogs), parts: cartwheels,
}

/** On its front: a picture of what it makes, or a question mark while nobody has picked. */
function badge(g: G, { kind, set }: BuildingPicture, half: number): void {
  const y = half * SLANT - 4
  const radius = buildingOf(kind).size > 2 ? 15 : 13
  stamp(g, `badge ${set} ${radius}`, { left: 20, up: 20, right: 20, down: 20 }, 0, (to) => {
    dot(to, 0, 0, radius + 1.5, '#e6e2d5')
    dot(to, 0, 0, radius, '#2a303a')
    if (set === 'gold') dot(to, 0, 0, radius * 0.55, GOLD)
    else if (!set) {
      to.fillStyle = '#ffcf6e'
      to.font = `bold ${radius * 1.5}px sans-serif`
      to.textAlign = 'center'
      to.textBaseline = 'middle'
      to.fillText('?', 0, 1)
    }
  }, 0, y)
  if (set && set !== 'gold') drawItem(g, set, 0, y + 7)
}

/** Fast works: a great flywheel on the side of every machine. */
const flywheel = (g: G, half: number, time: number, busy: boolean): void =>
  turned(g, 'flywheel', 17, 1.3, (to) => {
    to.strokeStyle = '#ff9d3c'
    to.lineWidth = 4
    to.beginPath()
    to.arc(0, 0, 12, 0, Math.PI * 2)
    to.stroke()
    stroke(to, [[-12, 0], [12, 0]], 3, '#ff9d3c')
    stroke(to, [[0, -12], [0, 12]], 3, '#ff9d3c')
  }, half - 8, -12, time * (busy ? 8 : 0.5))

/** What shows on every kind: talents that cover all buildings, and the Team's level. */
function trimmings(g: G, picture: BuildingPicture, half: number, has: Has): void {
  const { kind, look, tier } = picture
  const { flat, size } = buildingOf(kind)
  if (kind === 'core') return
  const front = half * SLANT
  if (flat) {
    if (has('masterBuilder')) for (const x of [-half + 3, half - 3]) dot(g, x, front - 3, 3.5, GOLD)
    if (has('thrifty')) for (const x of [-half + 3, half - 3]) block(g, x, -front + 3, 3, 3, 3, '#c9955b')
    return
  }
  if (has('thrifty')) {
    // open timber framing instead of dressed stone
    stroke(g, [[-half + 3, front - 2], [-3, -16], [half - 3, front - 2]], 4, '#c9955b')
    stroke(g, [[-half + 3, front - 2], [half - 3, front - 2]], 4, '#c9955b')
  }
  if (tier >= 2) for (const x of [-half + 4, half - 4]) block(g, x, front - 6, 4, 4, 8 + 7 * (tier - 1), tier >= 4 ? GOLD : '#e6e2d5')
  if (tier >= 3) {
    g.fillStyle = tier >= 4 ? GOLD : IRON
    g.fillRect(-half + 7, front - 7, half * 2 - 14, 4)
  }
  if (tier >= 4 && size > 1) for (const x of [-half + 4, half - 4]) flag(g, x, front - 30, 22, look.color, 11)
  if (has('forwardBase')) for (const x of [-half + 8, half - 8]) flag(g, x, -front + 2, 34, shade(look.color, 1.3), 12)
  if (has('masterBuilder')) {
    for (const x of [-half + 6, half - 6]) {
      g.fillStyle = GOLD
      polygon(g, [[x - 6, -front - 8], [x, -front - 26], [x + 6, -front - 8]])
    }
  }
}

/** How far the tallest of each size reaches. */
const BOXES: Record<number, Box> = {
  1: { left: 26, up: 64, right: 34, down: 24 },
  2: { left: 50, up: 104, right: 50, down: 36 },
  3: { left: 66, up: 108, right: 76, down: 48 },
  4: { left: 86, up: 96, right: 86, down: 62 },
}
const FLAT: Box = { left: 22, up: 26, right: 22, down: 16 }

/** The trodden ground it stands on, and what it keeps the light from. Under everything that stands, so it's drawn before any of it. */
export function drawFooting(g: G, kind: BuildingKind, x: number, base: number, tile: number): void {
  const { size } = buildingOf(kind)
  const half = (size * tile) / 2
  const deep = half * SLANT
  const tall = Math.min(46, 14 + size * 12)
  stamp(g, `footing ${size}`, { left: half + 8, up: deep + 8, right: half + tall + 4, down: deep + tall * 0.25 + 8 }, 0, (to) => {
    if (isSimple()) {
      to.fillStyle = '#8a8274'
      to.fillRect(-half, -deep, half * 2, deep * 2)
      return
    }
    to.fillStyle = 'rgba(104,88,62,.4)'
    to.beginPath()
    to.roundRect(-half - 3, -deep - 2, half * 2 + 6, deep * 2 + 5, 9)
    to.fill()
    const fading = to.createLinearGradient(0, 0, half + tall, 0)
    fading.addColorStop(0, 'rgba(18,20,34,.42)')
    fading.addColorStop(1, 'rgba(18,20,34,0)')
    to.fillStyle = fading
    polygon(to, [[-half * 0.6, deep - 3], [half - 4, -deep], [half + tall, -deep + tall * 0.45], [half + tall, deep + tall * 0.2], [half - 6, deep + 3]])
  }, x, base)
}

export function drawBuilding(g: G, picture: BuildingPicture, x: number, base: number, tile: number, time: number): void {
  const { kind, marks, look, tier, dir, busy } = picture
  const { size, flat, sets } = buildingOf(kind)
  const set = sets && picture.set ? picture.set : null
  const half = (size * tile) / 2
  const has: Has = (id) => hasMark(kind, marks, id)
  if (kind === 'belt') {
    const pace = TUNING.factory.beltTilesPerSecond * (has('fastWorks') ? TUNING.factory.fastWorks : 1)
    const frame = Math.floor(((time * pace) % 1) * BELT_FRAMES)
    stamp(g, `belt ${look.color} ${marks} ${dir} ${frame}`, FLAT, 0, (to) => {
      belt(to, look, has, picture, frame / BELT_FRAMES)
      trimmings(to, picture, half, has)
    }, x, base)
    return
  }
  stamp(g, `${kind} ${set} ${look.color} ${tier} ${marks} ${busy}`, flat ? FLAT : BOXES[size]!, flat ? 0 : 1.4, (to) => {
    const paint = set ? SET_PAINTERS[set] : PAINTERS[kind]
    paint(to, look, has, picture)
    trimmings(to, picture, half, has)
  }, x, base)
  const mover = set ? SET_MOVERS[set] : MOVERS[kind]
  const spins = sets !== undefined && has('fastWorks')
  if (!mover && !sets) return
  g.save()
  g.translate(x, base)
  mover?.(g, look, has, time, picture)
  if (spins) flywheel(g, half, time, busy)
  if (sets && picture.set !== undefined) badge(g, picture, half)
  g.restore()
}

/** A green arrow where items go in, an orange one where they come out. */
export function drawPorts(g: G, kind: BuildingKind, first: Tile, dir: Dir, tile: number, alpha = 1): void {
  const ports = portsOf(kind, first, dir)
  const ahead: Point = stepFrom({ x: 0, y: 0 }, dir)
  const arrow = (at: Tile, color: string): void => {
    const x = (at.x + 0.5) * tile
    const y = (at.y + 0.5) * tile
    g.fillStyle = color
    g.strokeStyle = 'rgba(10,14,22,.85)'
    g.lineWidth = 1.5
    polygon(g, [
      [x + ahead.x * 13, (y + ahead.y * 13) * SLANT],
      [x - ahead.y * 11 - ahead.x * 9, (y + ahead.x * 11 - ahead.y * 9) * SLANT],
      [x + ahead.y * 11 - ahead.x * 9, (y - ahead.x * 11 - ahead.y * 9) * SLANT],
    ])
    g.stroke()
  }
  g.globalAlpha = alpha
  for (const at of ports.in) arrow(at, '#5fe08a')
  if (ports.out) arrow(ports.out, '#ffa14a')
  g.globalAlpha = 1
}
