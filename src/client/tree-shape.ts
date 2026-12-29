// Where everything on the talent tree is, and the outline of its wood. It grows with the number of Steps, first at the bottom.

export type Point = { x: number; y: number }
/** One Step: its place on the trunk, and for each Talent, where its bough leaves the trunk and ends. A lone Talent sits on the trunk itself. */
export type Fork = { at: Point; boughs: { from: Point; end: Point }[] }

export const TREE_WIDTH = 560
const MIDDLE = TREE_WIDTH / 2
const STEP = 76
const TOP = 40
const GROUND = 118

export const treeHeight = (steps: number): number => TOP + Math.max(0, steps - 1) * STEP + GROUND

/** The trunk isn't quite straight. */
const lean = (y: number): number => MIDDLE + 6 * Math.sin(y / 70)

/** `options` is how many Talents each Step offers. */
export function forksOf(options: readonly number[]): Fork[] {
  const height = treeHeight(options.length)
  return options.map((count, step) => {
    const y = height - GROUND - step * STEP
    const up = options.length > 1 ? step / (options.length - 1) : 0
    // a crown: widest a third of the way up
    const reach = 92 + 118 * Math.sin(Math.PI * (0.22 + up * 0.72))
    if (count === 1) return { at: { x: lean(y), y }, boughs: [{ from: { x: lean(y), y }, end: { x: lean(y), y } }] }
    const boughs = Array.from({ length: count }, (_, option) => {
      const side = (option / (count - 1)) * 2 - 1
      const low = option % 2 === step % 2 // one bough a little lower than the other, turn about
      const root = y + (low ? 56 : 38)
      return { from: { x: lean(root), y: root }, end: { x: MIDDLE + side * reach * (low ? 1.04 : 0.95), y: y + (low ? 7 : -7) } }
    })
    return { at: { x: lean(y + 30), y: y + 30 }, boughs }
  })
}

const round = (n: number): number => Math.round(n * 10) / 10

/** A tapering limb along some points, as an SVG path. */
function limb(points: readonly Point[], thick: number, thin: number): string {
  const left: string[] = []
  const right: string[] = []
  points.forEach((at, i) => {
    const before = points[Math.max(0, i - 1)]!
    const after = points[Math.min(points.length - 1, i + 1)]!
    const long = Math.hypot(after.x - before.x, after.y - before.y) || 1
    const half = (thick + (thin - thick) * (i / (points.length - 1))) / 2
    const across = { x: (-(after.y - before.y) / long) * half, y: ((after.x - before.x) / long) * half }
    left.push(`${round(at.x + across.x)} ${round(at.y + across.y)}`)
    right.unshift(`${round(at.x - across.x)} ${round(at.y - across.y)}`)
  })
  return `M${[...left, ...right].join('L')}Z`
}

function curve(a: Point, bend: Point, b: Point, parts = 12): Point[] {
  return Array.from({ length: parts + 1 }, (_, i) => {
    const t = i / parts
    const s = 1 - t
    return { x: s * s * a.x + 2 * s * t * bend.x + t * t * b.x, y: s * s * a.y + 2 * s * t * bend.y + t * t * b.y }
  })
}

const line = (points: readonly Point[]): string => `M${points.map(({ x, y }) => `${round(x)} ${round(y)}`).join('L')}`

const boughPoints = (from: Point, end: Point): Point[] => curve(from, { x: from.x + (end.x - from.x) * 0.5, y: from.y - (from.y - end.y) * 0.72 }, end)
export const boughOf = (from: Point, end: Point): string => limb(boughPoints(from, end), 15, 4)
export const boughLine = (from: Point, end: Point): string => line(boughPoints(from, end))

function trunkPoints(from: number, to: number): Point[] {
  const parts = Math.max(2, Math.ceil((from - to) / 12))
  return Array.from({ length: parts + 1 }, (_, i) => {
    const y = from + ((to - from) * i) / parts
    return { x: lean(y), y }
  })
}

export function trunkOf(steps: number): string {
  const height = treeHeight(steps)
  const foot = height - 26
  const roots = [-88, -46, 48, 92].map((x) => limb(curve({ x: lean(foot - 16), y: foot - 16 }, { x: lean(foot) + x * 0.35, y: foot + 8 }, { x: MIDDLE + x, y: foot + 14 + Math.abs(x) * 0.08 }), 20, 2))
  return [limb(trunkPoints(foot, TOP - 12), 38, 8), ...roots].join('')
}

/** What's lit: up the trunk from the ground to where this Step leaves it. */
export const trunkLine = (steps: number, to: Point): string => line(trunkPoints(treeHeight(steps) - 40, to.y))
