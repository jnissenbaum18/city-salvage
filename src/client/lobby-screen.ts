// The lobby. Only what changed is replaced, so that typing and clicks are never cut off by someone else's update.
// Built from elements, never from text, so a name can't become markup.

import type { ToServer } from '../protocol.ts'
import type { Member, SeatKind } from '../lobby-state.ts'
import { TEAMS, type TeamId } from '../sim/basics.ts'
import { COMBAT_TEST, type CombatTest } from '../sim/content/combat-test.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { TEAM_LOOK } from './look.ts'
import type { State } from './state.ts'

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag)
  made.textContent = text
  made.className = className
  return made
}

const KINDS: Record<SeatKind, string> = {
  open: 'Open for a person',
  ai: 'AI (only defends itself until phase 4)',
  closed: 'Closed',
}

const TESTS: Record<CombatTest, string> = {
  off: 'Off: a normal match',
  dash: 'On, with Dash and Meteor',
  warCry: 'On, with War cry and Rage',
}

const describe = (member: Member): string => (member.connected ? member.name : `${member.name} (away)`)

export function createLobbyScreen(into: HTMLElement, send: (message: ToServer) => void): (state: State) => void {
  const message = element('p', 'Connecting…')
  const teams = element('div', '', 'teams')
  const waiting = element('p', '', 'note')
  const start = element('button', 'Start the match', 'main')
  start.id = 'start'
  start.onclick = () => send({ type: 'start' })
  const end = element('button', 'End that match')
  end.onclick = () => send({ type: 'end' })

  const rows = {} as Record<TeamId, { box: HTMLElement; shown: string }[]>
  for (const team of TEAMS) {
    const column = element('section')
    const title = element('h2', `${TEAM_LOOK[team].name} team`)
    title.style.color = TEAM_LOOK[team].color
    column.append(title)
    rows[team] = Array.from({ length: TUNING.maxTeamSize }, () => {
      const box = element('div', '', 'seat')
      column.append(box)
      return { box, shown: '' }
    })
    teams.append(column)
  }
  const testing = element('label', 'Combat test ', 'testing')
  const pickTest = element('select')
  pickTest.id = 'combat-test'
  for (const [value, label] of Object.entries(TESTS)) {
    const option = element('option', label)
    option.value = value
    pickTest.append(option)
  }
  pickTest.onchange = () => send({ type: 'setTest', test: pickTest.value as CombatTest })
  testing.append(pickTest, element('small', `For trying fights before economy and AI: ${COMBAT_TEST.grunts} Grunts and a Tower a Team, all four abilities, and Cores at ${COMBAT_TEST.coreHealth * 100}% health.`))
  for (const part of [teams, waiting, testing, start, end]) part.hidden = true
  into.replaceChildren(message, teams, waiting, testing, start, end)

  return ({ lobby, you }) => {
    if (!lobby) return
    const host = lobby.host === you
    teams.hidden = lobby.playing
    testing.hidden = lobby.playing
    pickTest.disabled = !host
    pickTest.value = lobby.test
    start.hidden = lobby.playing || !host
    end.hidden = !lobby.playing || !host
    message.textContent = lobby.playing
      ? 'A match is being played. You can join the next one.'
      : `${lobby.members.find((m) => m.id === lobby.host)?.name ?? 'The host'} starts the match.`
    message.hidden = !lobby.playing && host

    const seated = new Set(TEAMS.flatMap((team) => lobby.seats[team].map((seat) => seat.member)))
    const unseated = lobby.members.filter((member) => !seated.has(member.id))
    waiting.hidden = lobby.playing || unseated.length === 0
    waiting.textContent = `Waiting for a seat: ${unseated.map((m) => (m.id === you ? `${m.name} (you)` : describe(m))).join(', ')}`

    for (const team of TEAMS) {
      lobby.seats[team].forEach(({ kind, member }, seat) => {
        const row = rows[team][seat]!
        const person = lobby.members.find((m) => m.id === member)
        const mine = person !== undefined && person.id === you
        // your own row doesn't depend on your name, so it's never replaced under your typing
        const shows = mine
          ? 'mine'
          : person
            ? JSON.stringify([describe(person), person.id === lobby.host])
            : JSON.stringify([kind, host])
        if (shows !== row.shown) {
          row.shown = shows
          if (mine) row.box.replaceChildren(...yourRow(person.name))
          else if (person) row.box.replaceChildren(element('b', describe(person)), element('small', person.id === lobby.host ? 'host' : 'joined'))
          else row.box.replaceChildren(...emptyRow(team, seat, kind, host))
        }
        if (mine) row.box.querySelector('small')!.textContent = host ? 'you, the host' : 'you'
      })
    }
  }

  function yourRow(current: string): HTMLElement[] {
    const name = element('input')
    name.id = 'my-name'
    name.maxLength = 24
    name.value = current
    name.setAttribute('aria-label', 'Your name')
    name.onchange = () => { if (name.value.trim()) send({ type: 'name', name: name.value }) }
    return [name, element('small')]
  }

  function emptyRow(team: TeamId, seat: number, kind: SeatKind, host: boolean): HTMLElement[] {
    const made: HTMLElement[] = []
    if (host) {
      const select = element('select')
      select.setAttribute('aria-label', `${TEAM_LOOK[team].name} seat ${seat + 1}`)
      for (const [value, label] of Object.entries(KINDS)) {
        const option = element('option', label)
        option.value = value
        option.selected = value === kind
        select.append(option)
      }
      select.onchange = () => send({ type: 'setSeat', team, seat, kind: select.value as SeatKind })
      made.push(select)
    } else {
      made.push(element('small', KINDS[kind]))
    }
    if (kind === 'open') {
      const here = element('button', 'Sit here')
      here.onclick = () => send({ type: 'sit', team, seat })
      made.push(here)
    }
    return made
  }
}
