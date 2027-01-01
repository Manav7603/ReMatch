/** Reads a player's finished games from chess.com's public API. No login needed. */

const API = 'https://api.chess.com/pub/player'
const RETRY_DELAYS_MS = [2_000, 6_000]

/** A calendar month as "2026/11". Sorting these as text sorts them by date. */
export type Month = string

export type Color = 'white' | 'black'

export interface ApiSide {
  username: string
  rating: number
  /** "win", or how this side failed to win: "checkmated", "resigned", "agreed"... */
  result: string
}

/** The parts of a chess.com game that we use. */
export interface ApiGame {
  url: string
  /** Missing for a few variants. */
  pgn?: string
  /** Seconds since 1970. */
  end_time: number
  time_control: string
  time_class: string
  rated: boolean
  /** "chess" for normal chess, otherwise the variant's name. */
  rules: string
  white: ApiSide
  black: ApiSide
}

export type ImportProblem = 'bad-username' | 'not-found' | 'busy' | 'unreachable'

export class ImportError extends Error {
  readonly problem: ImportProblem

  constructor(problem: ImportProblem) {
    super(`chess.com import failed: ${problem}`)
    this.name = 'ImportError'
    this.problem = problem
  }
}

/** chess.com usernames ignore upper and lower case, so we always use lower case. */
export function normaliseUsername(input: string): string {
  const username = input.trim().toLowerCase()
  if (!/^[a-z0-9_-]+$/.test(username)) throw new ImportError('bad-username')
  return username
}

/** The months in which this player finished games, oldest first. */
export async function fetchMonths(username: string, signal?: AbortSignal): Promise<Month[]> {
  const body = await getJson<{ archives: string[] }>(`${API}/${username}/games/archives`, signal)
  return body.archives
    .map((url) => /(\d{4}\/\d{2})$/.exec(url)?.[1])
    .filter((month) => month !== undefined)
    .sort()
}

export async function fetchGames(username: string, month: Month, signal?: AbortSignal): Promise<ApiGame[]> {
  const body = await getJson<{ games: ApiGame[] }>(`${API}/${username}/games/${month}`, signal)
  return body.games
}

async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, { signal }).catch(() => {
      signal?.throwIfAborted()
      throw new ImportError('unreachable')
    })
    if (response.ok) {
      return (await response.json().catch(() => {
        signal?.throwIfAborted()
        throw new ImportError('unreachable')
      })) as T
    }
    if (response.status === 404 || response.status === 410) throw new ImportError('not-found')

    const canRetry = response.status === 429 || response.status >= 500
    const delay = RETRY_DELAYS_MS[attempt]
    if (!canRetry || delay === undefined) {
      throw new ImportError(response.status === 429 ? 'busy' : 'unreachable')
    }
    await wait(delay, signal)
  }
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer)
      reject(signal?.reason)
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', stop)
      resolve()
    }, ms)
    signal?.addEventListener('abort', stop, { once: true })
  })
}
