// The browser's side: connects, keeps the latest state, and shows the lobby or the match.

import type { ToClient, ToServer } from '../protocol.ts'
import type { TeamId } from '../sim/basics.ts'
import { knownFrom, type Known } from '../sim/shared/known.ts'
import { createBackdrop } from './backdrop.ts'
import { createCamera, keepZoom, lookAt, useMap, widestFor } from './camera.ts'
import { roleOf } from './panels.ts'
import { hasChampion } from '../sim/shared/roles.ts'
import { createControls, type Meaning } from './controls.ts'
import { drawMatch, drawMinimap, type Scene } from './draw.ts'
import { createDevPanel } from './dev-panel.ts'
import { createEffects } from './effects.ts'
import { createFog, type Fog } from './fog.ts'
import { createHud } from './hud.ts'
import { claimToken } from './identity.ts'
import { listen } from './input.ts'
import { createGround, type Ground } from './ground.ts'
import { isSimple, useSimple } from './stamps.ts'
import { createLobbyScreen } from './lobby-screen.ts'
import { TEAM_LOOK } from './look.ts'
import { keyOf } from './pieces.ts'
import { signOf } from './talent-icons.ts'
import { tipped } from './tips.ts'
import { createMenu } from './menu.ts'
import { createPopover } from './popover.ts'
import { createMapTips } from './map-tips.ts'
import { createHeroPictures, loadHeroPictures } from './hero-pictures.ts'
import { createMonsterPictures, loadMonsterPictures } from './monster-pictures.ts'
import { createMotion } from './motion.ts'
import { sword, useCursors } from './order-options/cursors.ts'
import { askedFor, createOrderMarks } from './order-options/index.ts'
import { createOrderPicker } from './order-options/picker.ts'
import { createSelection } from './selection.ts'
import { createSharing } from './sharing.ts'
import { createSettings } from './settings.ts'
import { clearOf, type Clear } from './signal-marks.ts'
import { createSignalDrag, createSignalRing } from './signal-ring.ts'
import { createSound } from './sound.ts'
import { createState, receive } from './state.ts'
import { SPEEDS } from '../lobby-state.ts'
import { toScreen } from './camera.ts'

const find = <T extends HTMLElement>(id: string): T => {
  const found = document.getElementById(id)
  if (!found) throw new Error(`No #${id}`)
  return found as T
}

const canvas = find<HTMLCanvasElement>('map')
const minimap = find<HTMLCanvasElement>('minimap')
const g = canvas.getContext('2d', { alpha: false })!
const miniG = minimap.getContext('2d', { alpha: false })!
const MINIMAP_EVERY_MS = 100
const lobbyBox = find('lobby')
const problem = find('problem')
const endButton = find<HTMLButtonElement>('end')
const teamsButton = find<HTMLButtonElement>('teams-button')
const menuButton = find<HTMLButtonElement>('menu-button')
const teams = createPopover(teamsButton, find('teams'))
const help = find('help')
const helpButton = find<HTMLButtonElement>('help-button')
const helpClose = find<HTMLButtonElement>('help-close')

const params = new URLSearchParams(location.search)
const room = params.get('room')?.trim().slice(0, 32) || 'main'
const asked = params.get('team')
const preferred: TeamId | null = asked === 'blue' ? 0 : asked === 'red' ? 1 : null
const name = params.get('name')?.trim().slice(0, 24) || (preferred === null ? 'Player' : TEAM_LOOK[preferred].name)

/** In a link the host sent to you alone. It's used once, and this browser is remembered after that. */
let back = params.get('back')?.slice(0, 64) || null

// Each Team's link is a different person, so both can be played side by side.
let token = ''

const state = createState()
const camera = createCamera()
const backdrop = createBackdrop()
const motion = createMotion()
let fog: Fog | null = null
let land: Ground | null = null
let viewAt = 0
let socket: WebSocket | null = null
let known: Known | null = null

const send = (message: ToServer): void => {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
}
void loadHeroPictures()
void loadMonsterPictures()
const sharing = createSharing(find('menu'), find('link-news'), room, send)
const updateLobby = createLobbyScreen(lobbyBox, send, sharing.inLobby)
const effects = createEffects()
const heroes = createHeroPictures()
const monsters = createMonsterPictures()
const selection = createSelection()
const controls = createControls({
  known: () => known,
  camera,
  motion,
  selection,
  send: (order) => send({ type: 'order', order }),
  say: (text, bad = false) => hud.say(text, bad),
})
const hud = createHud({
  controls,
  selection,
  send: (order) => send({ type: 'order', order }),
  again: () => send({ type: 'start' }),
  lobby: () => send({ type: 'end' }),
  changed: () => hud.refresh(known),
  look: (at) => {
    camera.follow = false
    lookAt(camera, at)
  },
  teams: () => teams.open(),
  hints: () => settings.get().hints,
})
const dev = createDevPanel({
  onOff: find<HTMLInputElement>('dev-mode'), over: find('over-title').parentElement!,
  canvas, camera, state, selection,
  send: (act) => send({ type: 'dev', act }),
  say: (text, bad) => hud.say(text, bad),
  look: (at) => {
    camera.follow = false
    lookAt(camera, at)
  },
})

