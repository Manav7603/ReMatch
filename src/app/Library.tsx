import type { ReactNode } from 'react'
import { olderMonths } from '../importer/sync'
import { gamesText } from './format'
import { GameList } from './GameList'
import { Knight } from './Knight'
import type { useLibrary } from './useLibrary'

type State = ReturnType<typeof useLibrary>
interface Props extends Pick<State, 'activity' | 'problem' | 'open' | 'showMore' | 'getOlder'> {
  library: NonNullable<State['library']>
  status: ReactNode
}

export function Library({ library, status, activity, problem, open, showMore, getOlder }: Props) {
  const { player, games, total, record } = library
  const busy = Boolean(activity)
  const older = olderMonths(player).length > 0
  const tallies = [
    { key: 'won', count: record.won, label: record.won === 1 ? 'win' : 'wins' },
    { key: 'drew', count: record.drew, label: record.drew === 1 ? 'draw' : 'draws' },
    { key: 'lost', count: record.lost, label: record.lost === 1 ? 'loss' : 'losses' },
  ]

  return (
      <main>
        <section className="billing">
          <Knight className="mine" />
          <h1>{player.displayName}</h1>
          <dl className="record">
            {tallies.map(({ key, count, label }) => (
              <div key={key}>
                <dt>{label}</dt>
                <dd>{count.toLocaleString()}</dd>
              </div>
            ))}
          </dl>
          <div className="billing-actions">
            <button type="button" className="primary" disabled={busy} onClick={() => void open(player.username)}>
              Check for new games
            </button>
            <p>{gamesText(total)} saved in this browser</p>
          </div>
          {status}
        </section>
        <div className="record-bar" aria-hidden="true">
          {tallies.map(({ key, count }) => count > 0 && <span key={key} className={key} style={{ flexGrow: count }} />)}
        </div>
        <section className="card" aria-label="Games, newest first">
          <GameList games={games} />
          {total === 0 && !busy && !problem && <p className="empty">No finished games on chess.com yet.</p>}
          {games.length < total ? (
            <button type="button" className="more" onClick={showMore}>
              Show more games
            </button>
          ) : (
            older && (
              <button type="button" className="more" disabled={busy} onClick={getOlder}>
                Get older games from chess.com
              </button>
            )
          )}
        </section>
      </main>
  )
}
