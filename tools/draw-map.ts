// Draws the city as a picture, with examples of what the geometry code works out. Run with: npm run map

import { vec } from '../src/sim/basics.ts'
import { buildCity, findPath, groundHeight, surfacesSeenFrom } from '../src/sim/city/index.ts'
import { SHAPES } from '../src/sim/content/index.ts'
import { CITY } from '../src/sim/content/map.ts'

const city = buildCity(CITY)
const at = (x: number, z: number) => `${((x + city.half) * 4).toFixed(1)},${((city.half - z) * 4).toFixed(1)}` // north is up
const on = (x: number, z: number, up = 0) => vec(x, groundHeight(city, x, z) + up, z)
const size = city.half * 8
const out: string[] = []

// Ground, lighter where it's higher
for (let x = -city.half; x < city.half; x += 4)
  for (let z = -city.half; z < city.half; z += 4) {
    const h = groundHeight(city, x + 2, z + 2) / city.highestGround
    out.push(`<rect x="${(x + city.half) * 4}" y="${(city.half - z - 4) * 4}" width="16.5" height="16.5" fill="hsl(130 15% ${(24 + h * 30).toFixed(0)}%)"/>`)
  }
// Vision: what one player standing in the open and one inside a building can see
const eyes = [on(22, 8, 1.6), on(-44, -4, 1.6)]
const seen = new Set(eyes.flatMap((eye) => surfacesSeenFrom(city, eye, 35)))
for (const s of city.surfaces)
  if (s.kind === 'ground' && seen.has(s.id)) out.push(`<rect x="${(s.centre.x + city.half - 4) * 4}" y="${(city.half - s.centre.z - 4) * 4}" width="32" height="32" fill="#58c7ff" opacity=".28"/>`)
// Walls: dark blue, or bright if one of the two can see that side
for (const b of city.boxes)
  if (b.max.y - b.min.y > 1) out.push(`<rect x="${(b.min.x + city.half) * 4}" y="${(city.half - b.max.z) * 4}" width="${(b.max.x - b.min.x) * 4}" height="${(b.max.z - b.min.z) * 4}" fill="#16306b"/>`)
for (const s of city.surfaces)
  if (s.kind === 'wall' && seen.has(s.id)) {
    const [dx, dz] = [(Math.abs(s.normal.z) * s.width) / 2, (Math.abs(s.normal.x) * s.width) / 2]
    out.push(`<polyline points="${at(s.centre.x - dx, s.centre.z - dz)} ${at(s.centre.x + dx, s.centre.z + dz)}" stroke="#8fe0ff" stroke-width="3"/>`)
  }
// Routes: the starting Truck, the biggest Truck, and a Robot
const route = (from: [number, number], to: [number, number], shape: { radius: number; height: number }, colour: string) => {
  const path = findPath(city, on(...from), on(...to), shape)
  if (path) out.push(`<polyline points="${[on(...from), ...path].map((p) => at(p.x, p.z)).join(' ')}" fill="none" stroke="${colour}" stroke-width="4" stroke-linejoin="round"/>`)
}
route([-43, 20], [-43, 68], { radius: 2.5, height: 3 }, '#ffb347')
route([-43, 20], [-43, 68], { radius: 4.6, height: 4 }, '#ff5e5e')
route([0, 0], [10, -94], SHAPES.robot, '#f4f4f4')

const dot = (x: number, z: number, colour: string, r = 6) => {
  const [cx, cy] = at(x, z).split(',')
  out.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${colour}" stroke="#111" stroke-width="1.5"/>`)
}
for (const { at: p, spot } of city.lootSpots) dot(p.x, p.z, spot === 'vault' ? '#c77dff' : spot === 'indoors' ? '#ffe066' : '#d9c9a3')
for (const p of city.rocketPartSpots) dot(p.x, p.z, '#ff4fa3', 8)
for (const p of city.wreckageSpots) dot(p.x, p.z, '#b08968', 8)
for (const p of eyes) dot(p.x, p.z, '#4ade80', 8)
dot(city.truckStart.x, city.truckStart.z, '#ffb347', 12)

const key = [
  ['#ffb347', 'Truck start, and its route through an alley'], ['#ff5e5e', 'Fully grown Truck going round'], ['#f4f4f4', 'Robot route'],
  ['#4ade80', 'Two players; light blue is what they see'], ['#ff4fa3', 'Rocket Part point'], ['#c77dff', 'Vault loot'],
  ['#ffe066', 'Indoor loot'], ['#d9c9a3', 'Street loot'], ['#b08968', 'Wreckage'],
].map(([c, label], i) => `<circle cx="${size + 24}" cy="${30 + i * 30}" r="8" fill="${c}"/><text x="${size + 42}" y="${36 + i * 30}" fill="#eee" font-family="sans-serif" font-size="17">${label}</text>`)
console.log(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size + 420} ${size}"><rect width="100%" height="100%" fill="#1a1a1a"/>${out.join('\n')}${key.join('')}</svg>`)
