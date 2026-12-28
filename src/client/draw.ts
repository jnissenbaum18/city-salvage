// One frame of the match. It can only draw what's in the View, the public map, and your own clicks and selection.

import { TICK, TICKS_PER_SECOND, type Point } from '../sim/basics.ts'
import { ABILITIES, furthestOf, isMade, MADE } from '../sim/content/abilities.ts'
import { ITEM_NAMES, type Item } from '../sim/content/items.ts'
import { buildingOf, kindOf, type BodyKind, type BuildingKind } from '../sim/content/kinds.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { areaCentre, worldSize } from '../sim/map/shape.ts'
import type { Known } from '../sim/shared/known.ts'
import { hasMark } from '../sim/shared/looks.ts'
import { buildArea } from '../sim/shared/placement.ts'
import { addPrice, priced, priceOf } from '../sim/shared/prices.ts'
import { centreOf, hasPorts, indexOf, onGrid, stepFrom, tileUnder, type Dir } from '../sim/shared/tiles.ts'
import type { Seen, View } from '../sim/view.ts'
import { drawBody } from './body-shapes.ts'
import { drawBuilding, drawPorts, drawWreck, type BuildingPicture } from './building-shapes.ts'
import { toScreen, toWorld, type Camera } from './camera.ts'
import { priceText } from './commands.ts'
import type { Mark, Mode } from './controls.ts'
import type { Effects } from './effects.ts'
import type { Fog } from './fog.ts'
import type { SelectionBox } from './input.ts'
import { bodyRole, heightOf, ITEM_COLOR, NODE_COLOR, ownerLook, SLANT, sideLook } from './look.ts'
import type { Motion } from './motion.ts'
import { block, dot, flag, label, polygon, stroke, type G } from './paint.ts'
import { preview } from './placing.ts'
import type { Selection } from './selection.ts'

