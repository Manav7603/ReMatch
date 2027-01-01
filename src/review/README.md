# Review

Everything about going through one game. It knows nothing about the screen.

| File | Job |
|---|---|
| `replay.ts` | Turns a saved game into positions, and holds all the chess rules |
| `path.ts` | Where you are: on a move that was played, or in a line of your own |
| `reviewGame.ts` | Has Stockfish evaluate every position, and saves the result |
| `judge.ts` | Marks each move from best to blunder, and works out accuracy |
| `findings.ts` | What the game teaches: the type and moment of every mistake |

A mark depends on how much of your winning chances a move gave away:

| Mark | Gave away |
|---|---|
| Best | Stockfish's own move, or checkmate |
| Excellent | under 2% |
| Good | 2% to 5% |
| Inaccuracy | 5% to 10% |
| Mistake | 10% to 15% |
| Blunder | 15% or more |

Accuracy uses the method Lichess published, so it can differ from chess.com's number. Every position gets the same amount of thinking (80,000 positions looked at), so results do not depend on how fast the computer is.

Normal chess and Chess960 work. Other variants are turned away with a message. Daily games show no clocks, because chess.com only notes the time spent on each move.

**Built in steps 2 and 3.**
