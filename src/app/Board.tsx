import { Chessground } from '@lichess-org/chessground'
import '@lichess-org/chessground/assets/chessground.base.css'
import '@lichess-org/chessground/assets/chessground.cburnett.css'
import type { Api } from '@lichess-org/chessground/api'
import type { DrawShape } from '@lichess-org/chessground/draw'
import { useEffect, useRef, useState } from 'react'
import type { Mark } from '../review/judge'
import { isPromotion, legalMoves, type Color, type Position, type SquareName } from '../review/replay'
import { SIGNS } from './marks'

const PROMOTIONS = [
  ['q', 'Queen'],
  ['n', 'Knight'],
  ['r', 'Rook'],
  ['b', 'Bishop'],
] as const

/** Green, red, blue and yellow are for arrows you draw yourself with the right mouse button. */
const brush = (key: string, color: string, opacity = 0.9) => ({ key, color, opacity, lineWidth: 11 })
const BRUSHES = {
  green: brush('g', '#1f9d6b'),
  red: brush('r', '#c81d4e'),
  blue: brush('b', '#2f6fed'),
  yellow: brush('y', '#e0a100'),
  best: brush('best', '#ff5233', 1),
}

/** A round sign on the top right corner of a square, drawn on a 100 by 100 grid. */
function badge(mark: Mark): string {
  const { sign, color } = SIGNS[mark]
  return `<circle cx="86" cy="14" r="21" fill="${color}" stroke="#150b36" stroke-width="4"/><text x="86" y="24" text-anchor="middle" font-family="Barlow, sans-serif" font-weight="700" font-size="28" fill="#150b36">${sign}</text>`
}

interface Props {
  position: Position
  chess960: boolean
  orientation: Color
  /** Stockfish's favourite move, drawn as an arrow. */
  arrow?: { from: SquareName; to: SquareName }
  /** A sign on the piece that just moved. */
  mark?: Mark
  /** No moves are allowed for now. */
  locked?: boolean
  /** A move you made on the board, such as "e2e4" or "e7e8q". */
  onMove: (uci: string) => void
}

export function Board({ position, chess960, orientation, arrow, mark, locked, onMove }: Props) {
  const element = useRef<HTMLDivElement>(null)
  const board = useRef<Api>(undefined)
  const [promotion, setPromotion] = useState<string>()
  const moved = useRef<(from: string, to: string) => void>(undefined)

  useEffect(() => {
    moved.current = (from, to) => {
      if (isPromotion(position, from as SquareName, to as SquareName)) setPromotion(from + to)
      else onMove(from + to)
    }
  })

  useEffect(() => {
    if (!element.current) return
    const api = Chessground(element.current, {
      drawable: { brushes: BRUSHES },
      animation: { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180 },
      premovable: { enabled: false },
      movable: { free: false, events: { after: (from, to) => moved.current?.(from, to) } },
    })
    board.current = api
    return () => api.destroy()
  }, [])

  // Also runs when a promotion is chosen or cancelled, which puts the pawn back in its place.
  useEffect(() => {
    if (promotion) return
    board.current?.set({
      fen: position.fen,
      orientation,
      turnColor: position.turn,
      check: position.check,
      lastMove: position.move && [position.move.from, position.move.to],
      movable: { color: position.turn, dests: locked ? new Map() : legalMoves(position, chess960) },
    })
  }, [position, chess960, orientation, promotion, locked])

  useEffect(() => {
    const shapes: DrawShape[] = []
    if (arrow && !promotion) shapes.push({ orig: arrow.from, dest: arrow.to, brush: 'best' })
    if (mark && position.move) shapes.push({ orig: position.move.to, customSvg: { html: badge(mark) } })
    board.current?.setAutoShapes(shapes)
  }, [arrow?.from, arrow?.to, mark, position, promotion])

  useEffect(() => setPromotion(undefined), [position])

  return (
    <div className="board">
      <div ref={element} />
      {promotion && (
        <div className="promotion" role="dialog" aria-label="Choose a piece">
          {PROMOTIONS.map(([letter, name], index) => (
            <button
              key={letter}
              type="button"
              autoFocus={index === 0}
              onClick={() => {
                setPromotion(undefined)
                onMove(promotion + letter)
              }}
            >
              {name}
            </button>
          ))}
          <button type="button" className="quiet" onClick={() => setPromotion(undefined)}>
            Take it back
          </button>
        </div>
      )}
    </div>
  )
}
