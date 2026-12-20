// Drawing the match with Babylon.js, in plain coloured boxes for now. Everything engine-specific is in this file,
// so moving to another engine means writing another one of these (ADR 0001).
//
// The simulation's directions carry straight over: x east, y up, z north, and a yaw of 0 looks north.

// One file at a time, so the bundle carries only what's used.
import { UniversalCamera } from '@babylonjs/core/Cameras/universalCamera.js'
import { Engine } from '@babylonjs/core/Engines/engine.js'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder.js'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder.js'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { distance, type SurfaceId, type Vec3 } from '../sim/basics.ts'
import { groundHeight, raycast } from '../sim/city/index.ts'
import { GROUND_STEP, type City } from '../sim/city/plan.ts'
import { MODULES, SHAPES, TRUCK_SIZES, type RoleKind, type WeaponKind } from '../sim/content/index.ts'
import { EYE } from '../sim/systems/aim.ts'
import { heldWeapon, weaponStats } from '../sim/systems/gear.ts'
import { CAB, CHASSIS, SLOT } from '../sim/systems/truck-back.ts'
import type { Entity, PingMeaning } from '../sim/world.ts'
import type { View } from '../sim/view.ts'
import type { Renderer, Screen, State } from './client.ts'
import { GUN_MODELS } from './gun-models.ts'
import type { ScannerCamera } from './scanner.ts'

const SMOOTHING = 0.35 // how far others move towards where the server says they are, each frame
const FOV = 1.2 // radians, side to side
const TRACER_SECONDS = 0.08

/** Where you're looking right now, which is ahead of what the server has heard, and whether you're aiming. */
export type Look = { yaw: number; pitch: number; aim: boolean }

export type Drawing = Renderer & {
  /** Where a point in the city is on the page, in CSS pixels, or null if it's behind you. Good until the next frame. */
  project(at: Vec3): { x: number; y: number } | null
  /** The point in the city under this spot on the page (CSS pixels): the ground, a roof or a wall. */
  cityAt(x: number, y: number): Vec3 | null
}

const SKY = new Color4(0.62, 0.72, 0.82, 1)
const SCANNER_BACKGROUND = new Color4(0.02, 0.04, 0.1, 1)
const SCANNER_TILT = 0.93 // radians the Scanner looks down from level: steep, but walls still show

