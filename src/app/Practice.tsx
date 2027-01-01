import { useEffect, useMemo, useState } from 'react'
import { answered, dueCards, MASTERED, type Card } from '../practice/exercises'
import { GOAL, POINTS } from '../practice/progress'
import type { Kind } from '../review/findings'
import { markFor, type Mark } from '../review/judge'
import { legalUcis, replayGame, tryMove, type Position, type Replay } from '../review/replay'
import { KINDS } from './Coach'
import { dateText } from './format'
import { MarkSign, markText } from './marks'
import { gameLink } from './route'
import { ReviewBatch } from './ReviewBatch'
import { play, playMove } from './sound'
import { Stage } from './Stage'
import { useReferee } from './useReferee'
import type { Study } from './useStudy'

export function Practice({ study, kind }: { study: Study; kind?: Kind }) {
  const { cards, games } = study
  // Fixed when the session starts, so that answers do not reshuffle it.
  const [queue, setQueue] = useState<Card[]>([])
  const [at, setAt] = useState(0)
  const card = queue[at]
  const waiting = useMemo(() => dueCards(cards.filter(({ slip }) => !kind || slip.kind === kind), Date.now()), [cards, kind])

  useEffect(() => {
    // Take new exercises whenever the session has none left.
    if (!card && waiting.length) {
      setQueue(waiting)
      setAt(0)
    }
  }, [card, waiting])

  const mastered = cards.filter(({ state }) => (state?.box ?? 0) >= MASTERED).length

  if (!card) {
    return (
      <main className="study">
        <section className="lead">
          <h1>{cards.length ? 'All caught up' : 'Nothing to practise yet'}</h1>
          <p>
            {cards.length
              ? 'Every mistake here is waiting for its next turn. They come back after 1, 3, 7, 16 and 35 days, or tomorrow if you miss one.'
              : 'Exercises come from your own reviewed games. Let Stockfish read some, and your mistakes will appear here.'}
          </p>
          {kind && waiting.length === 0 && dueCards(cards, Date.now()).length > 0 && (
            <a className="button" href="#/practice">
              Practise other mistakes
            </a>
          )}
          <ReviewBatch study={study} games={games} />
        </section>
      </main>
    )
  }
  return <Exercise key={`${card.slip.game.url}#${card.slip.ply}`} card={card} study={study} left={queue.length - at} mastered={mastered} kind={kind} onNext={() => setAt(at + 1)} />
}

type Stand = 'try' | 'checking' | 'wrong' | 'solved' | 'shown' | 'broken'

interface ExerciseProps {
  card: Card
  study: Study
  left: number
  mastered: number
  kind?: Kind
  onNext: () => void
}

