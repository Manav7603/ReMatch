/** Mistakes across every reviewed game: which kinds repeat, and in which part of the game. */
import type { Game, Review } from '../database/database'
import type { Bucket, Kind, Slip } from '../review/findings'

export interface MySlip extends Slip {
  game: Game
}

export interface Studied {
  /** Reviewed games, oldest first, with the player's accuracy. */
  games: { game: Game; accuracy: number }[]
  /** The player's own slips, newest game first. */
  slips: MySlip[]
  /** Winning chances given away per move, by the player and by the opponents in the same games. */
  parts: { bucket: Bucket; moves: number; mine: number; theirs: number }[]
}

export function study(games: Game[], reviews: Review[]): Studied {
  const reviewed = new Map(reviews.map((review) => [review.url, review.findings]))
  const sums = Object.fromEntries(
    (['opening', 'middlegame', 'endgame', 'hurried'] as const).map((bucket) => [bucket, { mine: { moves: 0, loss: 0 }, theirs: { moves: 0, loss: 0 } }]),
  ) as Record<Bucket, Record<'mine' | 'theirs', { moves: number; loss: number }>>
  const result: Studied = { games: [], slips: [], parts: [] }

  for (const game of [...games].sort((a, b) => b.endedAt - a.endedAt)) {
    const findings = reviewed.get(game.url)
    if (!findings) continue
    const accuracy = findings.accuracy[game.color]
    if (accuracy !== undefined) result.games.unshift({ game, accuracy })
    for (const slip of findings.slips) if (slip.color === game.color) result.slips.push({ ...slip, game })
    for (const color of ['white', 'black'] as const) {
      const who = color === game.color ? 'mine' : 'theirs'
      for (const [bucket, { moves, loss }] of Object.entries(findings.tally[color]) as [Bucket, { moves: number; loss: number }][]) {
        sums[bucket][who].moves += moves
        sums[bucket][who].loss += loss
      }
    }
  }
  const average = ({ moves, loss }: { moves: number; loss: number }) => (moves ? loss / moves : 0)
  result.parts = (Object.keys(sums) as Bucket[]).map((bucket) => ({
    bucket,
    moves: sums[bucket].mine.moves,
    mine: average(sums[bucket].mine),
    theirs: average(sums[bucket].theirs),
  }))
  return result
}

/** Mistakes and blunders by kind, the most costly kind first. */
export function byKind(slips: MySlip[]): { kind: Kind; count: number; cost: number; slips: MySlip[] }[] {
  const kinds = new Map<Kind, MySlip[]>()
  for (const slip of slips) {
    if (slip.mark === 'inaccuracy') continue
    const same = kinds.get(slip.kind)
    if (same) same.push(slip)
    else kinds.set(slip.kind, [slip])
  }
  return [...kinds]
    .map(([kind, same]) => ({ kind, count: same.length, cost: same.reduce((sum, { loss }) => sum + loss, 0), slips: same }))
    .sort((a, b) => b.cost - a.cost)
}
