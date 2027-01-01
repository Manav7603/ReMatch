/** A score out of 100 as a bar, with a line where the ratings say it should be. */
export function ScoreBar({ score, expected }: { score: number; expected: number }) {
  return (
    <span className="score-bar" title={`Scores ${Math.round(score)}%, ratings predict ${Math.round(expected)}%`} aria-hidden="true">
      <span style={{ width: `${score}%` }} />
      <i style={{ left: `${expected}%` }} />
    </span>
  )
}

export function ScoreKey() {
  return (
    <p className="key">
      <span className="key-bar" /> Your score <i /> What the ratings predict
    </p>
  )
}
