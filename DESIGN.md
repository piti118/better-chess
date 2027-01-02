# Design rules

Pon Chess is drawn like a comic: ink outlines, flat colors and paper balloons. Red means "look here". The same drawings come in several color sets. Clear sky (blue and yellow) is the one the app opens with.

## The idea

One material, two volumes. An ordinary move is a quiet panel. Checkmate is a splash page drawn with the same ink, lines and lettering. If a big moment needs something that a small moment never uses, it belongs to a different app.

## Color

| Token | Use |
| --- | --- |
| `--paper`, `--pen` | Inside of anything drawn, and its outline and text |
| `--sky`, `--ink` | The page around the drawings. It turns dark at night, the drawings stay paper |
| `--blood` | Danger only: the mistake, the attack, a count. Every color set keeps it red |
| `--pop`, `--praise` | The key word in a title, and a great or brilliant move |
| `--key` | The main button and the current tab |
| `--chosen` | The titles of boxes, and a button that is switched on. Not `--key`, so only the main button calls for a tap |
| `--tint` | The color of one choice, set by its row |
| `--light`, `--dark`, `--last-light`, `--last-dark` | Board squares, always flat: a pattern behind the pieces is distracting |
| `--field`, `--rays` | Behind the coach. The field changes with the mood, so a blunder and a checkmate never share a color |
| `--ground`, `--ground-rays` | The checkmate splash page |
| `--coat`, `--mane`, `--tone`, `--scarf`, `--face`, `--cheek` | Pon the teacher: the costume, then the one inside |

`src/comic.css` holds the shapes and the black-and-white values. A color set in `src/comic-colors.css` only changes values, for day and night. In a new set, black pieces need a contrast of at least 4 to 1 on the dark squares, and text at least 4.5 to 1.

Color never carries a meaning alone. A mistake is a red star with `??`, a good move has its own sign, and a square the king can't use has stripes.

## Lettering

- **Dela Gothic One**: titles, short words, sound-effect words. Never a whole sentence of explanation.
- **Shantell Sans**: everything the coach says, and all buttons.
- A coach title marks one word in color, the piece or idea it is about. It is red when the title is about your mistake.
- Only a blunder, a mistake, a great move and a brilliant move get slanted sound-effect lettering.

Both fonts use the SIL Open Font License. The texts are in `static/font-licenses.txt`, which has to ship with the app.

## Shapes

- What the coach says is in a balloon. What the app lists or plays out is in a box with square corners.
- Outlines are 2.5 to 3 px, and corners are slightly uneven.
- What opens over a screen (More, Leave, Resign, any question) is a panel of the comic too, never a plain form: a strip with the slanted title and one face, then balloons for text and paper tiles for choices, on the color behind the coach. During a game the rival waits on the strip, in a review Pon, anywhere else the player's friend. All of them go through `openSheet` in `src/app.js`.
- On a phone the strip above the board is empty while a sheet is open, in the color of the page, so it matches the bar with the clock.
- A picked choice has its color and a tick.
- A menu lies on the color of the look (`--page`), day and night, from edge to edge on a phone and down to the tabs. Never on blank paper: black words on white look like another app. Three things lie on it, and nothing else: what is said is in a balloon, what is listed is in a paper box with a slanted title (`.box`), and what someone picks is a tile or a button.
- A page that leads to different things to do is made of tiles (`src/tiles.js`): a color, a picture of its own, a name and at most one short fact. The whole tile is the button. The page fits a phone without scrolling.
- A choice is as colorful as a tile (`choice` in `src/app.js`, pictures in `src/choice-pictures.js`). Each row has a color of its own, and how hard the rival plays goes from calm to hot. The picked one is told by a white frame, a check mark and rays, never by color alone. Only its meaning is written, in one line below the row. Players have the color of their face, games the color of how they ended, and a look its own color. Ink stays black and white.
- A board is only in view when it is part of what is going on. A menu never shows one: it looks ready to play and isn't. On an upright phone the title strip is above the page. Sideways and on a computer it stands at the left and stays there, and the page scrolls beside it.
- A phone held sideways gives its whole height to the board. The way out, the words, the faces and the buttons stand beside it, in the same order as upright, and nothing scrolls during a game. Color runs to the edges of the screen, but nothing to read or tap lies under the camera, on either side. A sheet covers that side only.
- Tablets and folding phones are close to square. Upright, the board leaves enough room for the coach's words without scrolling. Sideways it takes the height, the side can be as narrow as a phone, and a sheet covers that side only, so no button of a game lies on the fold. Menus use the width: two columns of games, larger tiles. What the phone keeps for its clock and camera can be at one side only, so left and right are never assumed to be equal. Folding never changes what is going on.
- On a wider screen the board and the words beside it have the same frame, and their edges line up.
- No soft shadows, gradients or see-through panels. Depth is a flat shade, lines or a solid offset.