export function createDrawing(canvas: HTMLCanvasElement, city: City, look: () => Look, scannerCamera: () => ScannerCamera): Drawing {
  const engine = new Engine(canvas, true)
  const scene = new Scene(engine)
  scene.clearColor = SKY
  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogDensity = 0.004
  scene.fogColor = new Color3(0.62, 0.72, 0.82)
  new HemisphericLight('sky', new Vector3(0.2, 1, 0.1), scene).intensity = 0.75
  new DirectionalLight('sun', new Vector3(-0.4, -1, -0.3), scene).intensity = 0.6

  const camera = new UniversalCamera('eye', new Vector3(0, 2, 0), scene)
  camera.minZ = 0.05
  camera.fov = FOV
  camera.inputs.clear() // the game turns it, not Babylon

  const paint = cachedPaint(scene)
  const solid = drawCity(scene, city, paint)
  const blue = scannerCity(scene, city)
  const truck = truckDrawing(scene, paint)
  const gun = gunInHands(scene, camera, paint)
  const things = new Map<string, { mesh: Mesh; shape: string }>()
  const tracers: { mesh: Mesh; until: number }[] = []
  let lastView: View | null = null

  addEventListener('resize', () => engine.resize())

  function draw(screen: Screen, state: State): void {
    const { view } = state
    const now = performance.now()
    // The Scanner shows the city in blue, as the team knows it, instead of as it is.
    const scanning = screen === 'scanner'
    for (const mesh of solid) mesh.setEnabled(!scanning)
    blue.mesh.setEnabled(scanning)
    scene.clearColor = scanning ? SCANNER_BACKGROUND : SKY
    scene.fogMode = scanning ? Scene.FOGMODE_NONE : Scene.FOGMODE_EXP2
    if (scanning && view) blue.update(state.mapped, view.observedSurfaces)
    if (view) {
      truck.update(view)
      syncThings(view, state.you)
      placeCamera(screen, state, look(), view)
      // Views come once a tick and frames faster, so a view is rarely missed here.
      if (view !== lastView) {
        lastView = view
        for (const e of view.events) if (e.type === 'shot') shot(e.from, e.to, now)
      }
      gun.update(screen === 'firstPerson' ? heldWeapon(view.you)?.item ?? null : null, look().aim, now)
    }
    while (tracers.length > 0 && tracers[0]!.until < now) tracers.shift()!.mesh.dispose()
    scene.render()
  }

  function placeCamera(screen: Screen, state: State, look: Look, view: View): void {
    const you = view.you
    const body = state.predicted ?? (you.place.at === 'foot' || you.place.at === 'downed' ? you.place.body : null)
    const at = body?.position ?? view.truck.position
    camera.fov = FOV
    if (screen === 'firstPerson') {
      camera.position.set(at.x, at.y + EYE, at.z)
      camera.rotation.set(-look.pitch, look.yaw, 0)
      const held = heldWeapon(you)
      const stats = held && weaponStats(held)
      if (look.aim && stats?.aims) camera.fov = FOV / Math.max(1.25, stats.zoom) // a scope zooms right in; iron sights a little
    } else if (screen === 'scanner') {
      // From above and to the south, looking north, so north is up the screen.
      const { x, z, distance } = scannerCamera()
      const ground = groundHeight(city, x, z)
      camera.position.set(x, ground + distance * Math.sin(SCANNER_TILT), z - distance * Math.cos(SCANNER_TILT))
      camera.rotation.set(SCANNER_TILT, 0, 0)
    } else if (screen === 'downed') {
      camera.position.set(at.x, at.y + 0.5, at.z)
      camera.rotation.set(0.2, look.yaw, 0.4)
    } else {
      // Not drawn properly yet (pass 6, later): watch from above and behind the Truck.
      const { x, y, z } = view.truck.position
      const h = view.truck.heading
      camera.position.set(x - Math.sin(h) * 14, y + 9, z - Math.cos(h) * 14)
      camera.rotation.set(0.45, h, 0)
    }
  }

  /** A bullet's path, for a moment. Your own start at your gun rather than between your eyes. */
  function shot(from: Vec3, to: Vec3, now: number): void {
    const mine = distance(from, camera.position) < 1.5 && gun.showing()
    if (mine) gun.kick(now)
    const start = mine ? gun.muzzle() : new Vector3(from.x, from.y, from.z)
    const end = new Vector3(to.x, to.y, to.z)
    const length = Vector3.Distance(start, end)
    if (length < 0.5) return
    const mesh = CreateBox('tracer', { width: 0.03, height: 0.03, depth: length }, scene)
    mesh.material = glow(scene, 1, 0.85, 0.4)
    mesh.position = Vector3.Center(start, end)
    mesh.lookAt(end)
    tracers.push({ mesh, until: now + TRACER_SECONDS * 1000 })
  }

  /** Teammates, Pings and every thing in view: added, moved towards where they are, and removed when gone. */
  function syncThings(view: View, you: string | null): void {
    const seen = new Set<string>()
    const put = (key: string, shape: string, make: () => Mesh, at: Vec3, yaw = 0) => {
      seen.add(key)
      let it = things.get(key)
      if (!it || it.shape !== shape) {
        it?.mesh.dispose()
        it = { mesh: make(), shape }
        it.mesh.position.set(at.x, at.y, at.z)
        things.set(key, it)
      }
      const p = it.mesh.position
      p.set(p.x + (at.x - p.x) * SMOOTHING, p.y + (at.y - p.y) * SMOOTHING, p.z + (at.z - p.z) * SMOOTHING)
      it.mesh.rotation.y = yaw
    }
    for (const mate of view.team) {
      if (mate.id === you || !mate.position) continue
      if (mate.place.at === 'foot') put(`p${mate.id}`, 'standing', () => person(scene, paint(0.25, 0.45, 0.9)), mate.position)
      if (mate.place.at === 'downed') put(`p${mate.id}`, 'downed', () => lying(scene, paint(0.25, 0.45, 0.9)), mate.position)
    }
    for (const e of view.entities) {
      const it = lookOf(e)
      if (it) put(`e${e.id}`, it.shape, it.make, e.position, it.yaw)
    }
    view.pings.forEach((ping, i) => put(`ping${ping.by}${i}`, ping.meaning, () => pingPillar(scene, ping.meaning), ping.at))
    for (const [key, it] of things) if (!seen.has(key)) { it.mesh.dispose(); things.delete(key) }
  }

  function lookOf(e: Entity): { shape: string; make: () => Mesh; yaw?: number } | null {
    switch (e.kind) {
      case 'stranded': {
        const colour = paint(...ROLE_COLOURS[e.role])
        const held = heldWeapon(e)?.item ?? null
        return e.downed
          ? { shape: 'downed', make: () => lying(scene, colour) }
          : { shape: `standing ${held}`, make: () => strandedWith(scene, colour, held, paint), yaw: e.input.yaw }
      }
      case 'unit': {
        const team = e.crew === null
        return { shape: 'unit', make: () => box(scene, 0.9, 0.8, 0.9, team ? paint(0.3, 0.75, 0.4) : paint(0.75, 0.25, 0.2)) }
      }
      case 'sentry': return { shape: 'sentry', make: () => cylinder(scene, SHAPES.sentry.radius, SHAPES.sentry.height, paint(0.7, 0.2, 0.2)) }
      case 'barricade': return { shape: 'barricade', make: () => box(scene, 2, SHAPES.barricade.height, 0.4, paint(0.45, 0.33, 0.2)) }
      case 'wreckage': return { shape: 'wreckage', make: () => box(scene, 2.2, 1.4, 2.2, paint(0.4, 0.4, 0.42)) }
      case 'item': return { shape: 'item', make: () => box(scene, 0.6, 0.4, 0.6, paint(0.95, 0.8, 0.2)) }
      case 'corpse': return { shape: 'corpse', make: () => box(scene, 0.7, 0.3, 1.7, paint(0.25, 0.22, 0.2)) }
      case 'projectile': return { shape: 'projectile', make: () => sphere(scene, 0.25, glow(scene, 1, 0.5, 0.1)) }
      case 'falling': return { shape: 'falling', make: () => cylinder(scene, SHAPES.fallingWreckage.radius, 0.1, paint(1, 0.3, 0.1)) } // where it will land
    }
  }

  function project(at: Vec3): { x: number; y: number } | null {
    const width = engine.getRenderWidth()
    const height = engine.getRenderHeight()
    const p = Vector3.Project(new Vector3(at.x, at.y, at.z), Matrix.IdentityReadOnly, scene.getTransformMatrix(), camera.viewport.toGlobal(width, height))
    if (p.z < 0 || p.z > 1) return null
    return { x: (p.x * canvas.clientWidth) / width, y: (p.y * canvas.clientHeight) / height }
  }

  function cityAt(x: number, y: number): Vec3 | null {
    const width = engine.getRenderWidth()
    const height = engine.getRenderHeight()
    const [px, py] = [(x * width) / canvas.clientWidth, (y * height) / canvas.clientHeight]
    const through = (depth: number) =>
      Vector3.Unproject(new Vector3(px, py, depth), width, height, Matrix.IdentityReadOnly, camera.getViewMatrix(), camera.getProjectionMatrix())
    const near = through(0)
    const ahead = through(1).subtract(near).normalize().scale(2000)
    return raycast(city, { x: near.x, y: near.y, z: near.z }, { x: near.x + ahead.x, y: near.y + ahead.y, z: near.z + ahead.z })
  }

  return { draw, project, cityAt }
}

