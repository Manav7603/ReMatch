import { useMemo } from 'react'
import { byKind, type Studied } from '../coach/mistakes'
import { ENOUGH, groupGames, lossEndings, standOuts, type Group } from '../coach/record'
import type { Bucket, Kind } from '../review/findings'
import { ScoreBar, ScoreKey } from './Bars'
import { dateText, endingWord } from './format'
import { ReviewBatch } from './ReviewBatch'
import { openingLink } from './route'
import type { Study } from './useStudy'

export const KINDS: Record<Kind, { name: string; tip: string }> = {
  'left-piece': { name: 'Leaving pieces to be taken', tip: 'Before you let go of a piece, look at every capture your opponent has.' },
  tactic: { name: 'Walking into tactics', tip: 'After you pick a move, look for your opponent’s checks and double attacks.' },
  'missed-win': { name: 'Missing free material', tip: 'Look at each of your own checks and captures before anything else.' },
  'missed-mate': { name: 'Missing checkmates', tip: 'When their king is open, look at every check until it ends.' },
  'allowed-mate': { name: 'Getting checkmated', tip: 'Count the attackers near your king before you play elsewhere.' },
  trade: { name: 'Making the wrong trade', tip: 'Before you take, ask who is better off once all the trades are over.' },
  opening: { name: 'Going wrong in the opening', tip: 'Bring out a new piece, fight for the centre and castle before you attack.' },
  middlegame: { name: 'Losing the thread', tip: 'With nothing to win or save, find your worst piece and give it a better square.' },
  endgame: { name: 'Slipping in the endgame', tip: 'Bring your king into play, and put rooks behind passed pawns.' },
}

const PARTS: Record<Bucket, string> = { opening: 'Opening', middlegame: 'Middlegame', endgame: 'Endgame', hurried: 'Short of time' }

/** Fewer reviewed games than this are too few to coach from. */
const FEW = 5

export function Coach({ study }: { study: Study }) {
  const { games, reviewed, slips, parts } = study
  const groups = useMemo(() => groupGames(games), [games])
  const kinds = useMemo(() => byKind(slips), [slips])
  const outs = standOuts(groups)
  const [worst] = kinds
  const ready = reviewed.length >= FEW && worst

  return (
    <main className="study">
      <section className="lead">
        {ready ? (
          <>
            <p>What costs you the most</p>
            <h1>{KINDS[worst.kind].name}</h1>
            <p>
              {worst.count} {worst.count === 1 ? 'time' : 'times'} in {reviewed.length} reviewed games. {KINDS[worst.kind].tip}
            </p>
            <a className="button" href={`#/practice/${worst.kind}`}>
              Practise these
            </a>
          </>
        ) : (
          <>
            <h1>Let Stockfish read your games</h1>
            <p>With {FEW} or more reviewed games, the coach can tell you which mistakes keep coming back.</p>
          </>
        )}
        <ReviewBatch study={study} games={games} />
      </section>

      <div className="sheet">
        <section>
          <h2>Where you beat your rating, and where you don’t</h2>
          {outs.length === 0 ? (
            <p className="none">Nothing stands out yet: your results are what the ratings predict, or there are too few games to tell.</p>
          ) : (
            <ul className="patterns">
              {outs.slice(0, 8).map((group) => (
                <Pattern key={group.label} group={group} />
              ))}
            </ul>
          )}
        </section>

        {ready && (
          <>
            <section>
              <h2>Your mistakes by type</h2>
              <ul className="kinds">
                {kinds.map(({ kind, count, cost }) => (
                  <li key={kind}>
                    <a href={`#/practice/${kind}`}>{KINDS[kind].name}</a>
                    <span className="plain-bar" aria-hidden="true">
                      <span style={{ width: `${(cost / worst.cost) * 100}%` }} />
                    </span>
                    <span>{count}</span>
                  </li>
                ))}
              </ul>
              <p className="key">The bars show how much each type cost you in winning chances; the numbers count the mistakes.</p>
            </section>
            <Parts parts={parts} />
            <Accuracy reviewed={reviewed} />
          </>
        )}

        <section className="long">
          <h2>All your results</h2>
          <ScoreKey />
          <Table title="Colour" groups={groups.filter(({ topic }) => topic === 'color')} />
          <Table title="Speed" groups={groups.filter(({ topic }) => topic === 'pace')} />
          <Table title="Time of day" groups={groups.filter(({ topic }) => topic === 'time')} />
          <Table title="Day" groups={groups.filter(({ topic }) => topic === 'weekday')} />
          <Table title="Mood" groups={groups.filter(({ topic }) => topic === 'mood')} />
        </section>

        <Endings games={games} />
      </div>
    </main>
  )
}

