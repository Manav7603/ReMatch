import { useEffect, useMemo, useReducer, useRef, useState, type CSSProperties } from 'react'
import { getGame, type Game } from '../database/database'
import { scoreText, winChance } from '../engine/score'
import { back, forward, play, positionAt, START, toEnd, type Path } from '../review/path'
import type { Judged, Mark } from '../review/judge'
import { describeLine, replayGame, tryMove, type Color, type Position, type Replay } from '../review/replay'
import { endEvaluation } from '../review/reviewGame'
import { Board } from './Board'
import { clockText, dateText, paceText, resultText, verdictText } from './format'
import { MarkSign, markText } from './marks'
import { Report, Scorecard } from './Scorecard'
import { useSettings } from './settings'
import { SettingsButton } from './SettingsDialog'
import { playMove } from './sound'
import { useAnalysis } from './useAnalysis'
import { useReview } from './useReview'

export function Review({ owner, url, ply }: { owner: string; url: string; ply?: number }) {
  const [found, setFound] = useState<{ game?: Game }>()

  useEffect(() => {
    let left = false
    getGame(owner, url)
      .catch(() => undefined)
      .then((game) => {
        if (!left) setFound({ game })
      })
    return () => {
      left = true
    }
  }, [owner, url])

  const replay = useMemo(() => found?.game && replayGame(found.game), [found])

  if (!found) return null
  if (!found.game || !replay) {
    return <Unavailable url={url} title="This game isn’t saved here" text="Open the player’s games first, then pick it from the list." />
  }
  if (replay === 'variant') {
    return <Unavailable url={url} title="Not this variant yet" text="Rematch can only review normal chess and Chess960." />
  }
  if (replay === 'unreadable') {
    return <Unavailable url={url} title="These moves can’t be read" text="chess.com sent this game without a complete list of moves." />
  }
  return <Bout game={found.game} replay={replay} startPly={ply} />
}

function Unavailable({ url, title, text }: { url: string; title: string; text: string }) {
  return (
    <main className="unavailable">
      <h1>{title}</h1>
      <p>{text}</p>
      <p>
        <a href="#/">All games</a> <a href={url}>View it on chess.com</a>
      </p>
    </main>
  )
}

type Step = 'start' | 'back' | 'forward' | 'end' | { to: Path } | { move: Position }

