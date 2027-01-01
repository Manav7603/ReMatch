/** Where you are in a game: on a move that was played, or in a line of your own. */
import type { Position } from './replay'

export interface Path {
  /** How many moves of the game have been played. */
  ply: number
  /** Your own moves from there, if you are trying some. */
  own?: { positions: Position[]; index: number }
}

export const START: Path = { ply: 0 }

export function positionAt(game: Position[], path: Path): Position {
  const position = path.own ? path.own.positions[path.own.index] : game[path.ply]
  if (!position) throw new Error('This path does not fit this game')
  return position
}

export function forward(game: Position[], path: Path): Path {
  if (path.own) {
    const { positions, index } = path.own
    return index + 1 < positions.length ? { ...path, own: { positions, index: index + 1 } } : path
  }
  return path.ply + 1 < game.length ? { ply: path.ply + 1 } : path
}

/** Stepping back past your first own move returns you to the game. */
export function back(path: Path): Path {
  if (path.own) {
    const { positions, index } = path.own
    return index > 0 ? { ...path, own: { positions, index: index - 1 } } : { ply: path.ply }
  }
  return path.ply > 0 ? { ply: path.ply - 1 } : path
}

export function toEnd(game: Position[], path: Path): Path {
  if (path.own) return { ...path, own: { ...path.own, index: path.own.positions.length - 1 } }
  return { ply: game.length - 1 }
}

/** Plays a move. The game's own next move continues the game; any other starts a line of yours. */
export function play(game: Position[], path: Path, position: Position): Path {
  const next = forward(game, path)
  if (next !== path && positionAt(game, next).fen === position.fen) return next
  const before = path.own ? path.own.positions.slice(0, path.own.index + 1) : []
  return { ply: path.ply, own: { positions: [...before, position], index: before.length } }
}
