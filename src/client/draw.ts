// One frame of the match. It can only draw what's in the View, the public map, and marks of your own clicks.

import type { Point, TeamId } from '../sim/basics.ts'
import { bodyOf, kindOf, type BodyKind } from '../sim/content/kinds.ts'
import { areaCentre, worldSize } from '../sim/map/shape.ts'
import type { GameMap } from '../sim/map/types.ts'
import type { Seen, View } from '../sim/view.ts'
import { toScreen, toWorld, type Camera } from './camera.ts'
import type { Fog } from './fog.ts'
import { SLANT, TEAM_LOOK } from './look.ts'
import type { Motion } from './motion.ts'

export type Scene = {
  map: GameMap
  view: View
  land: HTMLCanvasElement
  fog: Fog
  camera: Camera
  motion: Motion
  click: { at: Point; since: number } | null
  now: number
}

export function drawMatch(g: CanvasRenderingContext2D, scene: Scene): void {
  const { map, view, land, fog, camera, motion, click, now } = scene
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

  const { destination } = view.you
  if (destination) drawRing(g, destination, 9, '#8dffb6')
  if (click && now - click.since < 450) drawRing(g, click.at, 6 + (1 - (now - click.since) / 450) * 22, '#ffffff')

  g.imageSmoothingEnabled = true
  g.drawImage(fog.canvas, 0, 0, world.width, world.height * SLANT)

  // both Cores' places are public. Nothing else is drawn unless it's in the View
  const cores = map.cores.map((core) => {
    const at = areaCentre(map, core)
    const seen = view.entities.some((e) => e.kind === 'core' && e.team === core.team)
    return { y: at.y, paint: () => drawCore(g, at, (core.w * map.tile) / 2, core.team, seen) }
  })
  const bodies = view.entities.filter((e) => kindOf(e.kind).shape === 'body').map((entity) => {
    const at = motion.position(entity, now)
    return { y: at.y, paint: () => drawBody(g, at, entity, view) }
  })
  for (const piece of [...cores, ...bodies].sort((a, b) => a.y - b.y)) piece.paint()
}

function drawRing(g: CanvasRenderingContext2D, at: Point, radius: number, color: string): void {
  g.strokeStyle = color
  g.lineWidth = 2.5
  g.beginPath()
  g.ellipse(at.x, at.y * SLANT, radius, radius * SLANT, 0, 0, Math.PI * 2)
  g.stroke()
}

function drum(g: CanvasRenderingContext2D, x: number, base: number, radius: number, height: number, top: string, side: string): void {
  g.fillStyle = side
  g.beginPath()
  g.ellipse(x, base, radius, radius * SLANT, 0, 0, Math.PI)
  g.lineTo(x - radius, base - height)
  g.lineTo(x + radius, base - height)
  g.fill()
  g.fillStyle = top
  g.beginPath()
  g.ellipse(x, base - height, radius, radius * SLANT, 0, 0, Math.PI * 2)
  g.fill()
}

function drawCore(g: CanvasRenderingContext2D, at: Point, half: number, team: TeamId, seen: boolean): void {
  const { color, dark } = TEAM_LOOK[team]
  const base = at.y * SLANT
  g.save()
  if (!seen) g.globalAlpha = 0.4
  g.fillStyle = '#8a8274'
  g.fillRect(at.x - half, base - half * SLANT, half * 2, half * 2 * SLANT)
  drum(g, at.x, base, 62, 20, '#c9cfda', '#7f8796')
  drum(g, at.x, base - 20, 45, 18, color, dark)
  g.fillStyle = color
  g.beginPath()
  g.moveTo(at.x, base - 110)
  g.lineTo(at.x + 16, base - 82)
  g.lineTo(at.x, base - 54)
  g.lineTo(at.x - 16, base - 82)
  g.fill()
  g.restore()
}

function drawBody(g: CanvasRenderingContext2D, at: Point, entity: Seen, view: View): void {
  const { color, dark } = TEAM_LOOK[entity.team]
  const { radius } = bodyOf(entity.kind as BodyKind)
  const base = at.y * SLANT
  drawRing(g, at, radius + 6, entity.id === view.you.champion ? '#ffe27a' : color)
  drum(g, at.x, base, radius - 2, 20, color, dark)

  g.strokeStyle = '#d5dae3'
  g.lineWidth = 4
  g.beginPath()
  g.moveTo(at.x, base - 16)
  g.lineTo(at.x + Math.cos(entity.facing) * 24, base - 16 + Math.sin(entity.facing) * 24 * SLANT)
  g.stroke()

  g.fillStyle = '#f0c9a0'
  g.beginPath()
  g.arc(at.x, base - 29, 7.5, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#ffd23f'
  g.beginPath()
  for (const [x, y] of [[-7, -33], [-7, -42], [-3, -37], [0, -44], [3, -37], [7, -42], [7, -33]] as const) g.lineTo(at.x + x, base + y)
  g.fill()

  const owner = view.players.find((p) => p.id === entity.owner)
  if (!owner) return
  const label = owner.connected || owner.ai ? owner.name : `${owner.name} (away)`
  g.font = '700 12px system-ui, sans-serif'
  g.textAlign = 'center'
  g.lineWidth = 3
  g.strokeStyle = 'rgba(15,20,30,.9)'
  g.strokeText(label, at.x, base - 51)
  g.fillStyle = '#fff'
  g.fillText(label, at.x, base - 51)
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
  for (const core of map.cores) {
    g.fillStyle = TEAM_LOOK[core.team].color
    g.fillRect(core.x * map.tile * scale, core.y * map.tile * scale, core.w * map.tile * scale, core.h * map.tile * scale)
  }
  for (const entity of view.entities) {
    if (kindOf(entity.kind).shape !== 'body') continue
    g.fillStyle = entity.id === view.you.champion ? '#fff' : TEAM_LOOK[entity.team].color
    g.beginPath()
    g.arc(entity.x * scale, entity.y * scale, 4, 0, Math.PI * 2)
    g.fill()
  }
  const from = toWorld(camera, { x: 0, y: 0 })
  const to = toWorld(camera, { x: camera.width, y: camera.height })
  g.strokeStyle = '#fff'
  g.lineWidth = 1
  g.strokeRect(from.x * scale, from.y * scale, (to.x - from.x) * scale, (to.y - from.y) * scale)
}
