// What each gun looks like: a few boxes and cylinders, in metres. Plain lists, so changing a gun's look is editing a line.
//
// Each gun points along +z, with its back end near 0. x is to its right and y up. A part's `at` is its middle.
// `muzzle` is how far forward the barrel ends, where tracers and the muzzle flash start.
// `hold` is how it's carried: in the hands, low at the hip (the chaingun), or on the shoulder (the rocket launcher).

import type { WeaponKind } from '../sim/content/index.ts'

export type Colour = [number, number, number]
export type Part =
  | { box: [width: number, height: number, length: number]; at: [number, number, number]; colour: Colour }
  | { tube: [diameter: number, length: number]; at: [number, number, number]; colour: Colour; tip?: boolean } // along z; a tip narrows to a point
export type GunModel = { muzzle: number; hold: 'hands' | 'hip' | 'shoulder'; parts: Part[] }

const STEEL: Colour = [0.22, 0.23, 0.25]
const METAL: Colour = [0.42, 0.44, 0.47]
const OLIVE: Colour = [0.36, 0.4, 0.3]
const WOOD: Colour = [0.5, 0.33, 0.18]
const TAN: Colour = [0.62, 0.55, 0.4]
const WARHEAD: Colour = [0.7, 0.22, 0.15]

export const GUN_MODELS: Record<WeaponKind, GunModel> = {
  pistol: { muzzle: 0.2, hold: 'hands', parts: [
    { box: [0.036, 0.04, 0.2], at: [0, 0.03, 0.1], colour: STEEL }, // slide
    { box: [0.034, 0.025, 0.16], at: [0, 0, 0.08], colour: METAL }, // frame
    { box: [0.032, 0.1, 0.045], at: [0, -0.055, 0.03], colour: STEEL }, // grip
    { box: [0.008, 0.012, 0.01], at: [0, 0.056, 0.18], colour: METAL }, // front sight
  ] },

  assaultRifle: { muzzle: 0.72, hold: 'hands', parts: [
    { box: [0.05, 0.07, 0.32], at: [0, 0, 0.2], colour: STEEL }, // receiver
    { box: [0.055, 0.055, 0.2], at: [0, 0, 0.46], colour: OLIVE }, // handguard
    { tube: [0.022, 0.18], at: [0, 0.005, 0.63], colour: STEEL }, // barrel
    { tube: [0.032, 0.05], at: [0, 0.005, 0.7], colour: STEEL }, // muzzle brake
    { box: [0.03, 0.14, 0.06], at: [0, -0.1, 0.27], colour: OLIVE }, // magazine
    { box: [0.03, 0.09, 0.04], at: [0, -0.075, 0.1], colour: STEEL }, // grip
    { box: [0.04, 0.08, 0.2], at: [0, -0.01, -0.06], colour: OLIVE }, // stock
    { box: [0.02, 0.035, 0.09], at: [0, 0.052, 0.22], colour: METAL }, // sight
  ] },

  shotgun: { muzzle: 0.85, hold: 'hands', parts: [
    { box: [0.05, 0.07, 0.24], at: [0, 0, 0.16], colour: STEEL }, // receiver
    { tube: [0.03, 0.55], at: [0, 0.01, 0.57], colour: STEEL }, // barrel
    { tube: [0.026, 0.45], at: [0, -0.025, 0.5], colour: STEEL }, // magazine tube
    { box: [0.05, 0.05, 0.16], at: [0, -0.03, 0.45], colour: WOOD }, // pump
    { box: [0.03, 0.08, 0.04], at: [0, -0.07, 0.07], colour: WOOD }, // grip
    { box: [0.045, 0.09, 0.24], at: [0, -0.02, -0.1], colour: WOOD }, // stock
  ] },

  sniperRifle: { muzzle: 1.1, hold: 'hands', parts: [
    { box: [0.05, 0.065, 0.36], at: [0, 0, 0.2], colour: STEEL }, // receiver
    { tube: [0.024, 0.72], at: [0, 0.005, 0.74], colour: STEEL }, // long barrel
    { box: [0.045, 0.05, 0.3], at: [0, -0.03, 0.5], colour: TAN }, // fore-end
    { tube: [0.045, 0.3], at: [0, 0.07, 0.22], colour: STEEL }, // scope
    { tube: [0.055, 0.04], at: [0, 0.07, 0.36], colour: STEEL }, // scope's front lens
    { box: [0.025, 0.1, 0.05], at: [0, -0.07, 0.07], colour: TAN }, // magazine
    { box: [0.045, 0.1, 0.26], at: [0, -0.02, -0.1], colour: TAN }, // stock
  ] },

  chaingun: { muzzle: 0.95, hold: 'hip', parts: [
    { box: [0.14, 0.14, 0.36], at: [0, 0, 0.18], colour: STEEL }, // body
    ...[0, 1, 2, 3, 4, 5].map((i): Part => ({ // six barrels around the middle
      tube: [0.025, 0.55], at: [Math.cos((i * Math.PI) / 3) * 0.04, Math.sin((i * Math.PI) / 3) * 0.04, 0.64], colour: STEEL,
    })),
    { tube: [0.12, 0.04], at: [0, 0, 0.58], colour: METAL }, // barrel clamp
    { box: [0.12, 0.14, 0.14], at: [-0.13, -0.04, 0.16], colour: OLIVE }, // ammo box, on the left
    { box: [0.03, 0.05, 0.16], at: [0, 0.1, 0.18], colour: METAL }, // carrying handle
    { box: [0.03, 0.1, 0.04], at: [0, -0.11, 0.06], colour: STEEL }, // grip
  ] },

  rocketLauncher: { muzzle: 1.0, hold: 'shoulder', parts: [
    { tube: [0.13, 1.0], at: [0, 0, 0.45], colour: OLIVE }, // tube
    { tube: [0.16, 0.08], at: [0, 0, 0.93], colour: STEEL }, // front ring
    { tube: [0.15, 0.08], at: [0, 0, -0.03], colour: STEEL }, // back ring
    { tube: [0.09, 0.14], at: [0, 0, 1.04], colour: WARHEAD, tip: true }, // the rocket's nose, loaded
    { box: [0.03, 0.1, 0.04], at: [0, -0.11, 0.28], colour: STEEL }, // grip
    { box: [0.03, 0.09, 0.04], at: [0, -0.1, 0.58], colour: STEEL }, // front grip
    { box: [0.03, 0.06, 0.1], at: [-0.08, 0.06, 0.42], colour: METAL }, // sight, on the left
  ] },
}
