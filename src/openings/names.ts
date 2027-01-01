/** Opening names, from the opening link chess.com puts in every game. */
import type { Game } from '../database/database'

const POSSESSIVE = /\b(Queen|King|Bishop|Alekhine|Petrov|Bird|Philidor|Larsen|Anderssen|Mieses|Grob|Clemenz|Ware)s\b/g

export interface OpeningName {
  /** "Sicilian Defense" */
  family: string
  /** "Sicilian Defense Open Dragon Variation" */
  full: string
}

export function openingOf(game: Pick<Game, 'pgn' | 'rules'>): OpeningName | undefined {
  if (game.rules !== 'chess') return undefined
  const slug = /\[ECOUrl "[^"]*\/openings\/([^"/]+)"\]/.exec(game.pgn)?.[1]
  if (!slug || slug === 'Undefined') return undefined
  return nameOf(slug)
}

export function nameOf(slug: string): OpeningName {
  // Names end where the moves begin: "Caro-Kann-Defense-Main-Line-4...Nf6".
  const words = slug
    .split(/\.\.\.|-\d+\./)[0]!
    .replace(/-with-\d.*$/, '')
    .replace(/-\d+$/, '')
  const full = words.replaceAll('-', ' ').replace(POSSESSIVE, '$1’s').replace('Caro Kann', 'Caro-Kann')
  if (full.includes('Sicilian Defense')) return { family: 'Sicilian Defense', full }
  const family = /^.*?\b(Defense|Opening|Game|Attack|Gambit|System)\b( Declined| Accepted)?/.exec(full)?.[0] ?? full
  return { family, full }
}
