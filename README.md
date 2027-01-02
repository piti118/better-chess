# Pon Chess

A chess app for beginners that plays, reviews and explains entirely on the device. No server, no accounts, no dependencies.

It was called Better Chess at first. The repository, the web address, the storage keys and `dist/better-chess.html` keep that name, because installed apps and saved games depend on the address and the keys.

- `dist/better-chess.html` (after `npm run build`): the whole app in one file. Open it in a browser, with or without internet.
- `dist/pwa/`: the installable web app, published from `main` to GitHub Pages. The app shows how to add it to the home screen of the phone it is opened on.

## Commands

    npm run build    # rebuild dist/
    npm test         # rules, engine, coach, level and placement tests
    npm run serve    # try the web app at http://localhost:8080
    node tests/e2e/offline.js   # full offline check in Chromium (needs Playwright)
    node tests/e2e/lesson.js    # goes through the whole first lesson on a phone screen
    node tests/e2e/layout.js    # looks for anything cut off, on every screen at desktop and phone sizes (add `classic` for the other look), and
                                # for text that is hard to read, in every look, day and night
    node tests/e2e/unsafe.js  # squares where a piece would be lost are marked, explained and still allowed
    node tests/e2e/hand-holding.js  # danger is pointed out once, and such a game leaves the level alone
    node tests/e2e/coach-timing.js  # the coach's words stay until the next move, however slow the engine is
    node tests/e2e/scenes.js    # the castling, queen, promotion and en passant scenes are short, can be skipped and leave nothing behind
    node tests/e2e/resign.js    # giving up offers another game or a review, and counts exactly once
    node tests/e2e/walk.js      # every highlight of a game fits on a phone without scrolling
    node tests/e2e/turn.js      # the phone can be turned, folded and unfolded at any moment, and nothing gets lost
    node tests/e2e/players.js   # two people on one phone keep their progress apart, and deleting and backups do only what they say
    node tests/e2e/install.js   # every phone gets the install steps that fit it, and games move into the installed app
    node tests/e2e/awake.js     # the screen stays on while it should, and a review that was cut short carries on
    node tests/e2e/mistakes.js  # only real mistakes are to fix, and one that was looked at in the review leaves the list
    node tests/e2e/endings.js   # every ending shows its method, and following the hints wins it
    node tests/e2e/gamelog.js   # a game can be copied with what the coach said, and reads back the same
    node tools/check-game.js tests/games/some-game.pgn  # what the coach says about a copied game, and which claims don't hold
    node tests/e2e/news.js      # the list of what is new, and the dot that goes away once it was seen
    node tools/check-news.js    # before a release: does CHANGELOG.md say what is new?
    node tests/e2e/taken.js     # taken pieces fly to the pile, and the last one can be seen again
    node tests/e2e/standing.js  # a tap on the taken pieces says how the game stands, moves nothing and costs nothing
    node tests/e2e/touches.js   # the small touches show, leave nothing behind and hold nobody up

## How it fits together

