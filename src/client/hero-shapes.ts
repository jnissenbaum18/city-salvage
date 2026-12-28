// The heroes who came after the Captain, and a Tinker's turrets. Each has an outline of its own, so that it's known at a glance,
// and every one of its talents adds something to it (Peter's rule).

import type { Painter } from './body-shapes.ts'
import { block, dot, drum, polygon, stroke, type G } from './paint.ts'

const SKIN = '#f0c9a0'
const IRON = '#d5dae3'
const GOLD = '#ffd23f'
const WOOD = '#5b4630'

/** Part of a ring lying on the ground, for what reaches round its Champion. */
function halo(g: G, y: number, wide: number, color: string, width = 3): void {
  g.strokeStyle = color
  g.lineWidth = width
  g.beginPath()
  g.ellipse(0, y, wide, wide * 0.34, 0, 0, Math.PI * 2)
  g.stroke()
}

export const bulwark: Painter = (g, { color, dark }, has, grade) => {
  if (has('bastion')) halo(g, 2, 25, '#9fd0ff', 4)
  if (has('avalanche')) for (const [x, y] of [[-24, 4], [22, 6], [-15, 9], [14, 10]] as const) block(g, x, y, 5, 4, 8, '#8d8f96')
  // a wall of a man
  drum(g, 0, 0, has('thickPlate') ? 18 : 15, 25, color, dark)
  if (has('thickPlate')) block(g, 0, -6, 15, 4, 13, IRON)
  for (const side of [-1, 1]) {
    dot(g, side * 16, -24, 8, dark)
    if (has('spikes')) {
      g.fillStyle = IRON
      for (const [x, y] of [[13, -30], [19, -29], [23, -23]] as const) polygon(g, [[side * (x - 3), y], [side * (x + 3), y + 2], [side * (x + 5), y - 12]])
    }
    if (grade >= 1) dot(g, side * 16, -26, 4 + grade, grade >= 3 ? GOLD : IRON)
  }
  // a bucket of a helmet
  block(g, 0, -27, 8, 6, 14, IRON)
  g.fillStyle = '#23262e'
  g.fillRect(-6, -33, 12, 3)
  if (has('challenge')) for (const side of [-1, 1]) stroke(g, [[side * 7, -40], [side * 15, -44], [side * 17, -54]], 4, '#f2e6c8')
  if (has('unbroken')) {
    g.fillStyle = '#e8362b'
    polygon(g, [[-3, -42], [3, -42], [10, -58], [0, -53], [-9, -59]])
  }
  if (has('siegebreaker')) {
    stroke(g, [[17, 2], [24, -42]], 5, WOOD)
    block(g, 24, -38, 9, 6, 12, '#4a4f5a')
  } else {
    stroke(g, [[17, 0], [22, -30]], 4, WOOD)
    dot(g, 22, -33, has('heavyMace') ? 9 : 5.5, IRON)
    if (has('heavyMace')) for (const [x, y] of [[22, -44], [32, -33], [14, -40], [30, -42]] as const) dot(g, x, y, 2.5, IRON)
  }
  // and a door of a shield
  g.fillStyle = color
  g.beginPath()
  g.roundRect(-29, -30, 17, 31, 4)
  g.fill()
  g.strokeStyle = has('sharedPlate') ? GOLD : IRON
  g.lineWidth = has('sharedPlate') ? 4.5 : 2.5
  g.stroke()
  if (has('hurlShield')) dot(g, -20.5, -15, 5.5, '#7fe3ff')
  if (has('longCharge')) {
    g.fillStyle = IRON
    polygon(g, [[-29, -20], [-29, -9], [-40, -14.5]])
  }
}

