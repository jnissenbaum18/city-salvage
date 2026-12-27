// The panels of a match: your Champion, abilities, what's selected, messages, and the end.
// Buttons are made once, so that clicks are never cut off by an update.

import { TICKS_PER_SECOND } from '../sim/basics.ts'
import { ABILITIES, SLOTS, type Slot } from '../sim/content/abilities.ts'
import { kindOf } from '../sim/content/kinds.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { View } from '../sim/view.ts'
import type { Controls } from './controls.ts'
import { TEAM_LOOK } from './look.ts'
import type { Selection } from './selection.ts'

const find = (id: string): HTMLElement => {
  const found = document.getElementById(id)
  if (!found) throw new Error(`No #${id}`)
  return found
}

const inSeconds = (ticks: number): number => Math.ceil(ticks / TICKS_PER_SECOND)
const NOTE_MS = 4500

export function createHud(controls: Controls, selection: Selection, again: () => void, lobby: () => void) {
  const healthBar = find('health-fill')
  const healthText = find('health-text')
  const picked = find('selected')
  const clock = find('clock')
  const modeLine = find('mode')
  const notes = find('notes')
  const over = find('over')
  const title = find('over-title')
  const table = find('over-table')
  const hostOnly = find('over-host')
  const wait = find('over-wait')

  const buttons = {} as Record<Slot, { button: HTMLButtonElement; name: HTMLElement; note: HTMLElement }>
  for (const slot of SLOTS) {
    const button = document.createElement('button')
    button.id = `ability-${slot}`
    const key = document.createElement('kbd')
    key.textContent = slot.toUpperCase()
    const name = document.createElement('b')
    const note = document.createElement('small')
    button.append(key, name, note)
    button.onclick = () => {
      controls.castButton(slot)
      button.blur()
    }
    find('abilities').append(button)
    buttons[slot] = { button, name, note }
  }
  find('again').onclick = again
  find('to-lobby').onclick = lobby

  let said: { text: string; bad: boolean; at: number }[] = []
  let before: View | null = null
  let shownResult: View['result'] = null

  const say = (text: string, bad = false): void => {
    said = [...said.filter((line) => line.text !== text), { text, bad, at: performance.now() }].slice(-3)
  }

  /** Everything here is either public or this Team's own. */
  function tellNews(view: View): void {
    for (const event of view.events)
      if (event.type === 'alarm') say(`Your ${kindOf(event.kind).name} is under attack`, true)
    if (!before || before.tick > view.tick) return
    for (const player of view.players) {
      const old = before.players.find((p) => p.id === player.id)
      if (!old) continue
      const you = player.id === view.you.player
      const friend = player.team === view.you.team
      if (player.respawnAt !== null && old.respawnAt === null) {
        const back = inSeconds(player.respawnAt - view.tick)
        if (you) say(`Your Champion is down. Back in ${back}s`, true)
        else say(`${friend ? 'Teammate' : 'Enemy Champion'} down: ${player.name}`, friend)
      } else if (you && player.respawnAt === null && old.respawnAt !== null) {
        say('Your Champion is back')
      }
    }
    const siege = TUNING.siege.from * TICKS_PER_SECOND
    if (before.tick < siege && view.tick >= siege)
      say('Siege time: every minute, buildings get weaker and Champions do less to Army Units', true)
  }

  function showEnd(view: View, host: boolean): void {
    over.hidden = view.result === null
    if (!view.result) {
      shownResult = null
      return
    }
    hostOnly.hidden = !host
    wait.hidden = host
    if (shownResult === view.result) return
    shownResult = view.result
    const { winner, players } = view.result
    title.textContent = winner === 'draw' ? 'A draw: both Cores fell at once' : winner === view.you.team ? 'You won!' : 'You lost'
    const head = document.createElement('tr')
    for (const text of ['Player', 'Kills', 'Champion deaths', 'Units lost']) {
      const cell = document.createElement('th')
      cell.textContent = text
      head.append(cell)
    }
    const rows = players.map((stats) => {
      const player = view.players.find((p) => p.id === stats.id)!
      const row = document.createElement('tr')
      for (const text of [`${player.name} (${TEAM_LOOK[player.team].name})`, stats.kills, stats.deaths, stats.lost]) {
        const cell = document.createElement('td')
        cell.textContent = String(text)
        row.append(cell)
      }
      return row
    })
    table.replaceChildren(head, ...rows)
  }

  return {
    say,
    /** For each new View. */
    update(view: View | null, host: boolean): void {
      if (!view) {
        over.hidden = true
        said = []
        before = null
        return
      }
      if (before !== view) tellNews(view)
      before = view
      showEnd(view, host)

      const total = Math.floor(view.tick / TICKS_PER_SECOND)
      clock.textContent = `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`

      const champion = view.entities.find((e) => e.id === view.you.champion)
      const back = view.players.find((p) => p.id === view.you.player)?.respawnAt ?? null
      healthBar.style.width = champion ? `${(champion.health / champion.maxHealth) * 100}%` : '0'
      healthText.textContent = champion
        ? `Champion ${champion.health} / ${champion.maxHealth}`
        : `Champion back in ${back === null ? 0 : Math.max(0, inSeconds(back - view.tick))}s`

      for (const slot of SLOTS) {
        const { button, name, note } = buttons[slot]
        const ability = view.you.abilities[slot]
        const left = view.you.ready[slot] - view.tick
        name.textContent = ability ? ABILITIES[ability].name : 'Talent'
        note.textContent = !ability ? 'Phase 3' : left > 0 ? `${inSeconds(left)}s` : 'Ready'
        button.classList.toggle('off', !ability || left > 0 || !champion)
        button.title = ability
          ? `${ABILITIES[ability].about}. Every ${ABILITIES[ability].cooldown}s.`
          : 'A talent, from phase 3. The Combat test in the lobby gives it.'
      }

      const counts = new Map<string, number>()
      for (const entity of view.entities) {
        if (!selection.has(entity.id)) continue
        const label = kindOf(entity.kind).name
        counts.set(label, (counts.get(label) ?? 0) + 1)
      }
      picked.textContent = counts.size
        ? [...counts].map(([label, n]) => (n > 1 ? `${n} ${label}s` : label)).join(', ')
        : 'Nothing selected: Orders go to your Champion'
    },
    /** Every frame: what changes between Views. */
    tick(now: number): void {
      const mode = controls.mode()
      const text = !mode ? '' : mode.aim === 'attackMove' ? 'Click where to attack. Right-click cancels' : 'Click where to aim. Right-click cancels'
      if (modeLine.textContent !== text) modeLine.textContent = text
      for (const slot of SLOTS) buttons[slot].button.classList.toggle('aiming', mode?.aim === 'cast' && mode.slot === slot)

      said = said.filter((line) => now - line.at < NOTE_MS)
      const lines = said.map((line) => line.text)
      if (notes.dataset['shown'] === lines.join('\n')) return
      notes.dataset['shown'] = lines.join('\n')
      notes.replaceChildren(...said.map(({ text: words, bad }) => {
        const line = document.createElement('div')
        line.textContent = words
        if (bad) line.className = 'bad'
        return line
      }))
    },
  }
}
