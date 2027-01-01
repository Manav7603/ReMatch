# Importer

Gets finished games from chess.com's public API. No login is needed. It knows nothing about the screen.

| File | Job |
|---|---|
| `chesscom.ts` | Talks to chess.com, and tries again when it is busy |
| `toGame.ts` | Turns a chess.com game into ours, seen from one player's side |
| `sync.ts` | Decides which months to get, and saves each one as it arrives |

How it behaves:

- One request at a time, as chess.com asks.
- A new player's latest games come first, stopping after the month that reaches 300 games. Older ones come when asked for.
- Finished months are never fetched again. The current month always is.
- Aborted games are kept but have no result, so they never count as a loss.

**Built in step 1.**
