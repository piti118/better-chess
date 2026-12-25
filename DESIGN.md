# Design rules

Better Chess is drawn like a black-and-white comic. The page is ink on paper, and red means "look here".

## The idea

One material, two volumes. An ordinary move is a quiet panel. Checkmate is a splash page drawn with the same ink, lines and lettering. If a big moment needs something that a small moment never uses, it belongs to a different app.

## Color

| Token | Use |
| --- | --- |
| `--paper` | Inside anything drawn: balloons, panels, the board |
| `--pen` `#121212` | Outlines, text on paper, black pieces |
| `--blood` `#d8220f` | The thing to look at: the mistake, the attack, the key word in a title, a count |
| `--blush` `#ffd3ca` | A light red for the last move, a chosen square and a waiting task |
| `--dots` | Printed gray: dark squares and shade. There is no flat gray |

At night the page around the drawings turns black. The drawings stay paper.

Color never carries a meaning alone. A mistake is a red star with `??`, a good move has its own sign, and a square the king can't use has stripes.

## Lettering

- **Dela Gothic One**: titles, short words, sound-effect words. Never a whole sentence of explanation.
- **Shantell Sans**: everything the coach says, and all buttons.
- A coach title marks one word in red, the piece or idea it is about.
- Only a blunder, a mistake, a great move and a brilliant move get slanted sound-effect lettering.

Both fonts use the SIL Open Font License. The texts are in `static/font-licenses.txt`, which has to ship with the app.

## Shapes

- What the coach says is in a balloon. What the app lists or plays out is in a box with square corners.
- Outlines are 2.5 to 3 px, and corners are slightly uneven.
- No soft shadows, gradients or see-through panels. Depth is dots, lines or a solid red offset.

## The coach's face

An ink-drawn knight with a red scarf (`src/cast.js`), always looking at the words. It has six moods, and each has a cause:

| Mood | When |
| --- | --- |
| calm | Nothing to say, or a reason for an ordinary move |
| think | They are thinking, a puzzle, a hint, a danger check |
| shock | Your mistake or blunder |
| spark | A great or brilliant move, a puzzle solved |
| win / lose | The game is over |

It only takes space that is left over. Words and buttons come first, so on a small screen with a long reason it is not there. It never blinks, waves or moves by itself.

## Motion

- Drawn on few frames: `steps()`, not smooth easing.
- An ordinary move gets four short speed lines, for less than half a second.
- A check, a promotion and a brilliant move get one burst.
- Checkmate gets the splash page, about 3 seconds. A tap skips it.
- Nothing flashes, and nothing loops. With reduced motion everything is still.

## Calm comes first

These rules are older than the comic look, and they win:

- While playing there is a way out, the board edge to edge, one thing to read, and a row of tools.
- The coach is silent on ordinary moves.
- Every criticism has a button that shows why on the board.

New parts follow the same split. The "who is ahead" graph is an ink shape on a dotted strip: black above the middle when you lead, red below it when they do. The reason for a move that isn't allowed is an ordinary balloon, not a shout.

## Adding a look

`src/looks.js` lists the looks, and a player picks one under Progress. A new look needs:

1. A stylesheet scoped to `:root[data-look=name]`, added in `tools/build.js`.
2. An entry in `LOOKS`, and its name in `LOOK_NAMES` in `src/store.js`.
3. A scene that extends `MateScene`, if big moments move differently.

Then run `node tests/e2e/layout.js name`.
