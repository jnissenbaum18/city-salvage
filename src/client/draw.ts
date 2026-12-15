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
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder.js'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder.js'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import type { Vec3 } from '../sim/basics.ts'
import { GROUND_STEP, type City } from '../sim/city/plan.ts'
import { MODULES, SHAPES, TRUCK_SIZES, type RoleKind } from '../sim/content/index.ts'
import { CAB, CHASSIS, SLOT } from '../sim/systems/truck-back.ts'
import type { Entity } from '../sim/world.ts'
import type { View } from '../sim/view.ts'
import type { Renderer, Screen, State } from './client.ts'

const EYE = 1.6 // as in aim.ts
const SMOOTHING = 0.35 // how far others move towards where the server says they are, each frame

export type Look = { yaw: number; pitch: number }

/** `look` says where you're looking right now, which is ahead of what the server has heard. */
export function createDrawing(canvas: HTMLCanvasElement, city: City, look: () => Look): Renderer {
  const engine = new Engine(canvas, true)
  const scene = new Scene(engine)
  scene.clearColor = new Color4(0.62, 0.72, 0.82, 1)
  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogDensity = 0.004
  scene.fogColor = new Color3(0.62, 0.72, 0.82)
  new HemisphericLight('sky', new Vector3(0.2, 1, 0.1), scene).intensity = 0.75
  new DirectionalLight('sun', new Vector3(-0.4, -1, -0.3), scene).intensity = 0.6

  const camera = new UniversalCamera('eye', new Vector3(0, 2, 0), scene)
  camera.minZ = 0.05
  camera.fov = 1.2
  camera.inputs.clear() // the game turns it, not Babylon

  const paint = cachedPaint(scene)
  drawCity(scene, city, paint)
  const truck = truckDrawing(scene, paint)
  const things = new Map<string, { mesh: Mesh; shape: string }>()

  addEventListener('resize', () => engine.resize())

  function draw(screen: Screen, state: State): void {
    const { view } = state
    if (!view) {
      scene.render()
      return
    }
    truck.update(view)
    syncThings(view, state.you)
    placeCamera(screen, state, look(), view)
    scene.render()
  }

  function placeCamera(screen: Screen, state: State, look: Look, view: View): void {
    const you = view.you
    const body = state.predicted ?? (you.place.at === 'foot' || you.place.at === 'downed' ? you.place.body : null)
    const at = body?.position ?? view.truck.position
    if (screen === 'firstPerson') {
      camera.position.set(at.x, at.y + EYE, at.z)
      camera.rotation.set(-look.pitch, look.yaw, 0)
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

  /** Teammates and every thing in view: added, moved towards where they are, and removed when gone. */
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
    for (const [key, it] of things) if (!seen.has(key)) { it.mesh.dispose(); things.delete(key) }
  }

  function lookOf(e: Entity): { shape: string; make: () => Mesh; yaw?: number } | null {
    switch (e.kind) {
      case 'stranded': {
        const colour = ROLE_COLOURS[e.role]
        return e.downed
          ? { shape: 'downed', make: () => lying(scene, paint(...colour)) }
          : { shape: 'standing', make: () => person(scene, paint(...colour)), yaw: e.input.yaw }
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
      case 'projectile': return { shape: 'projectile', make: () => sphere(scene, 0.25, paint(1, 0.5, 0.1)) }
      case 'falling': return { shape: 'falling', make: () => cylinder(scene, SHAPES.fallingWreckage.radius, 0.1, paint(1, 0.3, 0.1)) } // where it will land
    }
  }

  return { draw }
}

const ROLE_COLOURS: Record<RoleKind, [number, number, number]> = {
  rifleman: [0.8, 0.2, 0.2],
  marksman: [0.55, 0.2, 0.6],
  heavy: [0.45, 0.1, 0.1],
  engineer: [0.9, 0.5, 0.15],
}

// ---------- The city ----------

function drawCity(scene: Scene, city: City, paint: Paint): void {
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
