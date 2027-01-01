import type { Game } from '../database/database'
import { dateText, detailText, outcomeText, paceText } from './format'
import { gameLink } from './route'

export function GameList({ games }: { games: Game[] }) {
  return byDay(games).map(([day, bouts]) => (
    <section key={day} className="day">
      <h2>{day}</h2>
      <ol>
        {bouts.map((game) => (
          <li key={game.url}>
            <a className={`bout ${game.outcome}`} href={gameLink(game)}>
              <span className="outcome">{outcomeText(game)}</span>
              <span className="opponent">
                {game.opponent} <small>{game.opponentRating}</small>
              </span>
              <span className="how">{detailText(game)}</span>
              <span className="pace">{paceText(game)}</span>
            </a>
          </li>
        ))}
      </ol>
    </section>
  ))
}

/** Games are already newest first, so each day's games sit together. */
function byDay(games: Game[]): [string, Game[]][] {
  const days = new Map<string, Game[]>()
  for (const game of games) {
    const day = dateText(game.endedAt)
    const bouts = days.get(day)
    if (bouts) bouts.push(game)
    else days.set(day, [game])
  }
  return [...days]
}
