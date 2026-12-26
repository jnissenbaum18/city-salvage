// What each kind of thing is. Speeds are pixels a second, and sight is a radius in pixels that nothing blocks.

export const UNITS = {
  champion: { name: 'Champion', speed: 128, radius: 13, sight: 330 },
} as const

export const BUILDINGS = {
  core: { name: 'Core', size: 4, sight: 420 },
} as const