const ROLE_COLOURS: Record<RoleKind, [number, number, number]> = {
  rifleman: [0.8, 0.2, 0.2],
  marksman: [0.55, 0.2, 0.6],
  heavy: [0.45, 0.1, 0.1],
  engineer: [0.9, 0.5, 0.15],
}

// ---------- The city ----------

function drawCity(scene: Scene, city: City, paint: Paint): Mesh[] {
  // The ground: one mesh following the height grid.
  const size = city.half * 2
  const n = size / GROUND_STEP + 1
  const positions: number[] = []
  const indices: number[] = []
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) positions.push(i * GROUND_STEP - city.half, city.heights[i * n + j]!, j * GROUND_STEP - city.half)
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j
      indices.push(a, a + n, a + 1, a + 1, a + n, a + n + 1)
    }
  const ground = new Mesh('ground', scene)
  const data = new VertexData()
  data.positions = positions
  data.indices = indices
  const normals: number[] = []
  VertexData.ComputeNormals(positions, indices, normals)
  data.normals = normals
  data.applyToMesh(ground)
  const grass = new StandardMaterial('ground', scene)
  grass.diffuseColor = new Color3(0.42, 0.5, 0.36)
  grass.specularColor = Color3.Black()
  grass.backFaceCulling = false
  ground.material = grass

  // Walls and roofs: every solid box, merged into one mesh so it draws quickly.
  const boxes = city.boxes.map((b, i) => {
    const m = CreateBox(`b${i}`, { width: b.max.x - b.min.x, height: b.max.y - b.min.y, depth: b.max.z - b.min.z }, scene)
    m.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2)
    return m
  })
  const buildings = Mesh.MergeMeshes(boxes, true, true)
  if (buildings) buildings.material = paint(0.72, 0.7, 0.66)
  return buildings ? [ground, buildings] : [ground]
}