function Exercise({ card, study, left, mastered, kind, onNext }: ExerciseProps) {
  const { slip } = card
  const { game } = slip
  const replay = useMemo(() => replayGame(game) as Replay, [game])
  const start = replay.positions[slip.ply - 1]!
  const referee = useReferee(replay.chess960)
  const [stand, setStand] = useState<Stand>('try')
  const [tried, setTried] = useState<{ position: Position; mark: Mark; loss: number }>()
  const [clean, setClean] = useState(true)
  const { progress } = study

  const finish = (right: boolean, points: number) => {
    void study.earn(points, answered(card, right, Date.now())).catch(console.error)
  }

  const answer = async (uci: string) => {
    const position = tryMove(start, uci)
    if (!position) return
    const san = position.move!.san
    playMove(san)
    setTried({ position, mark: 'good', loss: 0 })
    setStand('checking')
    try {
      const loss = san === slip.best ? 0 : await referee.loss(start, position)
      const mark = san === slip.best ? 'best' : markFor(loss)
      setTried({ position, mark, loss })
      if (loss < 5) {
        play('right')
        setStand('solved')
        finish(clean, clean ? POINTS.first : POINTS.later)
      } else {
        play('wrong')
        setStand('wrong')
        setClean(false)
      }
    } catch (error) {
      console.error(error)
      setStand('broken')
    }
  }

  const show = () => {
    setStand('shown')
    setTried(undefined)
    finish(false, 0)
  }
  const done = stand === 'solved' || stand === 'shown'
  const best = useMemo(() => findSan(start, slip.best, replay), [start, slip.best, replay])
  const position = tried?.position ?? (stand === 'shown' && best ? best : start)

  return (
    <Stage
      position={position}
      chess960={replay.chess960}
      color={game.color}
      opponent={game.opponent}
      you={study.name}
      balance={stand === 'wrong' ? slip.chance - (tried?.loss ?? 0) : slip.chance}
      mark={tried && stand !== 'checking' ? tried.mark : stand === 'shown' ? 'best' : undefined}
      onMove={stand === 'try' ? (uci) => void answer(uci) : undefined}
    >
      <nav>
        <a href="#/coach">Coach</a>
        <a href={gameLink(game, slip.ply)}>See the game</a>
      </nav>
      <Standing progress={progress} />

      <div className="task" aria-live="polite">
        {stand === 'try' && (
          <>
            <h1>Find a better move</h1>
            <p>
              On {dateText(game.endedAt)} you played <b>{slip.san}</b> here, {slip.mark === 'blunder' ? 'a blunder' : 'a mistake'}. You are{' '}
              {game.color === 'white' ? 'White' : 'Black'}.
            </p>
          </>
        )}
        {stand === 'checking' && <h1>Checking {tried?.position.move?.san}</h1>}
        {stand === 'broken' && <p>Stockfish couldn’t start. Reload the page to try again.</p>}
        {stand === 'wrong' && tried && (
          <>
            <h1>Not this time</h1>
            <p>
              <MarkSign mark={tried.mark} /> {markText(tried.position.move!.san, tried.mark)} It gives away {Math.round(tried.loss)}% of your winning chances.
              {tried.position.move!.san === slip.san && ' It is also what you played in the game.'}
            </p>
          </>
        )}
        {done && (
          <>
            <h1>{stand === 'shown' ? `The move was ${slip.best}` : clean ? 'Solved first time' : 'You got there'}</h1>
            <p>
              {stand === 'solved' && tried && tried.mark !== 'best' && `${tried.position.move!.san} works too. Stockfish’s favourite was ${slip.best}. `}
              {KINDS[slip.kind].tip}
            </p>
            <p className="soft">
              {stand === 'solved' ? `+${clean ? POINTS.first : POINTS.later} points. ` : ''}
              {clean && stand === 'solved' ? 'It comes back later, to make sure it sticks.' : 'You’ll see it again tomorrow.'}
            </p>
          </>
        )}
        <div className="task-actions">
          {stand === 'wrong' && (
            <button
              type="button"
              autoFocus
              className="main"
              onClick={() => {
                setTried(undefined)
                setStand('try')
              }}
            >
              Try again
            </button>
          )}
          {(stand === 'try' || stand === 'wrong') && (
            <button type="button" onClick={show}>
              Show the move
            </button>
          )}
          {done && (
            <button type="button" autoFocus className="main" onClick={onNext}>
              Next
            </button>
          )}
        </div>
      </div>

      <p className="foot">
        {kind ? `${KINDS[kind].name}: ` : ''}
        {left.toLocaleString()} to go. {mastered.toLocaleString()} mastered.
      </p>
    </Stage>
  )
}

/** The position after a move given in chess notation. */
function findSan(from: Position, san: string, { chess960 }: Replay): Position | undefined {
  for (const move of legalUcis(from, chess960)) {
    const position = tryMove(from, move)
    if (position?.move?.san === san) return position
  }
  return undefined
}

/** Level, today's points and the streak. */
export function Standing({ progress }: { progress: Study['progress'] }) {
  const { level, title, into, size, today, streak } = progress
  return (
    <div className="progress-panel">
      <div>
        <strong>{level}</strong>
        <span>{title}</span>
        <progress max={size} value={into} aria-label={`Points towards level ${level + 1}`} />
      </div>
      <div>
        <strong>
          {today}
          <small>/{GOAL}</small>
        </strong>
        <span>points today</span>
        <progress max={GOAL} value={Math.min(today, GOAL)} aria-label="Points towards today’s goal" />
      </div>
      <div>
        <strong>{streak}</strong>
        <span>{streak === 1 ? 'day in a row' : 'days in a row'}</span>
      </div>
    </div>
  )
}
