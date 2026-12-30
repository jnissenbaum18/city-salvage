// This browser's settings. Every tab and both halves of /both share them, and follow a change at once.

export type Settings = { edgeScrolling: boolean; sound: boolean; hints: boolean; simpleGraphics: boolean; /** Which answer to a right-click: order-options/index.ts. */ orders: number }

const KEY = 'haf-settings'

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>
    return { edgeScrolling: saved.edgeScrolling === true, sound: saved.sound !== false, hints: saved.hints !== false, simpleGraphics: saved.simpleGraphics === true, orders: saved.orders ?? 0 }
  } catch {
    return { edgeScrolling: false, sound: true, hints: true, simpleGraphics: false, orders: 0 }
  }
}

export function createSettings() {
  let current = load()
  const listeners: ((settings: Settings) => void)[] = []
  const tell = (): void => { for (const listener of listeners) listener(current) }

  addEventListener('storage', (event) => {
    if (event.key !== KEY && event.key !== null) return
    current = load()
    tell()
  })

  return {
    get: (): Settings => current,
    set(change: Partial<Settings>): void {
      current = { ...current, ...change }
      localStorage.setItem(KEY, JSON.stringify(current))
      tell()
    },
    /** Called now, and on every change. */
    watch(listener: (settings: Settings) => void): void {
      listeners.push(listener)
      listener(current)
    },
  }
}

export type SettingsStore = ReturnType<typeof createSettings>