export const longshot: Painter = (g, { color, dark }, has, grade) => {
  // a long coat and a wide hat
  g.fillStyle = dark
  polygon(g, [[-8, -24], [8, -24], [13, 4], [-13, 4]])
  g.fillStyle = color
  polygon(g, [[-6, -24], [6, -24], [5, 2], [-5, 2]])
  if (has('vault')) for (const side of [-1, 1]) stroke(g, [[side * 9, 4], [side * 14, -3], [side * 9, -8], [side * 14, -13]], 3, '#7fe3ff')
  if (has('quickstep')) for (const y of [-2, -8, -14]) stroke(g, [[-28, y], [-15, y]], 2.5, '#ffe27a')
  if (grade >= 1) stroke(g, [[-7, -22], [7, -6]], 3 + grade * 0.6, grade >= 3 ? GOLD : IRON)
  if (has('bigGame')) {
    g.fillStyle = '#f2e6c8'
    for (let i = -2; i <= 2; i++) polygon(g, [[i * 4 - 2, -21], [i * 4 + 2, -21], [i * 4, -13]])
  }
  if (has('headhunter')) for (const y of [-2, 4]) {
    dot(g, -10, y - 4, 4, '#f4f1e4')
    dot(g, -11, y - 4, 1.2, '#23262e')
  }
  dot(g, 0, -29, 6.5, SKIN)
  g.fillStyle = dark
  g.beginPath()
  g.ellipse(0, -33, 15, 4.5, 0, 0, Math.PI * 2)
  g.fill()
  block(g, 0, -34, 7, 4, 8 + grade, color)
  if (has('spotter')) {
    dot(g, 7, -30, 4.5, '#7fe3ff')
    stroke(g, [[9, -30], [17, -31]], 4, GOLD)
  }
  // the gun
  const long = has('longBarrel') ? 54 : 38
  stroke(g, [[10, 2], [15, -8]], 7, WOOD)
  stroke(g, [[14, -6], [14 + long * 0.3, -6 - long]], has('heavyRounds') ? 6.5 : 3.5, has('deadeye') ? '#ffcf6e' : '#3a3f4a')
  if (has('deadeye')) dot(g, 14 + long * 0.3, -6 - long, 6, '#fff1b8')
  if (has('quickReload')) block(g, 18, -13, 5, 3, 8, GOLD)
  if (has('wideSnare')) for (const side of [0, 1]) {
    g.strokeStyle = IRON
    g.lineWidth = 2.5
    g.beginPath()
    g.arc(-15 - side * 5, -9 + side * 6, 6, 0, Math.PI * 2)
    g.stroke()
  }
  if (has('barrage')) for (let i = 0; i < 4; i++) stroke(g, [[-15 + i * 3, -18], [-19 + i * 3, -42]], 2.5, i % 2 ? '#ff9d5c' : '#f4f1e4')
}

export const mender: Painter = (g, { color, dark }, has, grade) => {
  if (has('fieldMedic')) halo(g, 2, 22, '#8dffb6')
  if (has('deepMire')) for (const [x, y] of [[-17, 5], [15, 7], [2, 10]] as const) dot(g, x, y, 5, '#6b4a2c')
  // a wide robe
  g.fillStyle = '#f1ecdf'
  polygon(g, [[-7, -24], [7, -24], [17, 4], [-17, 4]])
  g.fillStyle = color
  polygon(g, [[-4, -24], [4, -24], [7, 4], [-7, 4]])
  if (grade >= 1) {
    g.fillStyle = grade >= 3 ? GOLD : dark
    g.fillRect(-16, 0, 32, 2 + grade)
  }
  if (has('quicken')) for (const side of [-1, 1]) {
    g.fillStyle = '#ffe27a'
    polygon(g, [[side * 8, -22], [side * 25, -33], [side * 20, -22], [side * 24, -17]])
  }
  dot(g, 0, -29, 7, SKIN)
  g.fillStyle = '#f1ecdf'
  g.beginPath()
  g.arc(0, -30, 9, Math.PI * 0.95, Math.PI * 2.05)
  g.fill()
  g.fillStyle = '#5cc98a'
  g.fillRect(-1.5, -39, 3, 8)
  g.fillRect(-4, -36.5, 8, 3)
  if (has('swiftRecovery')) {
    // an hourglass at the belt
    g.fillStyle = GOLD
    polygon(g, [[-15, -14], [-5, -14], [-10, -7]])
    polygon(g, [[-10, -7], [-15, 0], [-5, 0]])
  }
  if (has('selfless')) {
    g.fillStyle = '#ff6f8f'
    dot(g, -3.5, -15, 4.5, '#ff6f8f')
    dot(g, 3.5, -15, 4.5, '#ff6f8f')
    polygon(g, [[-8, -14], [8, -14], [0, -5]])
  }
  // the staff
  stroke(g, [[15, 3], [15, -42]], 3, has('thornStaff') ? '#4a3320' : '#8a6a44')
  if (has('thornStaff')) for (const y of [-8, -18, -28, -36]) stroke(g, [[15, y], [15 + (y % 4 ? 9 : -8), y - 6]], 3, '#b8364f')
  dot(g, 15, -45, has('gentleHands') ? 9 : 5.5, '#8dffb6')
  if (has('gentleHands')) dot(g, 15, -45, 4, '#fff')
  if (has('echo')) for (const side of [-1, 1]) dot(g, 15 + side * 12, -41, 4, '#8dffb6')
  if (has('lifeline')) {
    g.strokeStyle = '#ff9dbb'
    g.lineWidth = 3
    g.beginPath()
    g.arc(0, -14, 20, Math.PI * 0.75, Math.PI * 1.35)
    g.stroke()
  }
  if (has('sanctuary')) halo(g, -48, 15, '#bfffd6', 3)
  if (has('secondDawn')) for (let i = 0; i < 7; i++) {
    const angle = Math.PI + (i / 6) * Math.PI
    stroke(g, [[Math.cos(angle) * 14, -34 + Math.sin(angle) * 14], [Math.cos(angle) * 23, -34 + Math.sin(angle) * 23]], 3, GOLD)
  }
}

