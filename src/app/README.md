# App

The screens and visual style. It shows what the other folders work out, and contains no chess logic of its own.

| File | Job |
|---|---|
| `App.tsx` | Chooses which screen to show |
| `Welcome.tsx` | The first visit |
| `Library.tsx`, `GameList.tsx` | A player's record and games |
| `TopBar.tsx` | Moves between the four screens |
| `Review.tsx`, `Scorecard.tsx`, `Board.tsx` | One game on the board, with marks, accuracy and Stockfish |
| `Coach.tsx`, `Bars.tsx`, `ReviewBatch.tsx` | Patterns across all games, and reviewing many at once |
| `Openings.tsx`, `Lesson.tsx` | Each opening, and lessons in it |
| `Practice.tsx`, `Stage.tsx` | Exercises, and the board they share with lessons |
| `SettingsDialog.tsx`, `Backup.tsx` | Looks, boards, sounds and backups |
| `PlayerForm.tsx`, `Knight.tsx` | The username box and the poster's knight |
| `useLibrary.ts` | Tracks who is open, their games and what is being fetched |
| `useStudy.ts` | Everything the coach, openings and practice need |
| `useAnalysis.ts` | Asks Stockfish about the position on the board |
| `useReview.ts` | Reviews the open game |
| `useReferee.ts` | Judges the moves you try in practice and lessons |
| `settings.ts`, `sound.ts`, `marks.tsx` | Your choices, the move sounds and the mark signs |
| `route.ts` | Keeps the open game in the address, so Back and reload work |
| `format.ts` | Turns saved values into words |
| `looks.css` | The colours of each look |
| `app.css`, `study.css` | How everything is laid out |

**Started in step 0, grows with every step.**
