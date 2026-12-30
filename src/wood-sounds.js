// The recorded sounds, one family for every look: warm wooden toys on a wooden board, and a marimba for the melodies.
// Each hit: [start in seconds, clip or note, loudness, speed]. A list of clips means that one of them is picked, never the
// same twice in a row, so that a long game doesn't sound like a machine. A note like 'C5' is played on the marimba.
const MOVE = ['tock1', 'tock2', 'tock3'], CAPTURE = ['clack1', 'clack2', 'clack3'];
const strum = (start, notes, loud, step = 0.018) => notes.map((note, i) => [start + i * step, note, loud]);
const run = (start, notes, loud, step) => strum(start, notes, loud, step);
// Two notes in turn, getting softer: how a marimba holds a chord.
const roll = (start, notes, loud, step, times) => Array.from({ length: times }, (_, i) => [start + i * step, notes[i % notes.length], loud * (1 - i / times)]);

export const WOOD_SOUNDS = {
  move: [[0, MOVE, 0.45]],
  capture: [[0, CAPTURE, 0.8], [0.055, 'thud', 0.4]],
  check: [[0, MOVE, 0.4], [0.03, 'G5', 0.4], [0.13, 'C6', 0.5]],
  promotion: [[0, MOVE, 0.4], ...run(0.04, ['C5', 'E5', 'G5', 'C6'], 0.42, 0.075), [0.34, 'E6', 0.4], [0.34, 'G5', 0.25]],
  right: [...run(0, ['G5', 'C6'], 0.36, 0.08), [0.16, 'E6', 0.42]],
  wrong: [[0, 'G4', 0.38], [0.15, 'D#4', 0.42]],
  win: [[0, 'G4', 0.4], [0.12, 'C5', 0.4], [0.24, 'E5', 0.42], [0.42, 'D5', 0.36], ...strum(0.54, ['C5', 'E5', 'G5', 'C6'], 0.36)],
  lose: [[0, 'G4', 0.45], [0.2, 'F#4', 0.45], [0.4, 'F4', 0.45], ...strum(0.64, ['E4', 'C4', 'G3'], 0.36, 0.03)],
  draw: [...strum(0, ['E4', 'G4'], 0.36, 0), ...strum(0.2, ['E4', 'G4'], 0.36, 0)],
  // The checkmate scene, one sound for each step.
  slam: [[0, 'slam', 1.1], [0, 'thud', 0.7, 0.7]],
  beam: [[0, 'swish', 0.75]],
  shut: [[0, 'click', 0.75]],
  fall: [[0, 'topple', 0.9]],
  triumph: [
    [0, 'thud', 0.8], ...strum(0, ['G4', 'C5', 'E5'], 0.3), ...strum(0.16, ['G4', 'C5', 'E5'], 0.28), [0.3, 'slam', 0.6],
    ...strum(0.3, ['C4', 'G4', 'C5', 'E5', 'G5'], 0.28), ...run(0.42, ['C6', 'D6', 'E6', 'G6'], 0.24, 0.05), ...roll(0.66, ['C6', 'G5'], 0.26, 0.065, 12),
  ],
  defeat: [[0, 'slam', 0.7, 0.75], ...strum(0, ['C3', 'D#4', 'F#4'], 0.42, 0.03), [0.42, 'thud', 0.5, 0.8], ...strum(0.42, ['B2', 'D4', 'F4'], 0.4, 0.03), ...roll(0.9, ['C3', 'G3'], 0.3, 0.09, 7)],
  // Castling, a promotion, en passant and a lost queen.
  dash: [[0, 'slide', 0.6]],
  stomp: [[0, 'thud', 0.9]],
  leap: [[0, 'whistle', 0.45]],
  castled: [[0, 'gate', 0.9], ...strum(0.14, ['C4', 'G4', 'C5', 'E5'], 0.34, 0.03)],
  launch: [[0, 'rocket', 0.65, 1.2]],
  twinkle: [[0, 'G6', 0.22], [0.08, 'C7', 0.26]],
  // The battles. They can play for every capture, so they stay short.
  bonk: [[0, 'bonk', 0.7]],
  hop: [[0, 'hop', 0.4]],
  poke: [[0, 'poke', 0.55]],
  knock: [[0, 'skittle', 0.7]],
  crash: [[0, 'crunch', 0.75]],
  whirl: [[0, 'twirl', 0.5, 1.45]],
  slap: [[0, 'slipper', 0.8]],
  boop: [[0, 'boop', 0.5]],
};

const BARS = { bar4: 60, bar5: 72, bar6: 84 }, STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// The recorded marimba bar that is nearest to a note, and how much faster or slower to play it.
export function barFor(note) {
  const [, letter, sharp, octave] = note.match(/^([A-G])(#?)(\d)$/), pitch = 12 * (Number(octave) + 1) + STEPS[letter] + (sharp ? 1 : 0);
  const [clip, own] = Object.entries(BARS).reduce((best, bar) => (Math.abs(bar[1] - pitch) < Math.abs(best[1] - pitch) ? bar : best));
  return { clip, speed: 2 ** ((pitch - own) / 12) };
}
