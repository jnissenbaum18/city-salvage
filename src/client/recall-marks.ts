// A Champion recalling, for everyone who sees it: a ring on the ground that fills up, and light rising round it. And where one left or came out.

import { TICK, ticks, type Point } from '../sim/basics.ts'
import { TUNING } from '../sim/content/tuning.ts'
import type { View } from '../sim/view.ts'
import { SLANT, sideLook } from './look.ts'
import type { G } from './paint.ts'

const RADIUS = 46
const TALL = 130
const MOTES = 16

/** Under it, before it's drawn. Between two Views it goes on by itself. */
export function drawRecalling(g: G, { x, y }: Point, team: View['you']['team'], since: number, tick: number, viewAt: number, now: number): void {
  const share = Math.min(1, ((tick - since) * TICK + Math.min(0.15, (now - viewAt) / 1000)) / (ticks(TUNING.champion.recall.lasts) * TICK))
  const { color } = sideLook(team)
  const foot = y * SLANT
  const ring = (from: number, to: number): void => {
    g.beginPath()
    g.ellipse(x, foot, RADIUS, RADIUS * SLANT, 0, from, to)
    g.stroke()
  }
  g.save()
  const light = g.createLinearGradient(0, foot - TALL, 0, foot)
  light.addColorStop(0, 'rgba(190,235,255,0)')
  light.addColorStop(1, `rgba(190,235,255,${0.35 + 0.4 * share})`)
  g.fillStyle = light
  g.beginPath()
  g.moveTo(x - RADIUS, foot - TALL)
  g.lineTo(x + RADIUS, foot - TALL)
  g.ellipse(x, foot, RADIUS, RADIUS * SLANT, 0, 0, Math.PI)
  g.fill()
  g.lineWidth = 10
  g.strokeStyle = 'rgba(10,14,22,.75)'
  ring(0, Math.PI * 2)
  g.lineWidth = 6
  g.strokeStyle = color
  ring(-Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share)
  g.fillStyle = '#e8f8ff'
  for (let i = 0; i < MOTES; i++) {
    const up = (now / 1300 + i * 0.37) % 1
    const angle = i * 2.4 + now / 900
    g.globalAlpha = (1 - up) * 0.9
    g.fillRect(x + Math.cos(angle) * RADIUS * 0.85 - 1.5, foot + Math.sin(angle) * RADIUS * SLANT * 0.85 - up * TALL, 4, 9)
  }
  g.restore()
}

/** `part` goes from 0 to 1. */
export function drawRecallEvent(g: G, { what, at }: Extract<View['events'][number], { type: 'recall' }>, part: number): void {
  const foot = at.y * SLANT
  g.save()
  g.globalAlpha = 1 - part
  if (what !== 'cancelled') {
    const wide = RADIUS * 1.6 * (1 - part)
    const light = g.createLinearGradient(0, foot - TALL * 2.4, 0, foot)
    light.addColorStop(0, 'rgba(215,244,255,0)')
    light.addColorStop(1, 'rgba(215,244,255,.9)')
    g.fillStyle = light
    g.fillRect(at.x - wide / 2, foot - TALL * 2.4, wide, TALL * 2.4)
  }
  g.strokeStyle = what === 'cancelled' ? '#ff6b5c' : '#d7f4ff'
  g.lineWidth = 6 * (1 - part) + 1
  const radius = RADIUS * (what === 'cancelled' ? 1 + part * 0.3 : 0.7 + part * 1.4)
  g.beginPath()
  g.ellipse(at.x, foot, radius, radius * SLANT, 0, 0, Math.PI * 2)
  g.stroke()
  g.restore()
}
