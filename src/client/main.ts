// The browser page: connects to the server, reads the keyboard and mouse, and shows the menus and HUD.
// The 3D drawing is in draw.ts; what the client knows is in client.ts. Built by: npm run build
//
// Controls: WASD to walk, the mouse (or the arrow keys) to look, Space to jump, left button to fire, right button to aim,
// R to reload, 1-3 to pick a gun, F to revive a Downed teammate, E to get in the Cab, Q to get out.

import { TICKS_PER_SECOND } from '../sim/basics.ts'
import { buildCity } from '../sim/city/index.ts'
import { BALANCE, ROLES, type Shout } from '../sim/content/index.ts'
import { CITY } from '../sim/content/map.ts'
import { heldWeapon, weaponStats } from '../sim/systems/gear.ts'
import type { GameEvent } from '../sim/events.ts'
import type { Gear } from '../sim/world.ts'
import type { View } from '../sim/view.ts'
import { createClient, type Renderer, type Screen, type State } from './client.ts'
import { createDrawing, type Look } from './draw.ts'

const $ = (id: string) => document.getElementById(id)!
const canvas = $('game') as HTMLCanvasElement

// ---------- Who you are ----------

/** The party is the end of the link, so sharing the link brings friends into it. */
const url = new URL(location.href)
const party = url.searchParams.get('party') ?? Math.random().toString(36).slice(2, 8)
url.searchParams.set('party', party)
history.replaceState(null, '', url)

const token = localStorage.getItem('token') ?? crypto.randomUUID()
localStorage.setItem('token', token)
const name = (url.searchParams.get('name') ?? localStorage.getItem('name') ?? askName()).slice(0, 24)
localStorage.setItem('name', name)

function askName(): string {
  const random = `Salvager ${Math.floor(Math.random() * 900) + 100}`
  try { return prompt('Your name?') || random } catch { return random } // some browsers can't prompt
}

// ---------- Keys and mouse ----------

const look: Look = { yaw: 0, pitch: 0 }
const held = new Set<string>()
const mouse = { fire: false, aim: false }
const SENSITIVITY = 0.0025
const TURNING = 2.5 // radians a second, with the arrow keys
/** Playing once the page has your keys: after a click on it. The mouse only looks around once it's captured too. */
const playing = () => document.activeElement === canvas
const captured = () => document.pointerLockElement === canvas

addEventListener('keydown', (e) => {
  held.add(e.code)
  if (!e.repeat) pressed(e.code)
})
addEventListener('keyup', (e) => held.delete(e.code))
canvas.addEventListener('blur', () => { held.clear(); mouse.fire = mouse.aim = false; clickedOnce = false })
document.addEventListener('pointerlockchange', () => { if (!captured()) clickedOnce = false })
canvas.addEventListener('mousedown', (e) => {
  canvas.focus()
  // The first click only captures the mouse. Where a browser won't allow that, the next click fires.
  if (!captured() && document.hasFocus() && !clickedOnce) {
    clickedOnce = true
    void canvas.requestPointerLock()?.catch?.(() => {})
    return
  }
  if (e.button === 0) mouse.fire = true
  if (e.button === 2) mouse.aim = true
})
addEventListener('mouseup', (e) => {
  if (e.button === 0) mouse.fire = false
  if (e.button === 2) mouse.aim = false
})
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
addEventListener('mousemove', (e) => {
  if (!captured()) return
  look.yaw += e.movementX * SENSITIVITY
  look.pitch = Math.max(-1.5, Math.min(1.5, look.pitch - e.movementY * SENSITIVITY))
})

let clickedOnce = false

const axis = (plus: string, minus: string) => (held.has(plus) ? 1 : 0) - (held.has(minus) ? 1 : 0)

