/** Small wooden sounds, made on the spot so there is nothing to download. */
import { currentSettings } from './settings'

let audio: AudioContext | undefined

function knock(at: number, pitch: number, volume: number) {
  if (!audio) return
  const tone = audio.createOscillator()
  const gain = audio.createGain()
  tone.type = 'triangle'
  tone.frequency.setValueAtTime(pitch, at)
  tone.frequency.exponentialRampToValueAtTime(pitch * 0.55, at + 0.05)
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.09)
  tone.connect(gain).connect(audio.destination)
  tone.start(at)
  tone.stop(at + 0.1)
}

export function play(sound: 'move' | 'capture' | 'right' | 'wrong') {
  if (!currentSettings().sounds) return
  try {
    audio ??= new AudioContext()
  } catch {
    return
  }
  const now = audio.currentTime
  if (sound === 'move') knock(now, 320, 0.35)
  if (sound === 'capture') {
    knock(now, 420, 0.35)
    knock(now + 0.045, 240, 0.4)
  }
  if (sound === 'right') [520, 660, 790].forEach((pitch, i) => knock(now + i * 0.08, pitch, 0.25))
  if (sound === 'wrong') knock(now, 150, 0.45)
}

/** The sound for a move, from how it is written: "Nxe5" is a capture. */
export const playMove = (san: string) => play(san.includes('x') ? 'capture' : 'move')
