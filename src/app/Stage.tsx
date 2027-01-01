import type { CSSProperties, ReactNode } from 'react'
import type { Mark } from '../review/judge'
import type { Color, Position, SquareName } from '../review/replay'
import { Board } from './Board'

interface Props {
  position: Position
  chess960: boolean
  color: Color
  /** Who sits on the other side. */
  opponent: string
  you: string
  /** Your winning chances, out of 100, which set the background. */
  balance: number
  arrow?: { from: SquareName; to: SquareName }
  mark?: Mark
  onMove?: (uci: string) => void
  children: ReactNode
}

/** The board and side panel shared by practice and opening lessons. */
export function Stage({ position, chess960, color, opponent, you, balance, arrow, mark, onMove, children }: Props) {
  return (
    <main className="review stage">
      <section className="arena">
        <div className="tide" style={{ '--mine': balance } as CSSProperties} aria-hidden="true" />
        <div className="ring">
          <div className="plate theirs">
            <span className="name">{opponent}</span>
          </div>
          <Board position={position} chess960={chess960} orientation={color} arrow={arrow} mark={mark} onMove={onMove ?? (() => {})} locked={!onMove} />
          <div className="plate mine">
            <span className="name">{you}</span>
          </div>
        </div>
      </section>
      <section className="corner">{children}</section>
    </main>
  )
}
