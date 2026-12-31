// The lobby. Only what changed is replaced, so that typing and clicks are never cut off by someone else's update.
// Built from elements, never from text, so a name can't become markup.

import { DIFFICULTIES, DIFFICULTY_LABELS, type Difficulty } from '../difficulty.ts'
import type { ToServer } from '../protocol.ts'
import { GAMES, MAP_KINDS, ROLE_SEATS, type GameKind, type Member, type SeatKind } from '../lobby-state.ts'
import { TEAMS, type TeamId } from '../sim/basics.ts'
import type { MapKind } from '../sim/map/types.ts'
import { COMBAT_TEST, type CombatTest } from '../sim/content/combat-test.ts'
import { ABILITIES, type AbilityKind } from '../sim/content/abilities.ts'
import { HERO, HEROES, type HeroKind } from '../sim/content/heroes.ts'
import { kindOf } from '../sim/content/kinds.ts'
import { BRANCHES, BRANCH_NAMES, type Branch } from '../sim/content/talents.ts'
import { TUNING } from '../sim/content/tuning.ts'
import { drawBody } from './body-shapes.ts'
import { TEAM_LOOK } from './look.ts'
import { inDetail, onRestyle } from './stamps.ts'
import type { Role } from '../sim/shared/roles.ts'
import { signOf } from './talent-icons.ts'
import { BRANCH_SIGN } from './tree.ts'
import type { State } from './state.ts'

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag)
  made.textContent = text
  made.className = className
  return made
}

const KINDS: Record<SeatKind, string> = {
  open: 'Open',
  ai: 'AI',
  closed: 'Closed',
}

const GAME_NAMES: Record<GameKind, { name: string; about: string }> = {
  open: { name: 'Anyone does anything', about: 'Up to five a Team, and everyone builds, trains and fights' },
  roles: { name: '3v3 Roles', about: 'A Hero, an Army and an Engineer a Team. AI plays the Roles nobody takes' },
}

const LAND_NAMES: Record<MapKind, { name: string; about: string }> = {
  wild: { name: 'Wild land', about: 'The big map: rivers, mountains and guarded crossings' },
  open: { name: 'Open land', about: 'The map of 30 Dec: smaller, with nothing in the way' },
}

const TESTS: Record<CombatTest, string> = {
  off: 'Off: a normal match',
  dash: 'On, with the first E and R',
  warCry: 'On, with the second E and R',
}

const describe = (member: Member): string => (member.connected ? member.name : `${member.name} (away)`)

