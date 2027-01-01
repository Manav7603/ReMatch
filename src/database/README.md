# Database

Saves players and games in the browser (IndexedDB). Every other part reads and writes saved data through `database.ts`.

| Store | One entry per | Key |
|---|---|---|
| `players` | chess.com player | lower-case username |
| `games` | game, per player | username and game address |
| `reviews` | reviewed game | game address |
| `exercises` | practised mistake | username, game address and move |
| `days` | day with points | username and date |

A month's games and the note that the month is saved are written together or not at all.

The version number in `database.ts` goes up whenever the layout changes, and older databases are brought up to date without losing games.

Clearing the browser's site data deletes everything here. Games can be fetched again, but progress cannot, so `backup.ts` packs everything into one file. Restoring adds to what is there: where both have something, the one with more progress stays.

**Built in step 1**, with reviews, progress and backups added in steps 3, 6 and 7.
