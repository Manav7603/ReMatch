# Coach

Finds what repeats across all your games.

| File | Job |
|---|---|
| `record.ts` | Results by colour, speed, time of day, weekday, mood and opening, compared with what both players' ratings predict |
| `mistakes.ts` | Gathers the mistakes from every reviewed game, by type and by part of the game |

How it stays honest:

- A result counts as a pattern only after 20 games, and only if it is very unlikely to be luck (2.5 standard errors).
- Your mistakes are compared with your opponents' in the same games.
- Mistake types come from the lines Stockfish found. When nothing was won or lost at once, the type is a wrong trade or the part of the game.

**Built in step 4.**
