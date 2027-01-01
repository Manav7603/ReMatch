/** What an evaluation means, always from White's side: positive is good for White. */
export type Score = { type: 'pawns'; value: number } | { type: 'mate'; moves: number }

/**
 * White's chance of winning, from 0 to 100, for a game between humans.
 * The curve is the one Lichess fitted to its players' games.
 */
export function winChance(score: Score): number {
  if (score.type === 'mate') return score.moves > 0 ? 100 : 0
  return 100 / (1 + Math.exp(-0.368208 * score.value))
}

/** "+0.4", "-1.2", "0.0", or "M3" and "-M3" for mate in three. */
export function scoreText(score: Score): string {
  if (score.type === 'mate') return `${score.moves < 0 ? '-' : ''}M${Math.abs(score.moves)}`
  const text = Math.abs(score.value).toFixed(1)
  if (text === '0.0') return text
  return `${score.value < 0 ? '-' : '+'}${text}`
}
