// One frame of the match. It can only draw what's in the View, the public map, and your own clicks and selection.

import { TICK, type Point } from '../sim/basics.ts'
import { ABILITIES } from '../sim/content/abilities.ts'
import { kindOf, type BodyKind, type BuildingKind } from '../sim/content/kinds.ts'
import { worldSize } from '../sim/map/shape.ts'
import type { GameMap } from '../sim/map/types.ts'
import type { Seen, View } from '../sim/view.ts'
import { toScreen, toWorld, type Camera } from './camera.ts'
import type { Mark, Mode } from './controls.ts'
import type { Effects } from './effects.ts'
import type { Fog } from './fog.ts'
import type { SelectionBox } from './input.ts'
import { bodyRole, HEIGHT, SLANT, sideLook } from './look.ts'
import type { Motion } from './motion.ts'
import type { Selection } from './selection.ts'
import { drawBody, drawBuilding } from './shapes.ts'

export type Scene = {
  map: GameMap
  view: View
  /** When that View arrived, for what flies on between updates. */
  viewAt: number
  land: HTMLCanvasElement
  fog: Fog
  camera: Camera
  motion: Motion
  effects: Effects
  selection: Selection
  mode: Mode
  mark: Mark | null
  box: SelectionBox | null
  pointer: Point | null
  now: number
}

const MARGIN = 120

export function drawMatch(g: CanvasRenderingContext2D, scene: Scene): void {
  const { map, view, land, fog, camera, motion, selection, mark, now } = scene
  const world = worldSize(map)
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = '#131a24'
  g.fillRect(0, 0, camera.width, camera.height)

  const origin = toScreen(camera, { x: 0, y: 0 })
  g.translate(origin.x, origin.y)
  g.scale(camera.zoom, camera.zoom)
  // only the part of the ground on screen: scaling all of it every frame is slow without a graphics card
  const from = toWorld(camera, { x: 0, y: 0 })
  const to = toWorld(camera, { x: camera.width, y: camera.height })
  const left = Math.max(0, from.x)
  const top = Math.max(0, from.y) * SLANT
  const wide = Math.min(world.width, to.x) - left
  const high = Math.min(world.height, to.y) * SLANT - top
  const detail = land.width / world.width
  if (wide > 0 && high > 0) g.drawImage(land, left * detail, top * detail, wide * detail, high * detail, left, top, wide, high)

  if (view.you.destination) ring(g, view.you.destination, 9, '#8dffb6')
  if (mark && now - mark.since < 450) ring(g, mark.at, 6 + (1 - (now - mark.since) / 450) * 22, mark.attack ? '#ff6b5c' : '#ffffff')

  g.imageSmoothingEnabled = true
  g.drawImage(fog.canvas, 0, 0, world.width, world.height * SLANT)

  const onScreen = ({ x, y }: Point): boolean =>
    x > from.x - MARGIN && x < to.x + MARGIN && y > from.y - MARGIN && y < to.y + MARGIN + 100

  const seen: { entity: Seen; at: Point }[] = []
  for (const entity of view.entities) {
    const at = motion.position(entity, now)
    if (onScreen(at)) seen.push({ entity, at })
  }
  seen.sort((a, b) => a.at.y - b.at.y)

  // out of sight, as last seen
  for (const known of view.remembered) {
    if (!onScreen(known)) continue
    g.globalAlpha = 0.4
    drawBuilding(g, known.kind, known.team, known.x, known.y * SLANT, map.tile)
    g.globalAlpha = 1
  }

  for (const { entity, at } of seen) {
    const stats = kindOf(entity.kind)
    if (stats.shape !== 'body') continue
    if (selection.has(entity.id)) ring(g, at, stats.radius + 5, '#6dff9c')
    if (stats.role === 'champion') ring(g, at, stats.radius + 8, entity.id === view.you.champion ? '#ffe27a' : sideLook(entity.team).color)
    if (entity.slowed) ring(g, at, stats.radius + 2, '#96dcff')
    if (entity.hasted) ring(g, at, stats.radius + 3, '#ff9d3c')
  }
  for (const { entity, at } of seen) {
    const stats = kindOf(entity.kind)
    const base = at.y * SLANT
    if (stats.shape === 'building') {
      drawBuilding(g, entity.kind as BuildingKind, entity.team, at.x, base, map.tile)
      continue
    }
    if (stats.role !== 'monster') weapon(g, at, entity.facing, stats.role === 'champion')
    drawBody(g, entity.kind as BodyKind, entity.team, at.x, base)
  }

  drawFlying(g, scene)
  scene.effects.draw(g, now)
  for (const { entity, at } of seen) drawAbove(g, entity, at, scene)
  drawAim(g, scene)

  const { box } = scene
  if (!box) return
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.strokeStyle = '#6dff9c'
  g.fillStyle = 'rgba(109,255,156,.12)'
  g.lineWidth = 1.5
  const x = Math.min(box.from.x, box.to.x)
  const y = Math.min(box.from.y, box.to.y)
  g.fillRect(x, y, Math.abs(box.to.x - box.from.x), Math.abs(box.to.y - box.from.y))
  g.strokeRect(x, y, Math.abs(box.to.x - box.from.x), Math.abs(box.to.y - box.from.y))
}

function ring(g: CanvasRenderingContext2D, at: Point, radius: number, color: string): void {
  g.strokeStyle = color
  g.lineWidth = 2.5
  g.beginPath()
  g.ellipse(at.x, at.y * SLANT, radius, radius * SLANT, 0, 0, Math.PI * 2)
  g.stroke()
}

