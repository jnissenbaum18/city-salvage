// What each kind of thing is. Rules look stats up here by kind, so a new one is a line here and not an edit to every rule.
//
//   speed     pixels a second
//   sight     a radius in pixels that only mountains block
//   reach     how far it hits: from a body's centre, or a building's, to the edge of what it hits
//   cooldown  seconds between hits
//   splash    others this near the target take part of the hit
//   against   damage times this, by the kind being hit
//   size      a building's, in tiles
//   flat      a building that's walked over, and that splash and flying things pass
//   value     what killing it is worth, before the rewards' multipliers
//   cost      what it takes to build or train, before talents
//   time      seconds to build or train
//   priority  added to the distance when bodies choose what to hit, so that higher is hit later

import { isFuel, type Counts, type Good, type Item } from './items.ts'
import type { NodeKind } from './map.ts'
import type { TalentId } from './talents.ts'

export type Cost = { gold: number } & Partial<Record<Good, number>>

export type Attack = {
  damage: number
  cooldown: number
  reach: number
  splash?: number
  /** Damage times this against any building. */
  againstBuildings?: number
  against?: Readonly<Record<string, number>>
}

type Common = { name: string; health: number; sight: number; value: number; attack?: Attack; cost?: Cost; time?: number; about?: string }

/** Something that walks. */
export type BodyStats = Common & {
  shape: 'body'
  /** A turret stands where a Champion put it until it wears out, and takes no Orders. */
  role: 'champion' | 'army' | 'builder' | 'monster' | 'turret'
  speed: number
  /** No wider than a tile, so that every tile centre is safe to stand on. */
  radius: number
  population?: number
  /** Trained only with this talent. */
  needs?: TalentId
  heal?: { amount: number; cooldown: number; reach: number }
  /** It steps back between shots from what's slower and hits up close. */
  kites?: true
  /** What it goes for first, when it chooses. */
  prefers?: 'raiding' | 'buildings'
  /** It never chooses anything else. */
  only?: 'buildings'
  /** How big it is to hit, where that's more than it takes up. */
  girth?: number
}

/** What a building makes, each cycle. */
export type Recipe = {
  item: Item
  amount: number
  seconds: number
  /** Used up as a cycle starts. */
  from: Counts
  /** It needs a fire as well: a coal lasts this many cycles, and a log half as many. Without either it stops. */
  burns?: number
  /** What its output buffer holds. It stops when the next cycle wouldn't fit. */
  holds: number
}

/** Something that stands on whole tiles. */
export type BuildingStats = Common & {
  shape: 'building'
  size: number
  priority: number
  flat?: true
  /** Its own Team walks through it. */
  ownPass?: true
  /** Placed by dragging. */
  line?: true
  /** It's carried as this and set down by its Champion, and goes up by itself. Its cost is for making one. */
  item?: Item
  /** Goes only on this node, with all of itself. */
  on?: NodeKind
  /** Goes beside this node, and not on it. */
  beside?: NodeKind
  /** Needs a talent, or any first step of the Engineer. */
  needs?: TalentId | 'engineer'
  makes?: Recipe
  /** What it takes in at its Ports, and how many of each it holds. */
  takes?: { items: readonly Item[]; each: number }
  /** It fires only while it holds these, one a shot. */
  shoots?: Item
  /** It trains Units: one after another, or the first of each kind at once. */
  trains?: 'inTurn' | 'eachKind'
}