// ---------- The city in the Scanner ----------

// Each surface is one flat square, coloured by what the team knows of it:
//   never seen   not drawn
//   Mapped       dark blue (seen before)
//   Observed     bright blue (someone on the team can see it now)
const OBSERVED_BLUE: Record<'ground' | 'wall' | 'roof', [number, number, number]> = {
  ground: [0.12, 0.38, 0.68],
  wall: [0.3, 0.7, 1.0],
  roof: [0.45, 0.82, 1.0],
}
const MAPPED_SHARE = 0.35 // how bright Mapped is next to Observed

function scannerCity(scene: Scene, city: City) {
  // Four corners for every surface, built once. Only the indices and colours change.
  const positions: number[] = []
  const shades: number[] = [] // how light each surface is, so walls facing different ways read apart
  for (const s of city.surfaces) {
    for (const c of cornersOf(city, s)) positions.push(c.x, c.y, c.z)
    shades.push(s.kind === 'wall' ? 0.75 + 0.25 * (s.normal.x * 0.6 + s.normal.z * 0.8 + 1) / 2 : 1)
  }
  const mesh = new Mesh('scanner-city', scene)
  mesh.setVerticesData(VertexBuffer.PositionKind, positions, false)
  mesh.setVerticesData(VertexBuffer.ColorKind, new Array((positions.length / 3) * 4).fill(0), true)
  mesh.setIndices([])
  const material = new StandardMaterial('scanner-city', scene)
  material.disableLighting = true
  material.diffuseColor = Color3.White()
  material.emissiveColor = Color3.White()
  material.backFaceCulling = false
  mesh.material = material
  mesh.setEnabled(false)

  const index = new Map<SurfaceId, number>(city.surfaces.map((s, i) => [s.id, i]))
  let drawnMapped = -1
  let drawnObserved: SurfaceId[] = []
  let shown: number[] = []

  return {
    mesh,
    /** Draws what's newly Mapped or Observed. Cheap when nothing has changed. */
    update(mapped: Set<SurfaceId>, observed: SurfaceId[]) {
      if (mapped.size === drawnMapped && observed === drawnObserved) return
      const bright = new Set(observed)
      if (mapped.size !== drawnMapped || observed.some((id) => !mapped.has(id))) {
        shown = [...new Set([...mapped, ...observed])].map((id) => index.get(id)).filter((i): i is number => i !== undefined)
        const indices: number[] = []
        for (const i of shown) indices.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3)
        mesh.setIndices(indices)
        drawnMapped = mapped.size
      }
      drawnObserved = observed
      const colours = new Float32Array((positions.length / 3) * 4)
      for (const i of shown) {
        const s = city.surfaces[i]!
        const share = (bright.has(s.id) ? 1 : MAPPED_SHARE) * shades[i]!
        const [r, g, b] = OBSERVED_BLUE[s.kind]
        for (let k = 0; k < 4; k++) colours.set([r * share, g * share, b * share, 1], (i * 4 + k) * 4)
      }
      mesh.updateVerticesData(VertexBuffer.ColorKind, colours)
    },
  }
}

