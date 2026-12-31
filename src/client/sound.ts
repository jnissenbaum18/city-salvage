// Short made-up noises, for what this Team was told or saw on screen. No files.

import type { Point } from '../sim/basics.ts'
import type { View } from '../sim/view.ts'
import type { SettingsStore } from './settings.ts'

export type Noise = { pitch: number; seconds: number; wave: OscillatorType; loud: number; to?: number; after?: number }

const NOISES = {
  shot: [{ pitch: 320, seconds: 0.05, wave: 'square', loud: 0.01, to: 140 }],
  cast: [{ pitch: 500, seconds: 0.16, wave: 'triangle', loud: 0.07, to: 1100 }],
  boom: [{ pitch: 110, seconds: 0.4, wave: 'sawtooth', loud: 0.06, to: 26 }],
  good: [{ pitch: 520, seconds: 0.12, wave: 'triangle', loud: 0.07 }, { pitch: 780, seconds: 0.2, wave: 'triangle', loud: 0.07, after: 0.11 }],
  asked: [{ pitch: 660, seconds: 0.09, wave: 'triangle', loud: 0.07 }, { pitch: 660, seconds: 0.16, wave: 'triangle', loud: 0.07, after: 0.13 }],
  no: [{ pitch: 150, seconds: 0.13, wave: 'square', loud: 0.025 }],
  alarm: [{ pitch: 640, seconds: 0.15, wave: 'square', loud: 0.03 }, { pitch: 480, seconds: 0.18, wave: 'square', loud: 0.03, after: 0.17 }],
  monster: [{ pitch: 70, seconds: 0.9, wave: 'sawtooth', loud: 0.09, to: 45 }],
} as const satisfies Record<string, readonly Noise[]>

/** The same noise again no sooner. */
const APART_MS = 90

export function createSound(settings: SettingsStore) {
  let audio: AudioContext | null = null
  let before: View | null = null
  const last = new Map<keyof typeof NOISES, number>()
  // a browser allows sound only after a press
  const wake = (): void => {
    audio ??= new AudioContext()
    void audio.resume().catch(() => {})
  }
  addEventListener('mousedown', wake, { capture: true })
  addEventListener('keydown', wake, { capture: true })

  function play(name: keyof typeof NOISES): void {
    if (!audio || audio.state !== 'running' || !settings.get().sound) return
    const now = performance.now()
    if (now - (last.get(name) ?? -Infinity) < APART_MS) return
    last.set(name, now)
    sound(NOISES[name])
  }

  /** At once, however lately the last was. */
  function sound(noises: readonly Noise[]): void {
    if (!audio || audio.state !== 'running' || !settings.get().sound) return
    for (const { pitch, seconds, wave, loud, to, after = 0 } of noises) {
      const from = audio.currentTime + after
      const voice = audio.createOscillator()
      const volume = audio.createGain()
      voice.type = wave
      voice.frequency.setValueAtTime(pitch, from)
      if (to) voice.frequency.exponentialRampToValueAtTime(to, from + seconds)
      volume.gain.setValueAtTime(loud, from)
      volume.gain.exponentialRampToValueAtTime(0.0001, from + seconds)
      voice.connect(volume).connect(audio.destination)
      voice.start(from)
      voice.stop(from + seconds)
    }
  }

  const hear = (view: View | null, onScreen: (at: Point) => boolean): void => {
    if (!view) {
      before = null
      return
    }
    for (const { bad } of view.told) play(bad ? 'no' : 'good')
    if (before && view.bigMonster.here && !before.bigMonster.here) play('monster')
    if (before && view.wave.coming && !before.wave.coming) play('monster')
    // a teammate asks for something. Your own you've just pressed
    const asked = view.requests.filter(({ asks }) => asks.some(({ by }) => by !== view.you.player)).map(({ id }) => id)
    if (before && asked.some((id) => !before!.requests.some((it) => it.id === id))) play('asked')
    before = view
    for (const event of view.events) {
      if (event.type === 'alarm') play('alarm')
      else if (event.type === 'shot') {
        const at = event.to ?? event.from
        if (at && onScreen(at)) play('shot')
      } else if (event.type !== 'healed' && event.type !== 'find' && onScreen(event.at)) {
        if (event.type === 'cast') play('cast')
        else if (event.type === 'landed' || event.type === 'burst' || event.kind === 'core') play('boom')
      }
    }
  }
  return { hear, sound }
}