export const BODIES = {
  champion: {
    shape: 'body', role: 'champion', name: 'Captain', health: 740, speed: 128, radius: 13, sight: 330, value: 150,
    attack: { damage: 24, cooldown: 0.8, reach: 62, againstBuildings: 0.7, against: { catapult: 1.5, trebuchet: 1.5 } },
  },
  bulwark: {
    shape: 'body', role: 'champion', name: 'Bulwark', health: 880, speed: 118, radius: 15, sight: 330, value: 150,
    attack: { damage: 22, cooldown: 1, reach: 62, againstBuildings: 0.8, against: { catapult: 1.5, trebuchet: 1.5 } },
  },
  longshot: {
    shape: 'body', role: 'champion', name: 'Longshot', health: 450, speed: 126, radius: 12, sight: 350, value: 150,
    attack: { damage: 29, cooldown: 1.1, reach: 215, againstBuildings: 0.6, against: { catapult: 1.5, trebuchet: 1.5 } },
  },
  mender: {
    shape: 'body', role: 'champion', name: 'Mender', health: 540, speed: 130, radius: 12, sight: 330, value: 150,
    attack: { damage: 17, cooldown: 0.9, reach: 155, againstBuildings: 0.6, against: { catapult: 1.5, trebuchet: 1.5 } },
  },
  tinker: {
    shape: 'body', role: 'champion', name: 'Tinker', health: 560, speed: 124, radius: 13, sight: 330, value: 150,
    attack: { damage: 20, cooldown: 0.9, reach: 125, againstBuildings: 0.9, against: { catapult: 1.5, trebuchet: 1.5 } },
  },
  turret: {
    shape: 'body', role: 'turret', name: 'Turret', health: 190, speed: 0, radius: 11, sight: 220, value: 10,
    about: "A Tinker's. It wears out by itself.",
    attack: { damage: 11, cooldown: 0.7, reach: 180, againstBuildings: 0.6 },
  },
  mortar: {
    shape: 'body', role: 'turret', name: 'Mortar', health: 420, speed: 0, radius: 16, sight: 340, value: 30,
    about: "A Tinker's. It outranges Towers, and wears out by itself.",
    attack: { damage: 44, cooldown: 2, reach: 335, splash: 55, againstBuildings: 1.7, against: { champion: 0.7 } },
  },
  grunt: {
    shape: 'body', role: 'army', name: 'Grunt', health: 105, speed: 92, radius: 9, sight: 230, value: 35,
    population: 1, cost: { gold: 35 }, time: 7,
    about: 'Cheap and quick. Towers and Slam beat a crowd of them.',
    attack: { damage: 8, cooldown: 0.9, reach: 64.5, againstBuildings: 0.6, against: { archer: 1.35, shieldbearer: 1.3, catapult: 1.3, trebuchet: 1.3 } },
  },
  giant: {
    shape: 'body', role: 'army', name: 'Giant', health: 760, speed: 66, radius: 18, sight: 230, value: 190,
    population: 4, cost: { gold: 120, stone: 10, weapons: 3 }, time: 18, needs: 'giants',
    about: 'Slow and strong. Beats Towers and buildings, and Towers barely hurt it. Archers beat it.',
    attack: { damage: 42, cooldown: 1.5, reach: 49, splash: 34, againstBuildings: 1.6, against: { shieldbearer: 1.6 } },
  },
  archer: {
    shape: 'body', role: 'army', name: 'Archer', health: 95, speed: 88, radius: 9, sight: 260, value: 55,
    population: 1, cost: { gold: 45 }, time: 9, kites: true,
    about: 'Shoots from far and steps back from the slow. Beats Giants and Champions. Grunts that reach it beat it.',
    attack: { damage: 13, cooldown: 1.2, reach: 189.5, against: { giant: 2, champion: 1.4, shieldbearer: 0.33 } },
  },
  outrider: {
    shape: 'body', role: 'army', name: 'Outrider', health: 170, speed: 152, radius: 10, sight: 280, value: 70,
    population: 2, cost: { gold: 65, weapons: 2 }, time: 10, needs: 'outriders', prefers: 'raiding',
    about: 'Fast, and goes for Belts, factories and Builders first. Towers and Shieldbearers stop it.',
    attack: { damage: 14, cooldown: 0.9, reach: 45, against: { catapult: 2, trebuchet: 2, healer: 1.5, builder: 1.5, archer: 1.2 } },
  },
  shieldbearer: {
    shape: 'body', role: 'army', name: 'Shieldbearer', health: 430, speed: 88, radius: 12, sight: 230, value: 80,
    population: 2, cost: { gold: 65, plates: 2 }, time: 11, needs: 'shieldbearers',
    about: 'Takes a third of the damage from arrows. Giants and crowds of Grunts beat it.',
    attack: { damage: 11, cooldown: 1.1, reach: 44, against: { outrider: 1.6, archer: 1.5 } },
  },
  healer: {
    shape: 'body', role: 'army', name: 'Healer', health: 100, speed: 90, radius: 9, sight: 260, value: 65,
    population: 1, cost: { gold: 70 }, time: 11, needs: 'healers',
    about: "Heals the most hurt Unit or Champion nearby. It can't fight, so keep it behind your army.",
    heal: { amount: 16, cooldown: 1, reach: 150 },
  },
  catapult: {
    shape: 'body', role: 'army', name: 'Catapult', health: 280, speed: 58, radius: 16, sight: 430, value: 170,
    population: 3, cost: { gold: 140, parts: 3 }, time: 16, needs: 'catapults', prefers: 'buildings',
    about: 'Shells buildings from further than any Tower reaches. Weak against Units, and helpless up close.',
    attack: {
      damage: 62, cooldown: 3.4, reach: 348, splash: 40, againstBuildings: 2,
      against: { grunt: 0.35, archer: 0.35, outrider: 0.25, healer: 0.35, shieldbearer: 0.3, giant: 0.45, champion: 0.35, builder: 0.35, beast: 0.4, brute: 0.4, minion: 0.4, littleBoss: 0.4, bigMonster: 0.4 },
    },
  },
  trebuchet: {
    shape: 'body', role: 'army', name: 'Trebuchet', health: 900, speed: 46, radius: 19, sight: 300, value: 260,
    population: 4, cost: { gold: 200, planks: 15, parts: 3 }, time: 22, needs: 'trebuchets', prefers: 'buildings', only: 'buildings',
    about: 'Brings down a base from further than anything in it can shoot. It throws further than it sees, so someone has to go and look. Slow, and it never aims at Units, so it needs guarding.',
    attack: {
      damage: 160, cooldown: 5, reach: 500, splash: 60, againstBuildings: 3,
      against: {
        grunt: 0.2, archer: 0.2, outrider: 0.15, healer: 0.2, shieldbearer: 0.2, giant: 0.3, catapult: 0.3, trebuchet: 0.3, champion: 0.2, builder: 0.2,
        turret: 0.5, mortar: 0.5, beast: 0.25, brute: 0.25, minion: 0.25, littleBoss: 0.25, bigMonster: 0.25,
      },
    },
  },
  bigMonster: {
    shape: 'body', role: 'monster', name: 'Big monster', health: 2300, speed: 58, radius: 19, girth: 32, sight: 230, value: 150,
    about: 'It hits everyone around it, and harder each time it comes back.',
    attack: { damage: 48, cooldown: 1.5, reach: 76, splash: 70 },
  },
  builder: {
    shape: 'body', role: 'builder', name: 'Builder', health: 90, speed: 100, radius: 8, sight: 200, value: 30,
    population: 1, cost: { gold: 40 }, time: 9,
    about: "Builds and repairs by itself, for the whole Team. It can't fight, so keep it away from fights.",
  },
  beast: {
    shape: 'body', role: 'monster', name: 'Beast', health: 120, speed: 95, radius: 10, sight: 150, value: 44,
    about: 'Guards a Camp, or comes in a wave. It hits harder as the match goes on.',
    attack: { damage: 8, cooldown: 1, reach: 35 },
  },
  brute: {
    shape: 'body', role: 'monster', name: 'Brute', health: 480, speed: 76, radius: 16, sight: 150, value: 120,
    about: 'The strongest in a Camp. It hits harder as the match goes on.',
    attack: { damage: 20, cooldown: 1.3, reach: 42 },
  },
  minion: {
    shape: 'body', role: 'monster', name: 'Minion', health: 70, speed: 80, radius: 8, sight: 150, value: 40,
    about: 'The monster lord sends them out of his Lair at your base, all match long until he comes himself.',
    attack: { damage: 6, cooldown: 1.1, reach: 32, againstBuildings: 0.6 },
  },
  littleBoss: {
    shape: 'body', role: 'monster', name: 'Little boss', health: 1000, speed: 58, radius: 18, girth: 25, sight: 230, value: 150,
    about: "It holds its ground. Five minutes after it falls, the monster lord comes.",
    attack: { damage: 20, cooldown: 1.4, reach: 62, splash: 50 },
  },
} as const satisfies Record<string, BodyStats>

