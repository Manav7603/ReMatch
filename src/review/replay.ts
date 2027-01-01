/** Turns a saved game into the positions you can step through. All chess rules live here. */
import { Chess, castlingSide, normalizeMove } from 'chessops/chess'
import { chessgroundDests } from 'chessops/compat'
import { INITIAL_FEN, makeFen, parseFen } from 'chessops/fen'
import { parseComment, parsePgn } from 'chessops/pgn'
import { makeSanAndPlay, parseSan } from 'chessops/san'
import type { Color, Move, SquareName } from 'chessops/types'
import { kingCastlesTo, makeSquare, makeUci, parseUci } from 'chessops/util'
import type { Game } from '../database/database'

export type { Color, SquareName }
export type Ending = 'checkmate' | 'stalemate' | 'too few pieces'

export interface Position {
  fen: string
  turn: Color
  check: boolean
  /** Set when the rules end the game here. */
  ending?: Ending
  /** The move that led here. The first position has none. */
  move?: {
    /** "Nf3" */
    san: string
    /** The full move number, as in "12. Nf3". */
    number: number
    color: Color
    from: SquareName
    to: SquareName
    /** "g1f3", with castling written as king takes rook. */
    uci: string
  }
  /** Seconds left on each clock. Empty for daily games. */
  clocks: Partial<Record<Color, number>>
}

export interface Replay {
  positions: Position[]
  names: Record<Color, string>
  chess960: boolean
}

/** Why a game cannot be shown. */
export type ReplayProblem = 'variant' | 'unreadable'

/** Replays a game, or only its first moves. */
export function replayGame(game: Game, maxPlies = Infinity): Replay | ReplayProblem {
  if (game.rules !== 'chess' && game.rules !== 'chess960') return 'variant'
  const pgn = parsePgn(game.pgn)[0]
  const chess = pgn && load(pgn.headers.get('FEN') ?? INITIAL_FEN)
  if (!pgn || !chess) return 'unreadable'

  const base = /^(\d+)(\+\d+)?$/.exec(game.timeControl)?.[1]
  const start = base ? Number(base) : undefined
  let last = describe(chess, start === undefined ? {} : { white: start, black: start })
  const positions = [last]
  for (const node of pgn.moves.mainline()) {
    if (positions.length > maxPlies) break
    const move = parseSan(chess, node.san)
    if (!move) return 'unreadable'
    const color = chess.turn
    // In daily games chess.com notes the time spent on a move, not the time left.
    const clock = start === undefined ? undefined : node.comments?.map((comment) => parseComment(comment).clock).find((c) => c !== undefined)
    last = step(chess, move, clock === undefined ? last.clocks : { ...last.clocks, [color]: clock })
    positions.push(last)
  }

  const opponentColor = game.color === 'white' ? 'black' : 'white'
  const names = { [game.color]: game.owner, [opponentColor]: game.opponent } as Record<Color, string>
  return {
    positions,
    names: { white: pgn.headers.get('White') ?? names.white, black: pgn.headers.get('Black') ?? names.black },
    chess960: game.rules === 'chess960',
  }
}

/** The start of a normal game. */
export const startPosition = (): Position => describe(Chess.default(), {})

/** Every legal move, as "e2e4". Promotions become each piece in turn. */
export function legalUcis(position: Position, chess960: boolean): string[] {
  return [...legalMoves(position, chess960)].flatMap(([from, targets]) =>
    targets.flatMap((to) => (isPromotion(position, from, to) ? ['q', 'r', 'b', 'n'].map((piece) => from + to + piece) : [from + to])),
  )
}

/** The position after a move of your own, or undefined if the move is not allowed. */
export function tryMove(position: Position, uci: string): Position | undefined {
  const chess = load(position.fen)
  const move = chess && readMove(chess, uci)
  return move && step(chess, move, position.clocks)
}

/** The positions a line from Stockfish passes through, stopping at any move that does not fit. */
export function followLine(from: Position, moves: string[]): Position[] {
  const chess = load(from.fen)
  const reached: Position[] = []
  for (const uci of chess ? moves : []) {
    const move = readMove(chess!, uci)
    if (!move) break
    reached.push(step(chess!, move, {}))
  }
  return reached
}

/** Where each piece may go, in the form the board wants. */
export function legalMoves(position: Position, chess960: boolean): Map<SquareName, SquareName[]> {
  const chess = load(position.fen)
  return chess ? chessgroundDests(chess, { chess960 }) : new Map()
}

/** Whether moving between these squares turns a pawn into another piece. */
export function isPromotion(position: Position, from: SquareName, to: SquareName): boolean {
  const chess = load(position.fen)
  const square = parseUci(from + to)
  return Boolean(chess && square && 'from' in square && chess.board.pawn.has(square.from) && /[18]$/.test(to))
}

/** A line from Stockfish as chess moves: its first move's squares, and "12. Nf3 Nc6 13. Bb5". */
export function describeLine(fen: string, moves: string[], limit: number): { text: string; from?: SquareName; to?: SquareName } {
  const chess = load(fen)
  let first: Position['move']
  const words: string[] = []
  for (const uci of chess ? moves.slice(0, limit) : []) {
    const move = readMove(chess!, uci)
    const played = move && step(chess!, move, {}).move
    if (!played) break
    first ??= played
    if (played.color === 'white') words.push(`${played.number}.`)
    else if (words.length === 0) words.push(`${played.number}…`)
    words.push(played.san)
  }
  return { text: words.join(' '), from: first?.from, to: first?.to }
}

function load(fen: string): Chess | undefined {
  return parseFen(fen)
    .chain((setup) => Chess.fromSetup(setup))
    .unwrap(
      (chess) => chess,
      () => undefined,
    )
}

function readMove(chess: Chess, uci: string): Move | undefined {
  const parsed = parseUci(uci)
  // Castling can be written as e1g1 or as king takes rook; this settles on one.
  const move = parsed && normalizeMove(chess, parsed)
  return move && chess.isLegal(move) ? move : undefined
}

function step(chess: Chess, move: Move, clocks: Position['clocks']): Position {
  const color = chess.turn
  const number = chess.fullmoves
  const side = castlingSide(chess, move)
  const uci = makeUci(move)
  // Show castling as the king's own move, not as king takes rook.
  const to = side ? makeSquare(kingCastlesTo(color, side)) : (uci.slice(2, 4) as SquareName)
  const san = makeSanAndPlay(chess, move)
  return { ...describe(chess, clocks), move: { san, number, color, from: uci.slice(0, 2) as SquareName, to, uci } }
}

function describe(chess: Chess, clocks: Position['clocks']): Position {
  let ending: Ending | undefined
  if (chess.isCheckmate()) ending = 'checkmate'
  else if (chess.isStalemate()) ending = 'stalemate'
  else if (chess.isInsufficientMaterial()) ending = 'too few pieces'
  return { fen: makeFen(chess.toSetup()), turn: chess.turn, check: chess.isCheck(), ending, clocks }
}
