// The lobby. Built from elements, never from text, so a name can't become markup.

import type { ToServer } from '../protocol.ts'
import type { SeatKind } from '../server/lobby.ts'
import { TEAMS, type TeamId } from '../sim/basics.ts'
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
  ai: 'AI (stands still until phase 4)',
  closed: 'Closed',
}

export function showLobby(into: HTMLElement, state: State, send: (message: ToServer) => void): void {
  const { lobby, you } = state
  if (!lobby) {
    into.replaceChildren(element('p', 'Connecting…'))
    return
  }
  const host = lobby.host === you
  if (lobby.playing) {
    const end = element('button', 'End that match')
    end.onclick = () => send({ type: 'end' })
    into.replaceChildren(element('p', 'A match is being played. You can join the next one.'), ...(host ? [end] : []))
    return
  }

  const teams = element('div', '', 'teams')
  for (const team of TEAMS) teams.append(teamColumn(team))

  const start = element('button', 'Start the match', 'main')
  start.id = 'start'
  start.onclick = () => send({ type: 'start' })
  const waiting = element('p', `${lobby.members.find((m) => m.id === lobby.host)?.name ?? 'The host'} starts the match.`)
  into.replaceChildren(teams, host ? start : waiting)

  function teamColumn(team: TeamId): HTMLElement {
    const column = element('section')
    const title = element('h2', `${TEAM_LOOK[team].name} team`)
    title.style.color = TEAM_LOOK[team].color
    column.append(title)

    lobby!.seats[team].forEach(({ kind, member }, seat) => {
      const row = element('div', '', 'seat')
      const person = lobby!.members.find((m) => m.id === member)
      if (person?.id === you) {
        const name = element('input')
        name.id = 'my-name'
        name.maxLength = 24
        name.value = person!.name
        name.setAttribute('aria-label', 'Your name')
        name.onchange = () => { if (name.value.trim()) send({ type: 'name', name: name.value }) }
        row.append(name, element('small', host ? 'you, the host' : 'you'))
      } else if (person) {
        row.append(element('b', person.name), element('small', person.id === lobby!.host ? 'host' : 'joined'))
      } else {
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
          row.append(select)
        } else {
          row.append(element('small', KINDS[kind]))
        }
        if (kind === 'open') {
          const here = element('button', 'Sit here')
          here.onclick = () => send({ type: 'sit', team, seat })
          row.append(here)
        }
      }
      column.append(row)
    })
    return column
  }
}
