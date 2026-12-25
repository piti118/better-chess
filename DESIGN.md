# Design rules

Better Chess is drawn like a comic: ink outlines, flat colors and paper balloons. Red means "look here". The same drawings come in several color sets. Clear sky (blue and yellow) is the one the app opens with.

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
| `--light`, `--dark`, `--last-light`, `--last-dark` | Board squares, always flat: a pattern behind the pieces is distracting |
| `--field`, `--rays` | Behind the coach. The field changes with the mood, so a blunder and a checkmate never share a color |
| `--ground`, `--ground-rays` | The checkmate splash page |
| `--coat`, `--mane`, `--scarf` | The coach |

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
- No soft shadows, gradients or see-through panels. Depth is a flat shade, lines or a solid offset.

## The coach's face

An ink-drawn knight with a scarf (`src/cast.js`), always looking at the words. It has six moods, and each has a cause:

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

## Sound

Made in the page with Web Audio, so there are no files. `src/comic-sounds.js` has the comic set, and Classic keeps its own in `src/sound.js`.

- An ordinary move is a pen tap: the shortest sound there is, under a tenth of a second.
- A capture is a small punch. Check and promotion get a short brass call.
- Good news sparkles upward, bad news sinks.
- Only checkmate gets the big sounds: a slam, a swish, pen strokes for each way out, then a fanfare or a dark chord.
- Every sound goes with something visible, so nothing is lost with the sound off.

## App icon

The coach's calm face in Clear sky colors on the banner rays. `node tools/make-icons.js` draws it from `src/cast.js`, so run that when the face changes.

## Calm comes first

These rules are older than the comic look, and they win:

- While playing there is a way out, the board edge to edge, one thing to read, and a row of tools.
- The coach is silent on ordinary moves.
- Every criticism has a button that shows why on the board.

New parts follow the same split. The "who is ahead" graph is an ink shape on a flat strip: black above the middle when you lead, red below it when they do. The reason for a move that isn't allowed is an ordinary balloon, not a shout.

## Adding a look

`src/looks.js` lists the looks, and a player picks one under Progress. For new colors, add a set to `src/comic-colors.css`, an entry with `colors` in `LOOKS`, and its name in `LOOK_NAMES` in `src/store.js`. A look with other shapes needs:

1. A stylesheet scoped to `:root[data-look=style]`, added in `tools/build.js`.
2. An entry in `LOOKS` with its sounds, and its name in `LOOK_NAMES` in `src/store.js`.
3. A scene that extends `MateScene`, if big moments move differently.

Then run `node tests/e2e/layout.js name`.
