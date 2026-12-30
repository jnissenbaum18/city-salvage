// Dev mode is for the person at this computer. These keep everyone else out.

import type { IncomingHttpHeaders } from 'node:http'

const HERE = ['localhost', '127.0.0.1', '[::1]', '::1']

/** Why a server listening here can't be in dev mode, or null. */
export const whyNotDev = (host: string): string | null =>
  HERE.includes(host) ? null : `Dev mode is only for this computer, and HOST=${host} would let others in. Start it without HOST.`

const nameOf = (host: string): string => host.replace(/:\d+$/, '')

/** Whether a page was opened at this computer's own address: one that came down a tunnel, or another site's page, wasn't. */
export function fromHere({ host = '', origin }: Pick<IncomingHttpHeaders, 'host' | 'origin'>): boolean {
  if (!HERE.includes(nameOf(host))) return false
  return origin === undefined || origin === `http://${host}`
}