/** A match has begun, and the camera hasn't been put anywhere yet. */
let looksHome = false

function connect(): void {
  const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/play`)
  socket = ws
  ws.onopen = () => {
    problem.textContent = ''
    const known = state.lobby?.members.find((m) => m.id === state.you)?.name
    send({ type: 'join', room, token, name: known ?? name, team: preferred, ...(back && { back }) })
  }
  ws.onmessage = (event) => {
    const message = JSON.parse(String(event.data)) as ToClient
    receive(state, message)
    known = state.view && state.map ? knownFrom(state.view, state.map) : null
    if (message.type === 'match') {
      land = createGround(message.map, isSimple())
      fog = createFog(message.map)
      useMap(camera, message.map)
      looksHome = true
      hud.update(null, false)
      selection.update(null)
      effects.clear()
      orders.clear()
      controls.reset()
    }
    if (message.type === 'view' || message.type === 'changes') {
      viewAt = performance.now()
      motion.update(state.view, viewAt)
      selection.update(state.view)
      if (looksHome && known) {
        // whoever has no Champion begins at their Core
        looksHome = false
        if (!hasChampion(known.me.role)) {
          camera.follow = false
          findChampion()
        }
      }
      effects.add(state.view?.events ?? [], viewAt)
      heroes.notice(state.view, viewAt)
      monsters.notice(state.view, viewAt)
      effects.noticeUpgrades(state.view, viewAt)
      // back by recall: look there too
      if (state.view && recallReady !== null && state.view.you.recallReady > recallReady) findRecalled()
      recallReady = state.view?.you.recallReady ?? null
      effects.noticeAlarms(state.view?.events ?? [], viewAt)
      hear(state.view, (at) => {
        const screen = toScreen(camera, at)
        return screen.x >= 0 && screen.y >= 0 && screen.x <= camera.width && screen.y <= camera.height
      })
    }
    problem.textContent = state.refused ?? state.notice ?? ''
    if (message.type === 'joined' && back) {
      // out of the address bar, which people copy to invite others
      back = null
      params.delete('back')
      history.replaceState(null, '', `?${params}`)
    }
    if (message.type === 'joined' || message.type === 'lobby') updateLobby(state)
    if (message.type === 'joined' || message.type === 'lobby' || message.type === 'sharing') sharing.update(state)
    // the side-by-side page waits for this, so that Blue is the host
    if (message.type === 'joined' && parent !== window) parent.postMessage('joined', location.origin)
    if (!state.lobby?.playing) dev.off()
    dev.update()
    if (message.type === 'dev') dev.told(message)
    showPanels()
  }
  ws.onclose = () => {
    if (state.refused) return
    problem.textContent = `Connection lost. Trying again…${location.protocol === 'https:' ? ' If the host sends you a new link, open that.' : ''}`
    setTimeout(connect, 1000)
  }
}

function showPanels(): void {
  const { view, lobby, you } = state
  document.body.classList.toggle('playing', view !== null)
  const host = lobby?.host === you
  endButton.hidden = !host || !view || view.result !== null
  hud.update(known, host)
  if (!view) {
    controls.reset()
    teams.close()
    document.body.classList.remove('placing')
  }
  const paused = view !== null && lobby?.paused === true
  pausedNote.hidden = !paused
  if (!view) return
  pauseButton.replaceChildren(signOf(paused ? 'play' : 'pause'), keyOf('p'))
  tipped(pauseButton, paused ? 'Carry on' : 'Pause for everyone')
  speedButton.textContent = `${lobby?.speed ?? 1}×`
  speedButton.hidden = view.players.filter((player) => !player.ai).length > 1
}

/** F. With no Champion to follow it's as Space. */
function follow(): void {
  if (known && !hasChampion(known.me.role)) findChampion()
  else camera.follow = !camera.follow
}

function centreOnChampion(): void {
  const champion = state.view?.entities.find((e) => e.id === state.view?.you.champion)
  if (champion) lookAt(camera, motion.position(champion, performance.now()))
}

let recallReady: number | null = null
function findRecalled(): void {
  const champion = state.view?.entities.find((it) => it.id === state.view?.you.champion)
  if (champion) lookAt(camera, champion)
}

/** Space. While your Champion is down, it's where it comes back, and with none it's your Core. */
function findChampion(): void {
  const core = known?.buildings.find((it) => it.kind === 'core' && it.team === known?.view.you.team)
  if (known?.champion) centreOnChampion()
  else if (core) lookAt(camera, core)
}

const settings = createSettings()
const menu = createMenu(menuButton, find('menu'), find<HTMLInputElement>('edge-scrolling'), find<HTMLInputElement>('sound'), find<HTMLInputElement>('hints'), find<HTMLInputElement>('simple-graphics'), settings)
settings.watch(() => hud.refresh(known))
settings.watch(({ simpleGraphics }) => {
  if (simpleGraphics === isSimple()) return
  useSimple(simpleGraphics)
  if (state.map && land) land = createGround(state.map, isSimple())
})
const { hear, sound } = createSound(settings)
const askedOrders = askedFor(location.search)
if (askedOrders !== null) settings.set({ orders: askedOrders })
createOrderPicker(endButton, settings)
const orders = createOrderMarks(() => settings.get().orders, sound)
useCursors(document.documentElement)
let cursor = ''
let meaning: Meaning | null = null
const pauseButton = find<HTMLButtonElement>('pause')
const speedButton = find<HTMLButtonElement>('speed')
const pausedNote = find('paused')
const togglePause = (): void => send({ type: 'pause', paused: !state.lobby?.paused })
pauseButton.onclick = () => {
  togglePause()
  pauseButton.blur()
}
speedButton.onclick = () => {
  const next = (SPEEDS.indexOf(state.lobby?.speed ?? 1) + 1) % SPEEDS.length
  send({ type: 'speed', speed: SPEEDS[next]! })
  speedButton.blur()
}

const signals = createSignalDrag({ signal: controls.signal, show: createSignalRing(find('signal-ring')) })
const input = listen(canvas, minimap, camera, {
  controls,
  signals,
  centre: findChampion,
  follow,
  playing: () => state.view !== null,
  mayEdgeScroll: () => settings.get().edgeScrolling && !menu.isOpen() && !controls.treeOpen() && !controls.shopOpen(),
  togglePause,
  toggleHelp: () => { help.hidden = !help.hidden },
  escape() {
    if (help.hidden) menu.open()
    else help.hidden = true
  },
  buy: (choice) => { if (known) hud.buy(known, choice) },
  changed: () => hud.refresh(known),
})
menuButton.append(signOf('menu'))
tipped(menuButton, 'Menu', () => (state.view ? [keyOf('Esc')] : []))
teamsButton.prepend(signOf('crowd'))
tipped(teamsButton, 'Both Teams, and gifts')
teamsButton.addEventListener('click', menu.close)
tipped(speedButton, 'Game speed, when you play alone')
helpButton.append(signOf('ask'), keyOf('F1'))
tipped(helpButton, 'How to play')
helpButton.onclick = () => {
  menu.close()
  help.hidden = !help.hidden
}
helpClose.onclick = () => { help.hidden = true }
endButton.onclick = () => {
  send({ type: 'end' })
  endButton.blur()
}

let clear: Clear
function resize(): void {
  camera.width = innerWidth
  camera.height = innerHeight
  // one canvas pixel a screen pixel: sharper costs four times as much on a dense screen, for flat shapes
  canvas.width = innerWidth
  canvas.height = innerHeight
  clear = clearOf(innerWidth, innerHeight, parseFloat(getComputedStyle(document.documentElement).fontSize))
}
addEventListener('resize', resize)
resize()

const mapTips = createMapTips(canvas, camera)
let last = performance.now()
let minimapDrawn = 0
function frame(now: number): void {
  requestAnimationFrame(frame)
  const seconds = Math.min(0.1, (now - last) / 1000)
  last = now
  const { map, view } = state
  if (!map || !view || !land || !fog || !known) return
  const zoom = camera.zoom
  camera.widest = widestFor(roleOf(view)) * map.tile
  keepZoom(camera)
  if (camera.zoom !== zoom && !camera.follow) lookAt(camera, camera)
  input.scroll(seconds, now)
  hud.tick(now)
  if (camera.follow) centreOnChampion()
  fog.update(view, now)
  land.learn(view)
  const held = input.holding()
  const { hold } = orders.style()
  if (held && hold) controls.steer(held, hold)
  const over = input.aiming()
  // the press itself changes nothing, or the pointer would flicker at every click
  if (!held) meaning = over && controls.meaning(over)
  else if (controls.line() || controls.mark()?.held) meaning = null
  orders.notice(controls.mark(), meaning, now, controls.line() !== null)
  const mode = controls.mode()
  const pointed = mode ? (mode.aim === 'attackMove' ? sword() : '') : orders.style().cursor(meaning)
  if (pointed !== cursor) canvas.style.cursor = cursor = pointed
  const scene: Scene = {
    known, viewAt, land, fog, backdrop, camera, clear, motion, effects, heroes, monsters, selection, now,
    mode: controls.mode(),
    orders,
    formed: controls.formed(),
    line: controls.line(),
    box: input.box(),
    pointer: input.aiming(),
  }
  drawMatch(g, scene)
  mapTips(known, now, controls.mode() !== null || input.box() !== null || held !== null || signals.active())
  dev.frame()
  if (now - minimapDrawn >= MINIMAP_EVERY_MS) {
    minimapDrawn = now
    drawMinimap(miniG, scene)
  }
}

void claimToken(room, asked ?? '').then((claimed) => {
  token = claimed
  connect()
})
requestAnimationFrame(frame)
