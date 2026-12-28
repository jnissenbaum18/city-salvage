// Numbers for the rules themselves. Provisional numbers belong here, never inside a rule.
// Distances are pixels and times are seconds.

export const TUNING = {
  maxTeamSize: 5,

  /** Where a Champion starts: this far from its Core toward the enemy... */
  spawnAhead: 130,
  /** ...and this far along the other axis, by its place in the Team. Mirrored for the second Team. */
  spawnAside: [-40, -100, 20, -160, 80],
  /** The Grunts each Player starts with, in a short row ahead of their Champion. */
  startingGrunts: { count: 2, ahead: 170, spacing: 24, firstAside: 40 },
  /** For each Player after the first, the Core has this much more health. */
  coreForEachTeammate: 0.2,

  /** A move order counts as done this close to its goal. */
  arriveWithin: 3,
  /** Held up for this long this close to the goal, because someone is standing on it, also counts as done. */
  heldUpSeconds: 1.2,
  heldUpWithin: 90,
  /** Making less than this share of full speed counts as held up, */
  heldUpBelow: 0.2,
  /** and walking freely wears that off this many times as fast. */
  heldUpRecovers: 2,
  /** How much of a push is sideways, so that head-on walkers get past each other. */
  pushSideways: 0.3,
  /** A group sent somewhere stands this far apart. */
  formation: 30,

  fight: {
    /** How often a body looks for something to fight. */
    lookEvery: 0.25,
    /** How near it looks, */
    notice: 235,
    /** except an idle Champion, which looks this much past its reach. */
    championNotice: 40,
    /** An Army Unit not attack-moving leaves monsters alone unless they're this near, or were hit this recently. */
    monsterNear: 110,
    monsterHitWithin: 4,
    /** Towers and the Core leave monsters alone unless they were hit this recently. */
    towerMonsterHitWithin: 3,
    /** How far an idle body chases from where it was left, then how long before it looks again. */
    leash: 330,
    championLeash: 120,
    leashRest: 1.5,
    /** Walks back when pushed or drawn this far from where it was left, to this near. */
    returnBeyond: 60,
    returnWithin: 30,
    /** An attack-move is done this near its end. */
    attackMoveWithin: 26,
    /** A chase is searched again no more often than this, once the target has moved this far. */
    chaseEvery: 0.2,
    chaseMoved: 24,
    /** A walk that got nowhere is tried again after this long. */
    retry: 1,
    /** The share of a hit that splash passes on. */
    splashShare: 0.5,
    slowedSpeed: 0.55,
  },

  /** Abilities hurt buildings and Army Units less, or a few Champions wipe out any army. */
  abilityAgainstBuildings: 0.5,
  abilityAgainstArmy: 0.55,

  champion: {
    /** Shares of its health a second: beside its Core, beside it but just hit, and anywhere once left alone. */
    homeWithin: 230,
    homeHeal: 0.08,
    homeHitWithin: 3,
    homeHitHeal: 0.02,
    awayAfter: 6,
    awayHeal: 0.01,
    /** Down for this, plus this for each minute played, and no more than this. */
    respawn: { base: 8, eachMinute: 1.6, most: 45 },
    /** In team matches, this much longer for every minute of Siege time. */
    lateDown: 12,
  },

  monsters: {
    /** A Camp comes back this long after it was cleared, if nobody is this near it. */
    campBack: 75,
    campClear: 130,
    ring: 34,
    notice: 105,
    /** It turns on whoever hit it this recently. */
    hitWithin: 2,
    /** Others this near join in. */
    packWithin: 90,
    leash: 300,
    /** It gives up on a target this far from its spot. */
    giveUp: 360,
    homeWithin: 12,
    walkingHomeHeal: 0.2,
    restHeal: 0.06,
    restAfter: 5,
    /** They grow by their whole starting strength every this many seconds. */
    growOver: 900,
  },

  siege: {
    from: 720,
    /** Every minute after, buildings take this much more damage, and hit less hard. */
    grow: 0.6,
    /** And Army Units take this much less from Champions. */
    tough: 0.5,
  },

  xp: {
    /** For each item a building makes, at every step of a chain. 5 keeps stone, plank and arrow chains paying what they did at 10 a raw item. */
    eachItem: 5,
    /** A kill pays this times the victim's value. */
    killTimesValue: 1.8,
    /** From a Level to the next: base, plus each times the Level. */
    level: { base: 450, each: 420, most: 14 },
    /** A Team's total for Team levels 2, 3 and 4, times its size. */
    teamLevels: [4000, 10500, 19500],
  },

  /** A Team hears that it's under attack no more often than this. */
  alarmEvery: 12,
}
