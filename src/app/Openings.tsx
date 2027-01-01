import { useMemo } from 'react'
import { ENOUGH, groupGames, type Group } from '../coach/record'
import type { Color } from '../review/replay'
import { openingOf } from '../openings/names'
import { troubles } from '../openings/tree'
import { ScoreBar, ScoreKey } from './Bars'
import { MarkSign } from './marks'
import { ReviewBatch } from './ReviewBatch'
import { gameLink, openingLink } from './route'
import type { Study } from './useStudy'

export function Openings({ study }: { study: Study }) {
  const groups = useMemo(() => groupGames(study.games).filter(({ topic, games }) => topic === 'opening' && games >= 3), [study.games])
  // The opening that costs the most points against what the ratings predict.
  const weakest = [...groups].filter(({ games }) => games >= ENOUGH / 2).sort((a, b) => (a.score - a.expected) * a.games - (b.score - b.expected) * b.games)[0]
  const weak = weakest?.opening && weakest.score < weakest.expected ? weakest : undefined

  return (
    <main className="study">
      <section className="lead">
        {weak ? (
          <>
            <p>The opening to work on</p>
            <h1>{weak.opening!.family}</h1>
            <p>
              You score {Math.round(weak.score)}% with it as {weak.opening!.color === 'white' ? 'White' : 'Black'} in {weak.games} games. The ratings predict {Math.round(weak.expected)}%.
            </p>
            <a className="button" href={openingLink(weak.opening!.color, weak.opening!.family)}>
              Open it
            </a>
          </>
        ) : (
          <>
            <h1>Your openings</h1>
            <p>{groups.length ? 'Pick one to see where it goes wrong, and play through it.' : 'Openings appear here once you’ve played one three times.'}</p>
          </>
        )}
      </section>
      <div className="sheet">
        {groups.length > 0 && <ScoreKey />}
        {(['white', 'black'] as const).map((color) => (
          <OpeningTable key={color} color={color} groups={groups.filter(({ opening }) => opening?.color === color)} />
        ))}
      </div>
    </main>
  )
}

function OpeningTable({ color, groups }: { color: Color; groups: Group[] }) {
  if (groups.length === 0) return null
  return (
    <section>
      <h2>As {color === 'white' ? 'White' : 'Black'}</h2>
      <table className="results">
        <thead>
          <tr>
            <th scope="col">Opening</th>
            <th scope="col">
              <span className="hidden">Chart</span>
            </th>
            <th scope="col">Score</th>
            <th scope="col">Games</th>
          </tr>
        </thead>
        <tbody>
          {[...groups]
            .sort((a, b) => b.games - a.games)
            .map((group) => (
              <tr key={group.label}>
                <th scope="row">
                  <a href={openingLink(color, group.opening!.family)}>{group.opening!.family}</a>
                </th>
                <td>
                  <ScoreBar {...group} />
                </td>
                <td>{Math.round(group.score)}%</td>
                <td>{group.games.toLocaleString()}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </section>
  )
}

export const gamesIn = (study: Study, color: Color, family: string) => study.games.filter((game) => game.color === color && openingOf(game)?.family === family)

export function Opening({ study, color, family }: { study: Study; color: Color; family: string }) {
  const games = useMemo(() => gamesIn(study, color, family), [study.games, color, family])
  const total = useMemo(() => groupGames(games).find(({ topic }) => topic === 'color'), [games])
  const variations = useMemo(() => {
    const names = new Map<string, typeof games>()
    for (const game of games) {
      const full = openingOf(game)!.full
      const same = names.get(full)
      if (same) same.push(game)
      else names.set(full, [game])
    }
    return [...names]
      .map(([full, same]) => ({ name: full === family ? 'Main line' : full.replace(family, '').trim(), ...groupGames(same).find(({ topic }) => topic === 'color')! }))
      .filter(({ games }) => games > 0)
      .sort((a, b) => b.games - a.games)
      .slice(0, 12)
  }, [games, family])
  const spots = useMemo(() => {
    const urls = new Set(games.map(({ url }) => url))
    return troubles(study.slips.filter(({ game }) => urls.has(game.url)), color).slice(0, 10)
  }, [study.slips, games, color])

  if (!total) {
    return (
      <main className="study">
        <section className="lead">
          <h1>{family}</h1>
          <p>You have no games with this opening as {color === 'white' ? 'White' : 'Black'}.</p>
          <a className="button" href="#/openings">
            All openings
          </a>
        </section>
      </main>
    )
  }

  return (
    <main className="study">
      <section className="lead">
        <p>
          <a href="#/openings">All openings</a>
        </p>
        <h1>{family}</h1>
        <p>
          As {color === 'white' ? 'White' : 'Black'} you score {Math.round(total.score)}% in {total.games} {total.games === 1 ? 'game' : 'games'}. The ratings predict {Math.round(total.expected)}%.
        </p>
        <a className="button" href={`${openingLink(color, family)}/lesson`}>
          Start a lesson
        </a>
        <ReviewBatch study={study} games={games} what="games in this opening" />
      </section>
      <div className="sheet">
        <section>
          <h2>Where it goes wrong</h2>
          {spots.length === 0 ? (
            <p className="none">No opening mistakes found in the games Stockfish has read so far.</p>
          ) : (
            <ul className="spots">
              {spots.map(({ slip, count }) => (
                <li key={slip.key + slip.san}>
                  <a href={gameLink(slip.game, slip.ply)}>
                    <MarkSign mark={slip.mark} />
                    <b>
                      {Math.ceil(slip.ply / 2)}
                      {color === 'white' ? '.' : '…'} {slip.san}
                    </b>
                    <span>
                      Best was {slip.best}. {count > 1 ? `Played ${count} times.` : `Against ${slip.game.opponent}.`}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section>
          <h2>Variations you meet</h2>
          <ScoreKey />
          <table className="results">
            <tbody>
              {variations.map((group) => (
                <tr key={group.name}>
                  <th scope="row">{group.name}</th>
                  <td>
                    <ScoreBar {...group} />
                  </td>
                  <td>{Math.round(group.score)}%</td>
                  <td>{group.games}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </main>
  )
}