export const BUILDINGS = {
  core: {
    shape: 'building', name: 'Core', health: 3200, size: 4, sight: 560, priority: 60, value: 0, trains: 'eachKind',
    about: 'Lose this and you lose the match. Belts can end here. It trains one of each kind of Unit at a time, for the whole Team.',
    attack: { damage: 34, cooldown: 0.8, reach: 306 },
  },
  tower: {
    shape: 'building', name: 'Tower', health: 620, size: 2, sight: 280, priority: 60, value: 110,
    cost: { gold: 90, stone: 20 }, time: 9,
    about: 'Its shots burst, so it beats crowds of Grunts.',
    attack: { damage: 20, cooldown: 0.8, reach: 263, splash: 30, against: { champion: 0.85, giant: 0.55, shieldbearer: 0.6, outrider: 1.5 } },
  },
  goldMine: {
    shape: 'building', name: 'Gold Mine', health: 420, size: 2, sight: 170, priority: 260, value: 100,
    cost: { gold: 100 }, time: 8, on: 'gold',
    about: 'Goes on a gold vein and needs no belts. Every 5 seconds: 5 gold for you, half that for each teammate, and 10 XP shared by the split.',
  },
  barracks: {
    shape: 'building', name: 'Barracks', health: 800, size: 3, sight: 170, priority: 260, value: 110,
    cost: { gold: 110 }, time: 10, trains: 'inTurn',
    about: 'Trains your Units, one after another. With your Core and more Barracks, more train at once.',
  },
  house: {
    shape: 'building', name: 'House', health: 320, size: 2, sight: 170, priority: 260, value: 50,
    cost: { gold: 45, planks: 12 }, time: 6,
    about: 'Room for 4 more population, and 2 for each teammate.',
  },
  wall: {
    shape: 'building', name: 'Wall', health: 300, size: 1, sight: 170, priority: 900, value: 5,
    cost: { gold: 0, stone: 2 }, time: 1, line: true, ownPass: true, item: 'wall',
    about: 'Made of stone at your Core or a Storage, carried, and set down anywhere near your Champion. Your own Team walks through, and enemies have to break it.',
  },
  belt: {
    shape: 'building', name: 'Belt', health: 50, size: 1, sight: 70, priority: 900, value: 1,
    cost: { gold: 1 }, time: 0.25, line: true, flat: true,
    about: 'Drag from one building to another. It carries items by itself. R turns it while placing.',
  },
  quarry: {
    shape: 'building', name: 'Quarry', health: 320, size: 2, sight: 170, priority: 260, value: 55,
    cost: { gold: 55 }, time: 6, on: 'rock', needs: 'engineer',
    makes: { item: 'rock', amount: 1, seconds: 2.1, from: {}, holds: 3 },
    about: 'Goes on rock and digs it up. A Belt at its orange arrow carries it to a Masonry. 5 XP an item.',
  },
  lumberCamp: {
    shape: 'building', name: 'Lumber Camp', health: 320, size: 2, sight: 170, priority: 260, value: 55,
    cost: { gold: 55 }, time: 6, beside: 'forest', needs: 'engineer',
    makes: { item: 'wood', amount: 1, seconds: 2.1, from: {}, holds: 3 },
    about: 'Goes next to a forest and cuts logs. A Belt at its orange arrow carries them to a Sawmill. 5 XP an item.',
  },
  masonry: {
    shape: 'building', name: 'Masonry', health: 360, size: 2, sight: 170, priority: 260, value: 65,
    cost: { gold: 65 }, time: 7, needs: 'engineer',
    takes: { items: ['rock'], each: 4 },
    makes: { item: 'stone', amount: 1, seconds: 1.6, from: { rock: 1 }, holds: 3 },
    about: 'Turns rock into stone. Belt in at the green arrow, out at the orange one. 5 XP an item.',
  },
  sawmill: {
    shape: 'building', name: 'Sawmill', health: 360, size: 2, sight: 170, priority: 260, value: 65,
    cost: { gold: 65 }, time: 7, needs: 'engineer',
    takes: { items: ['wood'], each: 4 },
    makes: { item: 'planks', amount: 1, seconds: 1.6, from: { wood: 1 }, holds: 3 },
    about: 'Turns logs into planks. Belt in at the green arrow, out at the orange one. 5 XP an item.',
  },
  splitter: {
    shape: 'building', name: 'Splitter', health: 60, size: 1, sight: 70, priority: 900, value: 2,
    cost: { gold: 5 }, time: 0.5, flat: true, needs: 'engineer',
    about: 'Shares items evenly between the Belts that lead away from it. It can take the place of one of your Belts.',
  },
  underpass: {
    shape: 'building', name: 'Underpass', health: 70, size: 1, sight: 70, priority: 900, value: 4,
    cost: { gold: 8 }, time: 0.5, flat: true, needs: 'underpass',
    about: 'Put it on your Belt, or where two lines meet. Items go straight through, so two lines can cross.',
  },
  fletcher: {
    shape: 'building', name: 'Fletcher', health: 340, size: 2, sight: 170, priority: 260, value: 75,
    cost: { gold: 70, planks: 10 }, time: 7, needs: 'engineer',
    takes: { items: ['planks'], each: 4 },
    makes: { item: 'arrow', amount: 2, seconds: 1.8, from: { planks: 1 }, holds: 6 },
    about: 'Turns a plank into 2 arrows. Belt in at the green arrow, out at the orange one. 5 XP an arrow.',
  },
  archerTower: {
    shape: 'building', name: 'Archer Tower', health: 560, size: 2, sight: 320, priority: 60, value: 120,
    cost: { gold: 100, stone: 10, planks: 15 }, time: 10, needs: 'engineer', shoots: 'arrow',
    takes: { items: ['arrow'], each: 24 },
    about: 'Shoots far and hard, but only with arrows: one a shot. A Belt brings them to its green arrow.',
    attack: { damage: 34, cooldown: 1, reach: 328, against: { shieldbearer: 0.33, outrider: 1.3 } },
  },
  ironMine: {
    shape: 'building', name: 'Iron Mine', health: 340, size: 2, sight: 170, priority: 260, value: 60,
    cost: { gold: 60 }, time: 6, on: 'iron', needs: 'engineer',
    makes: { item: 'ore', amount: 1, seconds: 2.1, from: {}, holds: 3 },
    about: 'Goes on iron and digs up ore for a Smelter.',
  },
  coalPit: {
    shape: 'building', name: 'Coal Pit', health: 340, size: 2, sight: 170, priority: 260, value: 60,
    cost: { gold: 60 }, time: 6, on: 'coal', needs: 'engineer',
    makes: { item: 'coal', amount: 1, seconds: 2.1, from: {}, holds: 3 },
    about: 'Goes on coal. Every machine that works metal burns it, so split this line between them.',
  },
  smelter: {
    shape: 'building', name: 'Smelter', health: 400, size: 2, sight: 170, priority: 260, value: 80,
    cost: { gold: 80, stone: 10 }, time: 8, needs: 'engineer',
    takes: { items: ['ore', 'coal'], each: 6 },
    makes: { item: 'iron', amount: 1, seconds: 2, from: { ore: 1 }, burns: 2, holds: 3 },
    about: 'The start of everything metal.',
  },
  steelworks: {
    shape: 'building', name: 'Steelworks', health: 420, size: 2, sight: 170, priority: 260, value: 130,
    cost: { gold: 130, stone: 20, planks: 20 }, time: 10, needs: 'steelworks',
    takes: { items: ['iron', 'coal'], each: 6 },
    makes: { item: 'steel', amount: 1, seconds: 3, from: { iron: 1, coal: 1 }, burns: 4, holds: 3 },
    about: 'Its steel has coal in it as well as burning it.',
  },
  gearworks: {
    shape: 'building', name: 'Gearworks', health: 400, size: 2, sight: 170, priority: 260, value: 90,
    cost: { gold: 85, stone: 10 }, time: 8, needs: 'engineer',
    takes: { items: ['iron', 'coal'], each: 6 },
    makes: { item: 'gears', amount: 1, seconds: 2, from: { iron: 1 }, burns: 4, holds: 3 },
    about: "Gears can't be stored: they go straight to a Siege Works.",
  },
  shellworks: {
    shape: 'building', name: 'Shellworks', health: 400, size: 2, sight: 170, priority: 260, value: 95,
    cost: { gold: 90, stone: 10 }, time: 8, needs: 'engineer',
    takes: { items: ['iron', 'coal'], each: 6 },
    makes: { item: 'shell', amount: 2, seconds: 2.6, from: { iron: 1, coal: 1 }, burns: 4, holds: 6 },
    about: 'Shells go by Belt to a Cannon Tower.',
  },
  weaponsmith: {
    shape: 'building', name: 'Weaponsmith', health: 560, size: 3, sight: 170, priority: 260, value: 120,
    cost: { gold: 120, stone: 15, planks: 10 }, time: 10, needs: 'engineer',
    takes: { items: ['iron', 'planks', 'coal'], each: 6 },
    makes: { item: 'weapons', amount: 1, seconds: 2.6, from: { iron: 1, planks: 1 }, burns: 4, holds: 3 },
    about: 'Weapons arm Giants and Outriders, and make level 3 weapons for Champions.',
  },
  armorer: {
    shape: 'building', name: 'Armorer', health: 560, size: 3, sight: 170, priority: 260, value: 150,
    cost: { gold: 150, stone: 20, planks: 15 }, time: 11, needs: 'steelworks',
    takes: { items: ['steel', 'planks', 'coal'], each: 6 },
    makes: { item: 'plates', amount: 2, seconds: 3.6, from: { steel: 1, planks: 1 }, burns: 4, holds: 4 },
    about: 'Armor plates equip Shieldbearers, and go into some of the best Gear for Champions.',
  },
  siegeWorks: {
    shape: 'building', name: 'Siege Works', health: 560, size: 3, sight: 170, priority: 260, value: 140,
    cost: { gold: 140, stone: 20, planks: 15 }, time: 11, needs: 'engineer',
    takes: { items: ['gears', 'planks', 'coal'], each: 6 },
    makes: { item: 'parts', amount: 1, seconds: 3, from: { gears: 1, planks: 1 }, burns: 4, holds: 3 },
    about: 'Siege parts build Catapults and Trebuchets.',
  },
  cannonTower: {
    shape: 'building', name: 'Cannon Tower', health: 760, size: 2, sight: 330, priority: 60, value: 160,
    cost: { gold: 140, stone: 25, iron: 10 }, time: 12, needs: 'engineer', shoots: 'shell',
    takes: { items: ['shell'], each: 16 },
    about: 'Its shells burst and break Giants and crowds, but it needs them: one a shot. A Belt brings them to its green arrow.',
    attack: { damage: 62, cooldown: 2, reach: 310, splash: 62, against: { giant: 1.4, outrider: 0.6, champion: 0.7 } },
  },
  forge: {
    shape: 'building', name: 'Forge', health: 420, size: 2, sight: 170, priority: 260, value: 130,
    cost: { gold: 110, stone: 25, planks: 25 }, time: 10, needs: 'engineer',
    about: 'Lets every Champion on the Team buy the best Gear in the Shop, which takes steel as well, and every army buy upgrades.',
  },
  storage: {
    shape: 'building', name: 'Storage', health: 420, size: 2, sight: 380, priority: 260, value: 50,
    cost: { gold: 50, planks: 8 }, time: 6, needs: 'engineer',
    about: 'Belts can end here. It adds room in Team storage for 150 more of each good, and lets your Team build around it.',
  },
} as const satisfies Record<string, BuildingStats>

