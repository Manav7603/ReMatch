import type { Mark } from '../review/judge'

/** Chess players' own signs for the bad moves, and quiet ones for the rest. */
export const SIGNS: Record<Mark, { sign: string; name: string; many: string; color: string }> = {
  best: { sign: '✓', name: 'Best', many: 'Best moves', color: '#46c98b' },
  excellent: { sign: '+', name: 'Excellent', many: 'Excellent', color: '#a3dcbf' },
  good: { sign: '·', name: 'Good', many: 'Good', color: '#c9bdf0' },
  inaccuracy: { sign: '?!', name: 'Inaccuracy', many: 'Inaccuracies', color: '#ffd35c' },
  mistake: { sign: '?', name: 'Mistake', many: 'Mistakes', color: '#ffa24d' },
  blunder: { sign: '??', name: 'Blunder', many: 'Blunders', color: '#ff6f86' },
}

export function MarkSign({ mark }: { mark: Mark }) {
  const { sign, name, color } = SIGNS[mark]
  return (
    <span className="mark" style={{ background: color }} role="img" aria-label={name} title={name}>
      {sign}
    </span>
  )
}

/** "Qf7 is a mistake. Best was O-O-O." */
export function markText(san: string, mark: Mark, best?: string): string {
  if (mark === 'best') return `${san} is the best move`
  const verdict = { excellent: 'is excellent', good: 'is good', inaccuracy: 'is an inaccuracy', mistake: 'is a mistake', blunder: 'is a blunder' }[mark]
  return `${san} ${verdict}.${best ? ` Best was ${best}.` : ''}`
}
