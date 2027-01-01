# Engine

Runs Stockfish 19 in a background worker, so the page stays smooth. Give it a position, get back the best lines.

| File | Job |
|---|---|
| `engine.ts` | Starts Stockfish and feeds it one position at a time |
| `pool.ts` | Runs several Stockfishes at once, to review a whole game quickly |
| `uci.ts` | Reads the text Stockfish sends back |
| `score.ts` | What an evaluation means: "+0.4", "M3", and the chance of winning |

How it behaves:

- Scores are always from White's side.
- Moving to another position drops the old search. Results are never mixed up between positions.
- A depth is shown only when all of its lines are in.

The engine files are in `public/engine`, unchanged from the [Stockfish.js 19.0.2 release](https://github.com/nmrugg/stockfish.js/releases/tag/v19.0.2). They are the "lite single-threaded" build: about 2 MB, works on any web host, and still far stronger than any human.

**Built in step 2.**
