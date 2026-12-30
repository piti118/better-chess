// What each one does in a big scene: a mood, and the things that come with it. Everybody gets the same thing, a crown, a caught
// pawn or a handkerchief, and handles it in a way of their own. Castling needs the costume itself, so that is in friend-costumes.js.
// `behind` lies under the figure, `inside` in front of the face, but behind teeth and boxes, `front` over everything.
import { at } from './draw.js';
import { PAPER, INK, CREAM, shape, round, line, fine, flat, moved, tilted, scaled, slides, stitched } from './friend-parts.js';

const GOLD = '#ffc91f', PINK = '#ff5f9e', STONE = '#8f7fd0';
const put = (x, y, size, turn, svg) => moved(x, y, tilted(turn, 0, 0, scaled(size, svg)));

// All three stand on, or hang from, the point they are put at.
const crown = (x, y, size = 1, turn = 0) => slides(put(x, y, size, turn, shape('M-34 0L-40-36-19-20 0-46 19-20 40-36 34 0Q0 8-34 0z', GOLD) + fine(round(0, -13, 6, 6, PINK) + round(-21, -10, 4, 4, PAPER) + round(21, -10, 4, 4, PAPER))), -110);
const pawn = (x, y, size = 1, turn = 0) => put(x, y, size, turn, shape('M-9-40h18Q9-18 21-10q5 4 4 10h-50q-1-6 4-10Q-9-18-9-40z', STONE) + round(0, -48, 18, 17, STONE)
  + flat(round(-7, -49, 6, 7, PAPER) + round(7, -49, 6, 7, PAPER) + round(-7, -48, 2.5, 3, INK) + round(7, -48, 2.5, 3, INK)));
const hanky = (x, y, size = 1, turn = 0) => put(x, y, size, turn, `<g class="waves">${shape('M0 0Q4-26 20-38 34-28 56-34 48-14 56 6 38 0 28 10 14-2 0 0z', PAPER)}${stitched('M14-24q10 6 26 2')}</g>`);