function Bout({ game, replay, startPly = 0 }: { game: Game; replay: Replay; startPly?: number }) {
  const { positions, names, chess960 } = replay
  const [path, go] = useReducer((path: Path, step: Step): Path => {
    if (step === 'start') return START
    if (step === 'back') return back(path)
    if (step === 'forward') return forward(positions, path)
    if (step === 'end') return toEnd(positions, path)
    return 'to' in step ? step.to : play(positions, path, step.move)
  }, { ply: Math.min(startPly, positions.length - 1) })
  const [bottom, setBottom] = useState<Color>(game.color)
  const [on, setOn] = useState(true)
  const [tab, setTab] = useState<'moves' | 'report'>('moves')

  const position = positionAt(positions, path)
  const { arrows } = useSettings()
  const review = useReview(game.url, replay)
  const reviewed = path.own ? undefined : review.evaluations[path.ply]
  const judgement = path.own ? undefined : review.judged.moves[path.ply]
  // The full review comes first; then Stockfish looks deeper at the move on the board.
  const { analysis: live, failed } = useAnalysis(position, chess960, on && (review.progress === 1 || review.failed || Boolean(path.own)))
  const saved = on && reviewed?.line.length ? { depth: 0, lines: [{ score: reviewed.score, moves: reviewed.line }] } : undefined
  const analysis = live && (live.depth >= 12 || !saved) ? live : (saved ?? live)
  const best = analysis?.lines[0]
  const arrow = best && describeLine(position.fen, best.moves, 1)
  const score = endEvaluation(position)?.score ?? best?.score ?? reviewed?.score

  // Hold the last known balance while the next position is being worked out.
  const balance = useRef(50)
  if (score) balance.current = winChance(score)
  const mine = game.color === 'white' ? balance.current : 100 - balance.current

  useEffect(() => {
    const keys: Record<string, Step> = { ArrowLeft: 'back', ArrowRight: 'forward', ArrowUp: 'start', ArrowDown: 'end' }
    const press = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.target instanceof HTMLInputElement) return
      const step = keys[event.key]
      if (step) go(step)
      else if (event.key === 'f') setBottom(opposite)
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [])

  // A sound for each new move, but not when jumping around or going back.
  const heard = useRef(position)
  useEffect(() => {
    const before = heard.current
    heard.current = position
    if (position.move && tryMove(before, position.move.uci)?.fen === position.fen) playMove(position.move.san)
  }, [position])

  const plate = (color: Color) => {
    const clock = position.clocks[color]
    return (
      <div className={`plate ${color === game.color ? 'mine' : 'theirs'}`}>
        <span className="name">{names[color]}</span>
        <span className="rating">{color === game.color ? game.rating : game.opponentRating}</span>
        {clock !== undefined && (
          <span className={position.turn === color ? 'clock running' : 'clock'} aria-label={`${names[color]}’s clock`}>
            {clockText(clock)}
          </span>
        )}
      </div>
    )
  }

  const total = position.ending ? endText(position) : score ? scoreText(score) : '…'
  let verdict = 'Stockfish is thinking'
  if (position.ending === 'checkmate') verdict = `Checkmate, ${names[opposite(position.turn)]} wins`
  else if (position.ending) verdict = `Draw by ${position.ending}`
  else if (failed) verdict = 'Stockfish couldn’t start. Reload the page to try again.'
  else if (score) verdict = verdictText(score, names)
  else if (!on) verdict = 'Stockfish is off'

  return (
    <main className="review">
      <section className="arena">
        <div className={`tide ${bottom === game.color ? '' : 'from-top'}`} style={{ '--mine': mine } as CSSProperties} aria-hidden="true" />
        <div className="ring">
          <div className="tally" aria-hidden="true">
            {total}
          </div>
          {plate(opposite(bottom))}
          <Board
            position={position}
            chess960={chess960}
            orientation={bottom}
            arrow={arrows && arrow?.from && arrow.to ? { from: arrow.from, to: arrow.to } : undefined}
            mark={judgement?.mark}
            onMove={(uci) => {
              const move = tryMove(position, uci)
              if (move) go({ move })
            }}
          />
          {plate(bottom)}
        </div>
      </section>

      <section className="corner">
        <nav>
          <a href="#/">All games</a>
          <a href={game.url} target="_blank" rel="noreferrer">
            View on chess.com
          </a>
          <SettingsButton />
        </nav>

        <div className="verdict">
          <strong>{total}</strong>
          <div>
            <p>{verdict}</p>
            {judgement && position.move && (
              <p className="note">
                <MarkSign mark={judgement.mark} /> {markText(position.move.san, judgement.mark, judgement.best)}
              </p>
            )}
          </div>
        </div>

        <Scorecard
          game={game}
          positions={positions}
          names={names}
          judged={review.judged}
          evaluations={review.evaluations}
          progress={review.progress}
          failed={review.failed}
          ply={path.ply}
          onPly={(ply) => go({ to: { ply } })}
        />

        {!position.ending && !failed && (
          <div className="lines">
            <div className="lines-head">
              <span>{analysis?.depth ? `Stockfish 19, depth ${analysis.depth}` : 'Stockfish 19'}</span>
              <button type="button" onClick={() => setOn(!on)}>
                {on ? 'Turn off' : 'Turn on'}
              </button>
            </div>
            <ol>
              {analysis?.lines.map((line) => (
                <li key={line.moves[0]}>
                  <b>{scoreText(line.score)}</b> <span>{describeLine(position.fen, line.moves, 10).text}</span>
                </li>
              ))}
            </ol>
          </div>
        )}

        <div className="tabs" role="tablist">
          {(['moves', 'report'] as const).map((id) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
              {id === 'moves' ? 'Moves' : 'Report'}
            </button>
          ))}
        </div>
        {tab === 'moves' ? (
          <Moves positions={positions} path={path} go={go} judged={review.judged} />
        ) : (
          <div className="moves">
            <Report positions={positions} names={names} judged={review.judged} ply={path.ply} onPly={(ply) => go({ to: { ply } })} mine={game.color} />
            <p className="result">
              <b>{resultText(game, names)}</b>
              <br />
              {paceText(game)}, {dateText(game.endedAt)}
            </p>
          </div>
        )}

        <div className="controls">
          <button type="button" onClick={() => go('start')} aria-label="First move">
            <Arrow d="M6 5v14M19 5l-9 7 9 7z" />
          </button>
          <button type="button" onClick={() => go('back')} aria-label="Previous move">
            <Arrow d="M17 5l-10 7 10 7z" />
          </button>
          <button type="button" onClick={() => go('forward')} aria-label="Next move">
            <Arrow d="M7 5l10 7-10 7z" />
          </button>
          <button type="button" onClick={() => go('end')} aria-label="Last move">
            <Arrow d="M18 5v14M5 5l9 7-9 7z" />
          </button>
          <button type="button" onClick={() => setBottom(opposite)}>
            Flip
          </button>
        </div>
      </section>
    </main>
  )
}