function Pattern({ group }: { group: Group }) {
  const { score, expected, label, games, topic, opening } = group
  const good = score > expected
  return (
    <li className={good ? 'good' : 'bad'}>
      <strong>
        {good ? '+' : '−'}
        {Math.abs(Math.round(score - expected))}
      </strong>
      <div>
        <p>
          You score {Math.round(score)}% {label}. The ratings predict {Math.round(expected)}%.
        </p>
        <p className="soft">
          {games.toLocaleString()} games.
          {!good && topic === 'mood' && ' Take a short break before you play again.'}{' '}
          {opening && <a href={openingLink(opening.color, opening.family)}>{good ? 'See the opening' : 'Work on it'}</a>}
        </p>
      </div>
    </li>
  )
}

/** Labels fit after "You score 45%"; on their own they start with a capital. */
const title = (label: string) => label.replace(/^(as|in the|in|on|at|right) /, (word) => (word === 'right ' ? 'Right ' : '')).replace(/^./, (letter) => letter.toUpperCase())

function Table({ title: name, groups }: { title: string; groups: Group[] }) {
  const shown = groups.filter(({ games }) => games >= ENOUGH / 4).sort((a, b) => b.games - a.games)
  if (shown.length === 0) return null
  return (
    <table className="results">
      <thead>
        <tr>
          <th scope="col">{name}</th>
          <th scope="col">
            <span className="hidden">Chart</span>
          </th>
          <th scope="col">Score</th>
          <th scope="col">Games</th>
        </tr>
      </thead>
      <tbody>
        {shown.map((group) => (
          <tr key={group.label}>
            <th scope="row">{title(group.label)}</th>
            <td>
              <ScoreBar {...group} />
            </td>
            <td>{Math.round(group.score)}%</td>
            <td>{group.games.toLocaleString()}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Parts({ parts }: { parts: Studied['parts'] }) {
  const shown = parts.filter(({ moves }) => moves >= 20)
  const most = Math.max(...shown.flatMap(({ mine, theirs }) => [mine, theirs]), 1)
  return (
    <section>
      <h2>Winning chances you give away per move</h2>
      <p className="key">
        <span className="key-bar" /> You <span className="key-bar theirs" /> Your opponents, in the same games
      </p>
      <ul className="parts">
        {shown.map(({ bucket, mine, theirs }) => (
          <li key={bucket}>
            <b>{PARTS[bucket]}</b>
            {[mine, theirs].map((value, index) => (
              <span key={index} className={`pair ${index ? 'theirs' : ''}`}>
                <span style={{ width: `${(value / most) * 100}%` }} />
                {value.toFixed(1)}%
              </span>
            ))}
          </li>
        ))}
      </ul>
    </section>
  )
}

function Accuracy({ reviewed }: { reviewed: Studied['games'] }) {
  const recent = reviewed.slice(-50)
  const average = recent.reduce((sum, { accuracy }) => sum + accuracy, 0) / recent.length
  // The scale starts below the worst game, so differences are easy to see.
  const floor = Math.max(0, Math.floor((Math.min(...recent.map(({ accuracy }) => accuracy)) - 5) / 10) * 10)
  const y = (value: number) => 100 - ((value - floor) / (100 - floor)) * 100
  const x = (index: number) => (recent.length > 1 ? (index / (recent.length - 1)) * 100 : 50)
  return (
    <section>
      <h2>Accuracy, game by game</h2>
      <p className="key">
        Average {average.toFixed(1)} over the last {recent.length} reviewed games, oldest on the left. Pick a point to open the game.
      </p>
      <div className="accuracy-chart">
        <span>100</span>
        <span>{floor}</span>
        <div>
          <i style={{ top: `${y(average)}%` }} />
          {recent.map(({ game, accuracy }, index) => (
            <a
              key={game.url}
              href={`#/${game.owner}/${game.url.split('/game/')[1]}`}
              style={{ left: `${x(index)}%`, top: `${y(accuracy)}%` }}
              title={`${accuracy.toFixed(1)} against ${game.opponent}, ${dateText(game.endedAt)}`}
              aria-label={`${accuracy.toFixed(1)} against ${game.opponent}`}
            />
          ))}
        </div>
      </div>
    </section>
  )
}

function Endings({ games }: { games: Study['games'] }) {
  const endings = lossEndings(games)
  const total = endings.reduce((sum, { count }) => sum + count, 0)
  if (total === 0) return null
  return (
    <section>
      <h2>How you lose</h2>
      <ul className="kinds">
        {endings.map(({ ending, count }) => (
          <li key={ending}>
            <span>{endingWord(ending)}</span>
            <span className="plain-bar" aria-hidden="true">
              <span style={{ width: `${(count / total) * 100}%` }} />
            </span>
            <span>{Math.round((count / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