/** Keys that do one thing when pressed, rather than while held. */
function pressed(code: string): void {
  const view = stateNow?.view
  if (!view || view.phase.name === 'ended') return
  if (code === 'KeyR') client.send({ type: 'command', command: { type: 'reload' } })
  if (code === 'KeyE') client.send({ type: 'command', command: { type: 'enterCab', seat: 'driver' } })
  if (code === 'KeyQ') client.send({ type: 'command', command: { type: 'leaveCab' } })
  if (code === 'KeyF') {
    const downed = view.team.filter((t) => t.place.at === 'downed' && t.position)
    const me = stateNow?.predicted?.position
    if (me && downed.length > 0) {
      const nearest = downed.reduce((a, b) => (dist(a.position!, me) <= dist(b.position!, me) ? a : b))
      client.send({ type: 'command', command: { type: 'revive', player: nearest.id } })
    }
  }
  const slot = ['Digit1', 'Digit2', 'Digit3'].indexOf(code)
  const gun = guns(view)[slot]
  if (gun) client.send({ type: 'command', command: { type: 'equip', gear: gun.id } })
}

const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)
const guns = (view: View) => view.you.inventory.filter((i): i is Gear => 'id' in i)

// ---------- The connection ----------

let socket: WebSocket | null = null
/** The client's state as of the last frame. */
let stateNow: State | null = null
let inMatch = false

const city = buildCity(CITY) // the same city the server builds, from the same map file
const drawing = createDrawing(canvas, city, () => look)
const renderer: Renderer = {
  draw(screen, s) {
    // Joining or rejoining a match, carry on looking where the server says you were.
    if (s.view && !inMatch) {
      look.yaw = s.view.you.input.yaw
      look.pitch = s.view.you.input.pitch
    }
    inMatch = s.view !== null
    stateNow = s
    drawing.draw(screen, s)
    showHud(screen, s)
    showPanel(screen, s)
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
  const on = playing()
  if (on) {
    look.yaw += axis('ArrowRight', 'ArrowLeft') * TURNING / TICKS_PER_SECOND
    look.pitch = Math.max(-1.5, Math.min(1.5, look.pitch + axis('ArrowUp', 'ArrowDown') * TURNING / TICKS_PER_SECOND))
  }
  client.hold({
    forward: on ? axis('KeyW', 'KeyS') : 0,
    right: on ? axis('KeyD', 'KeyA') : 0,
    yaw: look.yaw,
    pitch: look.pitch,
    jump: on && held.has('Space'),
    fire: on && mouse.fire,
    aim: on && mouse.aim,
  })
}, 1000 / TICKS_PER_SECOND)

function frame(): void {
  client.frame()
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)

// ---------- The HUD ----------

const FEED_SECONDS = 5
const feed: { text: string; until: number }[] = []
let lastView: View | null = null

function showHud(screen: Screen, s: State): void {
  const { view } = s
  const onFoot = screen === 'firstPerson'
  $('crosshair').hidden = !onFoot
  // Views come once a tick and frames faster, so a view is rarely missed here.
  if (view && view !== lastView) {
    lastView = view
    for (const e of view.events) {
      const text = say(e, view)
      if (text) feed.push({ text, until: performance.now() + FEED_SECONDS * 1000 })
    }
  }
  while (feed.length > 0 && (feed[0]!.until < performance.now() || feed.length > 6)) feed.shift()
  setText('feed', feed.map((f) => `<div>${escape(f.text)}</div>`).join(''))

  if (!view || screen === 'end') return setText('status', '')
  const you = view.you
  const lines = [`Health ${Math.ceil(you.hp)}`]
  const gun = heldWeapon(you)
  if (gun) {
    const stats = weaponStats(gun)
    const spare = you.inventory.reduce((n, i) => n + ('count' in i && i.item === stats.ammo ? i.count : 0), 0)
    lines.push(`${stats.name}  ${gun.loaded} / ${spare}${you.reloading ? '  reloading' : ''}`)
  }
  lines.push(`Truck ${Math.ceil(view.truck.hp)}`)
  if (!playing()) lines.push('Click to play')
  setText('status', escape(lines.join('\n')))
}

const SHOUTS: Record<Shout, string> = {
  contact: 'Contact!',
  truckSpotted: 'Truck spotted!',
  heardSomething: 'Heard something...',
  lostThem: 'Lost them.',
  reloading: 'Reloading!',
  manDown: 'Man down!',
  reviving: 'Getting you up!',
  buildingCover: 'Building cover!',
  fallingBack: 'Falling back!',
  forTheRocket: 'They\'re building a rocket! Go!',
}