export function createLobbyScreen(into: HTMLElement, send: (message: ToServer) => void, sharing: HTMLElement): (state: State) => void {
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
  const games = element('div', '', 'games')
  const pickGame = GAMES.map((game) => {
    const made = element('button', GAME_NAMES[game].name)
    made.title = GAME_NAMES[game].about
    made.dataset['game'] = game
    made.onclick = () => send({ type: 'setGame', game })
    games.append(made)
    return made
  })
  const lands = element('div', '', 'games lands')
  const pickLand = MAP_KINDS.map((land) => {
    const made = element('button', LAND_NAMES[land].name)
    made.title = LAND_NAMES[land].about
    made.dataset['land'] = land
    made.onclick = () => send({ type: 'setMapKind', mapKind: land })
    lands.append(made)
    return made
  })
  // who you are
  const heroes = element('section', '', 'heroes')
  const heroRow = element('div', '', 'hero-row')
  const heroAbout = element('div', '', 'hero-about')
  const cards = HEROES.map((hero) => {
    const card = element('button', '', 'hero')
    card.dataset['hero'] = hero
    const picture = element('canvas')
    picture.width = 112
    picture.height = 128
    const g = picture.getContext('2d')!
    g.scale(2, 2)
    const paint = (): void => {
      g.clearRect(0, 0, picture.width, picture.height)
      inDetail(2, () => drawBody(g, hero, TEAM_LOOK[0], 1, 0, 28, 57))
    }
    paint()
    onRestyle(paint)
    card.append(picture, element('b', kindOf(hero).name), element('small', HERO[hero].role))
    card.onclick = () => send({ type: 'hero', hero })
    card.onmouseenter = () => describeHero(hero)
    heroRow.append(card)
    return card
  })
  let myHero: HeroKind = 'champion'
  heroRow.onmouseleave = () => describeHero(myHero)
  heroes.append(heroRow, heroAbout)
  function describeHero(hero: HeroKind): void {
    if (heroAbout.dataset['hero'] === hero) return
    heroAbout.dataset['hero'] = hero
    const { about, q, w, e, r } = HERO[hero]
    const line = (key: string, kinds: readonly AbilityKind[]): HTMLElement => {
      const made = element('p')
      made.append(element('kbd', key), ...kinds.flatMap((kind, i) => [...(i ? [element('i', ' or ')] : []), element('b', ABILITIES[kind].name), `: ${ABILITIES[kind].about.toLowerCase()[0]}${ABILITIES[kind].about.slice(1)}${i === kinds.length - 1 ? '.' : ','}`]))
      return made
    }
    heroAbout.replaceChildren(element('p', about), line('Q', [q]), line('W', [w]), line('E', e), line('R', r))
  }
  describeHero(myHero)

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
  for (const part of [games, lands, teams, heroes, waiting, level, rolesBox, invite, testing, about, start, end]) part.hidden = true
  const startRow = element('div', '', 'start-row')
  startRow.append(message, start, end)
  const options = element('div', '', 'options')
  options.append(level, testing, rolesBox)
  into.replaceChildren(startRow, sharing, games, lands, teams, heroes, waiting, options, about, invite)

  return ({ lobby, you }) => {
    if (!lobby) return
    const host = lobby.host === you
    const roles = lobby.game === 'roles'
    games.hidden = lobby.playing
    for (const made of pickGame) {
      made.disabled = !host
      made.setAttribute('aria-pressed', String(made.dataset['game'] === lobby.game))
    }
    lands.hidden = lobby.playing || !roles
    for (const made of pickLand) {
      made.disabled = !host
      made.setAttribute('aria-pressed', String(made.dataset['land'] === lobby.mapKind))
    }
    teams.hidden = lobby.playing
    testing.hidden = lobby.playing || roles
    // with Roles, only a Hero is somebody
    const mySeat = TEAMS.map((team) => lobby.seats[team].findIndex((seat) => seat.member === you)).find((seat) => seat >= 0)
    heroes.hidden = lobby.playing || (roles && (mySeat === undefined || ROLE_SEATS[mySeat] !== 'hero'))
    const mine = lobby.members.find((m) => m.id === you)?.hero ?? 'champion'
    if (mine !== myHero) describeHero((myHero = mine))
    for (const card of cards) card.classList.toggle('mine', card.dataset['hero'] === myHero)
    pickTest.disabled = !host
    level.hidden = lobby.playing
    about.hidden = lobby.playing
    about.textContent = `${DIFFICULTY_LABELS[lobby.difficulty]}. ${roles ? 'Roles' : 'Seats'} nobody takes are played by AI.`
    pickLevel.disabled = !host
    pickLevel.value = lobby.difficulty
    rolesBox.hidden = lobby.playing || roles
    pickRoles.disabled = !host
    pickRoles.checked = lobby.roles
    // at the computer running the game, Invite friends does this. Its own address is no use to anyone else
    invite.hidden = lobby.playing || !host || ['localhost', '127.0.0.1'].includes(location.hostname)
    if (!invite.hidden && !invite.textContent) {
      const link = new URL(location.pathname, location.origin)
      link.searchParams.set('room', new URLSearchParams(location.search).get('room') ?? 'main')
      invite.textContent = `To invite someone, send ${link.href}&team=blue for Blue, or ${link.href}&team=red for Red.`
    }
    pickTest.value = lobby.test
    start.hidden = lobby.playing || !host
    end.hidden = !lobby.playing || !host
    message.textContent = lobby.playing
      ? 'A match is being played. You can join the next one. If you were in it, ask the host for your own link.'
      : `${lobby.members.find((m) => m.id === lobby.host)?.name ?? 'The host'} starts the match.`
    message.hidden = !lobby.playing && host

    const seated = new Set(TEAMS.flatMap((team) => lobby.seats[team].map((seat) => seat.member)))
    const unseated = lobby.members.filter((member) => !seated.has(member.id))
    waiting.hidden = lobby.playing || unseated.length === 0
    waiting.textContent = `Waiting for a seat: ${unseated.map((m) => (m.id === you ? `${m.name} (you)` : describe(m))).join(', ')}`

    for (const team of TEAMS) {
      rows[team].forEach(({ box }, seat) => { box.hidden = seat >= lobby.seats[team].length })
      lobby.seats[team].forEach(({ kind, member, lean, hero }, seat) => {
        const row = rows[team][seat]!
        const role = roles ? ROLE_SEATS[seat]! : null
        const is = (who: HeroKind): string => (role ? BRANCH_NAMES[role] : kindOf(who).name)
        const person = lobby.members.find((m) => m.id === member)
        const mine = person !== undefined && person.id === you
        // your own row doesn't depend on your name, so it's never replaced under your typing
        const shows = mine
          ? `mine ${role}`
          : person
            ? JSON.stringify([describe(person), person.hero, person.id === lobby.host, role])
            : JSON.stringify([kind, host, lean, hero, role])
        if (shows !== row.shown) {
          row.shown = shows
          if (mine) row.box.replaceChildren(...signFor(role), ...yourRow(person.name))
          else if (person) row.box.replaceChildren(...signFor(role), element('b', describe(person)), element('small', `${is(person.hero)}${person.id === lobby.host ? ', host' : ''}`))
          else if (role) row.box.replaceChildren(...signFor(role), ...freeRole(team, seat, role, hero, host))
          else row.box.replaceChildren(...emptyRow(team, seat, kind, lean, hero, host))
        }
        if (mine) row.box.querySelector('small')!.textContent = `${is(myHero)}: you${host ? ', the host' : ''}`
      })
    }
  }

  function signFor(role: Role | null): Element[] {
    if (!role) return []
    const made = element('i', '', 'role')
    made.title = BRANCH_NAMES[role]
    made.append(signOf(BRANCH_SIGN[role]))
    return [made]
  }

  /** Anywhere on it takes it, first come, first served. */
  function freeRole(team: TeamId, seat: number, role: Role, hero: HeroKind | null, host: boolean): HTMLElement[] {
    const here = element('button', BRANCH_NAMES[role], 'take')
    here.append(element('small', 'AI, unless you take it'))
    here.dataset['take'] = `${team} ${role}`
    here.onclick = () => send({ type: 'sit', team, seat })
    return role === 'hero' && host ? [here, heroPicker(team, seat, hero)] : [here]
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

  function emptyRow(team: TeamId, seat: number, kind: SeatKind, lean: Branch | null, hero: HeroKind | null, host: boolean): HTMLElement[] {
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
      made.push(heroPicker(team, seat, hero))
    }
    if (kind === 'open') {
      const here = element('button', 'Sit here')
      here.onclick = () => send({ type: 'sit', team, seat })
      made.push(here)
    }
    return made
  }

  function heroPicker(team: TeamId, seat: number, hero: HeroKind | null): HTMLElement {
    const who = element('select', '', 'lean')
    who.setAttribute('aria-label', `Who AI in ${TEAM_LOOK[team].name} seat ${seat + 1} is`)
    who.title = 'Who AI is, if it plays here'
    for (const value of [null, ...HEROES]) {
      const option = element('option', value ? kindOf(value).name : 'Any hero')
      option.value = value ?? ''
      option.selected = value === hero
      who.append(option)
    }
    who.onchange = () => send({ type: 'setSeatHero', team, seat, hero: (who.value || null) as HeroKind | null })
    return who
  }
}
