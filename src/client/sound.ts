// Plays what heard.ts calls for. Ten are files Peter picked (art/sounds), and the rest short made-up noises.

import type { Point } from '../sim/basics.ts'
import type { View } from '../sim/view.ts'
import { heardIn, RECORDED, type Heard, type Recorded } from './heard.ts'
import type { SettingsStore } from './settings.ts'

export type Noise = { pitch: number; seconds: number; wave: OscillatorType; loud: number; to?: number; after?: number }

const NOISES = {
  cast: [{ pitch: 500, seconds: 0.16, wave: 'triangle', loud: 0.07, to: 1100 }],
  good: [{ pitch: 520, seconds: 0.12, wave: 'triangle', loud: 0.07 }, { pitch: 780, seconds: 0.2, wave: 'triangle', loud: 0.07, after: 0.11 }],
  asked: [{ pitch: 660, seconds: 0.09, wave: 'triangle', loud: 0.07 }, { pitch: 660, seconds: 0.16, wave: 'triangle', loud: 0.07, after: 0.13 }],
  no: [{ pitch: 150, seconds: 0.13, wave: 'square', loud: 0.025 }],
  alarm: [{ pitch: 640, seconds: 0.15, wave: 'square', loud: 0.03 }, { pitch: 480, seconds: 0.18, wave: 'square', loud: 0.03, after: 0.17 }],
  monster: [{ pitch: 70, seconds: 0.9, wave: 'sawtooth', loud: 0.09, to: 45 }],
} as const satisfies Record<string, readonly Noise[]>
export type MadeName = keyof typeof NOISES

/** How loud, the same one again no sooner, and how far its pitch strays, so that many in a row don't sound like a machine. */
const FILES: Record<Recorded, { loud: number; apartMs: number; strays?: number }> = {
  sword: { loud: 0.5, apartMs: 110, strays: 0.08 },
  arrow: { loud: 0.6, apartMs: 110, strays: 0.08 },
  explosion: { loud: 0.75, apartMs: 250, strays: 0.05 },
  building: { loud: 0.8, apartMs: 150 },
  trained: { loud: 0.9, apartMs: 400 },
  gold: { loud: 0.6, apartMs: 600 },
  level: { loud: 0.95, apartMs: 1000 },
  chest: { loud: 0.95, apartMs: 1000 },
  wave: { loud: 0.95, apartMs: 2000 },
  attack: { loud: 0.9, apartMs: 1500 },
}

/** The same made-up noise again no sooner. */
const APART_MS = 90
const isFile = (name: Heard): name is Recorded => Object.hasOwn(FILES, name)

export function createSound(settings: SettingsStore) {
  let audio: AudioContext | null = null
  let before: View | null = null
  const last = new Map<Heard, number>()
  const recorded = new Map<Recorded, AudioBuffer>()
  let files: DynamicsCompressorNode | null = null
  // a browser allows sound only after a press
  const wake = (): void => {
    if (!audio) {
      audio = new AudioContext()
      // holds a big fight down, so that many at once don't crackle
      files = audio.createDynamicsCompressor()
      files.connect(audio.destination)
      for (const name of RECORDED) void load(audio, name)
    }
    void audio.resume().catch(() => {})
  }
  addEventListener('mousedown', wake, { capture: true })
  addEventListener('keydown', wake, { capture: true })

  /** One that doesn't come is only silent. */
  async function load(audio: AudioContext, name: Recorded): Promise<void> {
    try {
      const answer = await fetch(`/sounds/${name}.mp3`)
      if (!answer.ok) throw new Error(`${answer.status}`)
      recorded.set(name, await audio.decodeAudioData(await answer.arrayBuffer()))
    } catch (error) {
      console.warn(`No sound for ${name}:`, error)
    }
  }

  function play(name: Heard): void {
    if (!audio || audio.state !== 'running' || !settings.get().sound) return
    const now = performance.now()
    if (now - (last.get(name) ?? -Infinity) < (isFile(name) ? FILES[name].apartMs : APART_MS)) return
    last.set(name, now)
    if (!isFile(name)) return sound(NOISES[name])
    const buffer = recorded.get(name)
    if (!buffer || !files) return
    const { loud, strays = 0 } = FILES[name]
    const voice = audio.createBufferSource()
    const volume = audio.createGain()
    voice.buffer = buffer
    voice.playbackRate.value = 1 + (Math.random() * 2 - 1) * strays
    volume.gain.value = loud
    voice.connect(volume).connect(files)
    voice.start()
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
    if (view) for (const name of heardIn(before, view, onScreen)) play(name)
    before = view
  }
  return { hear, sound }
}
