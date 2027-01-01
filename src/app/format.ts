/** Turns saved values into words for the screen. */
import type { Game } from '../database/database'
import { winChance, type Score } from '../engine/score'
import { ImportError } from '../importer/chesscom'
import type { Color } from '../review/replay'

const ENDINGS: Record<string, string> = {
  checkmated: 'checkmate',
  resigned: 'resignation',
  timeout: 'time',
  abandoned: 'abandonment',
  agreed: 'agreement',
  repetition: 'repetition',
  stalemate: 'stalemate',
  insufficient: 'too few pieces',
  '50move': '50-move rule',
  timevsinsufficient: 'time, too few pieces to win',
}

const OUTCOMES = { won: 'Won', lost: 'Lost', drew: 'Draw', none: 'No result' }

export const outcomeText = (game: Game) => OUTCOMES[game.outcome]

const endingText = (game: Game) => (ENDINGS[game.ending] ? `by ${ENDINGS[game.ending]}` : '')

/** "Checkmate", "Time"... for a list of ways to lose. */
export const endingWord = (ending: string) => (ENDINGS[ending] ?? ending).replace(/^./, (letter) => letter.toUpperCase())

/** "as black, by checkmate". Rare endings we have no words for are left out. */
export function detailText(game: Game): string {
  const ending = game.outcome === 'none' ? game.ending : endingText(game)
  return [`as ${game.color}`, ending].filter(Boolean).join(', ')
}

/** "Hikaru won by resignation" */
export function resultText(game: Game, names: Record<Color, string>): string {
  if (game.outcome === 'none') return `No result: the game was ${game.ending}`
  if (game.outcome === 'drew') return `Draw ${endingText(game)}`.trim()
  const winner = (game.outcome === 'won') === (game.color === 'white') ? names.white : names.black
  return `${winner} won ${endingText(game)}`.trim()
}

/** "3 min blitz", plus anything unusual about the game. */
export const paceText = (game: Game) =>
  [`${timeControlText(game.timeControl)} ${game.timeClass === 'daily' ? 'per move' : game.timeClass}`, variantText(game.rules), !game.rated && 'unrated'].filter(Boolean).join(', ')

/** Who is better, in words. */
export function verdictText(score: Score, names: Record<Color, string>): string {
  const white = winChance(score)
  const [name, chance] = white >= 50 ? [names.white, white] : [names.black, 100 - white]
  if (score.type === 'mate') return `${name} can force checkmate`
  if (chance < 57) return 'The game is even'
  if (chance < 70) return `${name} is slightly better`
  return chance < 88 ? `${name} is clearly better` : `${name} is winning`
}

/** 178.7 seconds becomes "2:58", and "9.4" when time is short. */
export function clockText(seconds: number): string {
  if (seconds < 20) return seconds.toFixed(1)
  const whole = Math.floor(seconds)
  const [hours, minutes, rest] = [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60]
  const two = (n: number) => String(n).padStart(2, '0')
  return hours ? `${hours}:${two(minutes)}:${two(rest)}` : `${minutes}:${two(rest)}`
}

/** "180+2" becomes "3+2", "60" becomes "1 min" and "1/86400" becomes "1 day". */
export function timeControlText(timeControl: string): string {
  const daily = /^\d+\/(\d+)$/.exec(timeControl)
  if (daily) {
    const days = Number(daily[1]) / 86_400
    return days === 1 ? '1 day' : `${days} days`
  }
  const [seconds = NaN, increment] = timeControl.split('+').map(Number)
  if (Number.isNaN(seconds)) return timeControl
  const minutes = seconds / 60
  if (increment) return `${seconds < 60 ? `${seconds}s` : minutes}+${increment}`
  return seconds < 60 ? `${seconds} sec` : `${minutes} min`
}

/** "chess960" becomes "Chess960". Normal chess needs no label. */
function variantText(rules: string): string {
  return rules === 'chess' ? '' : rules.charAt(0).toUpperCase() + rules.slice(1)
}

export const dateText = (ms: number) => new Date(ms).toLocaleDateString(undefined, { dateStyle: 'medium' })

export function monthText(month: string): string {
  return new Date(`${month.replace('/', '-')}-01T00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}

export const gamesText = (count: number) => `${count.toLocaleString()} ${count === 1 ? 'game' : 'games'}`

export function problemText(error: unknown, username: string): string {
  if (error instanceof ImportError) {
    switch (error.problem) {
      case 'bad-username':
        return 'chess.com usernames only use letters, numbers, - and _.'
      case 'not-found':
        return `chess.com has no player called “${username}”. Check the spelling.`
      case 'busy':
        return 'chess.com is busy right now. Wait a minute, then try again.'
      case 'unreachable':
        return 'Couldn’t reach chess.com. Check your internet connection, then try again.'
    }
  }
  if (error instanceof DOMException && error.name === 'QuotaExceededError') {
    return 'Your browser has run out of space to save games. Free some disk space, then try again.'
  }
  console.error(error)
  return 'Something went wrong while saving games in this browser. Reload the page to try again.'
}
