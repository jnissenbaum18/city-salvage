// A picture for every Talent. One that gives you a new Unit, building or item shows it; the rest have a sign.

import { bodyOf, kindOf, type BodyKind, type BuildingKind, type Product } from '../sim/content/kinds.ts'
import type { TalentId } from '../sim/content/talents.ts'
import { drawBody } from './body-shapes.ts'
import { drawBuilding } from './building-shapes.ts'
import { heightOf, SLANT, type Look } from './look.ts'
import { inDetail, isSimple, onRestyle } from './stamps.ts'

/** People in a formation, from above. */
const dots = (radius: number, ...at: readonly (readonly [number, number])[]): string =>
  at.map(([x, y]) => `M${x - radius} ${y}a${radius} ${radius} 0 1 1 ${radius * 2} 0a${radius} ${radius} 0 1 1 ${-radius * 2} 0z`).join('')
const arrows = (...at: readonly (readonly [number, number])[]): string => at.map(([x, y]) => `M${x} ${y}l3.500 4.500h-2v7h-3v-7h-2z`).join('')

/** Drawn in a square of 24, filled with one color. */
export const SIGNS = {
  heart: 'M12 21 3.500 12.500a5.300 5.300 0 0 1 7.500-7.500l1 1 1-1a5.300 5.300 0 0 1 7.500 7.500z',
  brokenHeart: 'M10.500 19.500 3.500 12.500A5.300 5.300 0 0 1 10 4.300L12 9l-3 3.500zM13 20l-1.500-7 3-3.500-2-4.500.500-.5a5.300 5.300 0 0 1 7.500 7.500z',
  sword: 'M20.500 2.500 21 7 11 17l-3-3L18 3zM6.500 12.500l5 5-1.700 1.700-1.700-1.700L5 20.600 3.400 19l3.100-3.100-1.700-1.700z',
  duel: 'M1.500 1.500l5 1.500 6 7.200-2.800 2.800L2.500 6.500zM22.500 1.500l-5 1.500L7.200 15l-2-2-1.700 1.700 2.200 2.200L2 20.600 3.900 22.500l3.700-3.700 2.200 2.200 1.700-1.700-2-2L21 6.500zM14.200 15.300l1.600-1.900 1.500 1.100 1.500-1.500 1.700 1.700-2.200 2.200 3.700 3.700-1.900 1.900-3.700-3.700-2.200 2.200-1.700-1.700 2-2z',
  cleave: 'M3 14A11 11 0 0 1 21 8l-3 1a9 9 0 0 0-12 7zM6 19a9 9 0 0 1 14-7l-3 .5a7 7 0 0 0-8 7z',
  mace: 'M15 2l2 2 3-.5-.5 3 2 2-2 2 .5 3-3-.5-2 2-1.700-1.700L5 22l-3-3 8.700-8.300L9 9l2-2-.5-3 3 .5z',
  aim: 'M11 1h2v4.200A7 7 0 0 1 18.800 11H23v2h-4.200A7 7 0 0 1 13 18.800V23h-2v-4.200A7 7 0 0 1 5.200 13H1v-2h4.200A7 7 0 0 1 11 5.200zM12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  reach: 'M2 10h13V5l8 7-8 7v-5H2zM2 4h2v4H2zM2 16h2v4H2z',
  dash: 'M11 4l9 8-9 8v-5H6V9h5zM1 9h3v2H1zM1 13h3v2H1z',
  leap: 'M3 20C3 10 9 5 15 6V2l7 7-7 6v-5C9 9 6 13 6 20z',
  boot: 'M7 3h7v9l6 3.500V20H7zM2 6h3v2H2zM1 10h4v2H1zM2 14h3v2H2z',
  shout: 'M3 9h4l7-6v18l-7-6H3zM16 8.500a5 5 0 0 1 0 7zM18 4a10 10 0 0 1 0 16l-1-2a7.500 7.500 0 0 0 0-12z',
  quake: 'M10 2h4v7h4l-6 6-6-6h4zM1 21l4-5 3 3 4-3 4 3 3-3 4 5z',
  three: 'M10.500 21h3V9H17l-5-7-5 7h3.500zM2 6l5 2-1.500 1.500L9 14v5L3.800 11.200 2 12.500zM22 6l-5 2 1.500 1.500L15 14v5l5.200-7.800 1.800 1.300z',
  meteor: 'M9 9a6.500 6.500 0 1 1 0 13A6.500 6.500 0 0 1 9 9zM12 7.500 21 2l-5.500 9zM17 13l5-4-4 7z',
  flame: 'M12 1c1 5 7 7 7 14a7 7 0 0 1-14 0c0-3 2-4 3-7 1 1 2 2 2 4 2-3 3-6 2-11z',
  shield: 'M12 2l8 3v7c0 5-4 8-8 10-4-2-8-5-8-10V5z',
  shields: 'M8 3l6 2.200v2.300L10 9v5c0 2 .6 3.500 1.500 5L8 21c-3.500-2-6-4.500-6-9V5.200zM17 8.500l5.500 2V15c0 3.500-2.500 6-5.500 7.500-3-1.500-5.500-4-5.500-7.500v-4.500z',
  thrown: 'M14 3l8 3v5c0 5-4 8-8 10-3-1.500-5-3-6.500-5.500H12v-2H6.500l-.4-2.500H11V9H6V6zM1 9h3v2H1zM1 13.500h3.500v2H1z',
  paw: 'M12 11c3 0 6 4 6 7s-3 3.500-6 2.500C9 21.500 6 21 6 18s3-7 6-7zM8.500 3a2 3 0 1 1 0 6 2 3 0 0 1 0-6zM15.500 3a2 3 0 1 1 0 6 2 3 0 0 1 0-6zM4 8.500a2 2.500 0 1 1 0 5 2 2.500 0 0 1 0-5zM20 8.500a2 2.500 0 1 1 0 5 2 2.500 0 0 1 0-5z',
  crown: 'M2 6l5.500 5L12 3l4.500 8L22 6l-2 12H4zM4 19.500h16V22H4z',
  home: 'M12 9l8 7v7h-5.500v-5h-5v5H4v-7zM12 1l5 4.500-1.700 1.900L12 4.500 8.700 7.400 7 5.500z',
  rise: 'M12 1l7 8h-4v5H9V9H5zM4 16h16v2.500H4zM7 20.500h10V23H7z',
  careful: 'M12 1.500 23.500 21.500H.500zM10.300 8l.6 6.800h2.200L13.700 8zM10.700 16.300v2.700h2.600v-2.700z',
  bang: 'M9.500 2h5l-1 13h-3zM12 17.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z',
  dome: 'M2 19a10 10 0 0 1 20 0h-3a7 7 0 0 0-14 0zM8 19a4 4 0 0 1 8 0zM1 20.500h22v2H1z',
  burst: 'M12 1l2.500 6.500L21 4l-3.500 6.500L23 13l-6 2 2 6.500-5.500-3.500L11 23l-2-6-6.500 2.500L6 13 1 9.500 7.500 9 7 2.500 11 7z',
  spikes: 'M12 1l2 7h-4zM12 23l-2-7h4zM1 12l7-2v4zM23 12l-7 2v-4zM4.200 4.200l6 3.500-2.500 2.500zM19.800 19.800l-6-3.500 2.500-2.500zM19.800 4.200l-3.500 6-2.500-2.500zM4.200 19.800l3.500-6 2.500 2.500z',
  hammer: 'M4 3h11l5 4-3 1.500V11H4zM8 12.500h4.500V22H8z',
  slow: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zM7 8v3l5 4 5-4V8l-5 4z',
  again: 'M12 4a8 8 0 1 0 8 8h-3a5 5 0 1 1-5-5v3.500L18 5.500 12 .5z',
  trap: 'M2 13h20l-2 4H4zM3 12l1.500-7L7 12zM8 12l2-8 2 8zM13 12l2-8 2 8zM18 12l2-7 1.500 7zM8 18.500h8V21H8z',
  rain: 'M4 2h3v7h2l-3.500 5L2 9h2zM11 6h3v8h2l-3.500 5L9 14h2zM18 2h3v7h2l-3.500 5L16 9h2zM3 20h18v2H3z',
  eye: 'M12 5c5 0 9 4 11 7-2 3-6 7-11 7S3 15 1 12c2-3 6-7 11-7zM12 7.500a4.500 4.500 0 1 0 0 9 4.500 4.500 0 0 0 0-9zM12 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4z',
  plus: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  thorn: 'M20 3C9 3 4 8 4 15l-2 5 2 2 3-4c9 1 13-5 13-15zM15 8l-7 8-1-1z',
  faster: 'M12 2l9 8v4l-9-8-9 8v-4zM12 10l9 8v4l-9-8-9 8v-4z',
  pulse: 'M1 11h5l3-7 5 12 2-5h7v3h-5l-4 8-5-11-1.500 3H1z',
  drops: 'M8 2c3 5 5 7 5 10a5 5 0 0 1-10 0c0-3 2-5 5-10zM17 10c2.500 4 4 5.500 4 8a4 4 0 0 1-8 0c0-2.500 1.500-4 4-8z',
  haven: 'M12 1a11 11 0 1 1 0 22 11 11 0 0 1 0-22zM12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM10.300 7h3.400v3.300H17v3.400h-3.300V17h-3.400v-3.300H7v-3.400h3.300z',
  sun: 'M5 17a7 7 0 0 1 14 0zM1 18.500h22V21H1zM11 3h2v5h-2zM3.500 7.500 5 6l3.500 3.500L7 11zM20.500 7.500 19 6l-3.500 3.500L17 11z',
  glass: 'M5 2h14v3l-5 7 5 7v3H5v-3l5-7-5-7z',
  hearts: 'M8.500 15 2 8.700A4 4 0 0 1 7.700 3l.8.8.8-.8A4 4 0 0 1 15 8.700zM16.500 22l-5-4.800 5-5.200.2-.2a3.500 3.500 0 0 1 4.800 5z',
  spark: 'M14 1 4 13.500h6L8.500 23 20 10h-6.500z',
  mine: 'M12 6a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM11 1h2v4h-2zM2 5l1.500-1.500L6.500 6.500 5 8zM22 5l-1.500-1.500-3 3L19 8zM1 12h3v2H1zM20 12h3v2h-3z',
  waves: 'M12 9.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM7 6l1.500 1.700a6 6 0 0 0 0 8.600L7 18a8.300 8.300 0 0 1 0-12zM17 6l-1.500 1.700a6 6 0 0 1 0 8.600L17 18a8.300 8.300 0 0 0 0-12zM3.500 2.500 5 4.200a11 11 0 0 0 0 15.600l-1.500 1.700a13.200 13.200 0 0 1 0-19zM20.500 2.500 19 4.200a11 11 0 0 1 0 15.600l1.500 1.700a13.200 13.200 0 0 0 0-19z',
  storm: 'M12 2a10 10 0 0 1 10 10h-3a7 7 0 0 0-12-5 6 6 0 0 1 10 5 5 5 0 0 1-5 5v-3a2 2 0 1 0-2-2H7a5 5 0 0 0 5 8 8 8 0 0 0 7-3l2 2A11 11 0 0 1 2 12 10 10 0 0 1 12 2z',
  gear: 'M10 1h4l.6 3 2 .8L19.200 3 22 5.800l-1.800 2.600.8 2 3 .6v3l-3 .6-.8 2 1.800 2.600-2.800 2.800-2.600-1.800-2 .8-.6 3h-4l-.6-3-2-.8L4.800 22 2 19.200l1.800-2.600-.8-2-3-.6v-4l3-.6.8-2L2 4.800 4.800 2l2.600 1.800 2-.8zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  wrench: 'M21.500 6.500a6 6 0 0 1-8 6.800L6 21l-3-3 7.700-7.500a6 6 0 0 1 6.800-8L14 6l1 3 3 1z',
  ranks: 'M12 3l9 5v4l-9-5-9 5V8zM12 10l9 5v4l-9-5-9 5v-4z',
  coins: 'M9 3a6 6 0 1 1 0 12A6 6 0 0 1 9 3zM16.500 9.500a6 6 0 1 1-6.500 9 8 8 0 0 0 6.500-9z',
  crowd: 'M12 3a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7zM5 11h14v10h-4v-4H9v4H5zM4 5a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM20 5a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM1 11.500h3V18H1zM20 11.500h3V18h-3z',
  star: 'M12 1.500l3.200 7 7.600.8-5.700 5.100 1.600 7.500-6.700-3.900-6.700 3.900 1.600-7.500L1.200 9.300l7.600-.8z',
  twice: 'M7 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM1 22c0-7 2-11 6-11s4 2 5 4c1-2 1-4 5-4s6 4 6 11zM17 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8z',
  frost: 'M11 1h2v5l3-2 1 1.700-4 2.600V10l2-1 .300-4.700 2 .1-.2 3.600 4.300-2.500 1 1.700-4.300 2.500 3.200 1.700-1 1.800-4.200-2.300L14 12l2 1.100 4.200-2.300 1 1.800-3.200 1.700 4.300 2.500-1 1.700-4.300-2.500.2 3.600-2 .1L15 15l-2-1v1.700l4 2.600-1 1.700-3-2v5h-2v-5l-3 2-1-1.700 4-2.600V14l-2 1-.3 4.700-2-.1.2-3.600-4.300 2.500-1-1.700 4.300-2.500-3.200-1.700 1-1.800L8 13.100 10 12 8 10.900 3.800 13.200l-1-1.800L6 9.700 1.700 7.200l1-1.700L7 8l-.2-3.600 2-.1L9 9l2 1V8.300L7 5.700 8 4l3 2z',
  dagger: 'M12 1l3 4v9H9V5zM6 15h12v2.500H6zM10.500 18.500h3V23h-3z',
  coat: 'M8 2h8l6 4-2 5.500-2.500-1V22h-11V10.500L4 11.500 2 6zM11.200 8v12h1.600V8z',
  bracer: 'M5 2h14l-2.500 20h-9zM7.500 6l.4 3h8.200l.4-3zM8.300 13l.4 3h6.600l.4-3z',
  fist: 'M5 5.500a1.800 1.800 0 0 1 3.500 0 1.800 1.800 0 0 1 3.500-.5 1.800 1.800 0 0 1 3.500.5 1.800 1.800 0 0 1 3.500.5V13c0 3-1 4-2 5H7c-1-1-2-2-2-4zM7 19.500h10V23H7zM5 9.500v1.500h9V9.500z',
  blades: 'M2 2h4l14 14-2.500 2.500 3 3L19 23l-3-3-2 1.500-1.500-1.500 2-2.500L2 5zM22 2h-4l-4.800 4.800 3 3L22 5zM9 11.200l-4 4-1.500-1.500L2 15.200l2.500 2.300-3 3L3 22l3-3 2.300 2.500L9.800 20l-1.500-1.500 4-4z',
  breastplate: 'M4 3l4-1c1 3 7 3 8 0l4 1 1 6-2 2v8l-7 4-7-4v-8L3 9zM11.200 8v11h1.600V8z',
  ember: 'M12 1c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.500 2-4.500 0 2 1 3 2 3 1-3-1-6 2-9.500zM2 13c2 5 5 7 10 7s8-2 10-7v5c-2 3-5 5-10 5S4 21 2 18z',
  talon: 'M3 2c4 4 6 9 5 20C4 17 2 10 3 2zM10 2c4 4 6 9 5 20-4-5-6-12-5-20zM17 2c4 4 6 9 5 20-4-5-6-12-5-20z',
  banner: 'M3 1h2.500v22H3zM7 3h14v14l-7-4.500L7 17z',
  scrap: 'M3 5h7l-1.500 2.500L12 11l-2 2-3.500-3.500L4 11zM21 19h-7l1.500-2.500L12 13l2-2 3.500 3.500L20 13zM14 3h7v5h-7zM3 16h7v5H3z',
  bag: 'M8 7a4 4 0 0 1 8 0h3l2 15H3L5 7zM10 7h4a2 2 0 0 0-4 0zM8 11h8v2.500H8z',
  bin: 'M9 2h6l1 2h5v2.500H3V4h5zM5 8h14l-1.200 14H6.200z',
  shard: 'M13 1l5 8-4 14-7-9zM12.500 5.500l-3 8 3.500 5z',
  relic: 'M12 0l2.600 6.200L20.500 3.500l-2.700 5.900L24 12l-6.200 2.600 2.700 5.900-5.900-2.700L12 24l-2.600-6.200-5.900 2.700 2.700-5.900L0 12l6.200-2.600L3.500 3.500l5.900 2.700zM12 8.500l-3.500 3.500 3.500 3.500 3.500-3.500z',
  flag: 'M5 2h2v20H5zM8.500 3H20l-3.500 4.500L20 12H8.500z',
  stop: 'M8 2h8l6 6v8l-6 6H8l-6-6V8z',
  wide: dots(2.1, [2.600, 8.500], [7.300, 8.500], [12, 8.500], [16.700, 8.500], [21.400, 8.500], [4.950, 15.500], [9.650, 15.500], [14.350, 15.500], [19.050, 15.500]),
  tight: dots(2.700, [6.200, 6.200], [12, 6.200], [17.800, 6.200], [6.200, 12], [12, 12], [17.800, 12], [6.200, 17.800], [12, 17.800], [17.800, 17.800]),
  loose: dots(2.300, [3.500, 3.500], [20.500, 3.500], [12, 12], [3.500, 20.500], [20.500, 20.500]),
  together: `${arrows([4.500, 4], [12, 4], [19.500, 4])}M1.500 18h21v2.500h-21z`,
  free: arrows([4.500, 11], [12, 2], [19.500, 7]),
  bricks: 'M2 5h9v4H2zM13 5h9v4h-9zM2 11h4v4H2zM8 11h8v4H8zM18 11h4v4h-4zM2 17h9v4H2zM13 17h9v4h-9z',
  marked: 'M12 23 3 12h5.500V2h7v10H21z',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3h2v12H5V10zM9.500 10h5V7a2.500 2.500 0 0 0-5 0z',
  menu: 'M3 5h18v2.500H3zM3 10.800h18v2.500H3zM3 16.600h18v2.500H3z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  play: 'M6 3l15 9-15 9z',
  rubble: 'M9 3l6 1 3 6-4 4H7L4 9zM2 20l2-5 5 1 2 5zM13 21l2-6 5-1 3 5-2 2z',
  peaks: 'M1 20 8.500 6l4 7 2.500-4L23 20zM8.500 6l-2.600 4.900 1.800 1.300 1.300-1.200 1.500 1z',
  stream: 'M1 7c2.700-3 5.300-3 8 0s5.300 3 8 0c1.700-1.900 3.300-2.500 5-2v3c-1.300-.3-2.300.2-3.500 1.500-3.200 3.300-7 3.300-10.500 0-2-2-4-2-7 .7zM1 14.500c2.700-3 5.300-3 8 0s5.300 3 8 0c1.700-1.900 3.300-2.500 5-2v3c-1.300-.3-2.300.2-3.500 1.500-3.200 3.300-7 3.300-10.500 0-2-2-4-2-7 .7z',
  ask: 'M12 2a6 6 0 0 1 6 6c0 4-4.500 4.500-4.500 8h-3c0-5 4.500-5 4.500-8a3 3 0 0 0-6 0H6a6 6 0 0 1 6-6zM10.500 18h3v3.500h-3z',
  tick: 'M9.500 20.500 1.500 12.500l3.200-3.200 4.800 4.800L19.300 4.300l3.200 3.200z',
  cross: 'M5.200 2 12 8.800 18.800 2 22 5.200 15.200 12l6.800 6.800-3.200 3.200L12 15.200 5.200 22 2 18.800 8.800 12 2 5.200z',
} as const
export type Sign = keyof typeof SIGNS

