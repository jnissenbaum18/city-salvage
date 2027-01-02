// The computer players' own numbers. None of it is a rule of the game.

import type { Difficulty } from '../difficulty.ts'
import type { Branch } from '../sim/content/talents.ts'

/** Difficulty is income and timing. It never changes what a computer player may know. */
export const DIFFICULTY = {
  easy: { name: 'Easy', about: 'Earns 30% less from mines and passive gold, and attacks later', income: 0.7, pace: 1.35 },
  normal: { name: 'Normal', about: 'The same income as you', income: 1, pace: 1 },
  hard: { name: 'Hard', about: 'Earns 35% more from mines and passive gold, and attacks sooner', income: 1.35, pace: 0.85 },
} as const satisfies Record<Difficulty, { name: string; about: string; income: number; pace: number }>

export const AI = {
  thinkEvery: 0.4,
  /**
   * For someone who dropped out. A reload costs nothing, so it waits before it plays for them, and before it spends
   * their points, which can't be taken back, as long as they have to come back.
   * With Roles nobody else can do their job, but it's theirs for a whole minute (Peter, 30 Dec).
   */
  takeover: { after: 10, afterWithRole: 60, talentsAfter: 60 },
  /** Looks for somewhere to put things no more often than this. */
  planEvery: 2,
  /** A factory job with no way to do it isn't searched for again this soon: the search is the slowest thing it does. */
  retryJob: 20,
  /** In what order it buys Steps. */
  leans: {
    /** First, for whoever has to run a Team's factory and isn't its Engineer: wood and stone, Builders, then iron. */
    factory: ['engineer', 'engineer', 'engineer'],
    // alone it has to make everything its army costs as well, and siege parts are the seventh Step
    alone: {
      hero: ['engineer', 'engineer', 'engineer', 'hero', 'hero', 'engineer', 'engineer', 'hero', 'army', 'hero', 'army', 'army'],
      army: ['engineer', 'engineer', 'engineer', 'army', 'army', 'engineer', 'engineer', 'army', 'army', 'hero', 'army', 'engineer', 'engineer', 'army', 'hero'],
      engineer: ['engineer', 'engineer', 'engineer', 'army', 'engineer', 'engineer', 'engineer', 'engineer', 'engineer', 'hero', 'army'],
    },
    // in a Team each keeps more to its own Branch
    inTeam: {
      hero: ['hero', 'hero', 'army', 'hero', 'hero', 'army', 'army', 'hero', 'hero'],
      army: ['army', 'army', 'army', 'hero', 'army', 'army', 'hero', 'army', 'army', 'hero'],
      engineer: ['engineer', 'engineer', 'engineer', 'army', 'engineer', 'engineer', 'engineer', 'engineer', 'engineer', 'hero'],
    },
  } satisfies { factory: readonly Branch[]; alone: Record<Branch, readonly Branch[]>; inTeam: Record<Branch, readonly Branch[]> },

  build: {
    /** Further than this from the Core isn't home, and this is as far as it goes to begin with, by a Mini-Core. In tiles. */
    homeNodes: 15,
    nearNodes: 24,
    /** A Mini-Core for something out of reach stands this many tiles from it, on the way home: near enough to dig there. */
    miniCoreBack: 4.8,
    /** It counts as in reach of a Mini-Core this many tiles away: a Collector has to fit besides. */
    miniCoreReach: 7.4,
    mostMiniCores: 6,
    /** How many places it tries for a machine, and how many that work it compares. */
    tries: 90,
    compare: 5,
    /** Iron feeds most of what comes after, so the Refiner that makes it stands this many tiles off. */
    roomToTap: 7.5,
    /** Tiles one plan may look at before it makes do with what it has. */
    mostEffort: 60_000,
    /** How many places along the lines it tries tapping, one a look. */
    taps: 6,
    /** Orders it sends in one look: a tick takes only so many lines from anyone. */
    /** A line goes down in parts of at least this many Belts as its Champion walks along it, and what it can't get to in this many seconds is left. */
    linePart: 6,
    walkFor: 60,
    ordersALook: { all: 12, lines: 4 },
    searchRound: 9,
    /** A building that stands alone looks this far round where it's wanted. */
    spotRound: 15,
    searchTiles: 1600,
    houseWhenRoom: 4,
    houseUntil: 40,
    /** Another to train at, beside its Core, from this much gold. */
    miniCoreWith: 420,
    trainingReach: 11,
    /** With Roles, an Engineer keeps this many Builders. */
    builders: 2,
    /** Without, whoever runs the factory wants this many on the Team, or its Champion is busy building. */
    buildersWithout: 1,
    /** That many of those, by how big its Team is. */
    mostToTrain: [2, 3, 4, 4, 4],
    mostTowers: 5,
    towerEvery: 100,
    expandAfter: 240,
    advanceAfter: 200,
    metalAfter: 240,
    /** A replaced Belt's items go in the inventory, so it empties that at the Core now and then. */
    handInAt: 8,
    expandWith: 260,
    spare: 10,
  },
  shop: {
    /** The gold it keeps for the rest: more than it wants for another Mini-Core, or as a Hero, for whom Gear comes first, for a Grunt. */
    spare: 600,
    spareAsHero: 60,
    /** It jumps away from an enemy this near, and after one below this share of its health if the Gear is for that. */
    fleeFrom: 260,
    chaseBelow: 0.4,
    /** With a jump that helps friends: this many of them near, and more enemies than this. */
    jumpWith: 2,
    jumpAt: 2,
  },
  upgrades: {
    /** Not before it has used this much population, and only for a kind with this much of it. */
    population: 8,
    ofKind: 4,
    /** The gold it leaves for training. */
    spare: 130,
  },
  formations: {
    /** What bursts from this far or further is worth standing Loose for, once it's this near. */
    burstsFrom: 100,
    burstsWithin: 460,
    /** It stays in a formation at least this many seconds. */
    keepsFor: 12,
  },
  army: {
    defendRound: 190,
    smallRaid: 5,
    firstWave: 8,
    eachWave: 4,
    /** An attack is no bigger than this share of the room for population. */
    mostOfRoom: 0.6,
    /** With the Cores further apart than this many pixels, whoever follows comes too late to help. So an attack is as much bigger as the way is longer, up to so many times. */
    longWay: { from: 4500, most: 1.45 },
    firstAttack: 150,
    between: 75,
    warLasts: 25,
    retreatBelow: 0.25,
    minimum: 3,
    minimumEachMinute: 1.3,
    queued: 2,
    /** Siege engines set the pace: the rest stay this far ahead of them, to see for them and to be hit first. */
    escort: 170,
    /** An army going elsewhere stays this far from the big monster. */
    roundMonster: 330,
    siegeFrom: 420,
    /** They go for the base itself, and home again once this share of their escort is left. */
    siegeRound: 640,
    retreatWithSiege: 0.4,
    siegeWith: 8,
    /** Late on, this share of an army is for breaking a base. */
    siegeLate: { after: 720, share: 0.2 },
    /** Where it stops short of what it attacks. */
    shortBy: 70,
    forgetAfter: 60,
    lateCore: 600,
    /** Population it wants for the big monster, and for each one that has fallen. */
    bigMonster: { base: 8, each: 4, wary: 10, healthy: 0.6 },
  },
  /** With Roles, the Army's. Distances are in pixels, and counts are of Units. */
  abilities: {
    /** Someone this near is in the fight. */
    near: 300,
    close: 90,
    /** It gets out of a Volley's circle with this much to spare, and counts who's this near its edge as in it. */
    stepsOut: 70,
    clearOf: 15,
    shooters: 4,
    pressed: 6,
    hurt: 6,
    hurtBelow: 0.65,
    /** It runs at shooters from further than this. */
    rushFrom: 150,
    /** Health that makes someone worth a Mark. */
    worthMarking: 400,
    crowd: 5,
    inLine: 4,
  },
  waves: {
    /** A monster this near a Camp belongs to it. */
    atCamp: 120,
    /** It waits for a wave this far from its Core, and this near counts as there. */
    meet: 260,
    gathered: 150,
    /** A Hero goes for a minion this near while it still gains Levels from them, and later only for one this near. */
    minions: 2400,
    minionsLater: 420,
  },
  /** Going to see what's there. Distances are in pixels. */
  explore: {
    /** It looks at the map in squares this many tiles wide. One is done with once this share of it has been seen. */
    square: 5,
    enough: 0.6,
    /** How much more it wants to know what's near home than what's near its Champion. */
    homeFirst: 0.8,
    /** It goes no further past the middle than this share of a side: an army sees the rest. */
    past: 0.1,
    /** Who stays home to build looks no further than this from the Core, and only for what the factory still misses. */
    byBuilder: 1000,
    /** Teammates look this far apart, unless what's left is this much nearer. */
    apart: 400,
    crowded: 600,
    /** Seconds before it gives a place up. */
    giveUpAfter: 45,
  },
  relics: {
    /** It's going there already if it's going this near. */
    near: 12,
    /** It counts who is this near a Relic, a Champion as so many Units, and dares this many more than it has with it. */
    around: 380,
    championCounts: 6,
    dares: 4,
    /** It opens a chest with nobody of the other Team this near it, and no monster near enough to notice, and fights them first if there is. */
    calm: 280,
    monstersWithin: 140,
    /** It goes after a carrier this near. */
    chase: 700,
    /** Seconds it tries for one, and leaves it alone after. */
    giveUpAfter: 60,
    leaveFor: 60,
  },
  finds: {
    /** It goes for one this near, and for the big one from anywhere. */
    near: 650,
    monstersWithin: 260,
    /** Seconds it tries for one, and leaves it alone after. */
    giveUpAfter: 25,
    giveUpBigAfter: 60,
    leaveFor: 90,
  },
  requests: {
    /** The most of its gold it gives for one request, and the least worth giving. */
    givesUpTo: 0.5,
    leastGold: 15,
    /** An army this small stays at home, in population. */
    leastArmy: 4,
    /** An attack on its own base this near the place is the same fight. */
    sameFight: 600,
    /** This near the place, it's there. */
    there: 150,
    /** Seconds on the way and there, before it gives up. */
    giveUpAfter: 120,
    /**
     * An attack a teammate signals. It comes with this much of what's known to be this near the place, counting whoever asks and whoever is
     * on it too, and leaves with less than the second. A Tower counts as so much population.
     */
    attack: { near: 450, comesWith: 0.9, leavesWith: 0.4, tower: 3, giveUpAfter: 180 },
  },
  /** For teammates, and for every Team if the Lobby says so. */
  roles: {
    engineerHomeUntil: 840,
    engineerCamps: 600,
    /** A push needs this much of its wave. */
    push: 0.6,
    huntWith: 4,
    bruteWith: 10,
    /** A teammate's attack is this many of their Units past the middle. */
    joinsPerson: 5,
  },
  /** In a match with Roles, where the Hero is a demigod and Camps are tougher (TUNING.withRoles). */
  demigod: {
    /** Grunts and Archers it's worth alone, at the first Level and the highest. Less when it's hurt. */
    worth: { first: 8, last: 25 },
    /** It hunts each kind of Camp alone from this Level. */
    huntsFrom: { beasts2: 1, beasts3: 3, brute: 10 },
    /** With nothing to fight, it goes home to heal below this share of its health. */
    restsBelow: 0.55,
    /** An army a teammate calls to one, without the Hero: this much population as a match begins, and as much more as monsters have grown since. */
    armyHunts: { beasts2: 10, beasts3: 12, brute: 14 },
  },
  /** Where cleared Camps stay cleared and belong to a Team (camps.ts). */
  flags: {
    /** Furthest out a Camp takes a Hero of so many Levels more than one near home. */
    levelsMore: 2,
    /** A Champion or an army out in the open goes this far out of its way for a flag, */
    champion: 750,
    army: 550,
    /** this far from their Towers, and leaves one alone for so long after trying for so long. */
    clear: 380,
    giveUpAfter: 35,
    leaveFor: 60,
  },
  /** The way round what an army should not walk into: this much further off than its Units go for monsters from, for how wide it walks. And this far off it may stop for the rest to catch up. In tiles, how much longer a way it takes to stay clear by one, and how long a leg is. */
  route: { clear: 110, wide: 130, rest: 430, danger: 12, near: 4, dark: 3, shortest: 3, longest: 40, beside: 4 },
  /** An Army player with Roles leaves Camps to the Hero. Its Units are for the other Team, crossings, the big monster and defending. In population. */
  strictArmy: {
    /** One Grunt goes and looks from this many seconds, if there are this many Units. The next one goes this long after it fell. */
    scout: { from: 20, atLeast: 6, again: 45 },
    /** Out in the open, it goes for the other Team's army when it sees it this near and no stronger than this, away from their Towers. */
    chases: { within: 900, noStronger: 1.2, clear: 350, every: 2 },
    /** Holding the middle, it stands this far before the big monster, and this near its place is there. */
    beforeMonster: 560,
    atPost: 260,
    holdsFor: 20,
    /** It walks ready to fight this near anything of the other Team's, and otherwise past what leaves it alone. */
    wary: 700,
    /**
     * With fewer than this many machines on its Team from this many seconds, and none for what better Units need, it takes Spoils of war next,
     * and with this much population at home it clears Camps for them.
     */
    spoils: { from: 360, machines: 3, with: 12 },
    /** A monster this near has come after it. */
    caught: 90,
    /** It moves on once this much of it has caught up, */
    together: 0.6,
    /** and comes home from further than this by a way round Camps. */
    farOff: 900,
    /** It sets out with this much, more each time, but no more than this share of what there's room for. */
    setsOut: 14,
    eachTime: 3,
    mostOfRoom: 0.7,
    /** It saves up for each kind that's strong against buildings until this share of it is that kind. */
    breakers: 0.1,
    /** It waits for a siege engine for no longer than this many seconds. */
    waitsForSiege: 90,
    /** Its Units' and a Hero's worth together, for the big monster, and as much more for each that has fallen. */
    bigMonster: { base: 40, each: 10 },
    /** And for the little boss. */
    littleBoss: 20,
    /** Against a wave it stands this far behind its own Tower on that side, and goes for monsters this near what's its Team's. */
    behindTower: 50,
    guards: 260,
  },
  /** The crossings that are shut (gates.ts). Distances are in pixels. */
  gates: {
    /** Thorns this near each other are one crossing's. */
    across: 480,
    /** It works out where it can walk to no more often than this, in seconds, and counts this many tiles from there as there. */
    lookEvery: 2,
    beside: 2,
    /** With nothing to do there, it stays this much further away than guards notice from, and leaves when one comes this near. */
    clear: 100,
    strays: 300,
    /** A Hero opens one alone from this Level, with this share of its health. The other is without Roles. */
    heroFrom: 6,
    withoutRolesFrom: 6,
    rested: 0.85,
    /** An army does with this much population, a Hero's worth included and as much more as monsters have grown, but never fewer than this. */
    army: 26,
    leastArmy: 10,
    /** and not before this many seconds: the first wave comes first, and the Hero has Camps to clear. */
    armyFrom: 300,
  },
  champion: {
    lowHealth: 0.32,
    healedTo: 0.9,
    nearby: 260,
    /** This near where it was going, it's there. */
    atPlace: 60,
    homeWithin: 160,
    /** Further from home than this, a Hero recalls instead of walking there. */
    recallFrom: 1100,
    bolt: 380,
    slam: 120,
    meteor: 450,
    bruteFromLevel: 4,
    scoutEvery: 100,
    /** How far ahead of its siege engines it walks. */
    withSiege: 120,
  },
} as const