export type BodyKind = keyof typeof BODIES
export type BuildingKind = keyof typeof BUILDINGS
export type Kind = BodyKind | BuildingKind

const KINDS: Record<Kind, BodyStats | BuildingStats> = { ...BODIES, ...BUILDINGS }

/** One of these at a time holds its ground somewhere between the bases, for both Teams to fight over. */
export const isBossKind = (kind: Kind): boolean => kind === 'bigMonster' || kind === 'littleBoss'
export const BODY_KINDS = Object.keys(BODIES) as BodyKind[]
export const BUILDING_KINDS = Object.keys(BUILDINGS) as BuildingKind[]
/** What a Core and a Barracks train. */
export const TRAINABLE = BODY_KINDS.filter((kind) => kindOf(kind).cost !== undefined)

export function kindOf(kind: Kind): BodyStats | BuildingStats {
  return KINDS[kind]
}
/** What an attack does to this kind, times. Something good against Champions is good against every hero. */
export function againstKind({ against }: Attack, kind: Kind): number {
  const stats = kindOf(kind)
  return against?.[kind] ?? (stats.shape === 'body' && stats.role === 'champion' ? against?.['champion'] : undefined) ?? 1
}
export const bodyOf = (kind: BodyKind): BodyStats => BODIES[kind]
export const buildingOf = (kind: BuildingKind): BuildingStats => BUILDINGS[kind]

/** What's put down by clicking the map: paid for there, or carried there. */
export const BUILDABLE = BUILDING_KINDS.filter((kind) => kindOf(kind).cost !== undefined)
/** What's carried as an item first. */
export const CARRIED = BUILDING_KINDS.filter((kind) => buildingOf(kind).item !== undefined)
/** What makes this, if anything does. */
export const makerOf = (item: Item): BuildingKind | undefined => BUILDING_KINDS.find((kind) => buildingOf(kind).makes?.item === item)
/** What setting this item down puts there, if it can be. */
export const placedBy = (item: Item): BuildingKind | null => CARRIED.find((kind) => buildingOf(kind).item === item) ?? null

/** Whether a building has a use for it, as an ingredient or to burn. Any of its inputs takes either. */
export function takesItem(kind: BuildingKind, item: Item): boolean {
  const { takes, makes } = buildingOf(kind)
  return takes !== undefined && (takes.items.includes(item) || (makes?.burns !== undefined && isFuel(item)))
}
