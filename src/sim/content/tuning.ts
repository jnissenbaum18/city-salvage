// Numbers for the rules themselves. Provisional numbers belong here, never inside a rule.

export const TUNING = {
  maxTeamSize: 5,

  /** Where a Champion starts: this far from its Core toward the enemy... */
  spawnAhead: 130,
  /** ...and this far along the other axis, by its place in the Team. Mirrored for the second Team. */
  spawnAside: [-40, -100, 20, -160, 80],

  /** A move order counts as done this close to its goal. */
  arriveWithin: 3,
  /** Held up for this many seconds this close to the goal, because someone is standing on it, also counts as done. */
  heldUpSeconds: 1.2,
  heldUpWithin: 90,
  /** Making less than this share of full speed counts as held up, */
  heldUpBelow: 0.2,
  /** and walking freely wears that off this many times as fast. */
  heldUpRecovers: 2,
  /** How much of a push is sideways, so that head-on walkers get past each other. */
  pushSideways: 0.3,
}
