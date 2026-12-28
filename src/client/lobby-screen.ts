// The lobby. Only what changed is replaced, so that typing and clicks are never cut off by someone else's update.
// Built from elements, never from text, so a name can't become markup.

import { DIFFICULTIES, DIFFICULTY_LABELS, type Difficulty } from '../difficulty.ts'
import type { ToServer } from '../protocol.ts'
import type { Member, SeatKind } from '../lobby-state.ts'
import { TEAMS, type TeamId } from '../sim/basics.ts'
import { COMBAT_TEST, type CombatTest } from '../sim/content/combat-test.ts'
import { BRANCHES, BRANCH_NAMES, type Branch } from '../sim/content/talents.ts'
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
  ai: 'AI',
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
  const testing = element('label', 'Combat test ', 'option')
  const pickTest = element('select')
  pickTest.id = 'combat-test'
  for (const [value, label] of Object.entries(TESTS)) {
    const option = element('option', label)
    option.value = value
    pickTest.append(option)
  }
  pickTest.onchange = () => send({ type: 'setTest', test: pickTest.value as CombatTest })
  testing.append(pickTest)
  testing.title = `For trying fights: ${COMBAT_TEST.grunts} Grunts and a Tower a Team, all four abilities, and Cores at ${COMBAT_TEST.coreHealth * 100}% health.`
  const level = element('label', 'Difficulty ', 'option')
  const pickLevel = element('select')
  pickLevel.id = 'difficulty'
  for (const value of DIFFICULTIES) {
    const option = element('option', DIFFICULTY_LABELS[value].split(':')[0])
    option.title = DIFFICULTY_LABELS[value]
    option.value = value
    pickLevel.append(option)
  }
  pickLevel.onchange = () => send({ type: 'setDifficulty', difficulty: pickLevel.value as Difficulty })
  level.append(pickLevel)
  level.title = 'For a Team with no people. AI beside people earns what they do.'
  const about = element('p', '', 'lobby-note')
  const rolesBox = element('label', '', 'option')
  const pickRoles = element('input')
  pickRoles.type = 'checkbox'
  pickRoles.id = 'roles'
  pickRoles.onchange = () => send({ type: 'setRoles', roles: pickRoles.checked })
  rolesBox.append(pickRoles, 'AI opponents play roles')
  rolesBox.title = 'An Engineer stays home to build while the others hunt and attack. AI beside people always does.'
  const invite = element('p', '', 'lobby-note invite')
  invite.id = 'invite'
  for (const part of [teams, waiting, level, rolesBox, invite, testing, about, start, end]) part.hidden = true
  const startRow = element('div', '', 'start-row')
  startRow.append(message, start, end)
  const options = element('div', '', 'options')
  options.append(level, testing, rolesBox)
  into.replaceChildren(startRow, teams, waiting, options, about, invite)

  return ({ lobby, you }) => {
    if (!lobby) return
    const host = lobby.host === you
    teams.hidden = lobby.playing
    testing.hidden = lobby.playing
    pickTest.disabled = !host
    level.hidden = lobby.playing
    about.hidden = lobby.playing
    about.textContent = `${DIFFICULTY_LABELS[lobby.difficulty]}. Seats nobody takes are played by AI.`
    pickLevel.disabled = !host
    pickLevel.value = lobby.difficulty
    rolesBox.hidden = lobby.playing
    pickRoles.disabled = !host
    pickRoles.checked = lobby.roles
    invite.hidden = lobby.playing || !host
    if (!invite.hidden && !invite.textContent) {
      const link = new URL(location.pathname, location.origin)
      link.searchParams.set('room', new URLSearchParams(location.search).get('room') ?? 'main')
      invite.textContent = ['localhost', '127.0.0.1'].includes(location.hostname)
        ? 'To play from another computer, start the game with: npm run host. It prints the links to send.'
        : `To invite someone, send ${link.href}&team=blue for Blue, or ${link.href}&team=red for Red.`
    }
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
      lobby.seats[team].forEach(({ kind, member, lean }, seat) => {
        const row = rows[team][seat]!
        const person = lobby.members.find((m) => m.id === member)
        const mine = person !== undefined && person.id === you
        // your own row doesn't depend on your name, so it's never replaced under your typing
        const shows = mine
          ? 'mine'
          : person
            ? JSON.stringify([describe(person), person.id === lobby.host])
            : JSON.stringify([kind, host, lean])
        if (shows !== row.shown) {
          row.shown = shows
          if (mine) row.box.replaceChildren(...yourRow(person.name))
          else if (person) row.box.replaceChildren(element('b', describe(person)), element('small', person.id === lobby.host ? 'host' : 'joined'))
          else row.box.replaceChildren(...emptyRow(team, seat, kind, lean, host))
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

  function emptyRow(team: TeamId, seat: number, kind: SeatKind, lean: Branch | null, host: boolean): HTMLElement[] {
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
    if (host && kind !== 'closed') {
      const leans = element('select', '', 'lean')
      leans.setAttribute('aria-label', `What AI in ${TEAM_LOOK[team].name} seat ${seat + 1} leans to`)
      leans.title = 'What AI leans to, if it plays here'
      for (const branch of [null, ...BRANCHES]) {
        const option = element('option', branch ? BRANCH_NAMES[branch] : 'Any Branch')
        option.value = branch ?? ''
        option.selected = branch === lean
        leans.append(option)
      }
      leans.onchange = () => send({ type: 'setLean', team, seat, lean: (leans.value || null) as Branch | null })
      made.push(leans)
    }
    if (kind === 'open') {
      const here = element('button', 'Sit here')
      here.onclick = () => send({ type: 'sit', team, seat })
      made.push(here)
    }
    return made
  }
}
