// The browser's side: connects, keeps the latest state, and shows the lobby or the match.

import type { ToClient, ToServer } from '../protocol.ts'
import type { TeamId } from '../sim/basics.ts'
import type { GameMap } from '../sim/map/types.ts'
import { knownFrom, type Known } from '../sim/shared/known.ts'
import { createBackdrop } from './backdrop.ts'
import { createCamera, lookAt, useMap } from './camera.ts'
import { createControls } from './controls.ts'
import { drawMatch, drawMinimap, type Scene } from './draw.ts'
import { createEffects } from './effects.ts'
import { createFog, type Fog } from './fog.ts'
import { createHud } from './hud.ts'
import { claimToken } from './identity.ts'
import { listen } from './input.ts'
import { paintLand } from './land.ts'
import { paintSimpleLand } from './land-simple.ts'
import { isSimple, useSimple } from './stamps.ts'
import { createLobbyScreen } from './lobby-screen.ts'
import { bodyRole, TEAM_LOOK } from './look.ts'
import { el } from './dom.ts'
import { createMenu } from './menu.ts'
import { createPopover } from './popover.ts'
import { createMotion } from './motion.ts'
import { createSelection } from './selection.ts'
import { createSharing } from './sharing.ts'
import { createSettings } from './settings.ts'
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
const status = find('status')
const levels = find('levels')
const sight = find('sight')
const problem = find('problem')
const endButton = find<HTMLButtonElement>('end')
const levelText = el('b')
const xpFill = el('i')
const teamLevelText = el('span', 'amount team-level')
levels.append(levelText, el('span', 'xp', xpFill), teamLevelText)
const teams = createPopover(find<HTMLButtonElement>('teams-button'), find('teams'))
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
let land: HTMLCanvasElement | null = null
let viewAt = 0
let socket: WebSocket | null = null
let known: Known | null = null

const send = (message: ToServer): void => {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
}
const sharing = createSharing(find('menu'), find('link-news'), room, send)
const updateLobby = createLobbyScreen(lobbyBox, send, sharing.inLobby)
const effects = createEffects()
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
})

const groundFor = (map: GameMap): HTMLCanvasElement => (isSimple() ? paintSimpleLand(map) : paintLand(map))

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
      land = groundFor(message.map)
      fog = createFog(message.map)
      useMap(camera, message.map)
      hud.update(null, false)
      selection.update(null)
      effects.clear()
      controls.reset()
    }
    if (message.type === 'view' || message.type === 'changes') {
      viewAt = performance.now()
      motion.update(state.view, viewAt)
      selection.update(state.view)
      effects.add(state.view?.events ?? [], viewAt)
      effects.noticeUpgrades(state.view, viewAt)
      effects.noticeAlarms(state.view?.events ?? [], viewAt)
      sound(state.view, (at) => {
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
  pauseButton.textContent = paused ? '▶' : '❚❚'
  speedButton.textContent = `${lobby?.speed ?? 1}×`
  speedButton.hidden = view.players.filter((player) => !player.ai).length > 1
  status.textContent = TEAM_LOOK[view.you.team].name
  status.style.color = TEAM_LOOK[view.you.team].color
  const level = view.players.find((p) => p.id === view.you.player)?.level ?? 1
  const { xp, nextLevel } = view.you
  const teamLevel = view.teamLevels[view.you.team]
  levelText.textContent = `Lv ${level}`
  xpFill.style.width = `${nextLevel === null ? 100 : (xp / nextLevel) * 100}%`
  teamLevelText.textContent = `Team ${teamLevel}`
  levels.title = `Level ${level}: ${nextLevel === null ? 'the highest' : `${xp} of ${nextLevel} XP to the next`}. Team level ${teamLevel}`
  const enemies = view.entities.filter((e) => e.team !== null && e.team !== view.you.team && bodyRole(e.kind) !== null).length
  sight.hidden = enemies === 0
  sight.textContent = `! ${enemies}`
  sight.title = `Enemies in sight: ${enemies}`
}

function centreOnChampion(): void {
  const champion = state.view?.entities.find((e) => e.id === state.view?.you.champion)
  if (champion) lookAt(camera, motion.position(champion, performance.now()))
}

/** Space. While your Champion is down, it's where it comes back. */
function findChampion(): void {
  const core = known?.buildings.find((it) => it.kind === 'core' && it.team === known?.view.you.team)
  if (known?.champion) centreOnChampion()
  else if (core) lookAt(camera, core)
}

const settings = createSettings()
const menu = createMenu(find<HTMLButtonElement>('menu-button'), find('menu'), find<HTMLInputElement>('edge-scrolling'), find<HTMLInputElement>('sound'), find<HTMLInputElement>('hints'), find<HTMLInputElement>('simple-graphics'), settings)
settings.watch(({ hints }) => { find('todo').style.display = hints ? '' : 'none' })
settings.watch(({ simpleGraphics }) => {
  if (simpleGraphics === isSimple()) return
  useSimple(simpleGraphics)
  if (state.map && land) land = groundFor(state.map)
})
const sound = createSound(settings)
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

const input = listen(canvas, minimap, camera, {
  controls,
  centre: findChampion,
  playing: () => state.view !== null,
  mayEdgeScroll: () => settings.get().edgeScrolling && !menu.isOpen() && !controls.treeOpen(),
  togglePause,
  toggleHelp: () => { help.hidden = !help.hidden },
  buy: (choice) => { if (known) hud.buy(known, choice) },
  changed: () => hud.refresh(known),
})
helpButton.onclick = () => { help.hidden = !help.hidden }
helpClose.onclick = () => { help.hidden = true }
endButton.onclick = () => {
  send({ type: 'end' })
  endButton.blur()
}

function resize(): void {
  camera.width = innerWidth
  camera.height = innerHeight
  // one canvas pixel a screen pixel: sharper costs four times as much on a dense screen, for flat shapes
  canvas.width = innerWidth
  canvas.height = innerHeight
}
addEventListener('resize', resize)
resize()

let last = performance.now()
let minimapDrawn = 0
function frame(now: number): void {
  requestAnimationFrame(frame)
  const seconds = Math.min(0.1, (now - last) / 1000)
  last = now
  const { map, view } = state
  if (!map || !view || !land || !fog || !known) return
  input.scroll(seconds, now)
  hud.tick(now)
  if (camera.follow) centreOnChampion()
  fog.update(view)
  const scene: Scene = {
    known, viewAt, land, fog, backdrop, camera, motion, effects, selection, now,
    mode: controls.mode(),
    mark: controls.mark(),
    box: input.box(),
    pointer: input.aiming(),
  }
  drawMatch(g, scene)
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
