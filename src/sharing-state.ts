// Sharing a lobby with people anywhere: what the browser at the computer running the game is told, and nobody else.

import type { TeamId } from './sim/basics.ts'

export type PublicLink = {
  address: string
  /** Who carries it. */
  service: string
  /** What someone opening it should know. */
  note: string | null
  /** Slow enough to spoil a match. */
  slow: boolean
}

/** `code` gives whoever opens a link with it that person's place, once. */
export type WayBack = { name: string; team: TeamId; code: string }

export type Sharing = {
  /** `failed` is over until asked for again. `waiting` is before another try, for a link that worked before. */
  status: 'off' | 'looking' | 'on' | 'waiting' | 'failed'
  /** What's going on, in plain words. */
  says: string
  /** What didn't work, since the last link. */
  failures: string[]
  link: PublicLink | null
  /** Whether the link took the place of another. */
  replaced: boolean
  /** Whether the service is about to end it. */
  ending: boolean
  /** Who a stopped link cut off from the match, each needing a link of their own. */
  cutOff: WayBack[]
}

/** What happens to a public link while it's kept going. */
export type LinkNews =
  | { type: 'trying'; service: string }
  | { type: 'slow'; service: string }
  | { type: 'failed'; service: string; why: string }
  | { type: 'link'; link: PublicLink }
  | { type: 'ending'; service: string; minutes: number }
  | { type: 'lost'; service: string; why: string }
  | { type: 'waiting'; seconds: number }
  /** Nothing worked, and it has stopped trying. */
  | { type: 'gaveUp' }

/** Gets a public link and keeps it going until stopped. `hurry` ends a wait before the next try. */
export type OpenLink = (tell: (news: LinkNews) => void) => { stop(): void; hurry(): void }
