import type { Evaluation, Game } from '../database/database'
import { winChance } from '../engine/score'
import { MARKS, type Judged, type Mark } from '../review/judge'
import type { Color, Position } from '../review/replay'
import { MarkSign, SIGNS } from './marks'

interface Props {
  game: Game
  positions: Position[]
  names: Record<Color, string>
  judged: Judged
  evaluations: (Evaluation | undefined)[]
  progress: number
  failed: boolean
  ply: number
  onPly: (ply: number) => void
}

/** Accuracy for both players, and how the balance moved through the game. */
export function Scorecard({ game, positions, names, judged, evaluations, progress, failed, ply, onPly }: Props) {
  const mine = game.color
  const theirs: Color = mine === 'white' ? 'black' : 'white'
  const last = positions.length - 1
  if (failed) return <p className="scorecard-note">The full review stopped. Reload the page to try again.</p>

  const side = (color: Color, corner: string) => (
    <div className={corner}>
      <span>{names[color]}</span>
      <strong>{judged.accuracy[color]?.toFixed(1) ?? '–'}</strong>
    </div>
  )
  // Your share of the winning chances at every move, drawn from the bottom.
  const points = evaluations.flatMap((evaluation, at) => {
    if (!evaluation) return []
    const white = winChance(evaluation.score)
    return [[last ? (at / last) * 100 : 0, 100 - (mine === 'white' ? white : 100 - white)] as const]
  })
  const line = points.map(([x, y]) => `${x} ${y}`).join('L')

  return (
    <div className="scorecard">
      <div className="accuracy">
        {side(mine, 'mine')}
        <p>{progress < 1 ? `Reviewing, ${Math.round(progress * 100)}%` : 'Accuracy'}</p>
        {side(theirs, 'theirs')}
      </div>
      <div className="graph">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {points.length > 1 && <path d={`M${points[0]![0]} 100L${line}L${points.at(-1)![0]} 100Z`} />}
          <line x1="0" x2="100" y1="50" y2="50" />
        </svg>
        {judged.moves.map(
          (move, at) =>
            move &&
            (move.mark === 'blunder' || move.mark === 'mistake') && (
              <i
                key={at}
                style={{ left: `${(at / last) * 100}%`, top: `${pointAt(evaluations[at]!, mine)}%`, background: SIGNS[move.mark].color }}
              />
            ),
        )}
        <b style={{ left: `${last ? (ply / last) * 100 : 0}%` }} />
        <input type="range" min="0" max={last} value={ply} onChange={(event) => onPly(Number(event.target.value))} aria-label="Move in the game" />
      </div>
    </div>
  )
}

const pointAt = ({ score }: Evaluation, mine: Color) => (mine === 'white' ? 100 - winChance(score) : winChance(score))

/** How many of each mark both players earned. A number takes you to the next such move. */
export function Report({ positions, names, judged, ply, onPly, mine }: Pick<Props, 'positions' | 'names' | 'judged' | 'ply' | 'onPly'> & { mine: Color }) {
  const colors: Color[] = mine === 'white' ? ['white', 'black'] : ['black', 'white']
  const plies = (mark: Mark, color: Color) =>
    judged.moves.flatMap((move, at) => (move?.mark === mark && positions[at]?.move?.color === color ? [at] : []))
  return (
    <table className="report">
      <thead>
        <tr>
          <th scope="col">Moves</th>
          {colors.map((color) => (
            <th key={color} scope="col">
              {names[color]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {MARKS.map((mark) => (
          <tr key={mark}>
            <th scope="row">
              <MarkSign mark={mark} /> {SIGNS[mark].many}
            </th>
            {colors.map((color) => {
              const found = plies(mark, color)
              return (
                <td key={color}>
                  <button
                    type="button"
                    disabled={found.length === 0}
                    aria-label={`${SIGNS[mark].many} by ${names[color]}: ${found.length}. Go to the next one`}
                    onClick={() => onPly(found.find((at) => at > ply) ?? found[0]!)}
                  >
                    {found.length}
                  </button>
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
