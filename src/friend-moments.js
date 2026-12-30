// What each one does in a big scene: a mood, and the things that come with it. Everybody gets the same thing, a crown, a caught
// pawn or a handkerchief, and handles it in a way of their own. Castling needs the costume itself, so that is in friend-costumes.js.
// `behind` lies under the figure, `inside` in front of the face, but behind teeth and boxes, `front` over everything.
import { PAPER, INK, shape, round, line, fine, flat, moved, tilted, scaled, slides, stitched } from './friend-parts.js';

const GOLD = '#ffc91f', PINK = '#ff5f9e', STONE = '#8f7fd0';
const put = (x, y, size, turn, svg) => moved(x, y, tilted(turn, 0, 0, scaled(size, svg)));

// All three stand on, or hang from, the point they are put at.
const crown = (x, y, size = 1, turn = 0) => slides(put(x, y, size, turn, shape('M-34 0L-40-36-19-20 0-46 19-20 40-36 34 0Q0 8-34 0z', GOLD) + fine(round(0, -13, 6, 6, PINK) + round(-21, -10, 4, 4, PAPER) + round(21, -10, 4, 4, PAPER))), -110);
const pawn = (x, y, size = 1, turn = 0) => put(x, y, size, turn, shape('M-9-40h18Q9-18 21-10q5 4 4 10h-50q-1-6 4-10Q-9-18-9-40z', STONE) + round(0, -48, 18, 17, STONE)
  + flat(round(-7, -49, 6, 7, PAPER) + round(7, -49, 6, 7, PAPER) + round(-7, -48, 2.5, 3, INK) + round(7, -48, 2.5, 3, INK)));
const hanky = (x, y, size = 1, turn = 0) => put(x, y, size, turn, `<g class="waves">${shape('M0 0Q4-26 20-38 34-28 56-34 48-14 56 6 38 0 28 10 14-2 0 0z', PAPER)}${stitched('M14-24q10 6 26 2')}</g>`);

export const MOMENTS = {
  // The pawn has become more than a pawn, and nobody understands that better than another one.
  promoted: {
    pon: { mood: 'win', front: crown(112, 14, 1, -10) },
    dino: { mood: 'win', front: crown(112, 18, 0.55, -4) },
    fox: { mood: 'grin', front: crown(112, 64, 0.8, -5) + crown(226, 40, 0.6, 16) }, // brought a spare one
    bear: { mood: 'win', front: crown(122, 112, 2.3, 3) },
    frog: { mood: 'win', front: crown(122, 68, 0.8) + flat(shape('M186 144q-8-11-15-4 3 11 15 17 12-6 15-17-7-7-15 4z', PINK)) }, // so the story was true
    owl: { mood: 'win', front: crown(92, 34, 0.9, -12) + crown(120, 130, 0.42) },
    bunny: { mood: 'win', front: crown(78, 58, 0.72, -4) },
    cat: { mood: 'win', front: slides(shape('M32 206l-8-62 28 24 16-32 26 32 26-38 26 38 26-32 16 32 28-24-8 62q-88 12-176 0z', GOLD) + fine(round(120, 188, 9, 9, PINK) + round(72, 186, 6, 6, PAPER) + round(168, 186, 6, 6, PAPER)), -130) }, // the box has earned it
    robot: { mood: 'win', front: crown(95, 4, 0.72, -7) + crown(157, 12, 0.72, 9) },
  },
  // It ran past, and that was not the end of it.
  snatched: {
    pon: { mood: 'win', front: pawn(222, 148, 1, 12) },
    dino: { mood: 'proud', inside: pawn(172, 192, 0.95, 6) },
    fox: { mood: 'hum', behind: pawn(234, 116, 1, 30) }, // what pawn?
    bear: { mood: 'win', front: pawn(236, 96, 0.9, 48) },
    frog: { mood: 'win', front: `${stitched('M122 164Q176 196 232 120', INK, 25)}${stitched('M122 164Q176 196 232 120', PINK, 14)}${pawn(236, 126, 1, 14)}` },
    owl: { mood: 'win', front: pawn(120, 226, 0.95, -8) }, // something to hold on to at night
    bunny: { mood: 'win', front: line('M80 22Q120 40 160 22') + pawn(120, 84, 0.78) + fine(shape('M115 22h10v20h-10z', '#eebf7d')) },
    cat: { mood: 'proud', inside: pawn(180, 172, 1.1, 8) },
    robot: { mood: 'win', front: pawn(150, 56, 1.15, 4) },
  },
  // She was the best of us.
  farewell: {
    pon: { mood: 'teary', front: hanky(228, 78, 0.9), options: { isTeaching: true } },
    dino: { mood: 'teary', front: hanky(212, 196, 0.9) },
    fox: { mood: 'teary', front: hanky(222, 212, 0.9) }, // the face still says there was only something in the eye
    bear: { mood: 'teary', front: hanky(228, 212) },
    frog: { mood: 'teary', front: hanky(214, 12) },
    owl: { mood: 'teary', front: hanky(202, 156) },
    bunny: { mood: 'teary', front: moved(20, 48, `<g transform="scale(-1 1)">${hanky(0, 0)}</g>`) },
    cat: { mood: 'teary', front: hanky(226, 176) },
    robot: { mood: 'teary', front: moved(0, 4, hanky(112, 52, 1.3, -14)) }, // it had tissues where the toast goes
  },
};
