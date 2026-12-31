// Pictures painted once and used again. A frame is hundreds of things, and nearly all look just as they did in the last one.

export type G = CanvasRenderingContext2D

/** How far a picture reaches from the point it's placed by. */
export type Box = { left: number; up: number; right: number; down: number }
type Stamp = { canvas: HTMLCanvasElement; box: Box; used: number }

/** Canvas pixels for each map pixel. A picture is made for about the size it's seen at: any bigger is only slower. */
const DETAILS = [0.5, 1, 1.5, 2.2] as const
/** Past this many pixels, what hasn't been used for a while is let go. Four bytes each. */
const MOST_PIXELS = 14_000_000
const KEEP_FRAMES = 240

const stamps = new Map<string, Stamp>()
let pixels = 0
let frame = 0
let detail = 1
let simple = false
const restyled: (() => void)[] = []

/** Simple graphics: flat colors, with no shading, shadows or dark edges. Shapes ask this as they're painted. */
export const isSimple = (): boolean => simple

export function useSimple(on: boolean): void {
  if (on === simple) return
  simple = on
  restyle()
}

/** Has everything painted again, once something it's painted from has changed. */
export function restyle(): void {
  for (const tell of restyled) tell()
}

/** For pictures that aren't painted again every frame. */
export const onRestyle = (tell: () => void): void => { restyled.push(tell) }

/** Before each frame. */
export function beginFrame(zoom: number): void {
  frame++
  detail = DETAILS.find((it) => zoom <= it + 0.05) ?? DETAILS[DETAILS.length - 1]!
  if (pixels < MOST_PIXELS) return
  for (const [key, { canvas, used }] of stamps) {
    if (frame - used < KEEP_FRAMES) continue
    stamps.delete(key)
    pixels -= canvas.width * canvas.height
  }
}

/** For a picture that isn't part of a frame, such as one in the Lobby. */
export function inDetail(of: number, paint: () => void): void {
  const before = detail
  detail = of
  paint()
  detail = before
}

const INK = '#1b1d28'

/** A dark edge all round what's been painted, so that it stands out from any ground and from a crowd. */
function inked(from: HTMLCanvasElement, width: number): HTMLCanvasElement {
  const made = document.createElement('canvas')
  made.width = from.width
  made.height = from.height
  const g = made.getContext('2d')!
  for (let i = 0; i < 12; i++) g.drawImage(from, Math.cos((i / 6) * Math.PI) * width, Math.sin((i / 6) * Math.PI) * width)
  g.globalCompositeOperation = 'source-in'
  g.fillStyle = INK
  g.fillRect(0, 0, made.width, made.height)
  g.globalCompositeOperation = 'source-over'
  g.drawImage(from, 0, 0)
  return made
}

/** Draws it at a place, painting it first if it hasn't been. `key` has to say everything that changes how it looks. */
export function stamp(g: G, key: string, box: Box, ink: number, paint: (g: G) => void, x: number, y: number): void {
  const name = `${simple ? 'simple' : 'shaded'} ${detail} ${key}`
  let made = stamps.get(name)
  if (!made) {
    let canvas = document.createElement('canvas')
    canvas.width = Math.ceil((box.left + box.right) * detail)
    canvas.height = Math.ceil((box.up + box.down) * detail)
    const to = canvas.getContext('2d')!
    to.scale(detail, detail)
    to.translate(box.left, box.up)
    paint(to)
    if (ink && !simple) canvas = inked(canvas, ink * detail)
    made = { canvas, box, used: frame }
    stamps.set(name, made)
    pixels += canvas.width * canvas.height
  }
  made.used = frame
  g.drawImage(made.canvas, x - made.box.left, y - made.box.up, made.canvas.width / detail, made.canvas.height / detail)
}

const around = (radius: number): Box => ({ left: radius, up: radius, right: radius, down: radius })

/** The same, turned: for wheels. */
export function turned(g: G, key: string, radius: number, ink: number, paint: (g: G) => void, x: number, y: number, angle: number): void {
  g.save()
  g.translate(x, y)
  g.rotate(angle)
  stamp(g, key, around(radius), ink, paint, 0, 0)
  g.restore()
}
