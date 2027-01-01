import { expect, it } from 'vitest'
import type { Engine, Search } from './engine'
import { Pool } from './pool'

/** A pretend engine that answers after a moment, with the FEN as its move. */
function fakes(answer: (search: Search) => void) {
  let made = 0
  let fail: () => void = () => {}
  const pool = new Pool(2, (onFail) => {
    made++
    fail = onFail
    return { analyse: (search: Search) => (answer(search), () => {}), dispose() {} } as unknown as Engine
  })
  return { pool, made: () => made, fail: () => fail() }
}
const reply = (search: Search) =>
  setTimeout(() => search.onUpdate({ depth: 9, done: true, lines: [{ score: { type: 'pawns', value: 0 }, moves: [search.fen] }] }), Math.random() * 5)
const tasks = (count: number) => Array.from({ length: count }, (_, i) => ({ fen: `p${i}`, chess960: false }))

it('gives every position its own answer', async () => {
  const { pool, made } = fakes(reply)
  const results: string[] = []
  await pool.run(tasks(9), { nodes: 1, signal: new AbortController().signal, onResult: (i, e) => (results[i] = e.line[0]!) })
  expect(results).toEqual(tasks(9).map((t) => t.fen))
  expect(made()).toBe(2)
})

it('stops when cancelled, and can be used again', async () => {
  const { pool } = fakes(reply)
  const controller = new AbortController()
  let count = 0
  const run = pool.run(tasks(50), { nodes: 1, signal: controller.signal, onResult: () => ++count === 3 && controller.abort() })
  await expect(run).rejects.toMatchObject({ name: 'AbortError' })
  await new Promise((resolve) => setTimeout(resolve, 30))
  expect(count).toBe(3)
  await pool.run(tasks(4), { nodes: 1, signal: new AbortController().signal, onResult: () => count++ })
  expect(count).toBe(7)
})

it('reports when Stockfish cannot start', async () => {
  const { pool, fail } = fakes(() => {})
  const run = pool.run(tasks(2), { nodes: 1, signal: new AbortController().signal, onResult: () => {} })
  fail()
  await expect(run).rejects.toThrow('could not start')
  await expect(pool.run(tasks(2), { nodes: 1, signal: new AbortController().signal, onResult: () => {} })).rejects.toThrow('could not start')
})