type Icon = { sign: Sign } | { body: BodyKind; two?: true } | { building: BuildingKind; set?: Product }

export const TALENT_ICONS: Readonly<Record<TalentId, Icon>> = {
  brawler: { sign: 'cleave' }, duelist: { sign: 'duel' }, dash: { sign: 'dash' }, warCry: { sign: 'shout' }, earthquake: { sign: 'quake' }, tripleBolt: { sign: 'three' },
  meteor: { sign: 'meteor' }, rage: { sign: 'flame' }, warden: { sign: 'shields' }, hunter: { sign: 'paw' }, secondWind: { sign: 'rise' },

  thickPlate: { sign: 'heart' }, heavyMace: { sign: 'mace' }, challenge: { sign: 'bang' }, hurlShield: { sign: 'thrown' }, longCharge: { sign: 'reach' }, sharedPlate: { sign: 'shields' },
  bastion: { sign: 'dome' }, avalanche: { sign: 'burst' }, spikes: { sign: 'spikes' }, siegebreaker: { sign: 'hammer' }, unbroken: { sign: 'brokenHeart' },

  longBarrel: { sign: 'reach' }, heavyRounds: { sign: 'slow' }, vault: { sign: 'leap' }, quickstep: { sign: 'boot' }, quickReload: { sign: 'again' }, wideSnare: { sign: 'trap' },
  barrage: { sign: 'rain' }, deadeye: { sign: 'aim' }, bigGame: { sign: 'paw' }, headhunter: { sign: 'crown' }, spotter: { sign: 'eye' },

  gentleHands: { sign: 'plus' }, thornStaff: { sign: 'thorn' }, quicken: { sign: 'faster' }, lifeline: { sign: 'pulse' }, deepMire: { sign: 'drops' }, echo: { sign: 'three' },
  sanctuary: { sign: 'haven' }, secondDawn: { sign: 'sun' }, fieldMedic: { sign: 'waves' }, swiftRecovery: { sign: 'glass' }, selfless: { sign: 'hearts' },

  extraParts: { body: 'turret' }, toughCasing: { body: 'turret' }, overclock: { sign: 'spark' }, shockMine: { sign: 'mine' }, widePulse: { sign: 'waves' }, rapidTurrets: { body: 'turret' },
  mortar: { body: 'mortar' }, magneticStorm: { sign: 'storm' }, foreman: { sign: 'gear' }, fieldEngineer: { sign: 'wrench' }, failSafe: { sign: 'burst' },

  skyward: { sign: 'shields' }, patchUp: { sign: 'hearts' }, standFast: { sign: 'bricks' }, markTarget: { sign: 'marked' }, volley: { sign: 'rain' }, breakthrough: { sign: 'reach' },
  drill: { body: 'grunt' }, spoils: { sign: 'coins' }, giants: { body: 'giant' }, outriders: { body: 'outrider' }, shieldbearers: { body: 'shieldbearer' },
  horde: { body: 'grunt', two: true }, elite: { body: 'grunt' }, healers: { body: 'healer' }, catapults: { body: 'catapult' }, levies: { body: 'grunt' }, trebuchets: { body: 'trebuchet' },
  massTraining: { building: 'core' }, raiders: { body: 'grunt' },

  woodAndStone: { building: 'refiner', set: 'planks' }, ironAndWeapons: { building: 'fabricator', set: 'weapons' }, steelAndShells: { building: 'refiner', set: 'steel' }, siege: { building: 'fabricator', set: 'parts' },
  bigCrew: { body: 'builder' }, thrifty: { sign: 'coins' }, fastWorks: { sign: 'gear' }, deepMines: { building: 'collector' },
  strongWalls: { building: 'tower' }, frostTowers: { building: 'tower' }, masterBuilder: { body: 'builder' }, forwardBase: { building: 'tower' }, salvageCrews: { sign: 'scrap' },
}

