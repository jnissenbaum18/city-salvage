// Everything drawn over the 3D view: the heads-up display, the E prompt, the inventory and the menus.
// Plain HTML, redrawn every frame but only touching the page when something changed.

import { distance, TICKS_PER_SECOND, vec, type GearId, type Vec3 } from '../sim/basics.ts'
import { boost, truckMaxHealth } from '../sim/boosts.ts'
import { BALANCE, ITEMS, ROLES, SHAPES, STRANDED, UNITS, UPGRADES, type Shout } from '../sim/content/index.ts'
import type { Command, Container } from '../sim/commands.ts'
import type { GameEvent } from '../sim/events.ts'
import { backpackSize, weaponStats } from '../sim/systems/gear.ts'
import { spaceLeft } from '../sim/systems/items.ts'
import type { View } from '../sim/view.ts'
import type { Entity, Gear, Item, PingMeaning, World } from '../sim/world.ts'
import type { ToServer } from '../protocol.ts'
import type { Screen, State } from './client.ts'
import { nearTruck, pilesNear, type Action } from './interact.ts'
import { commandBar, pressButton, scannerMarks, SCANNER_HINT, type Scanner } from './scanner-hud.ts'

const $ = (id: string) => document.getElementById(id)!

/** What the HUD needs to know each frame, besides the client's state. */
export type Frame = {
  screen: Screen
  state: State
  action: Action | null
  inventoryOpen: boolean
  playing: boolean
  project: (at: Vec3) => { x: number; y: number } | null
  /** Whether nothing in the city stands between your eyes and this point. */
  canSee: (at: Vec3) => boolean
}

const FEED_SECONDS = 5
const GUN_SLOTS = 3