/** A surface's four corners, going round. */
function cornersOf(city: City, s: { kind: 'ground' | 'wall' | 'roof'; centre: Vec3; normal: Vec3; width: number; height: number }): Vec3[] {
  const { centre: c, width: w, height: h } = s
  if (s.kind === 'ground') {
    // A cell of the ground, following its slope, just above it so it doesn't flicker.
    const at = (x: number, z: number) => ({ x, y: groundHeight(city, x, z) + 0.05, z })
    return [at(c.x - w / 2, c.z - h / 2), at(c.x + w / 2, c.z - h / 2), at(c.x + w / 2, c.z + h / 2), at(c.x - w / 2, c.z + h / 2)]
  }
  if (s.kind === 'roof')
    return [{ x: c.x - w / 2, y: c.y, z: c.z - h / 2 }, { x: c.x + w / 2, y: c.y, z: c.z - h / 2 }, { x: c.x + w / 2, y: c.y, z: c.z + h / 2 }, { x: c.x - w / 2, y: c.y, z: c.z + h / 2 }]
  // A wall: it runs along x if it faces north or south, along z if it faces east or west.
  const along = Math.abs(s.normal.z) > 0.5 ? { x: w / 2, z: 0 } : { x: 0, z: w / 2 }
  const [low, high] = [c.y - h / 2, c.y + h / 2]
  return [
    { x: c.x - along.x, y: low, z: c.z - along.z },
    { x: c.x + along.x, y: low, z: c.z + along.z },
    { x: c.x + along.x, y: high, z: c.z + along.z },
    { x: c.x - along.x, y: high, z: c.z - along.z },
  ]
}

// ---------- The Truck ----------

