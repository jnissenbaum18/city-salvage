// The browser page: connects to the server and reads the keyboard and mouse. Built by: npm run build
// The 3D drawing is in draw.ts, everything over it in hud.ts, what E does in interact.ts, Scanner Mode in scanner.ts, and what the client knows
// in client.ts.
//
// Controls: WASD to walk, Shift to sprint, the mouse once captured, two fingers on a trackpad, or the arrow keys to look, Space to jump, any mouse button to
// fire, Q (held) to aim, R to reload, 1-3 to pick a gun, E to use what's in front of you, G to Ping, I for the inventory.
// In the Cab, Tab changes seats. The passenger seat is Scanner Mode, where clicks select and order (scanner.ts),
// two fingers or WASD pan the map and a pinch zooms it.

import { TICKS_PER_SECOND, vec, type Vec3 } from '../sim/basics.ts'
import { buildCity, hasLineOfSight } from '../sim/city/index.ts'
import { CITY } from '../sim/content/map.ts'
import { EYE } from '../sim/systems/aim.ts'
import type { Gear } from '../sim/world.ts'
import { createClient, type Renderer, type Screen, type State } from './client.ts'
import { createDrawing, type Look } from './draw.ts'
import { createHud } from './hud.ts'
import { actionFor, pingMeaning, type Action } from './interact.ts'
import { createScanner } from './scanner.ts'

const canvas = document.getElementById('game') as HTMLCanvasElement

// ---------- Who you are ----------

/** The party is the end of the link, so sharing the link brings friends into it. */
const url = new URL(location.href)
const party = url.searchParams.get('party') ?? Math.random().toString(36).slice(2, 8)
url.searchParams.set('party', party)
history.replaceState(null, '', url)