export function createHud(send: (message: ToServer) => void, closeEndScreen: () => void, closeInventory: () => void, scanner: Scanner) {
  const feed: { text: string; until: number }[] = []
  let lastView: View | null = null
  let lastHp = Infinity

  $('panel').addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest<HTMLElement>('[data-do], [data-send]')
    const action = button?.dataset['do']
    if (button?.dataset['send']) for (const command of JSON.parse(button.dataset['send']) as Command[]) send({ type: 'command', command })
    if (action === 'ready') send({ type: 'ready', ready: button!.dataset['ready'] === 'true' })
    if (action === 'fill') send({ type: 'fill', fill: (button as HTMLInputElement).checked })
    if (action === 'close') closeEndScreen()
    if (action === 'closeInventory' || (!button && e.target === $('panel'))) closeInventory()
  })

  // The Scanner's command bar. The click mustn't reach the city underneath, or it would give an order too.
  $('commands').addEventListener('pointerdown', (e) => e.stopPropagation())
  $('commands').addEventListener('click', (e) => {
    const name = (e.target as HTMLElement).closest<HTMLElement>('[data-scan]')?.dataset['scan']
    if (name && lastView) pressButton(name, lastView, scanner)
  })

  function show(f: Frame): void {
    const { view } = f.state
    hearEvents(view)
    const inMatch = view !== null && f.screen !== 'end'
    $('hud').hidden = !inMatch
    if (inMatch) {
      showTop(view, f.screen)
      showMiddle(view, f)
      showMarks(view, f)
      showHurt(view)
    }
    const scanning = inMatch && f.screen === 'scanner'
    $('commands').hidden = !scanning
    if (scanning) setHtml('commands', commandBar(view, scanner))
    showPanel(f)
  }

  // ---------- Health, the Truck and the gun slots, along the top ----------

  function showTop(view: View, screen: Screen): void {
    const you = view.you
    const world = { researched: view.researched } as World
    const health = bar('Health', you.hp, BALANCE.playerHp * boost(world, 'playerHealth'), 'health')
    const truck = bar('Truck', view.truck.hp, truckMaxHealth(world), 'truck')
    const guns = you.inventory.filter(isGear)
    const slots = Array.from({ length: GUN_SLOTS }, (_, i) => {
      const gun = guns[i]
      if (!gun) return `<div class="slot empty"><b>${i + 1}</b></div>`
      const stats = weaponStats(gun)
      const spare = you.inventory.reduce((n, it) => n + ('count' in it && it.item === stats.ammo ? it.count : 0), 0)
      const held = you.held === gun.id
      const ammo = held && you.reloading ? 'reloading' : `${gun.loaded} / ${spare}`
      return `<div class="slot${held ? ' held' : ''}"><b>${i + 1}</b> ${escape(stats.name)}<span>${ammo}</span></div>`
    })
    setHtml('top', `${health}${truck}${screen === 'firstPerson' ? `<div id="slots">${slots.join('')}</div>` : ''}`)
    const hint = screen === 'firstPerson'
      ? 'WASD move · two fingers look · Shift sprint · Space jump · click fire · Q aim · R reload · 1-3 guns · E use · G ping · I inventory'
      : screen === 'drive' ? 'WASD drive · Tab Scanner · E get out'
      : screen === 'scanner' ? SCANNER_HINT : ''
    setHtml('hint', escape(hint))
  }

  // ---------- The crosshair, the E prompt and reviving ----------

  function showMiddle(view: View, f: Frame): void {
    const onFoot = f.screen === 'firstPerson'
    $('crosshair').hidden = !onFoot || f.inventoryOpen
    const prompt = $('prompt')
    const { action } = f
    if (!action || f.inventoryOpen || f.screen === 'scanner') { // the Scanner's hint says what E does, out of the map's way
      prompt.hidden = true
    } else {
      prompt.hidden = false
      setHtml('prompt', `<b>E</b> ${escape(action.label)}`)
      const spot = action.at && f.project(vec(action.at.x, action.at.y + 1.2, action.at.z))
      // Beside the thing itself, or below the crosshair if it's off screen or has no one place.
      prompt.style.left = `${spot ? spot.x : innerWidth / 2}px`
      prompt.style.top = `${spot ? spot.y : innerHeight / 2 + 60}px`
    }
    const reviving = view.you.reviving
    const patient = reviving && view.team.find((t) => t.id === reviving.who)
    const left = reviving ? Math.max(0, (reviving.doneAt - view.tick) / TICKS_PER_SECOND) : 0
    setHtml('reviving', patient ? `Reviving ${escape(patient.name)}: ${left.toFixed(1)} s. Hold still` : '')
    if (!f.playing && !f.inventoryOpen && (onFoot || f.screen === 'drive' || f.screen === 'scanner')) setHtml('reviving', 'Click to play')
  }

  // ---------- Over things in the city: enemy health bars and Pings ----------

  function showMarks(view: View, f: Frame): void {
    if (f.screen === 'scanner') $('marks').innerHTML = scannerMarks(view, scanner, f.project) + pingLabels(view, f).join('')
    else $('marks').innerHTML = healthBars(view, f).join('') + pingLabels(view, f).join('')
  }

  /** A bar over every enemy you can see that's near enough: the Stranded, their machines, Sentries and Barricades. */
  function healthBars(view: View, f: Frame): string[] {
    const me = view.you.place.at === 'foot' ? view.you.place.body.position : view.truck.position
    return view.entities.flatMap((e) => {
      const bar = enemyHealth(e)
      if (!bar || distance(me, e.position) > HEALTH_BAR_RANGE) return []
      const top = vec(e.position.x, e.position.y + bar.height + 0.35, e.position.z)
      const spot = f.project(top)
      // Others on the team may see it, but there's no bar unless you could see it yourself.
      if (!spot || !f.canSee(top)) return []
      const share = Math.max(0, Math.min(1, bar.now / bar.most))
      return [`<div class="enemy-bar${bar.downed ? ' downed' : ''}" style="left:${spot.x}px;top:${spot.y}px">` +
        `<div style="width:${(share * 100).toFixed(1)}%"></div>${bar.downed ? '<span>Downed</span>' : ''}</div>`]
    })
  }

  function pingLabels(view: View, f: Frame): string[] {
    const me = view.you.place.at === 'foot' ? view.you.place.body.position : view.truck.position
    const labels = view.pings.map((ping) => {
      const spot = f.project(vec(ping.at.x, ping.at.y + 2, ping.at.z))
      if (!spot) return ''
      const by = ping.by === view.you.id ? 'You' : view.team.find((t) => t.id === ping.by)?.name ?? ''
      return `<div class="ping ${ping.meaning}" style="left:${spot.x}px;top:${spot.y}px">${PING_WORDS[ping.meaning]} · ${Math.round(distance(me, ping.at))} m<small>${escape(by)}</small></div>`
    })
    return labels
  }

  /** The screen's edges flash red when you lose health. */
  function showHurt(view: View): void {
    const hurt = $('hurt')
    if (view.you.hp < lastHp) {
      hurt.style.transition = 'none'
      hurt.style.opacity = '0.6'
      void hurt.offsetWidth // start the fade from full
      hurt.style.transition = 'opacity 0.6s'
      hurt.style.opacity = '0'
    }
    lastHp = view.you.hp
  }

  // ---------- What you hear, top right ----------

  function hearEvents(view: View | null): void {
    // Views come once a tick and frames faster, so a view is rarely missed here.
    if (view && view !== lastView) {
      lastView = view
      for (const e of view.events) {
        const text = say(e, view)
        if (text) feed.push({ text, until: performance.now() + FEED_SECONDS * 1000 })
      }
    }
    if (!view) lastHp = Infinity
    while (feed.length > 0 && (feed[0]!.until < performance.now() || feed.length > 6)) feed.shift()
    setHtml('feed', feed.map((f) => `<div>${escape(f.text)}</div>`).join(''))
  }

  // ---------- Menus, the inventory and the other screens ----------

  function showPanel(f: Frame): void {
    const { state: s, screen } = f
    const { view, party } = s
    if (f.inventoryOpen && view) return setHtml('panel', inventory(view))
    switch (screen) {
      case 'connecting': return setHtml('panel', '<div class="box"><h1>Connecting...</h1></div>')
      case 'refused': return setHtml('panel', `<div class="box"><h1>Can't join</h1>${escape(s.refused ?? '')}</div>`)
      case 'lobby': {
        const me = party!.members.find((m) => m.id === s.you)
        return setHtml('panel', `<div class="box"><h1>Party ${escape(party!.code)}</h1>
          ${party!.members.map((m) => `<div>${m.ready ? '✔' : '…'} ${escape(m.name)}</div>`).join('')}
          <button data-do="ready" data-ready="${!me?.ready}">${me?.ready ? 'Not ready' : 'Ready'}</button>
          <div><label><input type="checkbox" data-do="fill" ${party!.fill ? 'checked' : ''}> Let strangers fill empty places</label></div>
          <div class="hint">Share this page's link to bring friends.</div></div>`)
      }
      case 'matchQueue':
        return setHtml('panel', `<div class="box"><h1>Finding a match...</h1><button data-do="ready" data-ready="false">Leave the queue</button></div>`)
      case 'end': {
        const outcome = view!.phase.name === 'ended' ? view!.phase.outcome : null
        const text = outcome?.result === 'extraction' ? `Escaped: ${outcome.survivors.length} of ${view!.team.length + 1}` : 'The Truck was destroyed'
        return setHtml('panel', `<div class="box"><h1>${text}</h1><button data-do="close">Back to the party</button></div>`)
      }
      case 'dead': {
        const place = view!.you.place
        const left = place.at === 'dead' ? Math.max(0, Math.ceil((place.respawnsAt - view!.tick) / TICKS_PER_SECOND)) : 0
        return setHtml('panel', `<div class="box"><h1>You died</h1>Back at the Truck in ${left} s</div>`)
      }
      case 'downed': {
        const place = view!.you.place
        const { health, bleedSeconds } = BALANCE.downed
        const left = place.at === 'downed' ? Math.ceil((place.bleed / health) * bleedSeconds) : 0
        return setHtml('panel', `<div class="box"><h1>Downed</h1>A teammate can revive you. You bleed out in ${left} s</div>`)
      }
      case 'turret': case 'aboard':
        // Not built yet (pass 6, later).
        return setHtml('panel', f.playing ? '' : `<div class="box"><h1>${screen}: not drawn yet</h1>Click to play. E to get out.</div>`)
      case 'drive': case 'firstPerson': case 'scanner': return setHtml('panel', '')
    }
  }

  /** Your backpack on the left; whatever you can reach on the right: piles on the ground and the Truck's hold. */
  function inventory(view: View): string {
    const you = view.you
    const size = backpackSize(you)
    const used = Math.round(size - spaceLeft(you.inventory, size))
    const feet = you.place.at === 'foot' ? you.place.body.position : null
    const byTruck = feet !== null && nearTruck(view, feet)
    const backpack: Container = { in: 'backpack' }

    const mine = you.inventory.map((item) => {
      const buttons: [string, Command[]][] = []
      if (isGear(item) && you.held !== item.id) buttons.push(['Equip', [{ type: 'equip', gear: item.id }]])
      if (!isGear(item) && item.item === 'resupplyPack') buttons.push(['Use', [{ type: 'useResupplyPack' }]])
      if (byTruck) buttons.push(['Store', [move(item, backpack, { in: 'truckHold' })]])
      if (feet) buttons.push(['Drop', [move(item, backpack, { in: 'ground' })]])
      return row(item, you.held, buttons)
    })

    const nearby: string[] = []
    if (feet) for (const pile of pilesNear(view, feet)) {
      if (pile.kind !== 'item' && pile.kind !== 'corpse') continue
      const from: Container = { in: 'entity', id: pile.id }
      const all = pile.contents.map((item) => move(item, from, backpack))
      nearby.push(`<h2>${pile.kind === 'corpse' ? 'Body' : 'On the ground'} ${button('Take all', all)}</h2>`)
      nearby.push(...pile.contents.map((item) => row(item, null, [['Take', [move(item, from, backpack)]]])))
    }
    if (byTruck) {
      nearby.push('<h2>The Truck</h2>')
      nearby.push(...view.truck.hold.map((item) => row(item, null, [['Take', [move(item, { in: 'truckHold' }, backpack)]]])))
      if (view.truck.hold.length === 0) nearby.push('<div class="hint">Empty</div>')
    }
    if (nearby.length === 0) nearby.push('<div class="hint">Nothing within reach. Stand by a pile, a body or the Truck.</div>')

    return `<div class="box inventory">
      <h1>Inventory <button data-do="closeInventory">Close (I)</button></h1>
      <div class="columns">
        <div><h2>Backpack · ${used} / ${Math.round(size)}</h2>${mine.join('') || '<div class="hint">Empty</div>'}</div>
        <div>${nearby.join('')}</div>
      </div></div>`
  }

  return { show }
}

