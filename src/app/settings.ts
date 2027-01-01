/** Choices about how Rematch looks and sounds, remembered in this browser. */
import { useSyncExternalStore } from 'react'

export const LOOKS = [
  ['soft', 'Soft', 'Gentle poster colours'],
  ['bold', 'Bold', 'Poster colours at full strength'],
  ['night', 'Night', 'Dark and quiet'],
] as const

/** Name, light squares, dark squares. */
export const BOARDS = [
  ['violet', 'Violet', '#efe8fb', '#8672c9'],
  ['slate', 'Slate', '#e4e6ec', '#878fa3'],
  ['sea', 'Sea', '#e4eef2', '#6a96ab'],
  ['sand', 'Sand', '#f2e6cd', '#b8966a'],
  ['clay', 'Clay', '#f4e3d7', '#bd7a5f'],
  ['rose', 'Rose', '#f8e6ec', '#c5809b'],
  ['olive', 'Olive', '#ecead6', '#8f9268'],
  ['ink', 'Ink', '#b9b5c6', '#5d5871'],
] as const

export interface Settings {
  look: (typeof LOOKS)[number][0]
  board: (typeof BOARDS)[number][0]
  sounds: boolean
  arrows: boolean
}

const KEY = 'rematch-settings'
const DEFAULTS: Settings = { look: 'soft', board: 'violet', sounds: true, arrows: true }

let settings = load()
const listeners = new Set<() => void>()

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>
    const merged = { ...DEFAULTS, ...saved }
    // Ignore a look or board that no longer exists.
    if (!LOOKS.some(([id]) => id === merged.look)) merged.look = DEFAULTS.look
    if (!BOARDS.some(([id]) => id === merged.board)) merged.board = DEFAULTS.board
    return merged
  } catch {
    return DEFAULTS
  }
}

/** Puts the look and board colours on the page. */
export function applySettings() {
  const root = document.documentElement
  const [, , light, dark] = BOARDS.find(([id]) => id === settings.board)!
  root.dataset.look = settings.look
  root.style.setProperty('--square-light', light)
  root.style.setProperty('--square-dark', dark)
}

export function changeSettings(change: Partial<Settings>) {
  settings = { ...settings, ...change }
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // Without storage the choice still lasts until the page closes.
  }
  applySettings()
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useSettings = () => useSyncExternalStore(subscribe, () => settings)
export const currentSettings = () => settings