function weapon(g: CanvasRenderingContext2D, at: Point, facing: number, champion: boolean): void {
  const up = champion ? 16 : 11
  const length = champion ? 24 : 17
  g.strokeStyle = '#d5dae3'
  g.lineWidth = champion ? 4 : 2.4
  g.beginPath()
  g.moveTo(at.x, at.y * SLANT - up)
  g.lineTo(at.x + Math.cos(facing) * length, at.y * SLANT - up + Math.sin(facing) * length * SLANT)
  g.stroke()
}

/** Health bars, and Champions' names. */
function drawAbove(g: CanvasRenderingContext2D, entity: Seen, at: Point, { view, selection }: Scene): void {
  const champion = bodyRole(entity.kind) === 'champion'
  const stats = kindOf(entity.kind)
  const top = at.y * SLANT - HEIGHT[entity.kind] - 6
  if (champion || entity.health < entity.maxHealth || selection.has(entity.id) || stats.shape === 'building') {
    const width = stats.shape === 'building' ? stats.size * 26 : champion ? 44 : stats.radius * 2.4
    g.fillStyle = 'rgba(10,14,22,.75)'
    g.fillRect(at.x - width / 2 - 1, top - 1, width + 2, 6)
    g.fillStyle = entity.owner === view.you.player ? '#5fe08d' : entity.team === view.you.team ? '#7cc7ff' : entity.team === null ? '#c79bff' : '#ff6b5c'
    g.fillRect(at.x - width / 2, top, (width * entity.health) / entity.maxHealth, 4)
  }
  if (!champion) return
  const owner = view.players.find((p) => p.id === entity.owner)
  if (!owner) return
  const label = owner.connected || owner.ai ? owner.name : `${owner.name} (away)`
  g.font = '700 12px system-ui, sans-serif'
  g.textAlign = 'center'
  g.lineWidth = 3
  g.strokeStyle = 'rgba(15,20,30,.9)'
  g.strokeText(label, at.x, top - 5)
  g.fillStyle = '#fff'
  g.fillText(label, at.x, top - 5)
}

function drawFlying(g: CanvasRenderingContext2D, { view, viewAt, now }: Scene): void {
  const since = Math.min(0.15, (now - viewAt) / 1000)
  for (const bolt of view.bolts) {
    const x = bolt.x + bolt.dx * since
    const y = bolt.y + bolt.dy * since
    g.strokeStyle = bolt.team === view.you.team ? '#9fe0ff' : '#ff9a8a'
    g.lineWidth = 7
    g.lineCap = 'round'
    g.beginPath()
    g.moveTo(x, y * SLANT - 16)
    g.lineTo(x - bolt.dx * 0.055, (y - bolt.dy * 0.055) * SLANT - 16)
    g.stroke()
    g.lineCap = 'butt'
  }
  const { radius, delay } = ABILITIES.meteor
  for (const meteor of view.meteors) {
    const left = Math.max(0, Math.min(1, ((meteor.landsAt - view.tick) * TICK - since) / delay))
    ring(g, meteor, radius, '#ff7a3c')
    g.fillStyle = 'rgba(255,110,50,.22)'
    g.beginPath()
    g.ellipse(meteor.x, meteor.y * SLANT, radius * (1 - left), radius * SLANT * (1 - left), 0, 0, Math.PI * 2)
    g.fill()
    g.fillStyle = '#ff8a3c'
    g.beginPath()
    g.arc(meteor.x + left * 160, meteor.y * SLANT - left * 460, 22, 0, Math.PI * 2)
    g.fill()
  }
}

function drawAim(g: CanvasRenderingContext2D, { view, mode, camera, motion, pointer, now }: Scene): void {
  if (!mode) return
  if (mode.aim === 'attackMove') {
    if (pointer) ring(g, toWorld(camera, pointer), 14, '#ffd23f')
    return
  }
  const champion = view.entities.find((e) => e.id === view.you.champion)
  const kind = view.you.abilities[mode.slot]
  if (!champion || !kind) return
  const ability = ABILITIES[kind]
  const reach = 'travel' in ability ? ability.travel : 'distance' in ability ? ability.distance : 0
  ring(g, motion.position(champion, now), reach, 'rgba(255,255,255,.6)')
}

export function drawMinimap(g: CanvasRenderingContext2D, scene: Scene): void {
  const { map, view, land, fog, camera } = scene
  const { width, height } = g.canvas
  const scale = width / worldSize(map).width
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.drawImage(land, 0, 0, width, height)
  g.drawImage(fog.canvas, 0, 0, width, height)
  for (const node of map.nodes) {
    g.fillStyle = node.kind === 'gold' ? '#ffd23f' : node.kind === 'rock' ? '#c9c6bb' : '#2f6b2f'
    g.fillRect(node.x * map.tile * scale, node.y * map.tile * scale, node.w * map.tile * scale, node.h * map.tile * scale)
  }
  for (const thing of [...view.remembered, ...view.entities]) {
    const stats = kindOf(thing.kind)
    g.fillStyle = sideLook(thing.team).color
    if (stats.shape === 'building') {
      const half = (stats.size * map.tile * scale) / 2
      g.fillRect(thing.x * scale - half, thing.y * scale - half, half * 2, half * 2)
      continue
    }
    if (thing.id === view.you.champion) g.fillStyle = '#fff'
    const size = stats.role === 'champion' ? 6 : 3
    g.fillRect(thing.x * scale - size / 2, thing.y * scale - size / 2, size, size)
  }
  const from = toWorld(camera, { x: 0, y: 0 })
  const to = toWorld(camera, { x: camera.width, y: camera.height })
  g.strokeStyle = '#fff'
  g.lineWidth = 1
  g.strokeRect(from.x * scale, from.y * scale, (to.x - from.x) * scale, (to.y - from.y) * scale)
}
