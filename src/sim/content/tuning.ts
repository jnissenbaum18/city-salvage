// Numbers for the rules themselves. Provisional numbers belong here, never inside a rule.
// Distances are pixels and times are seconds.

import type { Good } from './items.ts'
import type { BodyKind } from './kinds.ts'

type RoleTimes = { health: number; damage: number; toHeroes: { attacks: number; abilities: number } }

export const TUNING = {
  maxTeamSize: 5,

  /** Where a Champion starts: this far from its Core toward the enemy... */
  spawnAhead: 130,
  /** ...and this far along the other axis, by its place in the Team. Mirrored for the second Team. */
  spawnAside: [-40, -100, 20, -160, 80],
  /** One army for a Team, whatever its size (shared/starting.ts). In rows: the front one is this far ahead of the Core, and this wide. */
  startingArmy: { units: [{ kind: 'grunt', count: 6 }, { kind: 'archer', count: 4 }] satisfies readonly { kind: BodyKind; count: number }[], ahead: 250, aside: -40, wide: 220 },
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
  /** Friends keep this much between them, and that much where one stands above the other on the map, which is seen at a slant. */
  elbowRoom: { beside: 5, above: 12 },
  /** Pushing apart is worked out this many times a tick, so that a crowd comes apart as a pair does. */
  pushes: 2,
  /** A group sent to fight, marching Together, or along a line somebody drew. How close they stand is in formations.ts. */
  rows: {
    /** Whoever hits from this far stands behind those who don't. */
    shootersReach: 100,
    /** In a row that runs up the map, this share of their own widths more. */
    upright: 0.35,
    /** Sent no further than this, a group faces its Team's way. */
    near: 40,
    /** Anything shorter isn't a line. */
    shortestLine: 40,
    /** On the way: whoever is ahead of its place slows for the others, down to this share of the pace, */
    waits: 0.5,
    /** which it's at once this far ahead. Whoever is behind goes as much faster, if it can. */
    waitsWithin: 60,
    /** Someone this much further behind than the first catches up at its own speed, and nobody waits for it. */
    straggler: 200,
    /** Sent to attack one thing, they go Together until it's this near. */
    breaksOff: 250,
    /** Once there, for this long they find their way back to their own places as others walk through. */
    tidyFor: 8,
  },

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
    /** Towers and the Core leave monsters alone unless they were hit this recently, or are a wave's. */
    towerMonsterHitWithin: 3,
    /** How far an idle body chases from where it was left, then how long before it looks again. */
    leash: 330,
    championLeash: 120,
    leashRest: 1.5,
    /** Walks back when pushed or drawn this far from where it was left, to this near. */
    returnBeyond: 60,
    returnWithin: 30,
    /** An attack-move is done this near its end. */
    attackMoveWithin: 5,
    /** On Hold or new in a row, it walks back when pushed this far from its place, to this near. */
    placeBeyond: 8,
    placeWithin: 4,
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

  /**
   * With Roles the Hero is a demigod (Peter, 31 Dec): alone it beats about 8 basic Units at Level 1 and about 25 late. Without Roles none
   * of this counts. All of these are provisional. shared/strength.ts reads them, for the server and the browser alike.
   */
  withRoles: {
    /**
     * Each hero's, and a Tinker's turrets': health and damage times what kinds.ts says, and how much of its damage counts against another
     * Hero, times this, so that two of the same Level fight for 10 to 15 seconds if every ability lands, and twice that if none does. But the Bulwark is a tank, and gets no more against Heroes than against anyone: it wins by outlasting them (Peter, 31 Dec). The extra damage doesn't count against buildings: siege engines are for those.
     */
    times: {
      champion: { health: 1.5, damage: 1.3, toHeroes: { attacks: 1.2, abilities: 1 } },
      bulwark: { health: 2, damage: 1.3, toHeroes: { attacks: 1, abilities: 1 } },
      longshot: { health: 1.65, damage: 1.7, toHeroes: { attacks: 0.9, abilities: 0.4 } },
      mender: { health: 1.6, damage: 1.5, toHeroes: { attacks: 1.1, abilities: 1.6 } },
      tinker: { health: 1.6, damage: 1.4, toHeroes: { attacks: 1.4, abilities: 2 } },
      turret: { health: 1.2, damage: 1.5, toHeroes: { attacks: 1.2, abilities: 1.2 } },
      mortar: { health: 1.5, damage: 1.4, toHeroes: { attacks: 1.2, abilities: 1.2 } },
    } as Partial<Record<BodyKind, RoleTimes>>,
    speed: 1.15,
    /** In place of `growth.championHealth` and `championDamage`: less, as items and talents add so much. */
    eachLevel: { health: 0.04, damage: 0.03 },
    /** In place of `abilityAgainstArmy`. */
    abilityAgainstArmy: 0.55,
    /**
     * What one Hero's abilities and bursts hit at the same moment: past this many army Units each takes less, so that all of them together
     * lose no more. Without it one Meteor empties the map of any army.
     */
    crowd: 3,
    /** In place of `monsters.growOver`, for Camps: a Hero is around Level 7 after 12 minutes and 10 after 18, and has to catch up with them. */
    campsGrowOver: 1800,
    /** A Camp's monsters, times what kinds.ts says. A wave's are as without Roles. */
    camps: { beast: { health: 2, damage: 5 }, brute: { health: 2.8, damage: 4 } } as Partial<Record<BodyKind, { health: number; damage: number }>>,
  },

  champion: {
    /** Shares of its health a second: beside its Core, beside it but just hit, and anywhere once left alone. */
    homeWithin: 230,
    homeHeal: 0.08,
    homeHitWithin: 3,
    homeHitHeal: 0.02,
    awayAfter: 6,
    awayHeal: 0.01,
    /** Down for this, plus this for each minute played, and no more than this. */
    respawn: { base: 8, eachMinute: 1.6, most: 45, /** Coming back at a Mini-Core takes this much longer. */ atMiniCore: 5 },
    /** With Roles: standing still for this long takes it home, and then it waits this long for the next (Peter, 31 Dec). */
    recall: { lasts: 5, wait: 30 },
  },

  monsters: {
    /** A Camp comes back this long after it was cleared, if nobody is this near it. */
    campBack: 40,
    campClear: 130,
    ring: 34,
    notice: 105,
    /** It turns on whoever hit it this recently. */
    hitWithin: 2,
    /** Others this near join in. */
    packWithin: 90,
    leash: 300,
    /** While it's being hit, or has someone in reach, it follows this far, or Archers stepping back would lead it off and then shoot it in the back. */
    leashFighting: 520,
    /** It gives up on a target this much further from its spot than it may go itself. */
    giveUpBeyond: 60,
    homeWithin: 12,
    /** On its way home it hits whoever has stood in its way for this long. */
    blockedFor: 0.3,
    walkingHomeHeal: 0.2,
    restHeal: 0.06,
    restAfter: 5,
    /** They grow by their whole starting strength every this many seconds. */
    growOver: 900,
  },

  xp: {
    /** For each item a building makes, at every step of a chain. 5 keeps stone, plank and arrow chains paying what they did at 10 a raw item. */
    eachItem: 5,
    /** A kill pays this times the victim's value. */
    killTimesValue: 1.8,
    /** From a Level to the next: base, plus each times the Level. */
    level: { base: 450, each: 420, most: 14 },
    /** With Roles: 20 Levels, for the XP that 14 take without (Peter, 30 Dec). */
    levelWithRoles: { base: 349, each: 197, most: 20 },
    /** A Team's total for each Team level after the first, times its size. */
    teamLevels: [4000, 10500, 19500, 31000],
  },

  /** Where Builders that nobody trained appear: at the start, or with a talent. */
  spawnBuilders: { ahead: 110, aside: -30 },
  /** Where new Army Units go, until told: this far ahead of the Core, and aside by place in the Team. */
  rally: { ahead: 230, aside: [-60, -130, 10, -200, 80] },
  start: {
    /** This far round its Core, a Team knows the ground from the start: the vein and forest at home, and nothing that has to be found. */
    explored: 600,
    gold: 260,
    /** A Team's, for one Player. The made ones are enough for a few better Units before there's a factory. */
    goods: { stone: 40, planks: 40, iron: 0, steel: 0, weapons: 8, plates: 6, parts: 6 },
    /** An Engineer's with Roles, who has no Champion to build with. */
    builders: 2,
  },
  income: {
    /** Gold a second, just for being there. */
    passive: 0.9,
    mine: { seconds: 5, gold: 5, xp: 10, teammates: 0.5, deepMines: 1.8 },
    /** A kill pays this times the victim's value. */
    killTimesValue: 0.42,
    /** A Team this far behind in XP a Player earns this much more gold from fighting. */
    behind: { margin: 1.15, times: 1.33 },
    giftTax: 0.2,
  },
  /** For each Player after the first, starting goods and storage room grow by this share. */
  goodsForEachTeammate: 0.5,
  room: { base: 150, eachMiniCore: 150 },
  /** An inventory holds this many items in all. A removed building's have to fit. */
  inventory: {
    holds: 20,
    reach: 100,
    /** What's carried is set down this near whoever does it, and made this near a Core or Mini-Core. */
    setDown: 260,
    make: 230,
  },
  /** What teammates ask each other for. */
  requests: {
    /** It ends this long after it was asked, unless someone is on it. */
    patience: 45,
    /** A Player has a part in this many at once. */
    each: 3,
    /** And may ask this many times in a row, then once more every so many seconds. */
    inARow: 4,
    every: 4,
    /** How many more, when it's for nothing in particular. */
    some: { goods: 20, gold: 50 },
    /** Defense asked for this near another place is the same request. */
    samePlace: 200,
    /** It's met once whoever is on it has had a Champion or army Unit this near for so long, with no enemy in sight that near. */
    defended: { within: 320, seconds: 10 },
    /** The same for an attack, with nothing left to fight in sight that near. */
    attacked: { within: 320, seconds: 4 },
  },
  /** Attack here, on my way, careful. They count toward how often someone may ask, as requests do. */
  signals: {
    /** Seconds each is marked. An attack that's asked for stays marked until it's answered or over. */
    lasts: 6,
  },
  /** Against a hostile browser, and well past what anyone playing reaches. */
  limits: {
    linesATick: 4,
    /** From one connection: this many at once, then this many more a tick. */
    messageBurst: 240,
    messagesATick: 4,
  },
  /** At the start: room for one army in a Team, but at least this much for each Player. */
  population: { start: 16, atLeast: 8, eachTeamLevel: 3, house: 4, houseForTeammates: 0.5, horde: 12 },
  prices: { thrifty: 0.75, masterBuilder: 0.7, drill: 0.8 },

  building: {
    /** By Team level. */
    aroundCore: [600, 680, 760, 840, 920],
    aroundMiniCore: 320,
    aroundContested: 230,
    forward: 260,
    forwardKinds: ['tower'],
    /** A site starts at this share of its health, and gains this much as it goes up. */
    siteHealth: 0.15,
    siteGains: 0.85,
    siteSight: 90,
    champReach: 60,
    builderReach: 46,
    repairPerSecond: 32,
    repairBelow: 0.95,
    repairAfterHit: 3,
    /** A building hit this recently can't be removed or replaced, so that kills can't be denied. */
    hitLock: 10,
    removeRefund: 0.5,
    /** A repair costs this share of the price. With Salvage crews, and what clearing Wreckage then gives back: */
    repair: 0.5,
    salvage: 0.25,
    builderHome: 190,
    selfRepair: { share: 0.02, after: 4 },
  },
  /** A Collector reaches this many tiles beside it. */
  factory: { reach: 3, beltTilesPerSecond: 3.2, quickPieces: 2, fastWorks: 1.6 },
  /** `exit` is how far outside its building a new Unit stands. */
  training: { drill: 1.3, exit: 18, /** As fast as a Core does it, times this. */ atMiniCore: 0.7, levySeconds: 30, bigCrew: 3, thrifty: 1, masterBuilder: 2, queue: 30 },

  growth: {
    championHealth: 0.08,
    championDamage: 0.07,
    brawlerHealth: 1.2,
    brawlerSplash: 55,
    duelist: { rate: 1.2, againstChampions: 1.25 },
    dashSpeed: 1.1,
    armyHealth: 0.25,
    teamDamage: 0.1,
    teamBuildingHealth: 0.1,
    elite: 1.3,
    raidersSpeed: 1.3,
    raidersHeal: 0.03,
    raidersHealAfter: 4,
    strongWallsHealth: 1.5,
    strongWallsDamage: 1.6,
    strongWallsReach: 40,
    frostSplash: 75,
    frostSlow: 1.5,
    earthquakeRadius: 205,
    earthquakeStun: 1,
    tripleBoltFan: 0.24,
    wardenRadius: 300,
    wardenCut: 0.85,
    hunterDamage: 1.3,
    secondWind: { health: 0.25, shield: 3 },

    /** The other heroes' talents. What changes an ability is with the abilities. */
    thickPlate: 1.2,
    heavyMaceSplash: 60,
    spikes: { share: 0.25, reach: 100 },
    siegebreaker: 1.6,
    unbroken: { below: 0.4, takes: 0.75 },
    longBarrelReach: 70,
    heavyRoundsSlow: 1,
    headhunter: 1.25,
    spotter: 1.4,
    thornStaff: 1.35,
    fieldMedic: { radius: 260, heal: 0.015 },
    swiftRecovery: 0.8,
    selfless: 0.4,
    toughCasing: 1.5,
    rapidTurrets: 1.4,
    foreman: { radius: 320, times: 1.3 },
    fieldEngineer: 3,
    failSafe: { radius: 95, harm: 2.2 },
    overclock: { works: 1.6, shoots: 1.35 },
    domeTakes: 0.5,
    boltFan: 0.24,
  },

  /**
   * The crossings of a map with rivers and mountains, shut with thorns until their guards are beaten (Peter, 31 Dec): first everyone fights
   * monsters on their own side, and then each other in the middle. What isn't here is as in `monsters`.
   */
  gates: {
    /** Times what a Camp's have as a match begins. It never grows, so that a crossing is as hard to open all match. Their damage grows as a Camp's does. */
    health: 1.25,
    /** They notice from further away and follow further than a Camp's. */
    notice: 240,
    leash: 480,
    leashFighting: 700,
    /** While one of them lives, the fallen come back once they've all been left alone for this long. */
    back: 30,
    /** How far from the middle of the crossing they stand. */
    ring: 44,
    /** In place of `bigMonster.first` and `FINDS.big.every` for the first, in seconds: nobody gets to the middle before. */
    firstBigMonster: 480,
    firstBigFind: 540,
  },

  bigMonster: {
    first: 180,
    back: 180,
    warning: 30,
    /** Each that has fallen makes the next this much stronger. */
    growHealth: 1.4,
    growDamage: 0.25,
    /** For each Player past the first in the bigger Team. */
    forEachTeammate: 0.7,
    leash: 260,
    notice: 150,
    gold: { base: 80, each: 20 },
    xp: { base: 450, each: 125 },
    goods: { stone: 40, planks: 40, weapons: 6, plates: 4, parts: 6 },
    buff: { seconds: 75, times: 1.2 },
    /** On top of that, against buildings. */
    breaking: { seconds: 60, times: 1.3 },
    trophy: { within: 500, damage: 0.06, most: 4 },
  },
  loot: 8,
  /** What the Army's talent Spoils of war adds (Peter, 1 Jan): enough to go on with if nobody makes goods, and far less than a factory. */
  spoils: {
    /** Times the gold of its Units' kills. */
    gold: 1.5,
    /** A building they destroy: this share of its gold cost, and this many of the good it made. */
    building: { gold: 0.25, made: 3 },
    /** A Camp they helped clear, once a match: this many of each, near a home and far out. A crossing's guards count as far out. */
    camp: { goods: ['weapons', 'plates', 'parts'] as const satisfies readonly Good[], near: 1, far: 2 },
  },
  healer: { below: 0.97, walksFor: 300, closeBy: 0.7 },
  kite: { unless: 0.15, meleeReach: 100, within: 120, step: 30 },
  /** What a Unit with a taste adds to the distance of what it doesn't care for. */
  prefers: {
    raiding: { easyPrey: 0, building: 10, tower: 450, wall: 900, other: 220 },
    buildings: { building: 0, small: 700, other: 320 },
  },

  /** A Team hears that it's under attack no more often than this. */
  alarmEvery: 12,
}
