import { useEffect, useMemo, useRef, useState } from 'react'
import { openingStart, branchesAt, buildTree, LESSON_PLIES, pickReply, type Branch } from '../openings/tree'
import { POINTS } from '../practice/progress'
import { markFor, type Mark } from '../review/judge'
import { startPosition, tryMove, type Color, type Position } from '../review/replay'
import { winChance } from '../engine/score'
import { MarkSign, markText } from './marks'
import { gamesIn } from './Openings'
import { Standing } from './Practice'
import { openingLink } from './route'
import { play, playMove } from './sound'
import { Stage } from './Stage'
import { useReferee } from './useReferee'
import type { Study } from './useStudy'

/** What the lesson wants on this turn, and why. */
interface Task {
  target: Position
  /** The player's usual move here, if they have been here before. */
  usual?: Branch
  usualLoss: number
  times: number
}

interface Said {
  title: string
  text: string
  mark?: Mark
}

/** Plays through an opening: your best moves against the replies you really meet. */
export function Lesson({ study, color, family }: { study: Study; color: Color; family: string }) {
  const [round, setRound] = useState(0)
  // Read once: earning points must not restart the lesson.
  const [games] = useState(() => gamesIn(study, color, family))
  const tree = useMemo(() => buildTree(games), [games])
  if (games.length === 0) {
    return (
      <main className="study">
        <section className="lead">
          <h1>{family}</h1>
          <p>You have no games with this opening yet.</p>
          <a className="button" href="#/openings">
            All openings
          </a>
        </section>
      </main>
    )
  }
  return <Round key={round} study={study} color={color} family={family} tree={tree} onAgain={() => setRound(round + 1)} />
}

interface RoundProps {
  study: Study
  color: Color
  family: string
  tree: ReturnType<typeof buildTree>
  onAgain: () => void
}