function say(e: GameEvent, view: View): string | null {
  const who = (id: string) => (id === view.you.id ? 'You' : view.team.find((t) => t.id === id)?.name ?? 'Someone')
  switch (e.type) {
    case 'shout': {
      const by = view.entities.find((x) => x.id === e.by)
      return `${by?.kind === 'stranded' ? ROLES[by.role].name : 'Stranded'}: ${SHOUTS[e.says]}`
    }
    case 'commandRejected': return e.reason
    case 'playerDowned': return `${who(e.player)} went down`
    case 'playerRevived': return `${who(e.by)} revived ${who(e.player)}`
    case 'playerDied': return `${who(e.player)} died`
    case 'chat': return `${who(e.from)}: ${e.text}`
    default: return null
  }
}

// ---------- Menus and other screens ----------

function showPanel(screen: Screen, s: State): void {
  const { view, party } = s
  switch (screen) {
    case 'connecting': return setPanel('<div class="box"><h1>Connecting...</h1></div>')
    case 'refused': return setPanel(`<div class="box"><h1>Can't join</h1>${escape(s.refused ?? '')}</div>`)
    case 'lobby': {
      const me = party!.members.find((m) => m.id === s.you)
      return setPanel(`<div class="box"><h1>Party ${escape(party!.code)}</h1>
        ${party!.members.map((m) => `<div>${m.ready ? '✔' : '…'} ${escape(m.name)}</div>`).join('')}
        <button data-do="ready">${me?.ready ? 'Not ready' : 'Ready'}</button>
        <div><label><input type="checkbox" data-do="fill" ${party!.fill ? 'checked' : ''}> Let strangers fill empty places</label></div>
        <div class="hint">Share this page's link to bring friends.</div></div>`)
    }
    case 'matchQueue':
      return setPanel(`<div class="box"><h1>Finding a match...</h1><button data-do="ready">Leave the queue</button></div>`)
    case 'end': {
      const outcome = view!.phase.name === 'ended' ? view!.phase.outcome : null
      const text = outcome?.result === 'extraction' ? `Escaped: ${outcome.survivors.length} of ${view!.team.length + 1}` : 'The Truck was destroyed'
      return setPanel(`<div class="box"><h1>${text}</h1><button data-do="close">Back to the party</button></div>`)
    }
    case 'dead': {
      const place = view!.you.place
      const left = place.at === 'dead' ? Math.max(0, Math.ceil((place.respawnsAt - view!.tick) / TICKS_PER_SECOND)) : 0
      return setPanel(`<div class="box"><h1>You died</h1>Back at the Truck in ${left} s</div>`)
    }
    case 'downed': {
      const place = view!.you.place
      const { health, bleedSeconds } = BALANCE.downed
      const left = place.at === 'downed' ? Math.ceil((place.bleed / health) * bleedSeconds) : 0
      return setPanel(`<div class="box"><h1>Downed</h1>A teammate can revive you. You bleed out in ${left} s</div>`)
    }
    case 'drive': case 'scanner': case 'turret': case 'aboard':
      // Not built yet (pass 6, later). You can still drive from here: W and S, A and D. Q to get out.
      return setPanel(playing() ? '' : `<div class="box"><h1>${screen}: not drawn yet</h1>Click to play. Q to get out.</div>`)
    case 'firstPerson': return setPanel('')
  }
}

let panelNow = ''
function setPanel(html: string): void {
  if (html === panelNow) return
  panelNow = html
  $('panel').innerHTML = html
}

$('panel').addEventListener('click', (e) => {
  const action = (e.target as HTMLElement).dataset['do']
  const s = stateNow
  if (!s) return
  if (action === 'ready') {
    const me = s.party?.members.find((m) => m.id === s.you)
    client.send({ type: 'ready', ready: !me?.ready })
  }
  if (action === 'fill') client.send({ type: 'fill', fill: (e.target as HTMLInputElement).checked })
  if (action === 'close') client.closeEndScreen()
  if (!action && s.view && s.view.phase.name !== 'ended') canvas.focus()
})

const textNow = new Map<string, string>()
function setText(id: string, html: string): void {
  if (textNow.get(id) === html) return
  textNow.set(id, html)
  $(id).innerHTML = html
}

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)