## The faces

Three characters share the page, and each has one job. The **teacher** is Pon (`src/cast.js`): a pawn in a home-made horse costume, brave for about four seconds at a time, who learned everything the hard way. He explains, warns, praises and gives hints, with a pointer made from a broomstick, and he leaves when he has nothing to teach. He is also the first face under Players. Whoever plays as him is taught by himself: there is only ever one Pon on the page. Keep the floppy ear, the sewn-on eyes and the pawn's base in every drawing, because they make the outline Pon's own. **You** are the friend you picked under Players (`src/friends.js`), and that friend stands wherever the app shows your side: below the board, in the big scenes, beside the pieces you took, in the review and when you win or lose. The **rival** is Baron Brick (`src/rival.js`), behind the far edge of the board: a castle the size of a teacup who thinks he is the biggest thing on the board. Keep the crown that is too big for him, the mustache and the gate that is his mouth. When he gloats, his tongue rolls out as a carpet. Easy, challenging and hard are the same Baron with more on: a flag, a cape, then horns and flames. In a gentle game he is half asleep.

`src/feelings.js` decides the faces of the two who play from the same moment, so they react as opposites. Pon's face follows what he is saying.

| Moment | You | Rival |
| --- | --- | --- |
| Your great or brilliant move | spark | stunned |
| Your mistake or blunder | shock | smug, gloat |
| A small slip | side | smug |
| You take something | greedy, feast | wince, teary, stunned |
| They take something | wince, teary, dizzy | greedy, gloat |
| A fair trade | hum | side |
| You are in check | gulp | smug |
| Well ahead, well behind | cool, nervous | sweat, smug |
| Checkmate | win, lose | meltdown, gloat |

- The bigger the loss, the bigger the face. A trade is not a loss.
- A reaction lasts about two seconds, then the face follows who has more pieces.
- A face never says what the coach may not. On Silent both use only what is visible on the board, and the rival also ignores the coach's marks on Marks only.
- The feeling is in the eyes. Text and big effects stay for the big moments.
- A blunder, a great move and a brilliant move also get a cut-in: the rival's face on a strip across the board, away from the piece it is about.
- Pon and the friends share the drawings of their feelings (`src/expressions.js`). The costume joins in on its own: ears, spikes, googly eyes and a saucepan stand up when something great happens and droop when it hurts, and the arms go up or to the cheeks.
- They blink now and then and glance at the last move. Nothing else moves by itself, and with reduced motion they are still.
- While playing, the rival stands on the left and you on the right, always, and the page is split between you. Whoever talks is large and bright, and the balloon points at them. The other one waits in the shade. When Pon has something to teach he steps in between, in front, and both players wait.
- What the coach says about your move stays until your next move. A mark on the board is only a picture, because fingers hit it by accident. Its reason opens with the small "Why?" below the board, which lies over the picture and moves nothing. "Your move" is only there when nobody has anything else to say.
- The rival talks on his turn and right after he takes something (`src/banter.js`). His lines come from his mood, so they give away no more than his face. The coach's words always go first, and only the coach teaches.
- They only take space that is left over, and the board never gets smaller for them. Without room for both, the rival moves to the header.

### The players

Everyone starts as Pon. People who share a device each pick a face of their own: Pon or one of his friends (`src/player-faces.js`). They are pawns too, each dressed as what they would like to be in things from around the house: a toaster, a swim ring, two socks. Pon is the standard, and a new friend has to stand next to him. That takes:

- a shape of their own, body and all, that can be told by its shadow and at the size of the header. Another hood on the same body is not enough;
- one flaw that makes them lovable and is there in every feeling: a tail that gives everything away, a hood that slides over one eye, someone who sleeps through it all;
- their own way to rest, to cry and to be shocked. The feelings in between may be the shared ones;
- a few bold colors, with one that stands out from the rest.

 Never a horse or a castle, because those are the teacher and the rival. `src/friend-costumes.js` has the drawings, and the disc in the header and the lists is made from the calm one. The saved keys (`fox`, `frog`…) never change. A face keeps its own colors in every look, since it stands for a person, and nobody shares one.