export type Scene = {
  known: Known
  /** When its View arrived, for what flies on between updates. */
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

type Placed = { entity: Seen; at: Point }

const MARGIN = 120

export function drawMatch(g: G, scene: Scene): void {
  const { known, land, fog, camera, motion, selection, mark, mode, now } = scene
  const { map, view } = known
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
  if (mode?.aim === 'place') drawArea(g, scene, mode.placing.kind)

  const onScreen = ({ x, y }: Point): boolean =>
    x > from.x - MARGIN && x < to.x + MARGIN && y > from.y - MARGIN && y < to.y + MARGIN + 100
  const time = now / 1000

  const flat: Placed[] = []
  const tall: Placed[] = []
  for (const entity of view.entities) {
    const stats = kindOf(entity.kind)
    const at = stats.shape === 'body' ? motion.position(entity, now) : entity
    if (onScreen(at)) (stats.shape === 'building' && stats.flat ? flat : tall).push({ entity, at })
  }
  tall.sort((a, b) => a.at.y - b.at.y)

  // out of sight, as last seen
  for (const seen of view.remembered) {
    if (!onScreen(seen)) continue
    const { kind, dir, tier, marks, built } = seen
    g.globalAlpha = built ? 0.4 : 0.22
    drawBuilding(g, { kind, dir, tier, marks, busy: false, look: sideLook(seen.team) }, seen.x, seen.y * SLANT, map.tile, 0)
    g.globalAlpha = 1
  }

  for (const wreck of view.wrecks) {
    if (!onScreen(wreck)) continue
    drawWreck(g, wreck.kind, sideLook(wreck.team).color, wreck.x, wreck.y * SLANT, map.tile, wreck.id)
    if (selection.has(wreck.id)) square(g, wreck, (buildingOf(wreck.kind).size * map.tile) / 2, '#ffd23f')
  }
  for (const { entity, at } of flat) paintBuilding(g, scene, entity, at, time)
  for (const { entity, at } of flat) drawCarried(g, scene, entity, at)
  drawLying(g, scene, onScreen)
  for (const zone of view.zones) if (onScreen(zone)) drawZone(g, zone, view, now)

  const brightPorts = mode?.aim === 'place' && (mode.placing.kind === 'belt' || hasPorts(mode.placing.kind))
  for (const { entity } of tall) {
    const stats = kindOf(entity.kind)
    if (stats.shape !== 'building' || entity.team !== view.you.team || !hasPorts(entity.kind as BuildingKind)) continue
    const standing = known.buildings.find((it) => it.id === entity.id)!
    drawPorts(g, standing.kind, standing.first, standing.dir, map.tile, brightPorts || selection.has(entity.id) ? 1 : 0.55)
  }

  for (const { entity, at } of [...flat, ...tall]) {
    const stats = kindOf(entity.kind)
    if (stats.shape === 'building') {
      if (selection.has(entity.id)) square(g, at, (stats.size * map.tile) / 2 + 3, '#6dff9c')
      if (entity.hasted) square(g, at, (stats.size * map.tile) / 2, '#ff9d3c')
      continue
    }
    if (selection.has(entity.id)) ring(g, at, stats.radius + 5, '#6dff9c')
    if (stats.role === 'champion') ring(g, at, stats.radius + 8, entity.id === view.you.champion ? '#ffe27a' : sideLook(entity.team).color)
    if (entity.slowed) ring(g, at, stats.radius + 2, '#96dcff')
    if (entity.hasted) ring(g, at, stats.radius + 3, '#ff9d3c')
    if (entity.barrier) ring(g, at, stats.radius + 6, '#bfe3ff')
  }
  for (const { entity, at } of tall) {
    const stats = kindOf(entity.kind)
    if (stats.shape === 'building') {
      paintBuilding(g, scene, entity, at, time)
      continue
    }
    if (stats.attack && stats.role !== 'monster' && !entity.gear?.weapon) weapon(g, at, entity.facing, stats.role === 'champion')
    drawBody(g, entity.kind as BodyKind, ownerLook(view, entity.team, entity.owner), entity.tier, entity.marks, at.x, at.y * SLANT, entity.gear)
  }

  drawFlying(g, scene)
  scene.effects.draw(g, now)
  for (const { entity, at } of [...flat, ...tall]) drawAbove(g, entity, at, scene)
  drawBigMonsterDue(g, scene)
  drawRally(g, scene)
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

const FRIENDLY = ['#8dffb6', '#9fd0ff'] as const

/** Something on the ground: what's coming, what's there, and your own Team's traps. */
function drawZone(g: G, zone: View['zones'][number], view: View, now: number): void {
  const ability = zone.ability
  const made = isMade(ability) ? MADE[ability] : null
  if (!made) return
  const ours = zone.team === view.you.team
  const y = zone.y * SLANT
  if (made.trigger) {
    const armed = view.tick >= zone.from
    g.globalAlpha = armed ? 0.95 : 0.45
    dot(g, zone.x, y - 2, 8, ability === 'snare' ? '#7a6248' : '#343840')
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2
      stroke(g, [[zone.x + Math.cos(angle) * 7, y - 2 + Math.sin(angle) * 5], [zone.x + Math.cos(angle) * 13, y - 5 + Math.sin(angle) * 9]], 2.5, '#d5dae3')
    }
    if (ability === 'shockMine') dot(g, zone.x, y - 4, 3, Math.floor(now / 400) % 2 ? '#ff5a4a' : '#7a2a24')
    g.globalAlpha = 1
    return
  }
  const helps = Boolean(made.heal || made.healShare || made.dome)
  const color = helps ? (made.dome ? FRIENDLY[1] : FRIENDLY[0]) : ability === 'mire' ? '#6b4a2c' : ability === 'magneticStorm' ? '#9f8cff' : ours ? '#9fe0ff' : '#ff7a5c'
  g.fillStyle = color
  g.globalAlpha = view.tick < zone.from && !made.every ? 0.18 : ability === 'mire' ? 0.5 : 0.24
  g.beginPath()
  g.ellipse(zone.x, y, zone.radius, zone.radius * SLANT, 0, 0, Math.PI * 2)
  g.fill()
  g.globalAlpha = 1
  ring(g, zone, zone.radius, ours ? color : '#ff6b5c')
  if (made.dome) {
    g.globalAlpha = 0.16
    g.beginPath()
    g.ellipse(zone.x, y, zone.radius, zone.radius * 0.9, 0, Math.PI, 0)
    g.fill()
    g.globalAlpha = 1
  }
  if (!made.every) return
  // something going on in it, the same for everyone who sees it
  for (let i = 0; i < 9; i++) {
    const part = (now / 700 + i * 0.37) % 1
    const angle = i * 2.4 + Math.floor(now / 700 + i * 0.37)
    const out = zone.radius * (0.2 + ((i * 0.31) % 0.75))
    const [x, at] = [zone.x + Math.cos(angle) * out, y + Math.sin(angle) * out * SLANT]
    g.globalAlpha = 1 - part
    if (helps) {
      g.fillStyle = color
      g.fillRect(x - 1.5, at - part * 34 - 5, 3, 10)
      g.fillRect(x - 5, at - part * 34 - 1.5, 10, 3)
    } else if (ability === 'magneticStorm') stroke(g, [[x, at], [x + 6, at - 12], [x - 3, at - 18], [x + 4, at - 34]], 2.5, '#cfc4ff')
    else if (ability === 'mire') dot(g, x, at - part * 5, 3 + part * 5, '#8a6238')
    else stroke(g, [[x + 14 * (1 - part), at - 130 * (1 - part)], [x + 14 * (1 - part) + 4, at - 130 * (1 - part) - 26]], 3, '#ffe0a0')
  }
  g.globalAlpha = 1
}

function ring(g: G, at: Point, radius: number, color: string): void {
  g.strokeStyle = color
  g.lineWidth = 2.5
  g.beginPath()
  g.ellipse(at.x, at.y * SLANT, radius, radius * SLANT, 0, 0, Math.PI * 2)
  g.stroke()
}

function square(g: G, at: Point, half: number, color: string): void {
  g.strokeStyle = color
  g.lineWidth = 3
  g.strokeRect(at.x - half, (at.y - half) * SLANT, half * 2, half * 2 * SLANT)
}

function weapon(g: G, at: Point, facing: number, champion: boolean): void {
  const up = champion ? 16 : 11
  const length = champion ? 24 : 17
  g.strokeStyle = '#d5dae3'
  g.lineWidth = champion ? 4 : 2.4
  g.beginPath()
  g.moveTo(at.x, at.y * SLANT - up)
  g.lineTo(at.x + Math.cos(facing) * length, at.y * SLANT - up + Math.sin(facing) * length * SLANT)
  g.stroke()
}

function paintBuilding(g: G, { known }: Scene, entity: Seen, at: Point, time: number): void {
  const built = entity.built ?? 1
  const picture: BuildingPicture = {
    kind: entity.kind as BuildingKind,
    look: ownerLook(known.view, entity.team, entity.owner),
    tier: entity.tier,
    marks: entity.marks,
    dir: entity.dir ?? 0,
    busy: entity.inside?.busy === true,
  }
  if (built < 1) g.globalAlpha = 0.35 + built * 0.4
  drawBuilding(g, picture, at.x, at.y * SLANT, known.map.tile, built < 1 ? 0 : time)
  g.globalAlpha = 1
}

/** Each has a shape of its own, so that a mixed line can be read without its colors. */
function drawItem(g: G, item: Item, x: number, base: number): void {
  const color = ITEM_COLOR[item]
  switch (item) {
    case 'rock': case 'wood': case 'ore':
      dot(g, x, base - 7, 7.5, color)
      if (item === 'ore') dot(g, x + 2, base - 9, 2.5, '#f0a070')
      return
    case 'coal':
      g.fillStyle = color
      polygon(g, [[x - 8, base - 4], [x - 4, base - 13], [x + 5, base - 13], [x + 8, base - 5], [x, base]])
      dot(g, x + 1, base - 9, 2, '#6a7080')
      return
    case 'gears':
      g.fillStyle = color
      g.beginPath()
      for (let i = 0; i < 16; i++) g.lineTo(x + Math.cos((i / 8) * Math.PI) * (i % 2 ? 9 : 6), base - 7 + Math.sin((i / 8) * Math.PI) * (i % 2 ? 9 : 6))
      g.fill()
      dot(g, x, base - 7, 2.5, '#3f444e')
      return
    case 'weapons':
      stroke(g, [[x - 8, base], [x + 8, base - 15]], 3.5, color)
      stroke(g, [[x - 6, base - 8], [x, base]], 3, '#7a4c22')
      return
    case 'plates':
      g.fillStyle = color
      polygon(g, [[x - 8, base - 15], [x + 8, base - 15], [x + 7, base - 5], [x, base], [x - 7, base - 5]])
      return
    case 'parts':
      stroke(g, [[x - 8, base - 2], [x + 8, base - 13]], 5, color)
      stroke(g, [[x - 8, base - 13], [x + 8, base - 2]], 5, color)
      return
    case 'arrow':
      stroke(g, [[x - 8, base - 3], [x + 7, base - 11]], 2.5, color)
      return
    case 'shell':
      dot(g, x, base - 7, 6.5, color)
      dot(g, x - 2, base - 9, 2, '#9aa3b2')
      return
    case 'iron': case 'steel':
      block(g, x, base - 2, 9, 5, 6, color)
      return
    default:
      block(g, x, base - 2, 8, 7, 7, color)
  }
}

/** The View says when it arrived, and the browser moves it on from there. */
function drawCarried(g: G, { known, now, viewAt }: Scene, entity: Seen, at: Point): void {
  const { fastWorks, beltTilesPerSecond, quickPieces } = TUNING.factory
  const fast = hasMark(entity.kind, entity.marks, 'fastWorks') ? fastWorks : 1
  const quick = entity.kind === 'belt' ? 1 : quickPieces
  const moving = (item: Item, since: number, dir: Dir | null): void => {
    const age = (known.view.tick - since) * TICK + Math.min(0.15, (now - viewAt) / 1000)
    const part = dir === null ? 0 : Math.min(1, age * beltTilesPerSecond * fast * quick) - 0.5
    const ahead = stepFrom({ x: 0, y: 0 }, dir ?? 0)
    drawItem(g, item, at.x + ahead.x * part * known.map.tile, (at.y + ahead.y * part * known.map.tile) * SLANT)
  }
  for (const { item, since, dir } of entity.crossing ?? []) moving(item, since, dir)
  const carried = entity.carrying
  if (carried) moving(carried.item, carried.since, entity.kind === 'belt' ? (entity.dir ?? 0) : null)
}

function drawLying(g: G, { known }: Scene, onScreen: (at: Point) => boolean): void {
  const { width, tile: size } = known.map
  for (const { tile, item, count } of known.view.lying) {
    const at = { x: ((tile % width) + 0.5) * size, y: (Math.floor(tile / width) + 0.5) * size }
    if (!onScreen(at)) continue
    for (let i = 0; i < Math.min(3, count); i++) drawItem(g, item, at.x + (i - 1) * 9, at.y * SLANT + (i % 2) * 5)
    if (count > 1) label(g, String(count), at.x + 14, at.y * SLANT - 10, '#fff', 11)
  }
}

/** Health bars, Champions' names and Levels, and what's wrong with your machines. */
function drawAbove(g: G, entity: Seen, at: Point, { known, selection }: Scene): void {
  const { view } = known
  const champion = bodyRole(entity.kind) === 'champion'
  const stats = kindOf(entity.kind)
  const top = at.y * SLANT - heightOf(entity.kind) - 6
  const building = stats.shape === 'building'
  const site = building && (entity.built ?? 1) < 1
  if (champion || site || entity.kind === 'core' || entity.health < entity.maxHealth || entity.barrier || selection.has(entity.id)) {
    const width = stats.shape === 'building' ? stats.size * 26 : champion ? 44 : stats.radius * 2.4
    g.fillStyle = 'rgba(10,14,22,.75)'
    g.fillRect(at.x - width / 2 - 1, top - 1, width + 2, 6)
    g.fillStyle = site ? '#ffd23f' : entity.owner === view.you.player ? '#5fe08d' : entity.team === view.you.team ? '#7cc7ff' : entity.team === null ? '#c79bff' : '#ff6b5c'
    if (entity.barrier) {
      g.fillRect(at.x - width / 2, top, (width * entity.health) / entity.maxHealth, 4)
      g.fillStyle = '#e6f4ff'
      g.fillRect(at.x - width / 2, top - 4, Math.min(width, (width * entity.barrier) / entity.maxHealth), 3)
    } else g.fillRect(at.x - width / 2, top, (width * (site ? (entity.built ?? 0) : entity.health / entity.maxHealth)), 4)
  }
  if (building && !site && entity.owner === view.you.player) {
    const wrong = whatsWrong(entity)
    if (wrong) label(g, wrong, at.x, top - 6, '#ffcf6e', 11)
  }
  if (!champion) return
  const owner = view.players.find((p) => p.id === entity.owner)
  if (!owner) return
  label(g, owner.connected || owner.ai ? owner.name : `${owner.name} (away)`, at.x, top - 5)
  label(g, String(owner.level), at.x - 31, top + 6, '#ffe27a', 13)
}

function whatsWrong(entity: Seen): string | null {
  const { makes, takes, shoots } = buildingOf(entity.kind as BuildingKind)
  const { inside } = entity
  if (shoots && inside && !inside.stock[shoots]) return `No ${ITEM_NAMES[shoots]}`
  if (!makes || !inside || inside.busy) return null
  if (inside.ready + makes.amount > makes.holds) return 'No Belt at its output, or it is full'
  if (!takes) return null
  const short = takes.items.filter((item) => (inside.stock[item] ?? 0) < (makes.from[item] ?? 0) + (item === 'coal' && makes.burns && inside.fuel === 0 ? 1 : 0))
  return `Waiting for ${short.map((item) => ITEM_NAMES[item]).join(' and ')}`
}

function drawFlying(g: G, { known, viewAt, now }: Scene): void {
  const { view } = known
  const since = Math.min(0.15, (now - viewAt) / 1000)
  for (const bolt of view.bolts) {
    const x = bolt.x + bolt.dx * since
    const y = bolt.y + bolt.dy * since
    const heals = isMade(bolt.ability) && MADE[bolt.ability].heal
    g.strokeStyle = bolt.team !== view.you.team ? '#ff9a8a' : heals ? '#8dffb6' : '#9fe0ff'
    g.lineWidth = bolt.width > 24 ? 12 : bolt.width < 16 ? 5 : 7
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
    dot(g, meteor.x + left * 160, meteor.y * SLANT - left * 460, 22, '#ff8a3c')
  }
}

function drawRally(g: G, { known, selection, mode }: Scene): void {
  const { view } = known
  const mine = view.entities.filter((e) => e.owner === view.you.player && selection.has(e.id))
  if (mode?.aim !== 'rally' && !mine.some((e) => bodyRole(e.kind) === 'army' || e.kind === 'barracks')) return
  const at = mine.find((e) => e.inside?.rally)?.inside?.rally ?? view.you.rally
  flag(g, at.x, at.y * SLANT, 36, '#6dff9c', 20)
  label(g, 'Rally', at.x, at.y * SLANT + 14, '#c9ffdc', 11)
}

function drawBigMonsterDue(g: G, { known, now }: Scene): void {
  const { here, backAt } = known.view.bigMonster
  const left = (backAt - known.view.tick) / TICKS_PER_SECOND
  if (here || left > TUNING.bigMonster.warning) return
  const { width, height } = worldSize(known.map)
  ring(g, { x: width / 2, y: height / 2 }, 90 + Math.sin(now / 200) * 8, '#d6a2ff')
  label(g, `Big monster in ${Math.max(0, Math.ceil(left))}`, width / 2, (height / 2) * SLANT, '#e3c0ff', 15)
}

function drawArea(g: G, { known }: Scene, kind: BuildingKind): void {
  g.beginPath()
  for (const { x, y, radius } of buildArea(known.site(), kind)) {
    g.moveTo(x + radius, y * SLANT)
    g.ellipse(x, y * SLANT, radius, radius * SLANT, 0, 0, Math.PI * 2)
  }
  g.fillStyle = 'rgba(120,200,255,.12)'
  g.strokeStyle = 'rgba(200,235,255,.7)'
  g.lineWidth = 2
  g.fill()
  g.stroke()
}

function drawAim(g: G, scene: Scene): void {
  const { known, mode, camera, motion, pointer, now } = scene
  if (!mode) return
  const { view } = known
  if (mode.aim === 'cast') {
    const champion = known.champion
    const kind = view.you.abilities[mode.slot]
    if (!champion || !kind) return
    ring(g, motion.position(champion, now), furthestOf(kind, known.me.picks), 'rgba(255,255,255,.6)')
    return
  }
  if (!pointer) return
  const at = toWorld(camera, pointer)
  if (mode.aim === 'attackMove' || mode.aim === 'rally') ring(g, at, 14, mode.aim === 'rally' ? '#6dff9c' : '#ffd23f')
  else if (mode.aim === 'remove') drawRemoving(g, scene, at)
  else drawGhost(g, scene, at)
}

function drawRemoving(g: G, { known }: Scene, at: Point): void {
  const tile = tileUnder(known.map, at)
  const standing = onGrid(known.map, tile) ? known.standingOn(indexOf(known.map, tile)) : null
  if (!standing?.seen || standing.owner !== known.view.you.player) return
  const until = standing.seen.inside?.lockedUntil ?? 0
  const half = (buildingOf(standing.kind).size * known.map.tile) / 2
  square(g, standing, half, until ? '#9aa3b2' : '#ff6b5c')
  if (until) label(g, `Under attack: ${Math.ceil((until - known.view.tick) / TICKS_PER_SECOND)}s`, standing.x, (standing.y + half) * SLANT + 16, '#ff9d8d', 13)
}

function drawGhost(g: G, { known, mode }: Scene, at: Point): void {
  if (mode?.aim !== 'place') return
  const { placing } = mode
  const { map, view, me } = known
  const { kind } = placing
  const { size, line, attack } = buildingOf(kind)
  const pieces = preview(known, placing, at)
  let bad: string | null = null
  for (const piece of pieces) {
    const centre = centreOf(map, kind, piece)
    g.globalAlpha = 0.65
    drawBuilding(g, { kind, dir: piece.dir, tier: 1, marks: 0, busy: false, look: ownerLook(view, view.you.team, me.id) }, centre.x, centre.y * SLANT, map.tile, 0)
    g.globalAlpha = 1
    g.fillStyle = piece.why ? 'rgba(255,70,50,.45)' : 'rgba(110,255,160,.28)'
    g.fillRect(piece.x * map.tile, piece.y * map.tile * SLANT, size * map.tile, size * map.tile * SLANT)
    if (hasPorts(kind)) drawPorts(g, kind, piece, piece.dir, map.tile)
    if (attack && !line) ring(g, areaCentre(map, { ...piece, w: size, h: size }), attack.reach, 'rgba(255,255,255,.5)')
    bad ??= piece.why
  }
  const below = at.y * SLANT + 34
  if (bad) label(g, bad, at.x, below, '#ff9d8d', 13)
  else if (pieces.length > 1) {
    const all = priced({ gold: 0 })
    addPrice(all, priceOf(me.picks, kind), pieces.length)
    label(g, `${pieces.length} × ${buildingOf(kind).name}: ${priceText(all)}`, at.x, below, '#fff', 13)
  }
}

export function drawMinimap(g: G, scene: Scene): void {
  const { known, land, fog, camera } = scene
  const { map, view } = known
  const { width, height } = g.canvas
  const scale = width / worldSize(map).width
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.drawImage(land, 0, 0, width, height)
  g.drawImage(fog.canvas, 0, 0, width, height)
  for (const node of map.nodes) {
    g.fillStyle = NODE_COLOR[node.kind]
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
  const { here, backAt } = view.bigMonster
  if (here || (backAt - view.tick) / TICKS_PER_SECOND <= TUNING.bigMonster.warning) {
    g.strokeStyle = '#e3c0ff'
    g.lineWidth = 2
    g.beginPath()
    g.arc(width / 2, height / 2, 5 + ((scene.now / 120) % 7), 0, Math.PI * 2)
    g.stroke()
  }
  for (const { at } of scene.effects.alarms(scene.now)) {
    g.strokeStyle = '#ff3b28'
    g.lineWidth = 2
    g.beginPath()
    g.arc(at.x * scale, at.y * scale, 4 + ((scene.now / 110) % 8), 0, Math.PI * 2)
    g.stroke()
  }
  const from = toWorld(camera, { x: 0, y: 0 })
  const to = toWorld(camera, { x: camera.width, y: camera.height })
  g.strokeStyle = '#fff'
  g.lineWidth = 1
  g.strokeRect(from.x * scale, from.y * scale, (to.x - from.x) * scale, (to.y - from.y) * scale)
}
