# Openings

Shows how you score in each opening, where it goes wrong, and plays lessons with you.

| File | Job |
|---|---|
| `names.ts` | Reads the opening's name from the game chess.com sent |
| `tree.ts` | Joins your games into one tree of positions, and lists the moves that keep going wrong |

In a lesson your opponent answers the way your real opponents do. You follow your own usual moves, except where they lose 5% or more of your winning chances: there the lesson teaches Stockfish's move. Lessons run for eight moves.

**Built in step 5.**
