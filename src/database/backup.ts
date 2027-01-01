/** Backup files: everything saved in this browser, in one compressed file. */
import type { Everything } from './database'

const APP = 'rematch'
const VERSION = 1

export async function packBackup(data: Everything): Promise<Blob> {
  const text = JSON.stringify({ app: APP, version: VERSION, ...data })
  return new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).blob()
}

/** Reads a backup, or throws if the file is anything else. */
export async function unpackBackup(file: Blob): Promise<Everything> {
  let data: Record<string, unknown>
  try {
    data = JSON.parse(await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).text()) as Record<string, unknown>
  } catch {
    throw new BackupError('This isn’t a Rematch backup file.')
  }
  if (data?.app !== APP) throw new BackupError('This isn’t a Rematch backup file.')
  if (data.version !== VERSION) throw new BackupError('This backup was made by a newer Rematch. Update the app first.')
  const { players, games, reviews, exercises, days } = data as unknown as Everything
  const sound =
    [players, games, reviews, exercises, days].every(Array.isArray) &&
    players.every((p) => typeof p.username === 'string' && Array.isArray(p.months) && typeof p.saved === 'object') &&
    // Links in the app point to these addresses, so accept only chess.com's.
    [...games, ...reviews, ...exercises].every((item) => typeof item.url === 'string' && item.url.startsWith('https://www.chess.com/game/')) &&
    games.every((g) => typeof g.owner === 'string' && typeof g.pgn === 'string' && Number.isFinite(g.endedAt)) &&
    reviews.every((r) => typeof r.engine === 'string' && Array.isArray(r.evaluations) && Array.isArray(r.findings?.slips)) &&
    exercises.every((e) => typeof e.owner === 'string' && Number.isInteger(e.ply) && Number.isFinite(e.lastAt)) &&
    days.every((d) => typeof d.owner === 'string' && typeof d.day === 'string' && Number.isFinite(d.points))
  if (!sound) throw new BackupError('This backup file is damaged.')
  return { players, games, reviews, exercises, days }
}

/** Its message is written for the user. */
export class BackupError extends Error {}
