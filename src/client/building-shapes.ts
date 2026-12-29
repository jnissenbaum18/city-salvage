// Every building. An upgraded one keeps its footprint and gets a richer outside, and costlier ones start more intricate.

import type { Point } from '../sim/basics.ts'
import { buildingOf, type BuildingKind } from '../sim/content/kinds.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { hasMark } from '../sim/shared/looks.ts'
import { portsOf, stepFrom, type Dir, type Tile } from '../sim/shared/tiles.ts'
import type { TalentId } from '../sim/content/talents.ts'
import { SLANT, type Look } from './look.ts'
import { block, dot, drum, flag, polygon, roof, shade, stroke, type G } from './paint.ts'

export type BuildingPicture = {
  kind: BuildingKind
  look: Look
  tier: number
  marks: number
  dir: Dir
  /** Whether it's working right now. */
  busy: boolean
}

type Has = (id: TalentId) => boolean
/** Painted round 0, 0 at the middle of its footprint. `time` is in seconds. */
type Painter = (g: G, look: Look, has: Has, time: number, picture: BuildingPicture) => void

const GOLD = '#ffd23f'
const IRON = '#d5dae3'
const WOOD = '#a88358'

function smoke(g: G, on: boolean, time: number, x: number, y: number): void {
  if (!on) return
  for (let i = 0; i < 3; i++) {
    const part = (time * 0.7 + i / 3) % 1
    dot(g, x + part * 8, y - part * 26, 3 + part * 7, `rgba(240,240,240,${0.5 * (1 - part)})`)
  }
}

function core(g: G, { color, dark }: Look, _has: Has, time: number, { tier }: BuildingPicture): void {
  drum(g, 0, 0, 62, 20, tier >= 4 ? '#f1dc9a' : '#c9cfda', '#7f8796')
  if (tier >= 2) for (const [x, y] of [[-50, -20], [50, -20], [-50, 22], [50, 22]] as const) drum(g, x, y * SLANT - 8, 9, 28, IRON)
  drum(g, 0, -20, 45, 18, color, dark)
  if (tier >= 3) drum(g, 0, -38, 30, 12, GOLD)
  if (tier >= 3) for (const x of [-50, 50]) flag(g, x, -30, 40, color)
  const y = -82 + Math.sin(time * 2) * 3
  const big = 1 + (tier - 1) * 0.18
  g.fillStyle = color
  polygon(g, [[0, y - 28 * big], [16 * big, y], [0, y + 28], [-16 * big, y]])
  g.fillStyle = 'rgba(255,255,255,.4)'
  polygon(g, [[0, y - 28 * big], [-16 * big, y], [-3, y]])
  if (tier >= 4) for (const x of [-28, 28]) dot(g, x, y + Math.sin(time * 3 + x) * 5, 6, GOLD)
}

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

function goldMine(g: G, { color }: Look, has: Has, time: number): void {
  block(g, 0, 0, 27, 24, 16, '#7a6248')
  roof(g, 0, -16, 31, 27, 20, color)
  for (let i = 0; i < 4; i++) dot(g, -15 + i * 10, 14, 5.5, GOLD)
  if (!has('deepMines')) return
  stroke(g, [[-18, -20], [0, -66], [18, -20]], 5, '#4a3320')
  dot(g, 0, -64, 8, '#5b4630')
  const y = -34 + Math.sin(time * 2) * 9
  block(g, 0, y, 8, 5, 10, '#3f444e')
  dot(g, 0, y - 12, 6, GOLD)
}