function truckDrawing(scene: Scene, paint: Paint) {
  const root = new TransformNode('truck', scene)
  let drawn = ''
  let parts: Mesh[] = []
  return {
    update(view: View) {
      const { truck } = view
      root.position.set(truck.position.x, truck.position.y, truck.position.z)
      root.rotation.y = truck.heading
      const now = `${truck.size}|${truck.modules.map((m) => `${m.kind}${m.slot.x},${m.slot.y},${m.slot.z}${m.state}`).join(';')}`
      if (now === drawn) return
      drawn = now
      for (const p of parts) p.dispose()
      parts = []
      const { grid } = TRUCK_SIZES[truck.size]!
      const [width, length, height] = [grid.x * SLOT, grid.z * SLOT, grid.y]
      const add = (m: Mesh, x: number, y: number, z: number) => { m.parent = root; m.position.set(x, y, z); parts.push(m) }
      const body = paint(0.55, 0.58, 0.52)
      // Each box stands on the height given.
      add(box(scene, width, CHASSIS, length + CAB, body), 0, 0, CAB / 2)
      add(box(scene, width, height, CAB, paint(0.35, 0.4, 0.45)), 0, CHASSIS, length / 2 + CAB / 2) // the Cab
      add(box(scene, 0.1, height, length, body), -width / 2 + 0.05, CHASSIS, 0) // the sides
      add(box(scene, 0.1, height, length, body), width / 2 - 0.05, CHASSIS, 0)
      add(box(scene, width, 0.1, length, body), 0, CHASSIS + height - 0.1, 0) // the roof
      for (const m of truck.modules) {
        if (m.state === 'planned') continue
        const s = MODULES[m.kind].size
        const colour = m.state === 'working' ? paint(0.3, 0.5, 0.6) : paint(0.6, 0.6, 0.3)
        add(box(scene, s.x * SLOT - 0.1, s.y - 0.1, s.z * SLOT - 0.1, colour),
          (m.slot.x + s.x / 2 - grid.x / 2) * SLOT, CHASSIS + m.slot.y + 0.05, (m.slot.z + s.z / 2 - grid.z / 2) * SLOT)
      }
    },
  }
}

// ---------- Shapes ----------

type Paint = (r: number, g: number, b: number) => StandardMaterial

/** One material per colour, shared. */
function cachedPaint(scene: Scene): Paint {
  const made = new Map<string, StandardMaterial>()
  return (r, g, b) => {
    const key = `${r},${g},${b}`
    let m = made.get(key)
    if (!m) {
      m = new StandardMaterial(key, scene)
      m.diffuseColor = new Color3(r, g, b)
      m.specularColor = new Color3(0.05, 0.05, 0.05)
      made.set(key, m)
    }
    return m
  }
}

/** A box standing on the ground at its position. */
function box(scene: Scene, width: number, height: number, depth: number, material: StandardMaterial): Mesh {
  const m = CreateBox('box', { width, height, depth }, scene)
  m.bakeTransformIntoVertices(Matrix.Translation(0, height / 2, 0))
  m.material = material
  return m
}

const person = (scene: Scene, material: StandardMaterial) => box(scene, 0.7, SHAPES.player.height, 0.5, material)
const lying = (scene: Scene, material: StandardMaterial) => box(scene, 0.6, 0.4, 1.7, material)

function cylinder(scene: Scene, radius: number, height: number, material: StandardMaterial): Mesh {
  const m = CreateCylinder('cylinder', { diameter: radius * 2, height }, scene)
  m.bakeTransformIntoVertices(Matrix.Translation(0, height / 2, 0))
  m.material = material
  return m
}

function sphere(scene: Scene, radius: number, material: StandardMaterial): Mesh {
  const m = CreateSphere('sphere', { diameter: radius * 2 }, scene)
  m.material = material
  return m
}

/** Lit by itself, for tracers, muzzle flashes and Pings. */
function glow(scene: Scene, r: number, g: number, b: number, alpha = 1): StandardMaterial {
  const key = `glow ${r},${g},${b},${alpha}`
  const made = scene.getMaterialByName(key) as StandardMaterial | null
  if (made) return made
  const m = new StandardMaterial(key, scene)
  m.emissiveColor = new Color3(r, g, b)
  m.diffuseColor = Color3.Black()
  m.disableLighting = true
  m.alpha = alpha
  return m
}

// ---------- People and guns ----------

/** As big as they are to hit (SHAPES.stranded), with their gun held out in front. */
function strandedWith(scene: Scene, material: StandardMaterial, gun: WeaponKind | null, paint: Paint): Mesh {
  const { radius, height } = SHAPES.stranded
  const body = box(scene, radius * 1.8, height, radius * 1.2, material)
  if (gun) {
    const g = gunMesh(scene, gun, paint)
    g.parent = body
    const { hold } = GUN_MODELS[gun]
    const up = hold === 'hip' ? 0.5 : hold === 'shoulder' ? 0.8 : 0.66
    g.position.set(radius * 0.7, height * up, radius * 0.6)
  }
  return body
}