export const tinker: Painter = (g, { color, dark }, has, grade) => {
  // a pack bigger than who carries it
  block(g, -1, -7, has('extraParts') ? 19 : 14, 6, has('extraParts') ? 26 : 19, '#7a6248')
  if (has('extraParts')) for (const side of [-1, 1]) dot(g, side * 14, -32, 5.5, '#c9a24a')
  if (has('magneticStorm')) for (const side of [-1, 1]) stroke(g, [[side * 9, -30], [side * 15, -40], [side * 8, -45], [side * 14, -57]], 3, '#9f8cff')
  if (has('mortar')) {
    stroke(g, [[-10, -22], [-19, -50]], 10, '#3f444e')
    dot(g, -19, -51, 6.5, '#1d2027')
  }
  drum(g, 0, 0, 11, 17, color, dark)
  block(g, 0, -1, 8, 5, 10, '#a8764a')
  if (grade >= 1) for (let i = 0; i <= grade; i++) dot(g, -6 + i * 4, -8, 1.8, GOLD)
  if (has('foreman')) {
    g.fillStyle = '#ffb52e'
    polygon(g, [[-11, -17], [-4, -17], [6, 1], [-1, 1]])
  }
  dot(g, 0, -24, 8, SKIN)
  // goggles
  for (const side of [-1, 1]) {
    dot(g, side * 4, -26, 4.2, '#4a3320')
    dot(g, side * 4, -26, 2.6, has('overclock') ? '#ff9d3c' : '#7fe3ff')
  }
  g.fillStyle = dark
  g.beginPath()
  g.arc(0, -28, 8.5, Math.PI, 0)
  g.fill()
  if (has('overclock')) stroke(g, [[0, -36], [-4, -43], [4, -46], [0, -54]], 3, '#ff9d3c')
  // a wrench, or what it became
  const big = has('fieldEngineer')
  stroke(g, [[13, 0], [17, big ? -36 : -22]], big ? 6 : 4, IRON)
  g.strokeStyle = IRON
  g.lineWidth = big ? 6 : 4
  g.beginPath()
  g.arc(17.5, big ? -42 : -26, big ? 8 : 5, Math.PI * 0.7, Math.PI * 2.3)
  g.stroke()
  if (has('shockMine')) for (const x of [-13, -5]) {
    dot(g, x, 3, 4.5, '#343840')
    dot(g, x, 1.5, 1.8, '#ff5a4a')
  }
  if (has('widePulse')) halo(g, 2, 23, '#7fe3ff')
  if (has('rapidTurrets')) for (let i = 0; i < 4; i++) stroke(g, [[-10 + i * 5, -13], [-8 + i * 5, -18]], 3, GOLD)
  if (has('toughCasing')) for (const side of [-1, 1]) dot(g, side * 12, -16, 6, IRON)
  if (has('failSafe')) {
    stroke(g, [[-17, -6], [-17, -17]], 7, '#d9534a')
    stroke(g, [[-17, -19], [-14, -25]], 2, GOLD)
  }
}

export const turret: Painter = (g, { color, dark }, has) => {
  for (const x of [-10, 0, 10]) stroke(g, [[0, -8], [x, x ? 2 : 6]], 3, '#4a4f5a')
  drum(g, 0, -7, has('toughCasing') ? 11 : 8, 9, color, dark)
  if (has('toughCasing')) block(g, 0, -6, 9, 3, 5, IRON)
  dot(g, 0, -18, 6, '#5a616e')
  if (has('rapidTurrets')) for (const side of [-1, 1]) stroke(g, [[side * 5, -17], [side * 5, -28]], 3, GOLD)
  if (has('failSafe')) dot(g, 0, -23, 3, '#ff5a4a')
}

export const mortar: Painter = (g, { color, dark }, has) => {
  block(g, 0, 0, 17, 14, 8, '#5a616e')
  if (has('toughCasing')) for (const side of [-1, 1]) block(g, side * 14, 2, 4, 8, 16, IRON)
  drum(g, 0, -8, 12, 9, color, dark)
  stroke(g, [[-2, -16], [9, -40]], 14, '#3f444e')
  dot(g, 9.5, -41, 7, '#1d2027')
  if (has('rapidTurrets')) stroke(g, [[-12, -14], [-6, -26]], 5, GOLD)
  if (has('failSafe')) dot(g, -11, -16, 4, '#ff5a4a')
}