// ---------- Pieces ----------

const isGear = (item: Item): item is Gear => 'id' in item

/** Enemies further away than this get no health bar, so a crowd far off doesn't clutter the view. */
const HEALTH_BAR_RANGE = 60

/**
 * How hurt an enemy is, and how tall, to put the bar above it. A Downed one of the Stranded shows how long it has
 * before it bleeds out instead.
 */
function enemyHealth(e: Entity): { now: number; most: number; height: number; downed: boolean } | null {
  switch (e.kind) {
    case 'stranded':
      return e.downed
        ? { now: e.downed.bleed, most: BALANCE.downed.health, height: SHAPES.downed.height, downed: true }
        : { now: e.hp, most: e.maxHp, height: SHAPES.stranded.height, downed: false }
    case 'unit': return e.crew === null ? null : { now: e.hp, most: UNITS[e.unit].hp, height: 0.8, downed: false } // their machines are never boosted
    case 'sentry': return { now: e.hp, most: STRANDED.sentry.hp, height: SHAPES.sentry.height, downed: false }
    case 'barricade': return { now: e.hp, most: STRANDED.barricade.hp, height: SHAPES.barricade.height, downed: false }
    default: return null
  }
}

/** Moves the whole of a stack, or one gun. */
function move(item: Item, from: Container, to: Container): Command {
  return isGear(item) ? { type: 'moveGear', gear: item.id, from, to } : { type: 'moveStack', item: item.item, count: item.count, from, to }
}

