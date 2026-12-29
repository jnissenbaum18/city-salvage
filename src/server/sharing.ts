// Which room is shared with the world, and how that's going. One at a time, as there's one public link. Who may ask is
// decided in server.ts, and getting the link is someone else's work (OpenLink).

import type { LinkNews, OpenLink, Sharing } from '../sharing-state.ts'

export const NOT_SHARING: Sharing = { status: 'off', says: '', failures: [], link: null, replaced: false, ending: false, cutOff: [] }

export type Sharer = {
  /** The room being shared, or that couldn't be. */
  room(): string | null
  state(): Sharing
  /** Whether people may come in from outside. */
  open(room: string): boolean
  /** Links so far. Someone who came in through an earlier one has lost their way in. */
  links(): number
  /** Safe to call twice: there's never a second link. */
  start(room: string): void
  stop(): void
}

export function createSharer(openLink: OpenLink | null, changed: (room: string) => void): Sharer {
  let room: string | null = null
  let state = NOT_SHARING
  let links = 0
  let opened: ReturnType<OpenLink> | null = null

  function hear(news: LinkNews): void {
    switch (news.type) {
      case 'trying':
        state = { ...state, status: 'looking', says: `Trying ${news.service}. This can take a minute…` }
        break
      case 'slow':
        state = { ...state, says: `${news.service} works, but slowly. Looking for something quicker…` }
        break
      case 'failed':
        state = { ...state, failures: [...state.failures, `${news.service}: ${news.why}`].slice(-6) }
        break
      case 'link':
        links++
        state = { ...NOT_SHARING, status: 'on', link: news.link, replaced: state.replaced || state.link !== null }
        break
      case 'ending':
        state = { ...state, ending: true, says: `This link stops in about ${news.minutes} minutes: ${news.service} limits how long they last. The match carries on, and a new link will show here.` }
        break
      case 'lost':
        state = { ...NOT_SHARING, status: 'looking', replaced: true, says: 'The link stopped. Getting a new one. The match carries on…', failures: [`${news.service}: ${news.why}`] }
        break
      case 'waiting':
        state = { ...state, status: 'waiting', says: `No link yet. Trying again in ${news.seconds} seconds.` }
        break
      case 'gaveUp':
        opened?.stop()
        opened = null
        state = { ...NOT_SHARING, status: 'failed', says: "Couldn't get a link. Check that you're online, then try again.", failures: state.failures }
    }
  }

  return {
    room: () => room,
    state: () => state,
    open: (asked) => opened !== null && asked === room,
    links: () => links,
    start(asked) {
      if (!openLink) return
      if (opened) {
        opened.hurry()
        return
      }
      room = asked
      state = { ...NOT_SHARING, status: 'looking', says: 'Getting a link…' }
      // what an earlier link still has to say is about nothing any more
      let mine: ReturnType<OpenLink> | null = null
      mine = opened = openLink((news) => {
        if (mine === null || opened !== mine) return
        hear(news)
        changed(asked)
      })
      changed(asked)
    },
    stop() {
      const was = room
      opened?.stop()
      opened = null
      room = null
      state = NOT_SHARING
      if (was !== null) changed(was)
    },
  }
}
