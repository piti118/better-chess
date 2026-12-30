// The sounds of the comic look. The louder the moment, the bigger the sound: a move is a pen tap, checkmate is a full page.
// Notes and knocks are written as in sound.js. A brush is a swish of air or a pen stroke:
// [start in seconds, length, loudness, frequency, frequency it slides to].
export const COMIC_SOUNDS = {
  move: { knocks: [[0.02, 300, 0.3]], brushes: [[0, 0.05, 0.05, 2600, 1400]] },
  capture: { knocks: [[0.03, 210, 0.6]], notes: [[0.03, 170, 0.13, 0.26, 'sine', 55]], brushes: [[0, 0.06, 0.12, 900, 2600]] },
  check: { knocks: [[0, 260, 0.4]], notes: [[0.04, 740, 0.09, 0.11, 'brass'], [0.13, 1109, 0.2, 0.11, 'brass']] },
  promotion: { knocks: [[0, 260, 0.4]], notes: [[0.04, 523, 0.08, 0.09, 'brass'], [0.11, 659, 0.08, 0.09, 'brass'], [0.18, 784, 0.08, 0.09, 'brass'], [0.25, 1047, 0.32, 0.12, 'brass']] },
  // A sparkle for something good, a sinking chord for something bad.
  right: { notes: [[0, 1047, 0.09, 0.119, 'triangle'], [0.05, 1319, 0.09, 0.119, 'triangle'], [0.1, 1568, 0.09, 0.136, 'triangle'], [0.15, 2093, 0.3, 0.153, 'triangle']] },
  wrong: { knocks: [[0, 90, 0.35]], notes: [[0, 208, 0.42, 0.083, 'brass', 185], [0, 294, 0.42, 0.06, 'brass', 262], [0, 104, 0.45, 0.12, 'triangle', 92]] },
  win: { notes: [[0, 523, 0.1, 0.135, 'brass'], [0.12, 523, 0.1, 0.135, 'brass'], [0.24, 784, 0.5, 0.162, 'brass'], [0.24, 659, 0.5, 0.108, 'brass'], [0.24, 1047, 0.5, 0.095, 'brass']] },
  lose: { notes: [[0, 392, 0.2, 0.17, 'brass', 370], [0.22, 349, 0.2, 0.17, 'brass', 330], [0.44, 294, 0.6, 0.187, 'brass', 247]] },
  draw: { notes: [[0, 440, 0.12, 0.171, 'brass'], [0.16, 440, 0.3, 0.171, 'brass']] },
  // The checkmate scene, one sound for each step.
  slam: { knocks: [[0, 100, 0.9], [0.03, 70, 0.8]], notes: [[0, 150, 0.5, 0.42, 'sine', 34]], brushes: [[0, 0.3, 0.3, 1800, 160]] },
  beam: { notes: [[0, 180, 0.2, 0.14, 'brass', 1500]], brushes: [[0, 0.2, 0.352, 500, 5200]] },
  shut: { brushes: [[0, 0.06, 0.528, 3600, 1500], [0.07, 0.06, 0.528, 3000, 1200]] },
  fall: { knocks: [[0, 130, 0.7], [0.12, 110, 0.35]], notes: [[0, 150, 0.22, 0.26, 'sine', 50]] },
  // Castling and a lost queen.
  dash: { brushes: [[0, 0.22, 0.3, 700, 3800]] },
  stomp: { knocks: [[0, 130, 0.7]], notes: [[0, 130, 0.24, 0.3, 'sine', 44]] },
  leap: { notes: [[0, 220, 0.42, 0.09, 'brass', 880]], brushes: [[0, 0.4, 0.22, 600, 4200]] },
  castled: { knocks: [[0, 90, 0.9], [0.04, 65, 0.7]], notes: [[0, 392, 0.14, 0.09, 'brass'], [0.15, 523, 0.55, 0.1, 'brass'], [0.15, 659, 0.55, 0.08, 'brass'], [0.15, 784, 0.55, 0.08, 'brass'], [0, 110, 0.4, 0.3, 'sine', 40]] },
  launch: { notes: [[0, 260, 0.75, 0.12, 'triangle', 2300]], brushes: [[0, 0.7, 0.25, 900, 6000]] },
  twinkle: { notes: [[0, 2093, 0.12, 0.1, 'triangle'], [0.08, 2637, 0.45, 0.11, 'triangle'], [0.08, 3136, 0.45, 0.05, 'triangle']] },
  // A battle: a hollow knock on the head with a wobble after it.
  bonk: { knocks: [[0, 240, 0.9]], notes: [[0, 640, 0.2, 0.34, 'triangle', 330], [0, 150, 0.26, 0.3, 'sine', 48], [0.16, 260, 0.11, 0.16, 'triangle', 430], [0.28, 430, 0.12, 0.1, 'triangle', 290]], brushes: [[0, 0.08, 0.2, 2600, 700]] },
  hop: { brushes: [[0, 0.12, 0.2, 500, 1500]] },
  poke: { knocks: [[0, 420, 0.7], [0.05, 560, 0.25]], brushes: [[0, 0.07, 0.3, 4200, 1800]] },
  knock: { knocks: [[0, 300, 0.9], [0.09, 380, 0.5], [0.17, 340, 0.3]] },
  crash: { knocks: [[0, 160, 0.9], [0.05, 230, 0.7], [0.12, 190, 0.4]], brushes: [[0, 0.2, 0.3, 1400, 300]] },
  whirl: { brushes: [[0, 0.1, 0.22, 700, 2200], [0.1, 0.1, 0.24, 900, 2800], [0.2, 0.12, 0.28, 1100, 3600]] },
  slap: { knocks: [[0, 520, 0.8], [0.04, 300, 0.4]], brushes: [[0, 0.09, 0.6, 3400, 1100]] },
  boop: { knocks: [[0, 330, 0.4]], notes: [[0.17, 520, 0.28, 0.1, 'sine', 210]] },
  triumph: {
    knocks: [[0, 80, 0.7]],
    notes: [[0, 392, 0.12, 0.1, 'brass'], [0, 523, 0.12, 0.09, 'brass'], [0.16, 392, 0.1, 0.09, 'brass'], [0.16, 523, 0.1, 0.08, 'brass'],
      [0.3, 523, 1.1, 0.1, 'brass'], [0.3, 659, 1.1, 0.09, 'brass'], [0.3, 784, 1.1, 0.1, 'brass'], [0.3, 1047, 1.2, 0.09, 'brass'], [0.3, 65, 0.7, 0.24, 'sine', 48]],
    brushes: [[0.3, 0.9, 0.09, 7000, 4500]],
  },
  defeat: { knocks: [[0, 70, 0.7]], notes: [[0, 147, 1.1, 0.12, 'brass', 139], [0, 208, 1.1, 0.09, 'brass', 196], [0, 294, 1, 0.06, 'brass', 277], [0.05, 62, 1.1, 0.26, 'sine', 41]] },
};