/** A gun built from its parts (gun-models.ts), all hung on one invisible root. */
function gunMesh(scene: Scene, kind: WeaponKind, paint: Paint): Mesh {
  const root = new Mesh(`gun ${kind}`, scene)
  for (const part of GUN_MODELS[kind].parts) {
    const m = 'box' in part
      ? CreateBox('part', { width: part.box[0], height: part.box[1], depth: part.box[2] }, scene)
      : CreateCylinder('part', { diameterTop: part.tip ? 0 : part.tube[0], diameterBottom: part.tube[0], height: part.tube[1], tessellation: 12 }, scene)
    if ('tube' in part) m.rotation.x = Math.PI / 2 // cylinders stand up; lay them along z, a tip pointing forwards
    m.position.set(...part.at)
    m.material = paint(...part.colour)
    m.parent = root
  }
  return root
}

/** Your own gun, in the bottom right of the view: raised to the middle when aiming, and kicking back when it fires. */
function gunInHands(scene: Scene, camera: UniversalCamera, paint: Paint) {
  const holder = new TransformNode('hands', scene)
  holder.parent = camera
  let mesh: Mesh | null = null
  let kind: WeaponKind | null = null
  let kickedAt = -Infinity
  const flash = sphere(scene, 0.06, glow(scene, 1, 0.9, 0.5))
  flash.parent = holder
  flash.renderingGroupId = 1
  flash.setEnabled(false)
  return {
    update(now: WeaponKind | null, aiming: boolean, time: number) {
      if (now !== kind) {
        mesh?.dispose()
        mesh = now ? gunMesh(scene, now, paint) : null
        if (mesh) {
          mesh.parent = holder
          for (const part of mesh.getChildMeshes()) part.renderingGroupId = 1 // drawn over walls, so it never pokes through one
        }
        kind = now
      }
      if (!kind) { flash.setEnabled(false); return }
      const { muzzle, hold } = GUN_MODELS[kind]
      const raised = aiming && hold !== 'hip'
      const kick = Math.max(0, 1 - (time - kickedAt) / 90) * (hold === 'shoulder' ? 0.12 : 0.06) // back, for 90 ms
      const at = raised ? HELD.aiming : HELD[hold]
      holder.position.set(at[0], at[1], at[2] - kick)
      flash.position.set(0, 0, muzzle + 0.05)
      flash.setEnabled(time - kickedAt < 50)
    },
    kick(time: number) { kickedAt = time },
    showing: () => kind !== null,
    /** Where your bullets seem to come from. */
    muzzle(): Vector3 {
      holder.computeWorldMatrix(true)
      return Vector3.TransformCoordinates(new Vector3(0, 0, kind ? GUN_MODELS[kind].muzzle : 0), holder.getWorldMatrix())
    },
  }
}

/** Where your gun sits in front of your eyes (right, up, forwards), however it's carried. Aiming brings it to the middle. */
const HELD = {
  hands: [0.2, -0.2, 0.3],
  hip: [0.28, -0.34, 0.32],
  shoulder: [0.3, -0.22, 0.45],
  aiming: [0, -0.1, 0.22],
} as const

// ---------- Pings ----------

const PING_COLOURS: Record<PingMeaning, [number, number, number]> = {
  go: [0.3, 0.8, 1],
  danger: [1, 0.6, 0.1],
  enemy: [1, 0.2, 0.2],
  loot: [1, 0.85, 0.2],
  defend: [0.4, 1, 0.4],
}

/** A tall, thin column of light, so a Ping can be seen from across the city. */
function pingPillar(scene: Scene, meaning: PingMeaning): Mesh {
  const m = cylinder(scene, 0.12, 30, glow(scene, ...PING_COLOURS[meaning], 0.6))
  return m
}