- With several players, the header shows who is playing on every screen with tabs, and the button that starts a game says their name.
- After a break of five minutes the app asks "Who is playing?" before anything else. The question has no way around it, and one tap answers it. It never interrupts a lesson, a puzzle or a review.
- With one player, nothing asks anything.
- The look, the coach and the level belong to the player. The sound belongs to the device.

## Motion

- Drawn on few frames: `steps()`, not smooth easing.
- An ordinary move gets four short speed lines, for less than half a second.
- Small touches (`src/touches.js`) say what a hand would feel. A picked piece lifts, and one that lands sets down with a puff of dust. A capture throws a few chips in the color of the taken piece. A piece that may not go there shakes its head, and one dropped in the wrong place glides back. They take under half a second, never hold anyone up, and move nothing else.
- Little stars mean "well done": only for a great or brilliant move, and for a right answer in a lesson or puzzle. The coach's mark pops onto the board.
- A level that went up counts to its new number, with a handful of confetti for a new best. One that went down stays quiet.
- A check and a brilliant move get one burst.
- Checkmate gets the splash page, about 3 seconds. A tap skips it.
- Castling, a promotion, en passant and a lost queen get a scene of about 2 seconds, only in a game that is being played. When castling, the row with the king and the rook stays in view, because the point is that both move. A lost queen spins off into the sky until only a twinkle is left. When a pawn takes her on the last row, its own crown follows in the same scene. Any other promotion has a shorter scene, enjoyed by whoever promotes; when that side does it again in the same game, only the change itself is shown. En passant plays the reason as well: the pawn runs two squares past the other one and is caught on the square it skipped, and the words beside the board say the rule. An even trade is an ordinary capture with a burst.
- A scene has one stage, one timing and the same letters for everybody, so the chess stays clear. The payoff belongs to the friend. Castling means being safe behind a wall, and each friend builds one from what it has: ears, a box, toast (`castled` in `src/friend-costumes.js`). Pon has his sunglasses. In the other scenes everybody gets the same thing and handles it differently: a crown for a promotion, the caught pawn for en passant, a handkerchief for a lost queen (`src/friend-moments.js`). A game that is won lets everybody do the one thing that never works, and a game that is lost gives everybody a place to hide.
- One idea on the board at a time. Beside a judgement the only arrow is what its title is about, in red for a threat. A better move is shown from the position before, after a tap.
- A taken piece is knocked up, shows itself, and flies to the pile at the top. The player's own pieces do it more slowly. The computer answers only after it has landed. The newest piece in the pile stands out until the next move, and the player's own capture until the player moves again, and the words say what was taken.
- The game waits for a scene, a tap ends it, and the words beside the board stay as they are.
- Nothing flashes, and nothing loops except a blink. With reduced motion everything is still.

## Battles

A capture can be a short fight on the board itself (`src/battle.js`, the fighters in `src/fighters.js`): the two pieces come alive, one strikes, and the other goes down on its square. The board stays in view, without a page, a word or a shake, and it is over in about a second.

- Each piece strikes the way it moves: a knight goes up and over along its L and sits down, a pawn pokes with a fork, a bishop slides in hat first, a rook comes like a train, a queen whirls and slaps with a slipper, and a king takes one step and lifts one finger. The joke has to work without words.
- Fighters are the board's own pieces with a face. They stand on their base and hop, because pieces have no legs. What they wear is in their side's color, since white and black don't say whose piece it is.
- What flies off and the way to the pile are the same as for any capture (`src/touches.js`, `src/taken.js`), so nothing happens twice.
- **Battle scenes** is a setting of the player, under More in a game and in Settings. **Important only** is a queen, or a piece that is really lost, never an even trade or taking back. **Off** also switches off the scene of a lost queen. Castling, promotion, en passant and checkmate stay, because they are not about taking.
- One scene for one move, and one tap ends it.
- It starts on **Every capture**. The loser always ends up beside the square, away from the blow, or flat under the knight.

## Sound

Recorded sounds, one family for every look: warm wooden toys on a wooden board, close by, in a dry quiet room. Melodies are played on a marimba, note by note, from three recorded bars (`src/wood-sounds.js`). They travel inside the page as one packed recording (`src/sounds.mp3`), so they work offline, and are read when the app opens, before the first tap. Until then, or where a browser can't read them, the app makes simpler ones itself: `src/comic-sounds.js` for the comic look, and Classic in `src/sound.js`. A new sound needs both. Silent mode on an iPhone mutes everything, and the app respects that.

