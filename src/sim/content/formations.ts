// The army's three formations: how close and how deep a group stands, and what that helps and costs. All of it is provisional.
// The tooltips read these numbers, so what a formation says is always what it does.

export type FormationKind = 'wide' | 'tight' | 'loose'

/** How a group stands. Distances are between edges, and never less than friends keep anyway (`TUNING.elbowRoom`). */
export type Spacing = {
  /** Between one and the next in a row, and between rows. */
  space: number
  deep: number
  /** Between the last row of tough Units and the first of whoever stands behind them, out of reach of who fights in front. */
  behind: number
  /** Along a longer line than they need, they spread out to this and no further. */
  widest: number
  /** Without a line, how many times as wide as it's deep, about. */
  wide: number
}

/** Everything a formation does. What it leaves out stays as it is. */
export type FormationEffects = {
  /** How fast it walks. */
  speed?: number
  /** How fast its shooters shoot. */
  shootersRate?: number
  /** What it takes of a hit from an ordinary attack, not a burst or an ability: from up close, and from afar. */
  takesClose?: number
  takesAfar?: number
}

export const FORMATIONS = {
  wide: { spacing: { space: 12, deep: 16, behind: 80, widest: 70, wide: 2.2 }, effects: { shootersRate: 1.15 } },
  tight: { spacing: { space: 5, deep: 8, behind: 45, widest: 5, wide: 1.2 }, effects: { takesClose: 0.8, takesAfar: 0.8, speed: 0.75 } },
  loose: { spacing: { space: 30, deep: 34, behind: 85, widest: 70, wide: 1.6 }, effects: { speed: 1.1, takesClose: 1.15 } },
} as const satisfies Record<FormationKind, { spacing: Spacing; effects: FormationEffects }>

export const FORMATION_KINDS = Object.keys(FORMATIONS) as FormationKind[]
/** What a Unit starts in, Together with the others. */
export const STARTING_FORMATION: FormationKind = 'wide'

export const FORMING = {
  /** With fewer than this many near each other they only have the shape. */
  needs: 6,
  /** Near: this far from the next one of them, middle to middle, however far the whole group reaches. */
  near: 120,
  /** Once they have it, it lasts this many seconds after a fight pulls them apart. */
  lasts: 3,
  /** Changing takes this many seconds, and until then neither the old one nor the new one does anything. */
  change: 1.5,
  /** Sent no further than this, a group in rows doesn't turn to face the way it goes. */
  nudge: 120,
} as const
