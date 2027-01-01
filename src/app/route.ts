/** Which screen is open. It lives in the address, so Back, reload and links all work. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Game } from '../database/database'
import { KINDS, type Kind } from '../review/findings'

const GAMES = 'https://www.chess.com/game/'

/** "#/hikaru/live/123", or "#/hikaru/live/123/45" for its 45th half-move. */
export const gameLink = (game: Pick<Game, 'owner' | 'url'>, ply?: number) => `#/${game.owner}/${game.url.replace(GAMES, '')}${ply ? `/${ply}` : ''}`

export const SCREENS = ['games', 'coach', 'openings', 'practice'] as const
export type Screen = (typeof SCREENS)[number]

export const openingLink = (color: Game['color'], family: string) => `#/openings/${color}/${encodeURIComponent(family)}`

export interface ScreenRoute {
  screen: Screen
  /** For one opening. */
  opening?: { color: Game['color']; family: string; lesson: boolean }
  /** Practise only this kind of mistake. */
  kind?: Kind
}

export function parseScreen(hash: string): ScreenRoute {
  const [, name, first, second, third] = hash.split('/')
  const screen = SCREENS.find((id) => id === name) ?? 'games'
  if (screen === 'openings' && (first === 'white' || first === 'black') && second) {
    return { screen, opening: { color: first, family: decodeURIComponent(second), lesson: third === 'lesson' } }
  }
  if (screen === 'practice' && KINDS.some((kind) => kind === first)) return { screen, kind: first as Kind }
  return { screen }
}

export interface GameRoute {
  owner: string
  url: string
  ply?: number
}

export function parseRoute(hash: string): GameRoute | undefined {
  const match = /^#\/([^/]+)\/(\w+\/\d+)(?:\/(\d+))?$/.exec(hash)
  return match?.[1] && match[2] ? { owner: match[1], url: GAMES + match[2], ply: match[3] ? Number(match[3]) : undefined } : undefined
}

export function useRoute(): { game?: GameRoute; screen: ScreenRoute; hash: string } {
  const [hash, setHash] = useState(location.hash)
  const listScroll = useRef(0)

  useEffect(() => {
    const change = () => {
      setHash((previous) => {
        if (isList(previous)) listScroll.current = window.scrollY
        return location.hash
      })
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])

  // Every screen opens at the top; going back returns you to the same place in the list.
  useLayoutEffect(() => {
    window.scrollTo(0, isList(hash) ? listScroll.current : 0)
  }, [hash])

  return { game: parseRoute(hash), screen: parseScreen(hash), hash }
}

const isList = (hash: string) => !parseRoute(hash) && parseScreen(hash).screen === 'games'
