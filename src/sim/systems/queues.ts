// The Operator's three queues. Each works through its jobs one at a time, side by side with the others,
// and keeps going with nobody in the Cab.
//
//   fabrication   items, turrets and Units, at the Fabricator (pauses while there isn't a working one)
//   construction  building and deconstructing Modules, and Truck Expansion
//   research      the tech tree
//
// Jobs are paid for when queued and refunded in full when cancelled.
// A locked job can only be cancelled by the player who queued it.

import { seconds, vec, type JobId, type ModuleId, type Vec3 } from '../basics.ts'
import type { HandlersFor, Rejection } from '../commands.ts'
import { boost, boostsOf, researched } from '../boosts.ts'
import { MODULES, RECIPES, RESEARCH, TRUCK_SIZES, type Cost, type ModuleKind, type TechKind } from '../content/index.ts'
import { addModule, addUnit, besideTruck, findModule, newId, workingModules, type Construction, type Job, type Module, type Player, type World } from '../world.ts'
import { dropOnGround, fitsInTruck, newItem, payFromTruck, refundToTruck, storeInTruck } from './items.ts'
import { throwOffTurret } from './players.ts'

// ---------- Working through them ----------

export function tickQueues(world: World): void {
  const { fabrication, construction, research } = world.queues
  if (workingModules(world, 'fabricator').length > 0)
    advance(fabrication, boost(world, 'fabricationSpeed'), () => {}, (job) => finishFabrication(world, job.what))
  advance(construction, boost(world, 'constructionSpeed'), (job) => startConstruction(world, job.what), (job) => finishConstruction(world, job))
  advance(research, boost(world, 'researchSpeed'), () => {}, (job) => finishResearch(world, job.what))
}

/**
 * `speed` is how many ticks of work get done each tick: more than one once Research has sped the queue up.
 * `finish` returns false if there's nowhere for the result to go yet. The job then waits, holding up the queue.
 */
function advance<T>(queue: Job<T>[], speed: number, start: (job: Job<T>) => void, finish: (job: Job<T>) => boolean): void {
  const job = queue[0]
  if (!job) return
  if (!job.started) {
    job.started = true
    start(job)
  }
  job.ticksLeft = Math.max(0, job.ticksLeft - speed)
  if (job.ticksLeft === 0 && finish(job)) queue.shift()
}

/** Extra health counts at once: the Truck, every Unit and every player gain their share of it. */
function finishResearch(world: World, tech: TechKind): boolean {
  world.researched.push(tech)
  const { truckHealth = 1, unitHealth = 1, playerHealth = 1 } = boostsOf(tech)
  world.truck.hp *= truckHealth
  for (const e of world.entities.values()) if (e.kind === 'unit' && e.crew === null) e.hp *= unitHealth
  for (const p of world.players.values()) p.hp *= playerHealth
  return true
}

function finishFabrication(world: World, recipe: keyof typeof RECIPES): boolean {
  const { makes } = RECIPES[recipe]
  if ('unit' in makes) {
    addUnit(world, makes.unit, besideTruck(world))
    return true
  }
  if ('turret' in makes) {
    const mount = workingModules(world, 'turretMount').find((m) => m.turret === 'none')
    if (mount) mount.turret = makes.turret
    return mount !== undefined
  }
  const item = newItem(world, makes.item, makes.count)
  return fitsInTruck(world, item) && storeInTruck(world, item) === null
}

function startConstruction(world: World, work: Construction): void {
  // An Expansion that has started is what keeps the Truck still: see expansionUnderWay.
  if (work.do === 'expand') return
  const module = findModule(world, work.module)
  if (module) module.state = work.do === 'build' ? 'building' : 'deconstructing'
}

function finishConstruction(world: World, { what }: Job<Construction>): boolean {
  if (what.do === 'expand') {
    world.truck.size++
    return true
  }
  const module = findModule(world, what.module)
  if (!module) return true
  if (what.do === 'build') {
    module.state = 'working'
    return true
  }
  // Anything put in it after it was queued goes elsewhere in the Truck, or on the ground if there's no room.
  for (const item of module.contents) {
    const left = storeInTruck(world, item)
    if (left) dropOnGround(world, [left], besideTruck(world))
  }
  removeModule(world, module)
  refundToTruck(world, discounted(world, MODULES[module.kind].cost))
  return true
}

export function expansionUnderWay(world: World): boolean {
  const job = world.queues.construction[0]
  return job !== undefined && job.started && job.what.do === 'expand'
}

/** Also drops any job about this Module. Whoever calls this decides about refunds. */
export function removeModule(world: World, module: Module): void {
  throwOffTurret(world, module.id)
  world.truck.modules = world.truck.modules.filter((m) => m !== module)
  world.queues.construction = world.queues.construction.filter((j) => j.what.do === 'expand' || j.what.module !== module.id)
}

// ---------- Adding to them ----------

/** Mass Fabrication makes Fabrication and Construction cheaper, but not Research. */
function enqueue<T>(world: World, player: Player, queue: Job<T>[], it: { cost: Cost; seconds: number }, what: () => T): Rejection {
  const cost = queue === (world.queues.research as unknown) ? it.cost : discounted(world, it.cost)
  if (!payFromTruck(world, cost)) return 'Not enough Salvage in the Truck'
  queue.push({ id: newId(world), what: what(), paid: cost, by: player.id, locked: false, started: false, ticksLeft: seconds(it.seconds) })
  return null
}