The recordings were made with ElevenLabs, whose terms don't allow handing them out as loose sound files. So only the packed file is here, and it is not free to reuse. `tools/pack-sounds.js` cuts, evens out and packs the takes.

- An ordinary move is one soft knock of wood, the shortest and softest sound there is. It has three takes, and never plays the same one twice in a row. So does a capture.
- A capture is a firmer clack with a small thud. Check and promotion climb on the marimba.
- Good news sparkles upward, bad news sinks.
- Castling and a lost queen have their own sounds, smaller than checkmate's.
- Only checkmate gets the biggest sounds: a slam, a swish, a click for each way out, then a fanfare or a dark chord.
- Every sound goes with something visible, so nothing is lost with the sound off.

## App icon

Pon on yellow sun rays that fill the icon to its edges. It is always bright: there is no dark version. An iPhone set to dark icons makes a flat background color black, and a page can't switch that off, so the rays are shaded and no flat color lies behind Pon. `node tools/make-icons.js` draws it from `src/cast.js`, so run that when Pon changes.

## Calm comes first

These rules are older than the comic look, and they win:

- While playing there is a way out, the board edge to edge, one thing to read, and a row of tools.
- The coach is silent on ordinary moves.
- Every criticism has a button that shows why on the board.
- The first lesson never names a square: it points at the board. A star is where to go, dots are where the piece can go, stripes are where the king can't.

New parts follow the same split. The "who is ahead" graph is a thin strip with one bar for each move: up in blue when you lead, down in the rival's color (the cape) when they do, with a face beside each half and pale bars while it is about even. It has one size and one place on every move, whatever is said below it, because it is also the handle for going through the game. The stops of "Next highlight" are small marks on the strip itself: a red ? on the lower edge for your mistake, a ?! beside it in its own color for a missed chance, a ! on the upper edge for a move played well. In a long game they shrink rather than overlap, and lose their letter. While a finger holds it only the marker, the board and one short line follow: no marks, sounds or flying pieces until the finger lets go. The reason for a move that isn't allowed is an ordinary balloon, not a shout.

## Holding the player's hand

- **Holds your hand** is the coach setting for learning (`full` in saved data). The coach stops at big moments, and points out danger before the player moves (`src/danger.js`). **Marks only** and **Silent** leave the player to it.
- On those two the teacher never steps into a game by himself. A remark waits behind "Why?", castling and the lesson's reminders pass without a word, and a move that isn't allowed is answered by the board: the piece shakes its head, and an arrow shows what is in the way. The words come at the third try in the same position, said by the player's own friend. Nothing stops the game there either: no question at a big moment and no checkmate countdown. The one exception is a move that would throw a won game away by stalemate, which is held back on Marks only too. It never counts as help. Whatever the player asks for (Hint, Danger check, a mark) still brings the teacher.
- The first help in a game that counts asks before it is given, because it costs the change of the level: one short question, the way back first. After that the game no longer counts, so nobody asks again. The game remembers which help it was, and says so when it doesn't count.
- He says what is in danger and what attacks it, never what to do about it. Only a checkmate they have ready, or a piece that is lost for real when the line is played out. A loose pawn is not worth an interruption.
- When the player picks up a piece, the squares where it would be lost get a warning sign on red (`src/unsafe.js`). On a piece they could take, the sign sits in the corner. The first tap on such a square says who takes the piece there, with one red arrow, and the second tap goes there. Dragging shows the same on the way and never stops the move.
- A sign has to be true. A fair trade, bait that wins something back and a known gambit get none, pawns count too, and a good square is never pointed out. A piece that loses its guard when another one leaves is not shown yet; the coach stops for that after the move.
- Each danger is said once, with one red arrow. If it is still there on the next move, only the red square stays.
- The level means "what I can do alone", so these games never change it, also when the setting is turned off halfway. A game counts if the coach was switched off before he helped with anything.
- A second estimate, never shown, finds a fair opponent for these games (`updateHelped` in `src/player.js`). It moves along when the level changes, and starts over after a new placement test.
- Say so in one short line where people wonder: at the setup, at the end of the game, and under Progress while the last game didn't count. Every third such game suggests one that counts, without pushing.