function Round({ study, color, family, tree, onAgain }: RoundProps) {
  const referee = useReferee(false)
  const [played, setPlayed] = useState<Position[]>(() => openingStart(tree, startPosition()))
  const [task, setTask] = useState<Task>()
  const [attempt, setAttempt] = useState<Position>()
  const [said, setSaid] = useState<Said>()
  const [hint, setHint] = useState(false)
  const [clean, setClean] = useState(true)
  const [score, setScore] = useState({ right: 0, asked: 0 })
  const [balance, setBalance] = useState(50)
  const [broken, setBroken] = useState(false)

  const position = played.at(-1)!
  const over = Boolean(position.ending) || played.length > LESSON_PLIES
  const myTurn = position.turn === color

  // Whenever the position changes: work out the task, or answer for the opponent.
  useEffect(() => {
    if (over) return
    let left = false
    const act = async () => {
      const evaluation = await referee.evaluate(position)
      if (left) return
      const white = winChance(evaluation.score)
      setBalance(color === 'white' ? white : 100 - white)
      const branches = branchesAt(tree, position)
      const best = tryMove(position, evaluation.line[0]!)!
      if (!myTurn) {
        const reply = pickReply(branches)?.position ?? best
        await new Promise((resolve) => setTimeout(resolve, 500))
        if (left) return
        playMove(reply.move!.san)
        setPlayed((played) => [...played, reply])
        return
      }
      const [usual] = branches
      const usualLoss = usual ? await referee.loss(position, usual.position) : 0
      if (left) return
      setTask({
        target: usual && usualLoss < 5 ? usual.position : best,
        usual,
        usualLoss,
        times: branches.reduce((sum, { count }) => sum + count, 0),
      })
    }
    act().catch((error: unknown) => {
      if (left) return
      console.error(error)
      setBroken(true)
    })
    return () => {
      left = true
    }
  }, [position, over, myTurn, tree, color, referee])

  const paid = useRef(false)
  useEffect(() => {
    if (!over || paid.current) return
    paid.current = true
    void study.earn(POINTS.lesson).catch(console.error)
  }, [over, study])

  const accept = (move: Position, mark: Mark) => {
    const { usual, usualLoss } = task!
    const wrongHabit = usual && usualLoss >= 5
    setSaid({
      title: `${move.move!.san}`,
      text: wrongHabit ? `Better than your usual ${usual.san}, which gives away ${Math.round(usualLoss)}% of your winning chances.` : 'That’s the way.',
      mark,
    })
    setScore({ right: score.right + (clean ? 1 : 0), asked: score.asked + 1 })
    setPlayed([...played, move])
    setTask(undefined)
    setAttempt(undefined)
    setHint(false)
    setClean(true)
  }

  const answer = async (uci: string) => {
    const move = tryMove(position, uci)
    if (!move || !task) return
    const san = move.move!.san
    playMove(san)
    if (move.fen === task.target.fen) return accept(move, 'best')
    setAttempt(move)
    try {
      const loss = await referee.loss(position, move)
      const known = branchesAt(tree, position)
      if (loss < 5 && (known.length === 0 || known.some((branch) => branch.uci === move.move!.uci))) return accept(move, markFor(loss))
      play('wrong')
      const mark = markFor(loss)
      if (loss < 5) setSaid({ title: `${san} is fine`, text: `But it leaves the line you know. Find the move this lesson follows.`, mark })
      else {
        setClean(false)
        setSaid({ title: 'Not that one', text: `${markText(san, mark)} It gives away ${Math.round(loss)}% of your winning chances.${task.usual?.san === san ? ' It’s also your usual move here.' : ''}`, mark })
      }
      // Leave the wrong move on the board for a moment, then take it back.
      await new Promise((resolve) => setTimeout(resolve, 900))
      setAttempt(undefined)
    } catch (error) {
      console.error(error)
      setBroken(true)
    }
  }

  const target = task?.target.move
  return (
    <Stage
      position={attempt ?? position}
      chess960={false}
      color={color}
      opponent={family}
      you={study.name}
      balance={balance}
      arrow={hint && target && !attempt ? { from: target.from, to: target.to } : undefined}
      mark={attempt ? said?.mark : undefined}
      onMove={task && !attempt && !over ? (uci) => void answer(uci) : undefined}
    >
      <nav>
        <a href={openingLink(color, family)}>Leave the lesson</a>
      </nav>
      <Standing progress={study.progress} />
      <div className="task" aria-live="polite">
        {broken ? (
          <p>Stockfish couldn’t start. Reload the page to try again.</p>
        ) : over ? (
          <>
            <h1>
              {score.right} of {score.asked} first time
            </h1>
            <p>Lesson done, +{POINTS.lesson} points. Play it again and your opponent may choose another reply.</p>
          </>
        ) : (
          <>
            <h1>{said?.title ?? 'Your opening, your move'}</h1>
            <p>
              {said?.mark && <MarkSign mark={said.mark} />} {said?.text ?? 'Play the moves you know. Your opponent answers the way yours usually do.'}
            </p>
            <p className="soft">
              {task ? (task.times ? `You’ve been here ${task.times} ${task.times === 1 ? 'time' : 'times'}. What do you play?` : 'New ground: you haven’t been here before. Find a good move.') : myTurn ? 'One moment…' : 'Your opponent is moving.'}
            </p>
          </>
        )}
        <div className="task-actions">
          {over && (
            <button type="button" autoFocus className="main" onClick={onAgain}>
              Play it again
            </button>
          )}
          {!over && !broken && (
            <button
              type="button"
              disabled={!task || hint}
              onClick={() => {
                setHint(true)
                setClean(false)
              }}
            >
              Show the move
            </button>
          )}
        </div>
      </div>
      <p className="line">{lineText(played)}</p>
    </Stage>
  )
}

const lineText = (played: Position[]) =>
  played.flatMap(({ move }) => (move ? [`${move.color === 'white' ? `${move.number}. ` : ''}${move.san}`] : [])).join(' ')
