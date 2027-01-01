/** Decides which months to fetch, and saves each one as soon as it arrives. */
import { getPlayer, saveMonth, savePlayer, type Player } from '../database/database'
import { fetchGames, fetchMonths, type Month } from './chesscom'
import { toGame } from './toGame'

/** Long histories come in batches: stop after the month that reaches this many games. */
export const BATCH_SIZE = 300

/** chess.com can take a day to list a game, so wait two before calling a month finished. */
const SETTLE_MS = 48 * 60 * 60 * 1000

export interface SyncOptions {
  signal?: AbortSignal
  /** Called before each month is fetched. */
  onMonth?: (month: Month) => void
  /** Called after each month is saved. */
  onSaved?: () => void | Promise<void>
}

/** Gets a new player's latest games, or everything a known player has played since. */
export async function syncNewGames(username: string, options: SyncOptions = {}): Promise<void> {
  const months = await fetchMonths(username, options.signal)
  options.signal?.throwIfAborted()
  const player = await savePlayer(username, { months, lastOpenedAt: Date.now() })
  const oldest = oldestSaved(player)
  if (oldest === undefined) {
    await importMonths(username, months, BATCH_SIZE, options)
  } else {
    const wanted = months.filter((month) => month >= oldest && player.saved[month] !== 'complete')
    await importMonths(username, wanted, Infinity, options)
  }
}

/** Gets the next batch of games from before the ones we have. */
export async function syncOlderGames(username: string, options: SyncOptions = {}): Promise<void> {
  const player = await getPlayer(username)
  if (player) await importMonths(username, olderMonths(player), BATCH_SIZE, options)
}

/** Months on chess.com from before the games we have saved. */
export function olderMonths(player: Player): Month[] {
  const oldest = oldestSaved(player)
  return oldest === undefined ? [] : player.months.filter((month) => month < oldest)
}

function oldestSaved(player: Player): Month | undefined {
  return Object.keys(player.saved).sort()[0]
}

/** Newest month first, and one request at a time, as chess.com asks. */
async function importMonths(username: string, months: Month[], limit: number, options: SyncOptions) {
  const { signal, onMonth, onSaved } = options
  let count = 0
  for (const month of months.toReversed()) {
    if (count >= limit) return
    onMonth?.(month)
    const askedAt = Date.now()
    const found = await fetchGames(username, month, signal)
    signal?.throwIfAborted()
    const games = found.map((game) => toGame(game, username))
    const first = found[0]
    const displayName = first && games[0] && first[games[0].color].username
    await saveMonth(username, month, isFinished(month, askedAt) ? 'complete' : 'partial', games, displayName)
    count += games.length
    await onSaved?.()
  }
}

export function isFinished(month: Month, now: number): boolean {
  const [year = 0, monthNumber = 0] = month.split('/').map(Number)
  // Date.UTC counts months from 0, so this is the first moment of the next month.
  return now >= Date.UTC(year, monthNumber) + SETTLE_MS
}