const WATER = '#4fb4f2', TEAR = '#8fdcff', BREAD = '#f3b964', CRUMB = '#ffe2a6', CARD = '#e0a25a', ORANGE = '#ff8126';
const drop = (x, y, turn = 0) => put(x, y, 1, turn, fine(shape('M0-14Q14 4 0 11-14 4 0-14z', TEAR)));
const heart = (x, y, size, color) => put(x, y, size, 0, shape('M0 20Q-34-4-20-22-6-32 0-14 6-32 20-22 34-4 0 20z', color));
const sea = (top) => shape(`M-6 ${top}q11-11 21 0t21 0 21 0 21 0 21 0 21 0 21 0 21 0 21 0 21 0 21 0 21 0V222q0 16-16 16H10q-16 0-16-16z`, WATER) + fine(line(`M24 ${top + 22}q10-7 20 0M150 ${top + 28}q10-7 20 0M88 ${top + 38}q10-7 20 0`));
const puddle = fine(shape('M8 226q20-14 60-10 52-10 104 0 44-4 60 10 4 14-40 14H48q-44 0-40-14z', TEAR));
// The rival's hat, a tower.
const tower = (x, y, size, turn) => slides(put(x, y, size, turn, shape('M-34 0l-6-42h18v10h12v-10h20v10h12v-10h18L34 0Q0 8-34 0z', '#5b3fa0')), -110);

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
  // Checkmate, won: for once, what never works does work.
  champion: {
    pon: { mood: 'win', behind: shape('M84 172Q20 190 2 238q30-8 44 0 74 8 148 0 14-8 44 0-18-48-82-66z', '#c2306f'), front: tower(116, 34, 0.9, -8) }, // the rival's hat and cape
    dino: { mood: 'win', front: slides(shape('M138 158q26-26 52-20-2-20 20-32-2 16 14 20 6-12 22-14-8 20 2 34-14 28-44 26-34 4-66-14z', '#ff7a3c') + flat(shape('M160 158q20-14 34-8 2-10 12-14 2 14 16 14-10 16-28 14-20 2-34-6z', GOLD)), 40) }, // paper fire
    fox: { mood: 'win', front: drop(46, 128, -60) + drop(26, 108, -50) + drop(188, 128, 60) + drop(208, 106, 50) + heart(118, 40, 0.9, PINK) }, // and it shows
    bear: { mood: 'win', front: [[2, 78, -14], [236, 78, 14]].map(([x, y, turn]) => slides(put(x, y, 1, turn, shape('M-9 10q-10-14-6-22 5-4 8 4l0-14q5-6 8 0l0 12 2-14q6-5 8 1l-2 16q6-8 10-3-2 14-14 22z', CRUMB)), 20)).join('') }, // hands!
    frog: { mood: 'win', front: sea(182) + round(120, 62, 64, 15, PAPER) + flat(shape('M66 55l18-5 4 24-20-4zM156 50l18 5-2 15-20 4zM110 47h20l2 30h-24z', PINK)) + `<ellipse class="stroke-only" cx="120" cy="62" rx="64" ry="15"/>` }, // look, no ring
    owl: { mood: 'win', inside: flat(round(120, 158, 47, 28, '#fff3df')) + [100, 140].map((x) => round(x, 152, 11, 12, INK) + flat(shape(`M${x} 142l3 7 7 3-7 3-3 7-3-7-7-3 7-3z`, PAPER))).join('') + fine(shape('M108 169q12 6 24 0 0 16-12 16t-12-16z', INK)) }, // awake
    bunny: { mood: 'win', lift: -26, behind: flat(round(120, 232, 46, 7, '#14213d55')), front: line('M50 12Q30 0 44-14M190 12q20-12 6-26') }, // both of them stay up, and more
    cat: { mood: 'win', front: [66, 174].map((x) => round(x, 226, 17, 17, INK) + flat(round(x, 226, 8, 8, PAPER))).join('') + round(120, 192, 22, 22, PAPER) + line('M113 184l8-6v28') }, // a lap of honor
    robot: { mood: 'win', front: slides(`${heart(93, 8, 1.5, BREAD)}${heart(93, 6, 0.95, CRUMB)}${heart(158, 14, 1.5, BREAD)}${heart(158, 12, 0.95, CRUMB)}`, 70) },
  },
  // Checkmate, lost: everybody has a place to hide.
  beaten: {
    pon: { mood: 'lose', front: flat(at('M56 90q64-10 128 0 14 56-12 80-52 14-104 0-26-24-12-80z', 'suit')) + fine(line('M76 124q14 11 28 0M136 124q14 11 28 0M108 152q12-9 24 0')) + shape('M82 166h16v30q-8 10-16 0zM142 166h16v30q-8 10-16 0z', TEAR) },
    dino: { mood: 'lose', front: puddle + tilted(-18, 70, 60, fine(shape('M52 52h36v15H52zM62 42h15v35H62z', CREAM))) },
    fox: { mood: 'lose', front: shape('M232 214Q150 240 72 216 8 190 30 150q14-20 38-12 2 26 46 30 64 2 118 14 24 12 0 24z', ORANGE) + shape('M30 150q14-20 38-12 2 14 18 22-14 6-14 18-16-6-22 6-10-6-24 2-2-20 4-36z', CREAM) },
    bear: { mood: 'lose', front: slides(shape('M66 26q-22-2-20-20 4-16 22-14 6-22 32-20 22-12 38 8 24-6 28 14 22 2 18 20-4 12-18 12z', '#b9c6e6'), -40) + [34, 60, 176, 206].map((x, i) => drop(x, 44 + (i % 2) * 20)).join('') },
    frog: { mood: 'lose', front: sea(140) + fine(round(150, 116, 7, 7, PAPER) + round(164, 96, 5, 5, PAPER)) },
    owl: { mood: 'lose', front: puddle + line('M124 116L158 200q6 9 13 4t2-13') + slides(shape('M66 146Q76 104 120 102q44 2 54 44-10-9-18 0-9-10-18 0-9-10-18 0-9-10-18 0-9-10-18 0-8-9-18 0z', PINK), 40) }, // somebody thought of everything
    bunny: { mood: 'lose', front: drop(24, 84) + drop(38, 112) + drop(22, 146) + moved(-34, 128, scaled(0.45, puddle)) },
    cat: { mood: 'lose', front: shape('M32 92h176l10 134q-98 12-196 0z', CARD) + flat(shape('M108 95h24v133h-24z', '#ffe6ae')) + line('M32 92h176l10 134q-98 12-196 0z') + fine(line('M172 176v26M164 194l8 9 8-9M194 176v26M186 194l8 9 8-9')) + shape('M60 124h120v32H60z', INK) + flat([92, 148].map((x) => round(x, 140, 13, 11, PAPER) + round(x, 145, 5, 6, INK)).join('')) + shape('M84 152h16v36q-8 10-16 0zM140 152h16v36q-8 10-16 0z', TEAR) }, // upside down
    robot: { mood: 'lose', inside: shape('M66 76h92q18 0 18 18v52q0 20-18 20H66q-18 0-18-20V94q0-18 18-18z', '#22304f') + stitched('M76 104l16 14M92 104l-16 14M132 104l16 14M148 104l-16 14M96 146q16-14 32 0', TEAR, 6) },
  },
};