| File | Job |
| --- | --- |
| `src/chess.js` | Rules, notation, PGN |
| `src/engine.js` | The engine. Written for this app, so there is no GPL code (Stockfish is GPLv3) |
| `src/coach.js` | Turns engine lines into reasons. Each claim is checked on the board; if no pattern fits, it says so |
| `src/judge.js` | The only way for a screen to get an opinion about a move. A criticism whose line does not end as claimed is dropped, the label and reason have to fit the size of the drop, and each one gets a second, longer engine look |
| `src/coachbox.js` | The only place that draws the coach's words, always with a button that plays the proof |
| `src/review.js`, `src/gamelog.js` | Goes over a whole game and picks the highlights, and writes a game with what the coach said as text to paste. A game a player reports goes into `tests/games/`, with the words the coach must not say again in a `Wrong` tag |
| `src/awake.js` | Keeps the screen of a phone on at a board and while a game is reviewed, until it was left alone for five minutes |
| `src/danger.js` | What the coach points out by himself in the hand-holding mode: a checkmate they have ready, or a piece that is really about to be lost |
| `src/unsafe.js` | The squares where a picked-up piece would be lost, marked in the same mode |
| `src/opponent.js`, `src/player.js` | Adaptive opponent and the estimate of the player's level |
| `src/placement.js` | Placement test |
| `src/lesson.js`, `src/lesson-screen.js` | The first lesson, for someone who has never played: the steps and their rules, and the screens |
| `src/first-tips.js` | Rules the lesson leaves out, told in a game when they matter |
| `src/store.js` | Saved progress of each player, backup and restore. The first player's progress stays under the key from before there were players |
| `src/players.js`, `src/player-faces.js`, `src/player-screens.js` | The people who share a device: the list, their faces, and the screens to switch, add, change and delete |
| `src/install.js`, `src/install-pictures.js`, `src/install-screens.js` | Which browser this is, the steps to install there with their pictures, and carrying games into the installed app |
| `CHANGELOG.md`, `tools/news.js`, `src/news-screen.js` | What is new, for players: the list, how the build reads it, and its screen. Each release adds a line, see [DESIGN.md](DESIGN.md#whats-new) |
| `src/app.js`, `src/board.js`, `src/line.js` | Screens |
| `src/graph.js` | The graph of who was ahead, and the way through the game |
| `src/mate.js` | Exact answers from the legal moves: is it stalemate, is there a checkmate in one or two |
| `src/mistakes.js` | Which of the player's own mistakes are worth practicing, and where the ones saved by older versions go |
| `src/tiles.js` | The tiles on the Practice page and their drawings |
| `src/daily.js`, `src/puzzles.js`, `src/puzzle-screen.js` | The daily puzzles: the puzzle level and which one comes next, the stock, and the screens |
| `src/endings.js`, `src/endings-screen.js` | The endings to practice: which pieces, a new position each time, the steps that show the known method, and the screens |
| `src/ending-method.js` | Plays the known method of each ending, says which step a move belongs to, and when a move leaves it |
| `src/pawn-table.js` | King and pawn against king, worked out exactly |
| `src/rules.js` | Why a move is not allowed: castling, checks and pins |
| `src/captured.js` | The pieces each side has taken, and the lead |
| `src/standing.js` | How the game stands in plain words, and what the draw rules mean for it, from the pieces and the rules alone |
| `src/drama.js` | The checkmate, castling and queen scenes and small accents, as a layer over the board that can be removed at any moment |
| `src/looks.js` | The looks the app can wear. The rules are in [DESIGN.md](DESIGN.md) |
| `src/comic-scene.js`, `src/comic-moments.js`, `src/comic.css`, `src/comic-colors.css`, `src/cast.js`, `src/friends.js`, `src/friend-costumes.js`, `src/friend-parts.js`, `src/expressions.js`, `src/draw.js` | The comic look: big moments, everything else, its color sets, Pon the teacher, the player's own friend, the feelings they share, and helpers for drawing the characters |
| `src/feelings.js`, `src/rival.js`, `src/banter.js` | How the player's friend and the rival feel about a move, the rival's face, and what he says |
| `src/sound.js`, `src/wood-sounds.js`, `src/sounds.mp3` | Plays the sounds, what each one is made of, and the recordings |
| `src/comic-sounds.js` | Simpler sounds for when the recordings can't be read |
| `tools/make-icons.js` | Draws the app icons from the coach's face |
| `src/sw.js` | Stores the whole app for offline use as one unit |

`tools/calibrate.js` measures how strong the opponent is at each skill step, against a stand-in for a person (about 30 minutes). Run it again after changing `opponent.js`, and copy the smoothed figures into `SKILL_RATINGS` in `src/player.js`. `YARDSTICK_RATINGS` is the scale itself and stays as it is. After changing the engine, run `tools/make-placement.js` too.

`tools/gentle.js` plays made-up beginners against Easy and against Gentle, the opponent for someone's first games.

Levels use the app's own scale. They have not been compared with chess.com or FIDE ratings.

`tools/make-puzzles.js` picks the daily puzzles from the [Lichess puzzle database](https://database.lichess.org/#puzzles), which is public domain (CC0): `node tools/make-puzzles.js lichess_db_puzzle.csv.zst` (about 10 minutes). They come from real games, and their difficulty from the people who tried them. Each answer is checked with the app's own engine, and a puzzle the coach can't explain is left out (`tools/puzzle-kit.js`).

`node tests/e2e/puzzles.js` plays one of every kind.