## Daily puzzles

- Every puzzle has a difficulty, and the player has a puzzle level on the same scale (`src/daily.js`). Each answer moves it, and only then is the next one picked. A set starts a little easy and ends a little hard, and gets easier after a miss. `tests/daily.test.js` plays made-up players of several strengths to keep it free of jumps.
- A puzzle is a moment from a real game: where it can, it opens with the rival's move, and he answers on the board.
- The title is the task in plain words: what can be won, what is in danger, or "Take the knight?". It never names the trick.
- The kinds follow what goes wrong in the player's own games. Two in a row are of different kinds.
- Every move that does the job counts. A wrong one shows what happens next, never the answer, and there is another try. Only "Take it" or "Leave it" has one try, because the second would give it away.
- After an answer stands the reason, and where the level went. Nothing else.

## Endings

- The player picks the pieces. Each tile shows them, with how hard it is in a word, and a check mark once it was won.
- The known method comes first, on the board: one sentence, then the moves that do it. Then the player does it from a new position.
- Every start is a win, and the rival defends as well as he can. `tests/endings.test.js` plays the method out from new positions.
- The squares their king can still reach are the box, in green. It shows with a hint, in the demonstration and when the king got out, not all the time.
- A hint names the step first, then the piece, then the move, and all three come from the same move (`stepOf` in `src/ending-method.js`).
- Any move that still wins is fine. Only a much bigger box is pointed out, with the way back beside it. A pawn move that makes it a draw stops the game.
- The engine plays two bishops, and bishop and knight. The words still say which step its move belongs to.

## How the game stands

- Beside the taken pieces stands "You're ahead", "You're behind" or "Even", never a number: a number doesn't say whose lead it is. Each row starts with the face of whoever took those pieces, as on the timeline. The words keep one width, so the rows stay where they are. Late in a game a phone gives up the arrow first, then the name of the move, the faces, and at last the count of the highlights, never the words or a piece.
- A tap on the taken pieces opens a small note on top of the board: a title and one short line, never a paragraph (`src/standing.js`). It is the lead in points with the extra pieces of each side drawn, or, when it matters, whether it is a draw or close to one. The full words are in the label for screen readers. The same words are at the top of More. They never open by themselves, and nothing moves for them.
- They come from the pieces and the rules, so looking is not help and every coach setting has them, also Silent. They never name a move.
- Only on **Holds your hand** does the coach add what the engine sees, and only where the count tells the wrong story (`judgeCount` in `src/judge.js`). Then the game doesn't count, like any game with that help.
- "Hard to win" and "almost never" are as far as it goes. Without a proof it never says that a game is won or drawn.

## Finding your way

- Whatever opens on top of the walk-through (a line that plays, trying a move, finishing a position) has **Back to review** at the left end of the bottom row, always in the same place and the same size.
- The walk-through has one bottom row, and it stays: Previous, Next, the big button, More. While a line plays, only Previous and Next make room for the way back.
- In the walk-through the coach's buttons stand in one row right above it. The one with the ▶ is always first and plays what the coach's words are about. Opening "Why?" or playing a line never moves or hides them (`tests/e2e/walk.js`).
- The top left corner is the way out. An arrow names the screen it goes back to. A cross leaves something that has no screen behind it, like a game.
- The bottom row beside a board has one height, with tools or with buttons, and the board stays where it is when a game starts (`tests/e2e/layout.js`).
- On a menu, the next step and the way back are as wide as the page. A button inside a box is as wide as the box. Two buttons side by side have one size. The two that end a form share one row.
- In a question the safe answer comes first and is the bright one.
- A list never scrolls inside a page. A long one starts short, with "Show all".
- One word, one meaning. **Back to …** returns to a screen. **Previous** and **Next** walk through the game. **Show …** plays moves on the board to watch, and says which: **Show mistake**, **Show better move**. **Let me find it** is the player's turn to look for that better move, so it stands right behind the button that shows it. Never write "it" on a button when the button before it doesn't say what "it" is. A line that plays has arrows without words, **Pause**, **Continue** and **Watch again**. **Play again** is a new game. **Try again** is another go at a move.
- The button at the right end of the timeline is the speed of everything that plays by itself: Slow, Normal, Fast. It changes at a tap, also while moves play, and its size never changes (`tests/e2e/speed.js`). `src/pace.js` is the only place that turns a step into time. No speed leaves out a move, lets the next one come before a piece has arrived, or takes words away before they can be read. In the review a tap on the board holds the moves.
- A screen goes back to where it was opened from, and its tab stays lit: a game from the list under Progress is still Progress after its review.
- A side step from the review doesn't repeat what the review explains already.