// Not crypto.randomUUID: browsers only offer it on https or localhost, and friends on the same Wi-Fi join over plain http.
const token = localStorage.getItem('token') ?? [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('')
localStorage.setItem('token', token)
const name = (url.searchParams.get('name') ?? localStorage.getItem('name') ?? askName()).slice(0, 24)
localStorage.setItem('name', name)

function askName(): string {
  const random = `Salvager ${Math.floor(Math.random() * 900) + 100}`
  try { return prompt('Your name?') || random } catch { return random } // some browsers can't prompt
}

// ---------- Keys and mouse ----------

const look: Look = { yaw: 0, pitch: 0, aim: false }
const held = new Set<string>()
let firing = false
/**
 * A tap can press and let go between two ticks, so a press is remembered until the next tick has sent it.
 * Otherwise a quick click on a trackpad would never fire.
 */
const tapped = { fire: false, jump: false }
let inventoryOpen = false
const SENSITIVITY = 0.0025
const TURNING = 2.5 // radians a second, with the arrow keys
const SWIPING = 0.005 // radians for each pixel two fingers slide on a trackpad
/** Playing once the page has your keys: after a click on it. The mouse only looks around once it's captured too. */
const playing = () => document.activeElement === canvas && !inventoryOpen
const captured = () => document.pointerLockElement === canvas
/** In the passenger seat, the mouse is for the map rather than for looking and shooting. */
const scanning = () => screenNow === 'scanner'
/** Where the pointer is on the canvas, in CSS pixels. */
const onCanvas = (e: PointerEvent) => {
  const box = canvas.getBoundingClientRect()
  return { x: e.clientX - box.left, y: e.clientY - box.top }
}

addEventListener('keydown', (e) => {
  if (e.code === 'Tab' && stateNow?.view?.you.place.at === 'cab') e.preventDefault() // Tab changes seats, not focus
  held.add(e.code)
  if (e.code === 'Space') tapped.jump = true
  if (!e.repeat) pressed(e.code)
})
addEventListener('keyup', (e) => held.delete(e.code))
canvas.addEventListener('blur', () => { held.clear(); firing = false })
// Pointer events, not mouse events: Babylon.js cancels pointerdown on the canvas, and then the browser sends no mousedown.
canvas.addEventListener('pointerdown', (e) => {
  canvas.focus()
  if (scanning()) return scanner.down(onCanvas(e), e.shiftKey)
  // Every click fires, with any button, including the one that gives the game the keys: some browsers (and the
  // Claude app's browser pane) take the keys away whenever you click elsewhere, and a stray shot does no harm.
  if (!captured()) capture()
  if (!inventoryOpen) firing = tapped.fire = true
})
addEventListener('pointermove', (e) => { if (scanning()) scanner.move(onCanvas(e)) })
addEventListener('pointerup', (e) => {
  firing = false
  if (scanning() && stateNow?.view) scanner.up(onCanvas(e), stateNow.view)
})
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
addEventListener('mousemove', (e) => {
  if (!captured()) return
  turn(e.movementX * SENSITIVITY, -e.movementY * SENSITIVITY)
})

/**
 * Two fingers on a trackpad (or a scroll wheel) look around, so the cursor stays free. A trackpad sends this as
 * scrolling. With the Mac's natural scrolling, the view follows the fingers: slide right to look right, up to look up.
 * Pinching (sent as scrolling with Ctrl held) is left alone.
 */
canvas.addEventListener('wheel', (e) => {
  e.preventDefault() // otherwise a sideways swipe goes back a page
  const pixels = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1
  if (scanning()) {
    // In the Scanner two fingers drag the map, and a pinch zooms it.
    if (e.ctrlKey) scanner.zoom(e.deltaY * pixels)
    else scanner.slide(e.deltaX * pixels, e.deltaY * pixels)
    return
  }
  if (e.ctrlKey || !stateNow?.view || inventoryOpen) return
  turn(-e.deltaX * pixels * SWIPING, e.deltaY * pixels * SWIPING)
}, { passive: false })

function turn(yaw: number, pitch: number): void {
  look.yaw += yaw
  look.pitch = Math.max(-1.5, Math.min(1.5, look.pitch + pitch))
}

function capture(): void {
  try { void canvas.requestPointerLock()?.catch?.(() => {}) } catch { /* not allowed here: the keys still work */ }
}

const axis = (plus: string, minus: string) => (held.has(plus) ? 1 : 0) - (held.has(minus) ? 1 : 0)

/** Keys that do one thing when pressed, rather than while held. */
function pressed(code: string): void {
  const view = stateNow?.view
  if (!view || view.phase.name === 'ended') return
  if (code === 'KeyI' || (code === 'Escape' && inventoryOpen)) return setInventory(!inventoryOpen && code === 'KeyI')
  if (!playing()) return
  const command = (c: Parameters<typeof client.send>[0] & { type: 'command' }) => client.send(c)
  if (code === 'Tab' && view.you.place.at === 'cab') command({ type: 'command', command: { type: 'switchSeat' } })
  if (code === 'Escape' && scanning()) scanner.escape()
  if (code === 'KeyR') command({ type: 'command', command: { type: 'reload' } })
  if (code === 'KeyE' && action) {
    if ('command' in action) command({ type: 'command', command: action.command })
    else setInventory(true)
  }
  if (code === 'KeyG' && stateNow?.predicted) {
    const feet = stateNow.predicted.position
    const meaning = pingMeaning(view, vec(feet.x, feet.y + EYE, feet.z), look)
    command({ type: 'command', command: { type: 'pingAim', meaning } })
  }
  const slot = ['Digit1', 'Digit2', 'Digit3'].indexOf(code)
  const gun = view.you.inventory.filter((i): i is Gear => 'id' in i)[slot]
  if (gun) command({ type: 'command', command: { type: 'equip', gear: gun.id } })
}

/** The inventory frees the mouse to click its buttons; closing it goes back to playing. */
function setInventory(open: boolean): void {
  inventoryOpen = open
  held.clear()
  firing = false
  if (open) document.exitPointerLock()
  else {
    canvas.focus()
    capture()
  }
}

// ---------- The connection ----------

let socket: WebSocket | null = null
/** The client's state as of the last frame. */
let stateNow: State | null = null
let inMatch = false
/** What E would do now. */
let action: Action | null = null
let screenNow: Screen | null = null

const city = buildCity(CITY) // the same city the server builds, from the same map file
const scanner = createScanner((command) => client.send({ type: 'command', command }), {
  project: (at) => drawing.project(at),
  cityAt: (x, y) => drawing.cityAt(x, y),
})
const drawing = createDrawing(canvas, city, () => look, () => scanner.camera)
const hud = createHud((message) => client.send(message), () => client.closeEndScreen(), () => setInventory(false), scanner)
const renderer: Renderer = {
  draw(screen, s) {
    // Joining or rejoining a match, carry on looking where the server says you were.
    if (s.view && !inMatch) {
      look.yaw = s.view.you.input.yaw
      look.pitch = s.view.you.input.pitch
    }
    inMatch = s.view !== null
    if (!inMatch || (screen !== 'firstPerson' && inventoryOpen)) inventoryOpen = false
    stateNow = s
    if (screen === 'scanner' && s.view) {
      if (screenNow !== 'scanner') {
        scanner.open(s.view) // looking at the Truck
        document.exitPointerLock()
      }
      scanner.tidy(s.view)
    }
    screenNow = screen
    action = s.view && s.view.phase.name !== 'ended' ? actionFor(s.view, s.predicted, look) : null
    drawing.draw(screen, s)
    const feet = s.predicted?.position
    const eye = feet && vec(feet.x, feet.y + EYE, feet.z)
    const canSee = (at: Vec3) => eye !== undefined && hasLineOfSight(city, eye, at)
    hud.show({ screen, state: s, action, inventoryOpen, playing: playing(), project: drawing.project, canSee })
  },
}
const client = createClient((text) => { if (socket?.readyState === WebSocket.OPEN) socket.send(text) }, renderer, city)

function connect(): void {
  socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/play`)
  socket.onopen = () => client.send({ type: 'join', party, token, name })
  socket.onmessage = (e) => client.receive(String(e.data))
  socket.onclose = () => setTimeout(connect, 2000) // the token lets you back into your match
}
connect()

// What you hold goes to the server once a tick, in a match.
setInterval(() => {
  if (!stateNow?.view || stateNow.view.phase.name === 'ended') return
  if (scanning() && playing()) scanner.pan(axis('KeyD', 'KeyA'), axis('KeyW', 'KeyS'), 1 / TICKS_PER_SECOND)
  const on = playing() && !scanning() // in the Scanner the keys move the map, not you
  if (on) {
    turn(axis('ArrowRight', 'ArrowLeft') * TURNING / TICKS_PER_SECOND, axis('ArrowUp', 'ArrowDown') * TURNING / TICKS_PER_SECOND)
  }
  look.aim = on && held.has('KeyQ')
  client.hold({
    forward: on ? axis('KeyW', 'KeyS') : 0,
    right: on ? axis('KeyD', 'KeyA') : 0,
    yaw: look.yaw,
    pitch: look.pitch,
    jump: on && (held.has('Space') || tapped.jump),
    fire: on && (firing || tapped.fire),
    aim: look.aim,
    sprint: on && (held.has('ShiftLeft') || held.has('ShiftRight')),
  })
  tapped.fire = tapped.jump = false
}, 1000 / TICKS_PER_SECOND)

function frame(): void {
  client.frame()
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