function Moves({ positions, path, go, judged }: { positions: Position[]; path: Path; go: (step: Step) => void; judged: Judged }) {
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Moves only this list, never the page.
    const box = list.current
    const current = box?.querySelector<HTMLElement>('[aria-current]')
    if (box) box.scrollTop = current ? current.offsetTop - box.clientHeight / 2 : 0
  }, [path])

  const button = (position: Position, target: Path, current: boolean, mark?: Mark) => (
    <button key={target.own ? `own${target.own.index}` : target.ply} type="button" aria-current={current || undefined} onClick={() => go({ to: target })}>
      {position.move?.san}
      {mark && <MarkSign mark={mark} />}
    </button>
  )

  return (
    <div className="moves" ref={list}>
      <ol>
        {pairs(positions).map(({ number, plies }) => (
          <li key={number}>
            <span>{number}</span>
            {plies[0] === undefined && <i>…</i>}
            {plies.map((ply) => ply !== undefined && button(positions[ply]!, { ply }, !path.own && path.ply === ply, judged.moves[ply]?.mark))}
          </li>
        ))}
      </ol>
      {path.own && (
        <div className="own">
          <p>{path.ply ? `Your own line after ${moveLabel(positions[path.ply]!)}` : 'Your own line from the start'}</p>
          {path.own.positions.map((position, index) => button(position, { ...path, own: { ...path.own!, index } }, path.own!.index === index))}
          <button type="button" className="return" onClick={() => go({ to: { ply: path.ply } })}>
            Back to the game
          </button>
        </div>
      )}
    </div>
  )
}

const Arrow = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
)

const opposite = (color: Color): Color => (color === 'white' ? 'black' : 'white')

const moveLabel = ({ move }: Position) => (move ? `${move.number}${move.color === 'white' ? '.' : '…'} ${move.san}` : '')

const endText = ({ ending, turn }: Position) => (ending !== 'checkmate' ? '½–½' : turn === 'white' ? '0–1' : '1–0')

/** Puts White's and Black's moves side by side. */
function pairs(positions: Position[]) {
  const rows: { number: number; plies: [number | undefined, number?] }[] = []
  positions.forEach(({ move }, ply) => {
    if (!move) return
    if (move.color === 'white') rows.push({ number: move.number, plies: [ply] })
    else if (rows.at(-1)?.number === move.number) rows.at(-1)!.plies[1] = ply
    else rows.push({ number: move.number, plies: [undefined, ply] })
  })
  return rows
}