/** What something costs today. Deconstructing refunds the same, so building and scrapping never makes Salvage. */
const discounted = (world: World, cost: Cost): Cost =>
  Object.fromEntries(Object.entries(cost).map(([kind, n]) => [kind, Math.ceil(n * boost(world, 'buildCost'))]))

const missing = (world: World, needs: TechKind | null): Rejection =>
  needs === null || researched(world, needs) ? null : `Research ${RESEARCH[needs].name} first`

/** Null if the Module can go there. */
export function whyNotHere(world: World, kind: ModuleKind, slot: Vec3): Rejection {
  const { grid } = TRUCK_SIZES[world.truck.size]!
  const axes = ['x', 'y', 'z'] as const
  const { size } = MODULES[kind]
  if (axes.some((a) => !Number.isInteger(slot[a]) || slot[a] < 0 || slot[a] + size[a] > grid[a])) return "It doesn't fit in the Truck there"
  const taken = world.truck.modules.some((m) => axes.every((a) => slot[a] < m.slot[a] + MODULES[m.kind].size[a] && m.slot[a] < slot[a] + size[a]))
  return taken ? 'Something is already there' : null
}

const inQueueFor = (world: World, module: ModuleId): boolean =>
  world.queues.construction.some((j) => j.what.do !== 'expand' && j.what.module === module)

export function findJob(world: World, id: JobId): { queue: Job<unknown>[]; job: Job<unknown> } | null {
  for (const queue of Object.values(world.queues) as Job<unknown>[][]) {
    const job = queue.find((j) => j.id === id)
    if (job) return { queue, job }
  }
  return null
}

export const queueCommands: HandlersFor<
  'fabricate' | 'buildModule' | 'deconstructModule' | 'expandTruck' | 'research' | 'cancelJob' | 'lockJob' | 'requestBuild' | 'dismissRequest'
> = {
  fabricate(world, player, { recipe }) {
    const it = RECIPES[recipe]
    return missing(world, it.needs) ?? enqueue(world, player, world.queues.fabrication, it, () => recipe)
  },

  buildModule(world, player, { module: kind, slot }) {
    const it = MODULES[kind]
    return missing(world, it.needs) ?? whyNotHere(world, kind, slot)
      ?? enqueue<Construction>(world, player, world.queues.construction, it,
        () => ({ do: 'build', module: addModule(world, kind, vec(slot.x, slot.y, slot.z), 'planned').id }))
  },

  deconstructModule(world, player, { module: id }) {
    const module = findModule(world, id)
    if (!module || module.state !== 'working') return "It isn't built yet"
    if (inQueueFor(world, id)) return 'Already in the queue'
    if (module.contents.length > 0) return 'Empty it first'
    if (module.kind === 'launchPad' && world.rocket) return 'The Launch Pad has been Deployed'
    return enqueue<Construction>(world, player, world.queues.construction, { cost: {}, seconds: MODULES[module.kind].seconds / 2 }, () => ({ do: 'deconstruct', module: id }))
  },

  expandTruck(world, player) {
    const next = TRUCK_SIZES[world.truck.size + 1]
    if (!next) return 'The Truck is as big as it gets'
    if (world.queues.construction.some((j) => j.what.do === 'expand')) return 'Already in the queue'
    return missing(world, next.needs) ?? enqueue<Construction>(world, player, world.queues.construction, next, () => ({ do: 'expand' }))
  },

  research(world, player, { tech }) {
    if (researched(world, tech) || world.queues.research.some((j) => j.what === tech)) return 'Already researched or in the queue'
    // Something earlier in the same queue counts, so a whole branch can be queued at once.
    const queued = (need: TechKind) => world.queues.research.some((j) => j.what === need)
    const notYet = RESEARCH[tech].needs.find((need) => !queued(need) && !researched(world, need))
    return (notYet ? missing(world, notYet) : null) ?? enqueue(world, player, world.queues.research, RESEARCH[tech], () => tech)
  },

  cancelJob(world, player, { job: id }) {
    const found = findJob(world, id)
    if (!found) return "That isn't in a queue any more"
    const { queue, job } = found
    // A lock doesn't count while its owner is disconnected, or the queue could be stuck for good.
    const owner = world.players.get(job.by)
    if (job.locked && job.by !== player.id && owner?.connected) return `Locked by ${owner.name}`
    if (queue === world.queues.research && world.queues.research.some((j) => (RESEARCH[j.what].needs as readonly unknown[]).includes(job.what))) return 'Something later in the queue needs it'
    queue.splice(queue.indexOf(job), 1)
    refundToTruck(world, job.paid)
    if (queue === world.queues.construction) undoConstruction(world, job.what as Construction)
    return null
  },

  lockJob(world, player, { job: id, locked }) {
    const job = findJob(world, id)?.job
    if (!job) return "That isn't in a queue any more"
    if (job.by !== player.id) return 'Only the player who queued it can lock or unlock it'
    job.locked = locked
    return null
  },

  requestBuild(world, player, { wants }) {
    if (world.buildRequests.filter((r) => r.from === player.id).length >= 5) return 'You already have five requests waiting'
    world.buildRequests.push({ id: newId(world), from: player.id, wants })
    return null
  },
  dismissRequest(world, _player, { request }) {
    world.buildRequests = world.buildRequests.filter((r) => r.id !== request)
    return null
  },
}

function undoConstruction(world: World, work: Construction): void {
  if (work.do === 'expand') return
  const module = findModule(world, work.module)
  if (!module) return
  if (work.do === 'build') removeModule(world, module)
  else module.state = 'working'
}
