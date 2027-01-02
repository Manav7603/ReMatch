# Rematch

A free, open-source chess coach that learns from all your games.

The app reads your chess.com games, finds the mistakes you repeat, and gives you a rematch against them until you stop making them. Everything runs in your browser.

## Run it

Needs Node.js 20 or newer.

```
npm install
npm run dev
```


Then open http://localhost:5173.

| Command | What it does |
|---|---|
| `npm run dev` | Runs the app while you work on it |
| `npm run typecheck` | Checks the code for type errors |
| `npm test` | Runs the automatic tests |
| `npm run build` | Checks the code and makes the version to publish |

<img width="1431" height="814" alt="image" src="https://github.com/user-attachments/assets/5279ef92-25e3-44d8-b806-9c5afc7fbe8e" />

<img width="1436" height="809" alt="image" src="https://github.com/user-attachments/assets/84330412-6cb2-41d6-b5fc-a663db682e23" />


## Folders

Each folder in `src` has one job, and a README that explains it.

| Folder | Job | Step |
|---|---|---|
| `app` | Screens and visual style | 0 |
| `importer` | Gets games from chess.com | 1 |
| `database` | Saves everything in the browser | 1 |
| `engine` | Runs Stockfish | 2 |
| `review` | Replays one game, marks every move and scores accuracy | 2, 3 |
| `coach` | Patterns across all games | 4 |
| `openings` | Teaches openings from your own games | 5 |
| `practice` | Exercises, streaks and levels | 6 |

Your data stays in your browser. Settings has a backup file to move it to another device.

## Progress

- [x] Step 0: project setup
- [x] Step 1: importer, database and game list
- [x] Step 2: review board with Stockfish
- [x] Step 3: full game review
- [x] Step 4: patterns across all games
- [x] Step 5: openings teacher
- [x] Step 6: mistake practice, streaks and levels
- [x] Step 7, first half: back up and restore everything with a file
- [ ] Step 7, second half: optional sign-in and sync, which needs an online service

## The look

A rematch is a fight between two corners. You are tomato, your opponent is violet, on every screen. In a review the background itself is the evaluation bar: your colour rises as your position gets better.

There are three looks (Soft, Bold and Night) and eight boards. A look is only a list of colours in `src/app/looks.css`, so adding one is easy.

## License

GPL-3.0-or-later. Rematch includes these open-source projects:

| Project | Used for | Licence |
|---|---|---|
| [Stockfish.js 19.0.2](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) (Stockfish 19 lite) | Analysis | GPL-3.0 |
| [chessground](https://github.com/lichess-org/chessground) | The board and pieces | GPL-3.0-or-later |
| [chessops](https://github.com/niklasf/chessops) | Chess rules | GPL-3.0-or-later |
| [Anton](https://fontsource.org/fonts/anton) and [Barlow](https://fontsource.org/fonts/barlow) | Lettering | OFL-1.1 |
