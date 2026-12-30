// Inviting friends with one button. Only the computer running the game hears about sharing (state.sharing), so nobody
// else ever sees any of this. The server decides who may share: hiding it here is only tidiness.
//
// It shows in three places: the lobby, the Menu, and during a match a small notice when the link needs attention.

import type { ToServer } from '../protocol.ts'
import type { Sharing, WayBack } from '../sharing-state.ts'
import type { TeamId } from '../sim/basics.ts'
import { button, createPanel, el, type Child } from './dom.ts'
import { TEAM_LOOK } from './look.ts'
import type { State } from './state.ts'

const TEAMS = ['blue', 'red'] as const
const COPIED_MS = 2500

/** Without a Team, it's any seat that's free. */
export const linkTo = (address: string, room: string, team?: TeamId, back?: string): string =>
  `${address}/?${new URLSearchParams({ room, ...(team !== undefined && { team: TEAMS[team] }), ...(back && { back }) })}`

/** What the notice is about, or null for nothing. Closing it lasts until this changes. */
export function newsOf({ status, replaced, ending, cutOff, link }: Sharing): string | null {
  if (status === 'on' && ending) return `ending ${link?.address}`
  if (status === 'on' && (replaced || cutOff.length > 0)) return `new ${link?.address} ${cutOff.map((way) => way.code).join()}`
  if (status === 'waiting' || (status === 'looking' && replaced)) return 'lost'
  return null
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    // the older way, for when the browser won't let the first
    const field = el('textarea')
    field.value = text
    document.body.append(field)
    field.select()
    const done = document.execCommand('copy')
    field.remove()
    return done
  }
}

function copyButton(label: string, text: string): HTMLButtonElement {
  const made = button('', () => {
    void copy(text).then((done) => {
      made.textContent = done ? 'Copied' : "Couldn't copy"
      made.classList.toggle('copied', done)
      setTimeout(() => {
        made.textContent = label
        made.classList.remove('copied')
      }, COPIED_MS)
    })
  }, label)
  made.title = text
  return made
}

export function createSharing(menu: HTMLElement, news: HTMLElement, room: string, send: (message: ToServer) => void) {
  const inLobby = el('div', 'sharing')
  const inMenu = el('div', 'sharing')
  menu.append(inMenu)
  const lobbyPanel = createPanel(inLobby)
  const menuPanel = createPanel(inMenu)
  const newsPanel = createPanel(news)
  let closed: string | null = null
  /** The link whose cut-off people are all back: nothing more to do about it. */
  let settled: string | null = null
  let waitedOn: string | null = null
  let latest: State | null = null

  const start = (): void => send({ type: 'share', on: true })
  const stop = (): void => send({ type: 'share', on: false })
  const row = (...children: Child[]): HTMLElement => el('div', 'share-row', ...children)
  const failures = (sharing: Sharing): HTMLElement[] => sharing.failures.map((text) => el('p', '', text))

  /** Both links, named by the Team the person reading is on. */
  function copies(address: string, mine: TeamId): HTMLElement[] {
    return ([mine, mine === 0 ? 1 : 0] as const).map((team) =>
      copyButton(`Copy link: ${team === mine ? 'on my Team' : 'against me'} (${TEAM_LOOK[team].name})`, linkTo(address, room, team)))
  }

  const wayBack = (address: string, { name, team, code }: WayBack): HTMLElement =>
    row(el('b', 'who-back', name), copyButton('Copy their link', linkTo(address, room, team, code)))

  function waysBack({ link, cutOff }: Sharing): Child[] {
    if (!link || cutOff.length === 0) return []
    return [el('p', '', 'Cut off. Send each their own link, and only to them, to get their place back:'), ...cutOff.map((way) => wayBack(link.address, way))]
  }

  function controls(sharing: Sharing, mine: TeamId): Child[] {
    const { status, says, link, ending } = sharing
    if (status === 'on' && link) return [
      row(...copies(link.address, mine), button('apart', stop, 'Stop sharing')),
      el('p', '', `Your link: ${linkTo(link.address, room)}`),
      ending && el('p', 'warn', says),
      link.slow && el('p', 'warn', 'This link is slow enough to spoil a match. Nothing quicker worked.'),
      el('p', '', `Anyone with the link can join, and it may show your internet address (IP). ${link.note ?? ''}`),
      ...waysBack(sharing),
    ]
    if (status === 'looking' || status === 'waiting') return [
      row(el('b', '', says), status === 'waiting' && button('', start, 'Try now'), button('apart', stop, 'Stop')),
      ...failures(sharing),
    ]
    return [
      row(button('main', start, status === 'failed' ? 'Try again' : 'Invite friends'), status === 'failed'
        ? el('b', 'warn', says)
        : el('span', 'note', 'Makes a link to send. Anyone with it can join, and it may show your internet address (IP).')),
      ...failures(sharing),
    ]
  }

  function notice(sharing: Sharing, mine: TeamId): Child[] {
    const { status, says, link, ending } = sharing
    const close = button('close', () => {
      closed = newsOf(sharing)
      if (latest) update(latest)
    }, '✕')
    close.title = 'Close. The link stays in the Menu'
    if (status === 'on' && link) return [
      close,
      el('b', '', ending ? 'Your link stops soon' : 'New link. The old one stopped'),
      ...(ending ? [el('p', '', says)] : waysBack(sharing)),
      !ending && el('p', '', 'For anyone new:'),
      !ending && row(...copies(link.address, mine)),
    ]
    return [close, el('b', '', 'Your link stopped'), el('p', '', `${says} Friends can't get in until then. P pauses.`), status === 'waiting' && row(button('', start, 'Try now'))]
  }

  function update(state: State): void {
    latest = state
    const { sharing, lobby, you, view } = state
    const mine: TeamId = lobby?.seats[1].some((seat) => seat.member === you) ? 1 : 0
    inLobby.hidden = inMenu.hidden = !sharing
    const address = sharing?.link?.address ?? null
    if (sharing && sharing.cutOff.length > 0) {
      waitedOn = address
      settled = null
    } else if (address !== null && address === waitedOn) {
      settled = address
    }
    const done = settled !== null && settled === address && sharing?.ending === false
    const about = sharing && view && !done ? newsOf(sharing) : null
    if (about !== closed) closed = null
    news.hidden = about === null || about === closed
    if (!sharing) return
    lobbyPanel([sharing, mine], () => controls(sharing, mine))
    menuPanel([sharing, mine], () => controls(sharing, mine))
    if (!news.hidden) newsPanel([sharing, mine], () => notice(sharing, mine))
  }

  return { inLobby, update }
}
