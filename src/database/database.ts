/** Everything we save in the browser. The only file that talks to IndexedDB. */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Score } from '../engine/score'
import type { Findings } from '../review/findings'

/** "none" is for games that were aborted, so nobody won, lost or drew. */
export type Outcome = 'won' | 'lost' | 'drew' | 'none'

/** One finished game, seen from the side of the player it was imported for. */
export interface Game {
  /** Whose games these are: a lower-case chess.com username. */
  owner: string
  /** The game's address on chess.com, which is unique. */
  url: string
  /** Milliseconds since 1970. */
  endedAt: number
  color: 'white' | 'black'
  outcome: Outcome
  /** chess.com's word for how it ended: "checkmated", "resigned", "agreed"... */
  ending: string
  rating: number
  opponent: string
  opponentRating: number
  /** Seconds, such as "180+2", or "1/86400" for one day per move. */
  timeControl: string
  timeClass: string
  rated: boolean
  /** "chess", or a variant such as "chess960". */
  rules: string
  /** The moves, with clock times. Empty for a few variants. */
  pgn: string
}

/** Months look like "2026/11", so sorting them as text sorts them by date. */
export interface Player {
  username: string
  /** The username with the player's own capital letters. */
  displayName: string
  /** Every month chess.com has games for, oldest first. */
  months: string[]
  /** Months we have saved. "partial" months may still gain games. */
  saved: Record<string, 'partial' | 'complete'>
  lastOpenedAt: number
}

/** What Stockfish made of one position. */
export interface Evaluation {
  score: Score
  /** The best line from here, such as ["e2e4", "e7e5"]. Empty when the game is over. */
  line: string[]
}

/** A whole game as Stockfish sees it: one evaluation for every position. */
export interface Review {
  url: string
  /** Which engine and effort made this. Reviews by an older one are made again. */
  engine: string
  evaluations: Evaluation[]
  findings: Findings
}

/** The player's progress with one of their own mistakes. */
export interface Exercise {
  owner: string
  url: string
  ply: number
  /** Right answers in a row. */
  box: number
  /** When to practise it again. */
  due: number
  lastAt: number
  right: number
  wrong: number
}

/** Points earned on one day, such as "2026-12-30". */
export interface Day {
  owner: string
  day: string
  points: number
}

/** All that is saved, for a backup. */
export interface Everything {
  players: Player[]
  games: Game[]
  reviews: Review[]
  exercises: Exercise[]
  days: Day[]
}

interface Schema extends DBSchema {
  reviews: { key: string; value: Review }
  exercises: { key: [string, string, number]; value: Exercise }
  days: { key: [string, string]; value: Day }
  players: { key: string; value: Player; indexes: { lastOpenedAt: number } }
  games: { key: [string, string]; value: Game; indexes: { byDate: [string, number]; byOutcome: [string, Outcome] } }
}

let connection: Promise<IDBPDatabase<Schema>> | undefined

function database() {
  connection ??= openDB<Schema>('rematch', 4, {
    // Each "if" brings an older database up to date, keeping its games.
    upgrade(db, oldVersion, _newVersion, tx) {
      if (oldVersion < 1) {
        db.createObjectStore('players', { keyPath: 'username' }).createIndex('lastOpenedAt', 'lastOpenedAt')
        db.createObjectStore('games', { keyPath: ['owner', 'url'] }).createIndex('byDate', ['owner', 'endedAt'])
      }
      if (oldVersion < 2) tx.objectStore('games').createIndex('byOutcome', ['owner', 'outcome'])
      if (oldVersion < 3) db.createObjectStore('reviews', { keyPath: 'url' })
      if (oldVersion < 4) {
        db.createObjectStore('exercises', { keyPath: ['owner', 'url', 'ply'] })
        db.createObjectStore('days', { keyPath: ['owner', 'day'] })
      }
    },
    // Another tab has a newer version of the app: step aside so it can update.
    blocking() {
      void connection?.then((db) => db.close())
      connection = undefined
    },
    terminated() {
      connection = undefined
    },
  }).catch((error: unknown) => {
    connection = undefined
    throw error
  })
  return connection
}

export async function getPlayer(username: string): Promise<Player | undefined> {
  return (await database()).get('players', username)
}

export async function getLastOpenedPlayer(): Promise<Player | undefined> {
  const cursor = await (await database())
    .transaction('players')
    .store.index('lastOpenedAt')
    .openCursor(null, 'prev')
  return cursor?.value
}

/** Creates the player if they are new, and updates only the given details if not. */
export async function savePlayer(
  username: string,
  details: Partial<Pick<Player, 'months' | 'lastOpenedAt'>>,
): Promise<Player> {
  const tx = (await database()).transaction('players', 'readwrite')
  const existing = await tx.store.get(username)
  const player: Player = {
    ...(existing ?? { username, displayName: username, months: [], saved: {}, lastOpenedAt: 0 }),
    ...details,
  }
  await Promise.all([tx.store.put(player), tx.done])
  return player
}

/**
 * Saves a month's games and marks the month as saved, together. If anything
 * goes wrong neither happens, so a month is never marked without its games.
 */
