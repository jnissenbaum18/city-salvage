// What's carried, on Belts, on the ground and in the inventory.

import type { Item } from '../sim/content/items.ts'
import { ITEM_COLOR } from './look.ts'
import { block, dot, polygon, stroke, type G } from './paint.ts'
import { inDetail, onRestyle, stamp } from './stamps.ts'

/** Each has a shape of its own, so that a mixed line can be read without its colors. */
export function drawItem(g: G, item: Item, x: number, base: number): void {
  stamp(g, `item ${item}`, { left: 14, up: 20, right: 14, down: 6 }, 1.3, (to) => paintItem(to, item, 0, 0), x, base)
}

function paintItem(g: G, item: Item, x: number, base: number): void {
  const color = ITEM_COLOR[item]
  switch (item) {
    case 'rock': case 'wood': case 'ore':
      dot(g, x, base - 7, 7.5, color)
      if (item === 'ore') dot(g, x + 2, base - 9, 2.5, '#f0a070')
      return
    case 'coal':
      g.fillStyle = color
      polygon(g, [[x - 8, base - 4], [x - 4, base - 13], [x + 5, base - 13], [x + 8, base - 5], [x, base]])
      dot(g, x + 1, base - 9, 2, '#6a7080')
      return
    case 'gears':
      g.fillStyle = color
      g.beginPath()
      for (let i = 0; i < 16; i++) g.lineTo(x + Math.cos((i / 8) * Math.PI) * (i % 2 ? 9 : 6), base - 7 + Math.sin((i / 8) * Math.PI) * (i % 2 ? 9 : 6))
      g.fill()
      dot(g, x, base - 7, 2.5, '#3f444e')
      return
    case 'weapons':
      stroke(g, [[x - 8, base], [x + 8, base - 15]], 3.5, color)
      stroke(g, [[x - 6, base - 8], [x, base]], 3, '#7a4c22')
      return
    case 'plates':
      g.fillStyle = color
      polygon(g, [[x - 8, base - 15], [x + 8, base - 15], [x + 7, base - 5], [x, base], [x - 7, base - 5]])
      return
    case 'parts':
      stroke(g, [[x - 8, base - 2], [x + 8, base - 13]], 5, color)
      stroke(g, [[x - 8, base - 13], [x + 8, base - 2]], 5, color)
      return
    case 'bolt':
      stroke(g, [[x - 8, base - 3], [x + 5, base - 10]], 3.5, color)
      g.fillStyle = '#8b94a5'
      polygon(g, [[x + 2, base - 13], [x + 10, base - 13], [x + 6, base - 6]])
      return
    case 'shell':
      dot(g, x, base - 7, 6.5, color)
      dot(g, x - 2, base - 9, 2, '#9aa3b2')
      return
    case 'wall':
      block(g, x, base - 1, 9, 6, 11, color)
      g.fillStyle = 'rgba(0,0,0,.25)'
      g.fillRect(x - 9, base - 5, 18, 1.5)
      g.fillRect(x - 1, base - 9, 1.5, 5)
      return
    case 'iron': case 'steel':
      block(g, x, base - 2, 9, 5, 6, color)
      return
    default:
      block(g, x, base - 2, 8, 7, 7, color)
  }
}

const pictures = new Map<Item, string>()
onRestyle(() => pictures.clear())

/** The same, for a panel. */
export function itemPicture(item: Item): string {
  let picture = pictures.get(item)
  if (!picture) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 52
    const g = canvas.getContext('2d')!
    g.scale(2, 2)
    inDetail(2, () => drawItem(g, item, 13, 20))
    pictures.set(item, (picture = canvas.toDataURL()))
  }
  return picture
}