function barracks(g: G, { color, dark }: Look, has: Has): void {
  block(g, 0, 0, 48, 42, 26, '#b7a98c')
  roof(g, 0, -26, 53, 46, 26, color)
  g.fillStyle = '#3c3226'
  g.fillRect(-11, 6, 22, 21)
  flag(g, 44, -20, 62, dark, 22)
  if (has('massTraining')) {
    for (const x of [-33, 33]) {
      block(g, x, 20, 11, 8, 26, '#c7bca5')
      roof(g, x, -6, 14, 11, 16, color)
    }
  }
  if (has('drill')) {
    for (const x of [-26, 26]) {
      stroke(g, [[x, 34], [x, 12]], 4, '#5b4630')
      stroke(g, [[x - 7, 18], [x + 7, 18]], 4, '#5b4630')
      dot(g, x, 11, 4, '#e9d9b0')
    }
  }
  if (has('levies')) for (let i = 0; i < 5; i++) flag(g, -40 + i * 20, -50, 20, GOLD, 11)
  if (has('trebuchets')) {
    // one half built behind it, arm up over the roof
    stroke(g, [[20, -44], [34, -78], [48, -44]], 5, '#8a6a44')
    stroke(g, [[50, -62], [14, -96]], 5, '#5b4630')
    block(g, 50, -56, 7, 5, 11, '#5d6675')
  }
  if (has('forwardBase')) {
    // a palisade along the front
    g.fillStyle = '#4a3320'
    for (let i = 0; i < 7; i++) polygon(g, [[-52 + i * 16, 36], [-42 + i * 16, 36], [-47 + i * 16, 14]])
  }
  const trains: [TalentId, string][] = [
    ['giants', '#d9b48c'], ['archers', '#6fbf5b'], ['outriders', '#7a5634'], ['shieldbearers', IRON], ['healers', '#8dffb6'], ['catapults', '#ff9d5c'],
  ]
  // a great shield on the wall for each kind of Unit it has unlocked
  trains
    .filter(([id]) => has(id))
    .forEach(([, fill], i) => {
      const x = -34 + i * 26
      g.fillStyle = fill
      polygon(g, [[x - 9, -14], [x + 9, -14], [x + 9, 0], [x, 12], [x - 9, 0]])
    })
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

function belt(g: G, { color }: Look, has: Has, time: number, { dir }: BuildingPicture): void {
  const fast = has('fastWorks')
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
  g.strokeStyle = fast ? '#ff9d3c' : color
  g.lineWidth = fast ? 4.5 : 3
  const moved = ((time * TUNING.factory.beltTilesPerSecond * (fast ? TUNING.factory.fastWorks : 1)) % 1) * 20
  const gap = fast ? 10 : 20
  for (let at = -30; at < 30; at += gap) {
    const q = at + (moved % gap)
    g.beginPath()
    g.moveTo(q - 5, -8)
    g.lineTo(q + 3, 0)
    g.lineTo(q - 5, 8)
    g.stroke()
  }
  g.restore()
}

function quarry(g: G, { color }: Look, _has: Has, time: number, { busy }: BuildingPicture): void {
  block(g, 0, 0, 30, 28, 6, '#77736a')
  for (const x of [-22, 22]) stroke(g, [[x, 6], [x, -44]], 4, '#5b4630')
  g.fillStyle = color
  g.fillRect(-26, -50, 52, 7)
  const drop = busy ? Math.abs(Math.sin(time * 3)) * 14 : 4
  stroke(g, [[0, -46], [0, -28 + drop]], 7, '#4a4f5a')
}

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

function masonry(g: G, { color }: Look, _has: Has, time: number, { busy }: BuildingPicture): void {
  block(g, 0, 0, 30, 28, 20, '#c2bfb6')
  g.fillStyle = '#dfe3ea'
  for (let i = 0; i < 3; i++) g.fillRect(-24 + i * 17, 4, 14, 9)
  block(g, 0, -20, 22, 14, 6, color)
  block(g, 14, -28, 5, 5, 20, '#8a4a3a')
  smoke(g, busy, time, 14, -54)
}

function sawmill(g: G, { color }: Look, _has: Has, time: number, { busy }: BuildingPicture): void {
  block(g, 0, 0, 30, 28, 18, WOOD)
  block(g, 0, -18, 27, 14, 6, color)
  g.save()
  g.translate(8, -28)
  if (busy) g.rotate(time * 9)
  g.fillStyle = IRON
  g.beginPath()
  for (let i = 0; i < 16; i++) g.lineTo(Math.cos((i / 8) * Math.PI) * (i % 2 ? 11 : 14), Math.sin((i / 8) * Math.PI) * (i % 2 ? 11 : 14))
  g.fill()
  g.restore()
}

function storage(g: G, { color }: Look): void {
  block(g, 0, 0, 31, 29, 24, WOOD)
  g.fillStyle = color
  g.fillRect(-31, -3, 62, 5)
  block(g, -12, -26, 9, 8, 9, '#dfe3ea')
  block(g, 12, -24, 10, 7, 7, '#e9b872')
}

function splitter(g: G, { color }: Look): void {
  block(g, 0, 0, 16, 16, 8, color)
  for (let i = 0; i < 3; i++) {
    const angle = -0.9 + i * 0.9
    stroke(g, [[-8, -8], [-8 + Math.cos(angle) * 16, -8 + Math.sin(angle) * 11]], 2.5, '#fff')
  }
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

function archerTower(g: G, { color, dark }: Look, has: Has): void {
  const strong = has('strongWalls')
  drum(g, 0, 0, 25, 48, strong ? '#7f8796' : '#8a6a44')
  for (const x of [-16, 0, 16]) stroke(g, [[x, 10], [x, -40]], 2, 'rgba(0,0,0,.25)')
  drum(g, 0, -48, 30, 9, color, dark)
  if (strong) for (let i = 0; i < 6; i++) block(g, -26 + i * 10.5, -56, 3.5, 4, 10, IRON)
  g.strokeStyle = '#5b4630'
  g.lineWidth = 3.5
  g.beginPath()
  g.arc(-4, -68, 15, -1.1, 1.1)
  g.stroke()
  stroke(g, [[3, -81], [-8, -68], [3, -55]], 1, '#fff')
  dot(g, -12, -66, 7, dark)
  if (!has('frostTowers')) return
  g.fillStyle = '#aeeaff'
  for (const x of [-26, 26]) polygon(g, [[x - 6, -56], [x, -86], [x + 6, -56], [x, -50]])
}

function steelworks(g: G, { color }: Look, _has: Has, time: number, { busy }: BuildingPicture): void {
  block(g, 0, 0, 30, 28, 18, '#6e7685')
  block(g, 0, -18, 26, 18, 8, color)
  drum(g, 14, -28, 6, 26, '#4a4f5a')
  drum(g, -14, -30, 4, 18, '#4a4f5a')
  for (const x of [-24, 24]) stroke(g, [[x, 16], [x, -16]], 3, IRON)
  g.fillStyle = busy ? '#ff9d5c' : '#3a3f4a'
  g.fillRect(-18, 2, 16, 10)
  smoke(g, busy, time, 14, -62)
}

/** Scorched ground and broken pieces, always the same for the same Wreckage. */
export function drawWreck(g: G, kind: BuildingKind, color: string, x: number, base: number, tile: number, seed: number): void {
  const { size } = buildingOf(kind)
  const half = (size * tile) / 2 - 2
  g.fillStyle = 'rgba(24,20,18,.62)'
  g.fillRect(x - half, base - half * SLANT, half * 2, half * 2 * SLANT)
  let state = seed
  const next = (): number => ((state = (Math.imul(state, 1103515245) + 12345) | 0) >>> 8 & 1023) / 1023
  const pieces = size === 1 ? 3 : size * 5
  for (let i = 0; i < pieces; i++) {
    g.fillStyle = ['#5a5248', '#3f3a34', '#6e6354', color][i % 4]!
    const wide = 4 + next() * (size === 1 ? 5 : 11)
    g.fillRect(x - half + next() * (half * 2 - wide), base + (next() * 2 - 1) * (half - 6) * SLANT - 3, wide, 3 + next() * 6)
  }
}

function forge(g: G, { color }: Look, _has: Has, time: number): void {
  block(g, 0, 0, 30, 28, 18, '#6d6a72')
  roof(g, 0, -18, 32, 27, 12, color)
  block(g, 18, -22, 6, 6, 26, '#4a4750')
  smoke(g, true, time, 18, -56)
  g.fillStyle = '#ff8a3c'
  g.fillRect(-20, 2, 15, 12)
  g.fillStyle = GOLD
  g.fillRect(-17, 7, 9, 7)
  block(g, 8, 16, 7, 4, 6, IRON)
}

function headframe(g: G, color: string, fill: string, time: number, busy: boolean): void {
  block(g, 0, 0, 30, 28, 6, '#5d5148')
  for (const x of [-20, 20]) stroke(g, [[x, 10], [0, -52]], 4.5, '#5b4630')
  g.save()
  g.translate(0, -50)
  if (busy) g.rotate(time * 4)
  g.strokeStyle = color
  g.lineWidth = 4
  g.beginPath()
  g.arc(0, 0, 9, 0, Math.PI * 2)
  g.stroke()
  stroke(g, [[-9, 0], [9, 0]], 2, color)
  g.restore()
  for (const [x, y] of [[-18, 12], [-9, 15], [0, 13]] as const) dot(g, x, y, 5.5, fill)
}

function ironMine(g: G, { color }: Look, _has: Has, time: number, { busy }: BuildingPicture): void {
  headframe(g, color, '#d8744a', time, busy)
}

function coalPit(g: G, { color }: Look, _has: Has, time: number, { busy }: BuildingPicture): void {
  block(g, 0, 0, 30, 28, 5, '#3c3e44')
  g.fillStyle = '#14161b'
  g.fillRect(-17, -12, 26, 17)
  // a crane over the pit
  stroke(g, [[20, 10], [20, -44], [-10, -38]], 5, color)
  const y = -14 + (busy ? Math.sin(time * 2.5) * 9 : 4)
  stroke(g, [[-8, -38], [-8, y]], 1.5, IRON)
  dot(g, -8, y, 6, '#2a2d35')
  for (const x of [8, 16, 24]) dot(g, x, 14, 5, '#1d2027')
}

function smelter(g: G, { color }: Look, _has: Has, time: number, { busy }: BuildingPicture): void {
  block(g, 0, 0, 30, 28, 12, '#7a5a4c')
  drum(g, 0, -12, 19, 30, '#8f6a58')
  drum(g, 0, -42, 13, 10, color)
  g.fillStyle = busy ? '#ffb347' : '#3a2a24'
  g.beginPath()
  g.arc(0, -8, 9, Math.PI, 0)
  g.fill()
  smoke(g, busy, time, 0, -56)
}

function cog(g: G, x: number, y: number, radius: number, turn: number, color: string): void {
  g.save()
  g.translate(x, y)
  g.rotate(turn)
  g.fillStyle = color
  g.beginPath()
  for (let i = 0; i < 20; i++) g.lineTo(Math.cos((i / 10) * Math.PI) * radius * (i % 2 ? 1 : 0.74), Math.sin((i / 10) * Math.PI) * radius * (i % 2 ? 1 : 0.74))
  g.fill()
  dot(g, 0, 0, radius * 0.28, '#2c3038')
  g.restore()
}

function gearworks(g: G, { color }: Look, _has: Has, time: number, { busy }: BuildingPicture): void {
  block(g, 0, 0, 30, 28, 20, '#6e6a5c')
  block(g, 0, -20, 26, 16, 6, color)
  const turn = busy ? time * 2 : 0
  cog(g, -9, -34, 14, turn, '#c9a24a')
  cog(g, 12, -30, 10, -turn * 1.4 + 0.3, '#e0be6a')
}

function shellworks(g: G, { color }: Look, _has: Has, time: number, { busy }: BuildingPicture): void {
  block(g, 0, 0, 30, 28, 18, '#5c5f52')
  block(g, -6, -18, 20, 16, 8, color)
  drum(g, 20, -18, 5, 26, '#3f444e')
  for (const [x, y] of [[-20, 12], [-9, 12], [2, 12], [-14, 3], [-3, 3]] as const) dot(g, x, y, 6, '#343840')
  smoke(g, busy, time, 20, -48)
}

function weaponsmith(g: G, { color }: Look, _has: Has, time: number, { busy }: BuildingPicture): void {
  block(g, 0, 0, 48, 44, 24, '#8a6f5a')
  roof(g, 0, -24, 52, 44, 22, color)
  block(g, 34, -30, 7, 7, 26, '#4a4750')
  smoke(g, busy, time, 34, -62)
  // crossed blades over the door
  stroke(g, [[-26, 18], [2, -16]], 5, IRON)
  stroke(g, [[2, 18], [-26, -16]], 5, IRON)
  g.fillStyle = busy ? '#ff8a3c' : '#3a2a24'
  g.fillRect(18, 4, 18, 18)
}

function armorer(g: G, { color, dark }: Look, _has: Has, time: number, { busy }: BuildingPicture): void {
  block(g, 0, 0, 48, 44, 30, '#5f6b80')
  for (const x of [-38, 38]) drum(g, x, 18, 9, 44, '#7d8aa2')
  block(g, 0, -30, 34, 26, 9, color)
  drum(g, 16, -40, 6, 20, '#3f444e')
  smoke(g, busy, time, 16, -64)
  g.fillStyle = '#6f8fd0'
  polygon(g, [[-15, -16], [15, -16], [13, 8], [0, 20], [-13, 8]])
  g.strokeStyle = IRON
  g.lineWidth = 3
  g.stroke()
  dot(g, 0, -2, 4, dark)
}

function siegeWorks(g: G, { color }: Look, _has: Has, time: number, { busy }: BuildingPicture): void {
  block(g, 0, 0, 50, 46, 8, '#7a6248')
  for (const x of [-44, 44]) for (const y of [-20, 26]) stroke(g, [[x, y], [x, y - 46]], 5, '#5b4630')
  roof(g, 0, -44, 52, 24, 14, color)
  // one half built in the yard
  for (const x of [-20, 18]) cog(g, x, 16, 11, busy ? time : 0, '#8a6a44')
  stroke(g, [[-24, 4], [22, 4]], 7, '#a8764a')
  stroke(g, [[14, 0], [-18, -30]], 5, '#5b4630')
}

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

const PAINTERS: Record<BuildingKind, Painter> = {
  core, tower, goldMine, barracks, house, wall, belt, quarry, lumberCamp, masonry, sawmill, storage, splitter, underpass, fletcher, archerTower, steelworks, forge,
  ironMine, coalPit, smelter, gearworks, shellworks, weaponsmith, armorer, siegeWorks, cannonTower,
}

/** What shows on every kind: talents that cover all buildings, and the Team's level. */
function trimmings(g: G, picture: BuildingPicture, half: number, has: Has, time: number): void {
  const { kind, look, tier } = picture
  const { flat, size, makes } = buildingOf(kind)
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
  if (makes && has('fastWorks')) {
    // a great flywheel on the side
    g.save()
    g.translate(half - 8, -12)
    g.rotate(time * (picture.busy ? 8 : 0.5))
    g.strokeStyle = '#ff9d3c'
    g.lineWidth = 4
    g.beginPath()
    g.arc(0, 0, 12, 0, Math.PI * 2)
    g.stroke()
    stroke(g, [[-12, 0], [12, 0]], 3, '#ff9d3c')
    stroke(g, [[0, -12], [0, 12]], 3, '#ff9d3c')
    g.restore()
  }
  if (has('forwardBase') && kind !== 'barracks') for (const x of [-half + 8, half - 8]) flag(g, x, -front + 2, 34, shade(look.color, 1.3), 12)
  if (has('masterBuilder')) {
    for (const x of [-half + 6, half - 6]) {
      g.fillStyle = GOLD
      polygon(g, [[x - 6, -front - 8], [x, -front - 26], [x + 6, -front - 8]])
    }
  }
}

export function drawBuilding(g: G, picture: BuildingPicture, x: number, base: number, tile: number, time: number): void {
  const { kind, marks, look } = picture
  const { size, flat } = buildingOf(kind)
  const half = (size * tile) / 2
  const has: Has = (id) => hasMark(kind, marks, id)
  g.save()
  g.translate(x, base)
  if (!flat) {
    g.fillStyle = '#8a8274'
    g.fillRect(-half, -half * SLANT, half * 2, half * 2 * SLANT)
  }
  PAINTERS[kind](g, look, has, time, picture)
  trimmings(g, picture, half, has, time)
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
