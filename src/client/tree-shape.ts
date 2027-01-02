// Where everything on the talent tree is: a row for each Step, the first at the top, and lines from each row to the next.

export type Point = { x: number; y: number }

export const TREE_WIDTH = 300
/** How wide a Talent is. The page draws it this size too. */
export const TILE = 58
const APART = 184
/** From the first of three to the last: what each one says has to fit under it. */
const APART_THREE = 250
const ROW = 100

export const treeHeight = (steps: number): number => steps * ROW

/** The middle of each Talent, by Step. `options` is how many each Step offers. */
export const placesOf = (options: readonly number[]): Point[][] =>
  options.map((count, step) => Array.from({ length: count }, (_, option) => ({
    x: TREE_WIDTH / 2 + (count > 1 ? (option / (count - 1) - 0.5) * (count > 2 ? APART_THREE : APART) : 0),
    y: (step + 0.5) * ROW,
  })))

export type Lit = 'path' | 'open' | 'dark'

/** A line between two Talents, one Step apart: `path` is the way you came, and `open` leads to what's next. */
export const lineOf = (gotFrom: boolean, gotTo: boolean, toNext: boolean): Lit => (gotFrom && gotTo ? 'path' : gotFrom && toNext ? 'open' : 'dark')