export async function saveMonth(
  username: string,
  month: string,
  state: 'partial' | 'complete',
  games: Game[],
  displayName?: string,
): Promise<void> {
  const tx = (await database()).transaction(['players', 'games'], 'readwrite')
  const save = async () => {
    const player = await tx.objectStore('players').get(username)
    if (!player) throw new Error(`Save the player "${username}" before their games`)
    await Promise.all([
      // "async" so that a bad game fails its own save, not this whole loop.
      ...games.map(async (game) => tx.objectStore('games').put(game)),
      tx.objectStore('players').put({
        ...player,
        displayName: displayName ?? player.displayName,
        saved: { ...player.saved, [month]: state },
      }),
    ])
  }
  const saving = save().catch((error: unknown) => {
    // A bad game does not undo the others by itself, so undo them here.
    try {
      tx.abort()
    } catch {
      // The browser has already undone everything.
    }
    throw error
  })
  await Promise.all([saving, tx.done])
}

const allGamesOf = (owner: string) => IDBKeyRange.bound([owner, -Infinity], [owner, Infinity])

export async function countGames(owner: string): Promise<number> {
  return (await database()).countFromIndex('games', 'byDate', allGamesOf(owner))
}

export async function getGame(owner: string, url: string): Promise<Game | undefined> {
  return (await database()).get('games', [owner, url])
}

export async function getReview(url: string): Promise<Review | undefined> {
  return (await database()).get('reviews', url)
}

export async function getReviews(): Promise<Review[]> {
  return (await database()).getAll('reviews')
}

export async function saveReview(review: Review): Promise<void> {
  await (await database()).put('reviews', review)
}

export async function getExercises(owner: string): Promise<Exercise[]> {
  return (await database()).getAll('exercises', IDBKeyRange.bound([owner], [owner, []]))
}

export async function getDays(owner: string): Promise<Day[]> {
  return (await database()).getAll('days', IDBKeyRange.bound([owner], [owner, []]))
}

/** Saves points, and the exercise that earned them if there was one, together. */
export async function saveProgress(owner: string, day: string, points: number, exercise?: Exercise): Promise<void> {
  const tx = (await database()).transaction(['days', 'exercises'], 'readwrite')
  const before = await tx.objectStore('days').get([owner, day])
  await Promise.all([
    tx.objectStore('days').put({ owner, day, points: (before?.points ?? 0) + points }),
    exercise && tx.objectStore('exercises').put(exercise),
    tx.done,
  ])
}

export async function readEverything(): Promise<Everything> {
  const tx = (await database()).transaction(['players', 'games', 'reviews', 'exercises', 'days'])
  const [players, games, reviews, exercises, days] = await Promise.all([
    tx.objectStore('players').getAll(),
    tx.objectStore('games').getAll(),
    tx.objectStore('reviews').getAll(),
    tx.objectStore('exercises').getAll(),
    tx.objectStore('days').getAll(),
  ])
  return { players, games, reviews, exercises, days }
}

/**
 * Adds a backup to what is here, all or nothing. Nothing is lost: where both
 * have something, the one with more progress stays.
 */
export async function mergeEverything(data: Everything): Promise<void> {
  const tx = (await database()).transaction(['players', 'games', 'reviews', 'exercises', 'days'], 'readwrite')
  const merge = async () => {
    for (const player of data.players) {
      const here = await tx.objectStore('players').get(player.username)
      const saved = { ...player.saved, ...here?.saved }
      for (const [month, state] of Object.entries(player.saved)) if (state === 'complete') saved[month] = state
      const months = [...new Set([...player.months, ...(here?.months ?? [])])].sort()
      await tx.objectStore('players').put({ ...player, ...here, months, saved })
    }
    for (const game of data.games) await tx.objectStore('games').put(game)
    for (const review of data.reviews) {
      if (!(await tx.objectStore('reviews').getKey(review.url))) await tx.objectStore('reviews').put(review)
    }
    for (const exercise of data.exercises) {
      const here = await tx.objectStore('exercises').get([exercise.owner, exercise.url, exercise.ply])
      if (!here || here.lastAt < exercise.lastAt) await tx.objectStore('exercises').put(exercise)
    }
    for (const day of data.days) {
      const here = await tx.objectStore('days').get([day.owner, day.day])
      if (!here || here.points < day.points) await tx.objectStore('days').put(day)
    }
  }
  const merging = merge().catch((error: unknown) => {
    try {
      tx.abort()
    } catch {
      // The browser has already undone everything.
    }
    throw error
  })
  await Promise.all([merging, tx.done])
}

/** How many of the saved games the player won, lost and drew. */
export async function countOutcomes(owner: string): Promise<Record<Outcome, number>> {
  const db = await database()
  const count = (outcome: Outcome) => db.countFromIndex('games', 'byOutcome', [owner, outcome])
  const [won, lost, drew, none] = await Promise.all([count('won'), count('lost'), count('drew'), count('none')])
  return { won, lost, drew, none }
}

/** A player's most recent games, newest first. */
export async function getRecentGames(owner: string, limit: number): Promise<Game[]> {
  const games: Game[] = []
  let cursor = await (await database())
    .transaction('games')
    .store.index('byDate')
    .openCursor(allGamesOf(owner), 'prev')
  while (cursor && games.length < limit) {
    games.push(cursor.value)
    cursor = await cursor.continue()
  }
  return games
}
