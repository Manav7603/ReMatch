import type { Game } from '../database/database'
import { gamesText } from './format'
import type { Study } from './useStudy'

const SIZE = 20

/** Asks Stockfish to read more games, and shows how far it is. */
export function ReviewBatch({ study, games, what = 'games' }: { study: Study; games: Game[]; what?: string }) {
  const { batch } = study
  if (batch) {
    const { done, started } = batch
    const total = batch.games.length
    const minutes = done ? Math.ceil((((Date.now() - started) / done) * (total - done)) / 60_000) : undefined
    return (
      <div className="batch">
        <p role="status">
          Stockfish is on game {Math.min(done + 1, total)} of {total}
          {minutes !== undefined && `, about ${minutes} min left`}. Keep this tab open.
        </p>
        <progress max={total} value={done} aria-label="Games reviewed" />
        <button type="button" onClick={study.stop}>
          Stop
        </button>
      </div>
    )
  }
  const unread = study.unread(games)
  const next = unread.slice(0, SIZE)
  return (
    <div className="batch">
      <p>
        {unread.length === 0
          ? `Stockfish has read all of these ${what}.`
          : `Stockfish has read ${(games.length - unread.length).toLocaleString()} of ${gamesText(games.length)}. The more it reads, the better the advice.`}
        {study.failed && <b> The last review stopped early. Try again.</b>}
      </p>
      {next.length > 0 && (
        <button type="button" onClick={() => study.review(next)}>
          Review {next.length === 1 ? 'the last one' : `the newest ${next.length}`}
        </button>
      )}
    </div>
  )
}