function row(item: Item, held: GearId | null, buttons: [string, Command[]][]): string {
  const detail = isGear(item)
    ? [`${item.loaded} loaded`, ...Object.values(item.fitted).map((u) => UPGRADES[u].name), held === item.id ? 'in hand' : ''].filter(Boolean).join(' · ')
    : `× ${item.count}`
  return `<div class="row"><span>${escape(ITEMS[item.item].name)}</span><small>${escape(detail)}</small>${buttons.map(([label, commands]) => button(label, commands)).join('')}</div>`
}

const button = (label: string, commands: Command[]) => `<button data-send="${escape(JSON.stringify(commands))}">${label}</button>`

function bar(label: string, now: number, most: number, kind: string): string {
  const share = Math.max(0, Math.min(1, now / most))
  return `<div class="bar ${kind}"><div class="fill" style="width:${(share * 100).toFixed(1)}%"></div><span>${label} ${Math.ceil(now)}</span></div>`
}

const PING_WORDS: Record<PingMeaning, string> = { go: 'Go here', danger: 'Danger', enemy: 'Enemy', loot: 'Loot', defend: 'Defend' }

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

const htmlNow = new Map<string, string>()
function setHtml(id: string, html: string): void {
  if (htmlNow.get(id) === html) return
  htmlNow.set(id, html)
  $(id).innerHTML = html
}

const escape = (text: string) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
