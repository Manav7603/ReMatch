import type { Game, Outcome } from '../database/database'
import type { ApiGame } from './chesscom'

const DRAWS = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient'])

/** Turns a chess.com game into ours, seen from `owner`'s side of the board. */
export function toGame(game: ApiGame, owner: string): Game {
  const color = game.white.username.toLowerCase() === owner ? 'white' : 'black'
  const me = game[color]
  const opponent = game[color === 'white' ? 'black' : 'white']

  let outcome: Outcome = 'none'
  if (me.result === 'win') outcome = 'won'
  else if (opponent.result === 'win') outcome = 'lost'
  else if (DRAWS.has(me.result)) outcome = 'drew'

  return {
    owner,
    url: game.url,
    endedAt: game.end_time * 1000,
    color,
    outcome,
    // The winner's result is only "win"; the loser's says how it happened.
    ending: outcome === 'won' ? opponent.result : me.result,
    rating: me.rating,
    opponent: opponent.username,
    opponentRating: opponent.rating,
    timeControl: game.time_control,
    timeClass: game.time_class,
    rated: game.rated,
    rules: game.rules,
    pgn: game.pgn ?? '',
  }
}
