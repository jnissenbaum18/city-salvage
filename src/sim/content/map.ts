// The city: one fixed map. Positions are metres from the centre; x runs west to east, z runs south to north.
// See it drawn in docs/map.svg. After changing it, run: npm run map

import type { CityPlan } from '../city/plan.ts'

export const CITY: CityPlan = {
  size: 240,
  truckStart: { x: 0, z: 0 },

  // Gentle enough for the Truck everywhere. Buildings get a flat patch of ground automatically.
  hills: [
    { x: -70, z: 70, radius: 90, height: 4 },
    { x: 80, z: -60, radius: 90, height: 4 },
    { x: 66, z: 88, radius: 60, height: 2 },
  ],

  // `doors` are gaps in the middle of that side. `rooms: 2` adds a wall across the middle with a gap in it.
  // `inside` are the spawn points in the building: a LOOT_SPOTS name, or 'rocketPart'.
  // Every Rocket Part lands at one of the 'rocketPart' points, chosen at random each match.
  buildings: [
    // North row
    { x: -88, z: 88, width: 26, depth: 22, height: 5, rooms: 2, doors: ['south', 'east'], inside: ['vault', 'rocketPart'] },
    { x: -44, z: 88, width: 20, depth: 26, height: 4, rooms: 1, doors: ['south'], inside: ['indoors'] },
    { x: 0, z: 88, width: 28, depth: 18, height: 6, rooms: 2, doors: ['south', 'north'], inside: ['indoors', 'rocketPart'] },
    { x: 44, z: 88, width: 22, depth: 22, height: 4, rooms: 1, doors: ['west', 'south'], inside: ['indoors'] },
    { x: 88, z: 88, width: 24, depth: 24, height: 5, rooms: 2, doors: ['south', 'west'], inside: ['vault', 'rocketPart'] },
    // Second row
    { x: -88, z: 44, width: 22, depth: 24, height: 4, rooms: 1, doors: ['east'], inside: ['indoors', 'indoors'] },
    { x: -52, z: 44, width: 11, depth: 22, height: 4, rooms: 1, doors: ['west'], inside: ['indoors'] }, // a 7 m alley between these two
    { x: -34, z: 44, width: 11, depth: 22, height: 4, rooms: 1, doors: ['east'], inside: ['indoors'] },
    { x: 0, z: 44, width: 24, depth: 20, height: 5, rooms: 2, doors: ['south', 'east'], inside: ['indoors'] },
    { x: 44, z: 44, width: 26, depth: 26, height: 7, rooms: 2, doors: ['south', 'north'], inside: ['vault', 'indoors'] },
    { x: 88, z: 44, width: 20, depth: 22, height: 4, rooms: 1, doors: ['west'], inside: ['indoors'] },
    // Middle row, around the open square where the Truck starts
    { x: -88, z: 0, width: 24, depth: 20, height: 5, rooms: 2, doors: ['east', 'north'], inside: ['indoors', 'rocketPart'] },
    { x: -44, z: 0, width: 20, depth: 24, height: 4, rooms: 1, doors: ['east'], inside: ['indoors'] },
    { x: 44, z: 0, width: 22, depth: 22, height: 4, rooms: 1, doors: ['west', 'east'], inside: ['indoors'] },
    { x: 88, z: 0, width: 24, depth: 22, height: 5, rooms: 2, doors: ['west', 'south'], inside: ['indoors', 'rocketPart'] },
    // Fourth row
    { x: -88, z: -44, width: 22, depth: 22, height: 4, rooms: 1, doors: ['east'], inside: ['indoors'] },
    { x: -44, z: -44, width: 26, depth: 24, height: 6, rooms: 2, doors: ['north', 'south'], inside: ['vault'] },
    { x: 0, z: -44, width: 22, depth: 20, height: 4, rooms: 1, doors: ['north'], inside: ['indoors'] },
    { x: 35, z: -44, width: 11, depth: 22, height: 4, rooms: 1, doors: ['west'], inside: ['indoors'] }, // another 7 m alley
    { x: 53, z: -44, width: 11, depth: 22, height: 4, rooms: 1, doors: ['east'], inside: ['indoors'] },
    { x: 88, z: -44, width: 22, depth: 24, height: 4, rooms: 1, doors: ['west'], inside: ['indoors'] },
    // South row
    { x: -88, z: -88, width: 24, depth: 24, height: 5, rooms: 2, doors: ['north', 'east'], inside: ['vault', 'rocketPart'] },
    { x: -44, z: -88, width: 22, depth: 20, height: 4, rooms: 1, doors: ['north'], inside: ['indoors'] },
    { x: 0, z: -88, width: 26, depth: 22, height: 5, rooms: 2, doors: ['north', 'west'], inside: ['indoors', 'rocketPart'] },
    { x: 44, z: -88, width: 20, depth: 24, height: 4, rooms: 1, doors: ['north'], inside: ['indoors'] },
    { x: 88, z: -88, width: 26, depth: 24, height: 5, rooms: 2, doors: ['north', 'west'], inside: ['vault', 'rocketPart'] },
  ],

  streetLoot: [
    { x: 12, z: 14 }, { x: -22, z: 20 }, { x: 22, z: -20 }, { x: -66, z: 22 }, { x: 66, z: 22 }, { x: -66, z: -66 },
    { x: 66, z: -66 }, { x: -22, z: 66 }, { x: 22, z: 66 }, { x: 66, z: 66 }, { x: -66, z: 66 }, { x: 0, z: -66 },
  ],

  // Each is a street crossing, away from the start. Their Crews keep to themselves unless the team comes close.
  crashSites: [
    { x: -66, z: 66, crew: 'garrison' },
    { x: 66, z: -66, crew: 'garrison' },
    { x: 66, z: 66, crew: 'scavengers' },
    { x: -66, z: -66, crew: 'warband' },
  ],

  wreckage: [
    { x: 14, z: -8 }, { x: -14, z: 10 }, { x: 22, z: 22 }, { x: -22, z: -22 }, // close to the start
    { x: -66, z: 0 }, { x: 66, z: 0 }, { x: 0, z: 66 }, { x: -22, z: -66 }, { x: 66, z: -22 }, { x: -66, z: -22 },
    { x: 66, z: 44 }, { x: -66, z: 44 }, { x: -66, z: 88 }, { x: 22, z: 88 }, { x: 66, z: -88 }, { x: -22, z: -88 },
  ],
}