const SVG = 'http://www.w3.org/2000/svg'

export function svg(tag: string, set: Record<string, string>, ...children: SVGElement[]): SVGElement {
  const made = document.createElementNS(SVG, tag)
  for (const [name, value] of Object.entries(set)) made.setAttribute(name, value)
  made.append(...children)
  return made
}

export const signOf = (sign: Sign): SVGElement => svg('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, svg('path', { d: SIGNS[sign], 'fill-rule': 'evenodd' }))

const SIZE = 60
const TILE = 40
const pictures = new Map<string, string>()
onRestyle(() => pictures.clear())

function pictureOf(icon: { body: BodyKind } | { building: BuildingKind; set?: Product | undefined }, look: Look): string {
  const kind = 'body' in icon ? icon.body : icon.building
  const set = 'building' in icon ? icon.set : undefined
  const key = `${kind} ${set} ${look.color} ${isSimple()}`
  let picture = pictures.get(key)
  if (picture) return picture
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE * 2
  const g = canvas.getContext('2d')!
  g.scale(2, 2)
  const wide = 'body' in icon ? Math.max(36, bodyOf(icon.body).radius * 3) : sizeOf(icon.building) * TILE
  const deep = 'body' in icon ? 8 : (wide * SLANT) / 2
  const fit = Math.min((SIZE - 4) / wide, (SIZE - 4) / (heightOf(kind) + deep), 1.7)
  g.translate(SIZE / 2, (SIZE + (heightOf(kind) - deep) * fit) / 2)
  g.scale(fit, fit)
  inDetail(2.2, () => {
    if ('body' in icon) drawBody(g, icon.body, look, 1, 0, 0, 0)
    else drawBuilding(g, { kind: icon.building, ...(set ? { set } : {}), look, tier: 1, marks: 0, dir: 0, busy: false }, 0, 0, TILE, 0)
  })
  pictures.set(key, (picture = canvas.toDataURL()))
  return picture
}

function sizeOf(kind: BuildingKind): number {
  const stats = kindOf(kind)
  return stats.shape === 'building' ? stats.size : 1
}

export const bodyPicture = (body: BodyKind, look: Look): string => pictureOf({ body }, look)
export const buildingPicture = (building: BuildingKind, look: Look, set?: Product): string => pictureOf({ building, set }, look)

export function talentPicture(id: TalentId, look: Look): Element {
  const icon = TALENT_ICONS[id]
  if ('sign' in icon) return signOf(icon.sign)
  const img = document.createElement('img')
  img.alt = ''
  img.src = pictureOf(icon, look)
  if (!('two' in icon)) return img
  const both = document.createElement('span')
  both.className = 'two'
  both.append(img, img.cloneNode())
  return both
}
