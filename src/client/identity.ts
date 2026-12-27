// Who this tab is. Closing a tab and opening the same link again is the same person coming back.
// Tabs open at the same time are different people, a duplicated tab included: each holds a lock on its place.

const PLACES = 10
/** A reloading tab waits this long for its old page to let go of its place. */
const HANDOVER_MS = 1000

const newToken = (): string => Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join('')

function remembered(store: Storage, key: string): string {
  const token = store.getItem(key) ?? newToken()
  store.setItem(key, token)
  return token
}

export async function claimToken(room: string, team: string): Promise<string> {
  const key = `haf-person-${room}-${team}`
  // only localhost and https have locks: elsewhere a tab can come back only by reloading
  if (!navigator.locks) return remembered(sessionStorage, key)

  const take = async (place: number): Promise<string> => {
    sessionStorage.setItem(`${key}-place`, String(place))
    return remembered(localStorage, `${key}-${place}`)
  }

  const last = sessionStorage.getItem(`${key}-place`)
  if (last !== null && (await hold(`${key}-${last}`, { signal: AbortSignal.timeout(HANDOVER_MS) }))) return take(Number(last))
  for (let place = 0; place < PLACES; place++)
    if (await hold(`${key}-${place}`, { ifAvailable: true })) return take(place)
  return newToken()
}

/** Holds the lock until the tab closes. False if it couldn't get it. */
function hold(name: string, options: LockOptions): Promise<boolean> {
  return new Promise((resolve) => {
    const held = navigator.locks.request(name, options, async (lock) => {
      resolve(lock !== null)
      if (lock) await new Promise<never>(() => {})
    })
    held.catch(() => resolve(false))
  })
}