## Words on menus and settings

- A `?` marks something that went wrong, a `?!` a missed chance. The board, the timeline and the lists use the same signs.
- A clear label comes first. Add a description only if someone needs it to decide or act, and keep it to one short line.
- Never explain why the app works the way it does. A reason that a developer needs goes in a code comment.
- Always say what can be lost: before something is deleted or replaced, and where the games are kept.
- This is about menus, settings and lists. The coach still gives the reason for every move he judges.

## Settings

- The level graph (`src/level-chart.js`) has quiet lines at round levels and a dot for each game that counted. A tap or a sideways drag reads one game, in a line that has its room before anyone taps, and a second tap opens it. What isn't known about an old game is left out. The first games are dashed: the app was finding the level, the player wasn't climbing.
- Won is the good color of the look, lost is red, a draw stays plain, on the dots and as a tag in the list. The word is always there too. Beside it is whoever won: the player's own friend, the rival, or both, smaller, after a draw (`winnerPicture` in `src/app.js`).
- Progress is about the player and their games: the level, the games, and keeping them safe. What changes how the app behaves, and what is rarely needed, is in **Settings**, one tap from Progress: the placement test, restoring a backup, bringing in a game. Progress keeps one line that the games are only on this device, with the backup beside it.
- The order is what people change most first: coach, sound, battle scenes, look. More in a game shows the first three with the same words and controls (`playChoices` in `src/app.js`). Add a new setting there, not in a place of its own.
- A setting is always a row of choices with the current one marked, never a button whose words change. The speed beside the timeline is the one exception, because it is needed while moves play and has no room for three. The same choice is a row in Settings.

## Installing

- The guide shows one picture for each step, with a red ring around what to tap. The pictures look like the phone, not like the comic, because they have to be recognized.
- It is offered before the first game, when there is nothing to carry over, and below the setup after the first game until someone says "Not now". It always stays under Progress, and in the installed app Settings has the way to move games over. It never shows during a game.
- On an iPhone, an iPad and in Safari on a Mac the installed app can't see what was saved in the browser. The guide says so by starting with "Copy my games". Copying takes nothing away, and pasting asks before it replaces anything.
- Safari moves its buttons between versions. The steps for each are in `src/install.js`; check them after every new iOS.

## What's new

- `CHANGELOG.md` is the only list. The build puts it into the app, and players read it with **What's new** under Progress.
- Every release that a player would notice adds a line in the same push, under the day it goes live (UTC, `date -u +%F`), newest day first: `- One short sentence.`
- The page shows only the latest five big things, each as a picture with a few words. Everything else waits behind one button. A line is big when it names a picture, `- [puzzles] Up to 45 letters.` (the names are in `src/news-pictures.js`). Use it for what most players would enjoy trying, at most once or twice a day. Fixes and details never get one.
- Say what the player gets, in everyday words and up to 75 letters, without explaining it. Nothing about the code, and nothing about who asked for it or who plays.
- One line for each thing, as it is now. When a later release finishes or fixes something from the same day, change its line instead of adding one.
- `node tools/check-news.js` compares with `origin/main`, and the same check runs before publishing. If nobody would notice a change, a commit message says so: `No news: <why>`.
- Two people adding a line at once don't conflict: git keeps both (`.gitattributes`).
- A small dot on Progress and on the button is the only sign, and only a big thing turns it on. It is gone once the list was opened, it never shows on a screen with a live board, and someone who opens the app for the first time doesn't get one.

## Adding a look

`src/looks.js` lists the looks, and a player picks one in Settings. For new colors, add a set to `src/comic-colors.css`, an entry with `colors` in `LOOKS`, and its name in `LOOK_NAMES` in `src/store.js`. A look with other shapes needs:

1. A stylesheet scoped to `:root[data-look=style]`, added in `tools/build.js`.
2. An entry in `LOOKS` with its sounds, and its name in `LOOK_NAMES` in `src/store.js`.
3. Scenes that extend `MateScene`, `CastleScene`, `QueenScene`, `PromotionScene` and `PassingScene`, if big moments move differently.

Then run `node tests/e2e/layout.js name`.
