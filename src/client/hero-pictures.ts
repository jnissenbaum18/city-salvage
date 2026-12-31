// The Captain, drawn from pictures of a 3D model taken in Blender: docs/character-models.md. For each of eight directions
// there are six standing, ten walking and seven swinging the sword. Talents, Level and Gear don't show yet.

import type { EntityId, Point } from '../sim/basics.ts'
import type { Seen, View } from '../sim/view.ts'
import type { Look } from './look.ts'
import { CAPTAIN } from './pictures/captain-layout.ts'
import { isSimple, restyle, stamp, type Box, type G } from './stamps.ts'

const DIRECTIONS = 8
const STAND = { first: 0, count: 6, ms: 260 }
const WALK = { first: 6, count: 10 }
const SWING = 16
const MOMENTS = 23
/** Map pixels walked in two steps. */
const STRIDE = 60
/** How long each picture of the swing shows. Damage lands as it starts, so the sword is up at once and comes down fast. */
const SWING_MS = [30, 45, 45, 75, 110, 110, 100] as const
/** Pictures were taken at two pixels for each of the map's. */
const DETAIL = 2
const BOX: Box = { left: 80, up: 110, right: 80, down: 50 }
/** A shot starts where its Champion stood when the View was made. */
const NEAR = 30
/** Facing the lower right, for the Lobby and the panels. */
const PORTRAIT = 1

type Pose = { at: Point; walked: number; movedAt: number; row: number; swungAt: number }

// made as they load: the scenarios read this file without a browser
let figure: HTMLImageElement
let team: HTMLImageElement
let ready = false

/** Nothing waits for them: until they're here, the Captain looks as before. */
export async function loadHeroPictures(): Promise<void> {
  figure = new Image()
  team = new Image()
  figure.src = '/captain-figure.webp'
  team.src = '/captain-team.webp'
  try {
    await Promise.all([figure.decode(), team.decode()])
    ready = true
    restyle()
  } catch {
    console.warn('No pictures of the Captain')
  }
}

/** Simple graphics keep the shapes from before. */
export const hasPictures = (kind: string): boolean => ready && !isSimple() && kind === 'champion'

function paint(g: G, row: number, moment: number, color: string): void {
  const [x, y, width, height, left, up] = CAPTAIN[row * MOMENTS + moment]!
  const dyed = document.createElement('canvas')
  dyed.width = width
  dyed.height = height
  const to = dyed.getContext('2d')!
  // the figure's own light and shade, in the Player's color, and only on the cloth
  to.drawImage(figure, x, y, width, height, 0, 0, width, height)
  to.globalCompositeOperation = 'multiply'
  to.fillStyle = color
  to.fillRect(0, 0, width, height)
  to.globalCompositeOperation = 'destination-in'
  to.drawImage(team, x, y, width, height, 0, 0, width, height)
  g.imageSmoothingQuality = 'high'
  const place = [left / DETAIL - BOX.left, up / DETAIL - BOX.up, width / DETAIL, height / DETAIL] as const
  g.drawImage(figure, x, y, width, height, ...place)
  g.drawImage(dyed, ...place)
}

// no dark edge from the stamp: the pictures have theirs, but none round the sword's sweep
const show = (g: G, row: number, moment: number, look: Look, x: number, y: number): void =>
  stamp(g, `picture ${look.color} ${row} ${moment}`, BOX, 0, (to) => paint(to, row, moment, look.color), x, y)

export const drawPortrait = (g: G, look: Look, x: number, y: number): void => show(g, PORTRAIT, STAND.first, look, x, y)

export function createHeroPictures() {
  const poses = new Map<EntityId, Pose>()

  return {
    /** Whoever a shot came from swings. */
    notice(view: View | null, now: number): void {
      for (const event of view?.events ?? []) {
        if (event.type !== 'shot' || event.by !== 'champion' || !event.from) continue
        const { from, team: side } = event
        const by = view!.entities.find((it) => it.kind === 'champion' && it.team === side && Math.hypot(it.x - from.x, it.y - from.y) < NEAR)
        const pose = by && poses.get(by.id)
        if (pose) pose.swungAt = now
      }
      for (const id of poses.keys()) if (!view?.entities.some((it) => it.id === id)) poses.delete(id)
    },
    draw(g: G, entity: Seen, at: Point, look: Look, slant: number, now: number): void {
      const eighth = (Math.PI * 2) / DIRECTIONS
      const pose = poses.get(entity.id) ?? { at, walked: 0, movedAt: -1e9, row: -1, swungAt: -1e9 }
      poses.set(entity.id, pose)
      const step = Math.hypot(at.x - pose.at.x, at.y - pose.at.y)
      if (step > 0.05) {
        pose.walked += step
        pose.movedAt = now
      }
      pose.at = { ...at }
      // it turns only once it's well past halfway to the next direction, or it would flicker between two
      const turned = entity.facing - pose.row * eighth
      const off = Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned)))
      if (pose.row < 0 || off > eighth * 0.6) pose.row = (Math.round(entity.facing / eighth) + DIRECTIONS) % DIRECTIONS

      let moment = STAND.first + (Math.floor(now / STAND.ms) % STAND.count)
      if (now - pose.movedAt < 120) moment = WALK.first + (Math.floor((pose.walked / STRIDE) * WALK.count) % WALK.count)
      let since = now - pose.swungAt
      const swing = SWING_MS.findIndex((ms) => (since -= ms) < 0)
      if (swing >= 0) moment = SWING + swing
      show(g, pose.row, moment, look, at.x, at.y * slant)
    },
  }
}

export type HeroPictures = ReturnType<typeof createHeroPictures>
