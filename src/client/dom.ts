// Panels are built from elements, never from text, so a name can't become markup. They're only rebuilt when what they show changes.

export type Child = HTMLElement | string | null | false | undefined

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Child[]): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag)
  if (className) made.className = className
  for (const child of children) if (child) made.append(child)
  return made
}

/** A button that acts on the press, so that an update rebuilding it can't cut the click off. */
export function button(className: string, act: (event: MouseEvent) => void, ...children: Child[]): HTMLButtonElement {
  const made = el('button', className, ...children)
  made.type = 'button'
  made.onmousedown = (event) => {
    if (event.button !== 0) return
    event.preventDefault() // so the game keeps the keys
    window.focus()
    act(event)
  }
  // and from the keyboard, which presses without a mouse
  made.onclick = (event) => {
    if (event.detail === 0) act(event)
  }
  return made
}

let built = 0
/** Every panel is built again at its next chance: the game's own numbers changed (dev mode). */
export const refreshPanels = (): void => { built++ }

/** Rebuilds a panel when `shows` differs from last time. */
export function createPanel(box: HTMLElement) {
  let shown: string | null = null
  return (shows: unknown, build: () => Child[]): void => {
    const key = JSON.stringify([built, shows])
    if (key === shown) return
    shown = key
    box.replaceChildren(...build().filter((child): child is HTMLElement | string => Boolean(child)))
  }
}

export function find(id: string): HTMLElement {
  const found = document.getElementById(id)
  if (!found) throw new Error(`No #${id}`)
  return found
}
