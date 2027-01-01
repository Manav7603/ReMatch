/** The player's own openings: how each one scores, and every move tried in it. */
import type { Game } from '../database/database'
import type { MySlip } from '../coach/mistakes'
import { positionKey } from '../review/findings'
import { replayGame, type Color, type Position } from '../review/replay'

/** Lessons cover the first eight moves of both sides. */
export const LESSON_PLIES = 16

export interface Branch {
  san: string
  uci: string
  count: number
  /** Where the move leads. */
  position: Position
}

/** Every position reached in these games, with the moves played there, most common first. */
export type Tree = Map<string, Branch[]>

export function buildTree(games: Game[]): Tree {
  const tree: Tree = new Map()
  for (const game of games) {
    const replay = replayGame(game, LESSON_PLIES)
    if (typeof replay === 'string') continue
    replay.positions.forEach((position, ply) => {
      if (!position.move) return
      const { san, uci } = position.move
      const key = positionKey(replay.positions[ply - 1]!.fen)
      const branches = tree.get(key) ?? []
      const known = branches.find((branch) => branch.uci === uci)
      if (known) known.count++
      else branches.push({ san, uci, count: 1, position: { ...position, clocks: {} } })
      tree.set(key, branches)
    })
  }
  for (const branches of tree.values()) branches.sort((a, b) => b.count - a.count)
  return tree
}

export const branchesAt = (tree: Tree, { fen }: Position) => tree.get(positionKey(fen)) ?? []

/** Picks an opponent's reply, as often as the player really meets it. */
export function pickReply(branches: Branch[], random = Math.random()): Branch | undefined {
  let left = random * branches.reduce((sum, { count }) => sum + count, 0)
  return branches.find((branch) => (left -= branch.count) < 0) ?? branches.at(-1)
}

/** The moves nearly every game shares, so that a lesson can skip them. The last position is where it starts. */
export function openingStart(tree: Tree, start: Position): Position[] {
  const played = [start]
  while (played.length <= 6) {
    const branches = branchesAt(tree, played.at(-1)!)
    const total = branches.reduce((sum, { count }) => sum + count, 0)
    if (!branches[0] || branches[0].count < total * 0.9) break
    played.push(branches[0].position)
  }
  return played
}

/** Moves the player got wrong in the first ten moves, the ones that keep happening first. */
export function troubles(slips: MySlip[], color: Color): { slip: MySlip; count: number }[] {
  const spots = new Map<string, { slip: MySlip; count: number }>()
  for (const slip of slips) {
    if (slip.phase !== 'opening' || slip.color !== color) continue
    const key = `${slip.key} ${slip.san}`
    const spot = spots.get(key)
    if (spot) spot.count++
    else spots.set(key, { slip, count: 1 })
  }
  return [...spots.values()].sort((a, b) => b.count - a.count || b.slip.loss - a.slip.loss)
}
