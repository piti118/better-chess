// What the friends wear and how they feel in it. Each has a shape, a way to sit and one flaw of its own, and keeps the flaw
// in every feeling. `castled` is no feeling: it is how each one gets behind a wall when the king is safe. A costume gives its layers from back to front: behind, then the head with the face in it, and over.
import { at, both } from './draw.js';
import { FEELINGS } from './expressions.js';
import { INK, PAPER, CREAM, shape, round, line, fine, flat, tilted, moved, slides, gaze, dot, blush, stroke, wideEye, stream } from './friend-parts.js';

const base = (fill) => shape('M62 208q58 17 116 0 11 3 11 12 0 11-12 12-57 9-114 0-12-1-12-12 0-9 11-12z', fill);
const ZZZ = 'M206-12h18l-18 18h18M232-40h13l-13 13h13', SNORES = `<path style="fill:none;stroke:#fff;stroke-width:15" d="${ZZZ}"/>${line(ZZZ)}`;
const flag = (x, y, color) => line(`M${x} ${y}v-46`) + shape(`M${x} ${y - 46}l34 11-34 13z`, color);
const FANG = at('M126 156l5 9 4-13z', 'teeth');

// Sharp and pleased with itself. The tail is far too big, and it gives away every feeling the face tries to hide.
function fox({ mood, perk, arms }) {
  const orange = '#ff8126', navy = '#2b3a70', mint = '#1cc8b4';
  const [furry, tip] = mood === 'shock' ? ['M140 208l22 14 10-8 22 12 6-14 24 2 0-16 20-8-8-16 14-14-14-12 12-18-16-8 6-22-18-4 2-22-20 2-4-22-18 8-12-16 0 26-14 6 8 22-14 16 10 20z', 'M244 98l-12-4 6-22-18-4 2-22-20 2-4-22-18 8-12-16 0 26-8 5 10 16 14-8 10 16 14-8 10 18z']
    : perk === 'up' ? ['M140 208q40 22 66 0 30-6 26-32 24-14 12-38 18-20 2-40 10-24-10-38-4-26-26-32 6 20-6 38-18 16-14 40-6 50-50 102z', 'M246 98q10-24-10-38-4-26-26-32 6 20-6 38-10 8-13 22 12-6 18 6 10-10 18 0 8-8 19 4z']
      : perk === 'down' ? ['M140 216q8-36 46-38 32-2 48 18 10 14 8 32-16 2-34 0-44 4-68-12z', 'M206 228q0-14 12-16-4-14 12-22 14 16 12 38-18 2-36 0z']
        : ['M136 214q66 22 94-30 20-46 0-88-14-30-48-46 12 24 6 48-12 22-10 48-4 38-42 68z', 'M236 110q-14-42-54-60 12 24 6 48-3 6-5 12 14-8 22 4 14-14 31-4z'];
  const limb = {
    down: both(shape('M92 184q-34-2-46 16-4 14 10 19 14 4 34-6l-2-13q-10 6-18 4 6-7 24-6z', orange) + round(90, 207, 11, 10, navy)),
    up: both(shape('M92 208q-46-8-68-44l18-12q20 26 56 32z', orange) + shape('M18 170q-14-22 2-34 18-2 28 20z', navy)),
    cheeks: both(shape('M72 214q-24-20-14-50l22 2q0 20 12 34z', orange) + round(66, 160, 13, 14, navy)),
  }[arms];
  // The plan for exactly this, drawn long before the game.
  const plan = slides(tilted(-4, 120, 200, shape('M44 172h152v60H44z', '#2f6fd8') + '<path style="fill:none;stroke:#fff;stroke-width:4" d="M74 222v-32h10v8h10v-8h10v32M136 222v-32h10v8h10v-8h10v32M104 206h32M112 222v-8q8-8 16 0v8"/>' + both(round(42, 204, 13, 14, navy))), 80);
  const ear = tilted(mood === 'shock' ? 8 : { up: -5, down: -40 }[perk] ?? 0, 62, 62, shape('M34 98Q24 40 32-4q42 18 66 60z', orange) + flat(shape('M30 34Q29 14 32-4q16 6 31 21-16 2-33 17z', navy)) + line('M34 98Q24 40 32-4q42 18 66 60') + fine(shape('M46 74q-4-20 0-36 18 8 28 24z', '#ffb7c4')));
  const sly = (dx, mouth) => `${blush(66, 150)}${[92, 148].map((x) => `${gaze(x + dx, 131, 9.5)}${at(`M${x - 17} 108h36v13h-36z`, 'cover')}`).join('')}${stroke('M76 119l31 3M165 115l-32 4')}${mouth}`;
  const aside = `${stroke('M78 126q14 8 28 0M134 126q14 8 28 0')}${stroke('M80 108l24-6M160 100l-22-2')}`;
  return {
    size: 'translate(-9 4) translate(120 180) scale(.92) translate(-120 -180)', tilt: { up: 4, down: -3 }[perk] ?? -5, place: 'translate(120 134) scale(.92) translate(-120 -134)', wood: CREAM,
    behind: [shape(furry, orange), shape(tip, CREAM), shape('M88 170h64q2 28 22 46-54 14-108 0 20-18 22-46z', orange), shape('M106 178h28q6 24-14 36-20-12-14-36z', CREAM), shape('M156 176l34-12-2 16 14 8-46 4z', mint), base(navy), arms === 'down' ? limb : ''],
    head: [both(ear), shape('M120 186q-40-2-62-26l-30 6 8-20-24-8q22-14 24-40 6-54 84-54t84 54q2 26 24 40l-24 8 8 20-30-6q-22 24-62 26z', orange),
      shape('M120 98q-20-22-48-12-28 12-22 48 10 42 70 44 60-2 70-44 6-36-22-48-28-10-48 12z', CREAM), flat(both(round(90, 66, 9, 6, CREAM)))],
    // Whatever happens, this fox saw it coming. Crying is only something in the eye.
    face: {
      castled: sly(3, stroke('M101 151q21 13 39-7') + FANG),
      calm: sly(3, stroke('M101 151q21 13 39-7') + FANG), hum: sly(-5, stroke('M113 155q7-8 14 0')), proud: FEELINGS.proud + FANG,
      side: sly(8, stroke('M108 156l26-5')),
      teary: `${blush(66, 152)}${aside}${at('M78 134q-8 12 0 18 9 2 10-7 0-6-10-11z', 'drop')}${stroke('M124 156q8-7 15 0')}`,
      lose: `${stream(92, 128, 40, 13)}${stream(148, 128, 40, 13)}${aside}${at('M126 157a6 7 0 1 0 12 0 6 7 0 1 0-12 0z', 'mouth')}${stroke('M150 154l9-3M151 163l8 2')}`,
      shock: `${wideEye(92, 126, 25)}${wideEye(148, 126, 25)}${at('M98 156l10 6 8-6 8 6 8-6 10 6v9l-10-5-8 6-8-6-8 6-10-6z', 'teeth')}`,
    }[mood],
    over: [shape('M84 174q36 18 72 0l7 11q-17 13-43 13t-43-13z', mint), arms === 'down' ? '' : limb, mood === 'castled' ? plan : ''],
  };
}

// A very small person in a very big bear. The hood keeps sliding over one eye, and nobody has ever seen the hands.
function bear({ mood, perk, arms }) {
  const brown = '#d08a4a', shade = '#b36f35', green = '#2fa866', isHome = mood === 'castled', isHiding = isHome || ['lose', 'shock', 'nervous'].includes(mood);
  const ear = (x, drop) => round(x, 28 + drop, 27, 27, brown) + round(x, 30 + drop, 13, 13, CREAM), drop = { up: -7, down: 9 }[perk] ?? 0;
  const foot = both(round(56, 207, 31, 26, brown) + flat(round(56, 212, 15, 12, CREAM) + round(38, 195, 5.5, 5.5, CREAM) + round(56, 190, 5.5, 5.5, CREAM) + round(74, 195, 5.5, 5.5, CREAM)));
  const cuff = (x, y, turn) => tilted(turn, x, y, round(x, y, 17, 10, CREAM) + flat(round(x, y, 9, 4, INK))); // the end of a sleeve, with nobody in it
  const limb = {
    down: both(shape('M62 142q-40 10-50 52-6 24-16 26l28 10q18-22 22-42 8-14 22-20z', brown) + cuff(10, 224, 18)),
    up: both(shape('M66 172Q20 164 14 118q-2-8-12-12l10-26q32 8 32 38 4 26 34 30z', brown) + cuff(4, 92, -62)),
    cheeks: both(shape('M52 190q-34-34-10-86l32 8q-14 34 6 64z', brown) + cuff(60, 104, 14)),
  }[arms];
  // Three ways for the hood to sit: over one eye, over nearly everything, and pulled down by both sleeves.
  const edge = isHome ? 'M56 158Q120 176 184 158' : mood === 'lose' ? 'M56 130Q120 146 184 130' : isHiding ? 'M56 108Q120 124 184 108' : 'M57 97Q126 82 181 140';
  const hood = (isHome ? flat(round(120, 116, 74, 50, brown)) : '') + flat(shape(`${edge}q13-10 13-30 0-52-76-52-70 0-72 44 0 12 3 20z`, brown)) + line(edge);
  const eye = (x) => ({ greedy: `<circle class="paper" cx="${x}" cy="132" r="24"/>${at(`M${x} 114l6 11 12 2-8 9 1 12-11-5-11 5 1-12-8-9 12-2z`, 'gold')}`, spark: `<circle class="fill" cx="${x}" cy="132" r="23"/>${at(`M${x} 113l5 14 14 5-14 5-5 14-5-14-14-5 14-5z`, 'shine')}`, grin: '' })[mood];
  const resting = `${blush(70, 153, 13)}${gaze(92, 134, 11)}${dot(148, 134, 11)}`;
  return {
    tilt: isHiding ? 0 : 5, place: 'translate(120 122) scale(.8) translate(-120 -138)', wood: '#ffe2b8',
    behind: [shape('M120 104c62 0 94 50 94 90 0 30-40 38-94 38s-94-8-94-38c0-40 32-90 94-90z', brown), shape('M120 148c34 0 54 22 54 48 0 24-24 34-54 34s-54-10-54-34c0-26 20-48 54-48z', CREAM), foot],
    head: [ear(48, drop), ear(192, drop + (perk === 'up' ? 3 : 8)), shape('M120 8c60 0 94 30 94 78 0 50-38 78-94 78s-94-28-94-78c0-48 34-78 94-78z', brown),
      shape('M120 74c42 0 66 16 66 42 0 28-28 42-66 42s-66-14-66-42c0-26 24-42 66-42z', '#ffe2b8')],
    face: {
      castled: ' ', calm: `${resting}${stroke('M112 156q8 7 16 0')}`, hum: `${resting}<circle class="mouth" cx="120" cy="158" r="5"/>`,
      greedy: `${eye(92)}${eye(148)}${at('M102 158q18 7 36 0-1 24-18 24t-18-24z', 'mouth')}`, spark: `${blush(66, 158, 12)}${eye(92)}${eye(148)}${at('M102 158q18 7 36 0-1 24-18 24t-18-24z', 'mouth')}`,
      lose: `${stream(88, 150, 44, 18)}${stream(152, 150, 44, 18)}${stroke('M106 172q7-9 14-1 7 8 14-1')}`,
      nervous: `${wideEye(94, 144, 17, 6)}${wideEye(146, 144, 17, 6)}${stroke('M108 172l6-5 6 6 6-6 6 5')}`,
      shock: `${wideEye(92, 148, 24)}${wideEye(148, 148, 24)}`,
    }[mood],
    front: [hood, flat(shape('M120 26q34 0 40 24 0 24-40 24t-40-24q6-24 40-24z', CREAM)), line('M120 26q34 0 40 24 0 24-40 24t-40-24q6-24 40-24z'), flat(round(120, 40, 15, 10, INK) + round(115, 37, 5, 3, PAPER)), fine(line('M120 50v8M108 60q12 8 24 0')),
      perk === 'down' || isHome ? fine(line('M58 52q8-8 16 0M166 52q8-8 16 0')) : flat(both(round(66, 48, 8, 10, INK) + round(63, 44, 3, 3, PAPER))), fine(line('M168 22l10 8M178 18l-8 14'))],
    over: [shape('M62 150q58 24 116 0 8 12 2 24-60 22-120 0-6-12 2-24z', green), shape('M150 168l24-6 14 38-26 10z', green), fine(line('M164 200l3 9M174 197l3 8')), limb, isHome ? SNORES : ''],
  };
}

// The widest of them all, and dressed for every accident in the water, because this frog can't swim.
function frog({ mood, perk, arms }) {
  const green = '#86d63c', dark = '#3f9a45', pink = '#ff5f9e', yellow = '#ffc91f', isUp = perk === 'up', isLost = mood === 'lose';
  const googly = (x, r, side) => {
    const ball = round(x, 52, r + 11, r + 11, green) + round(x, 52, r, r, PAPER), ink = (dx, dy, size) => `<g class="pupil">${flat(round(x + dx, 52 + dy, size, size * 1.1, INK) + round(x + dx - size * 0.3, 52 + dy - size * 0.4, size * 0.35, size * 0.35, PAPER))}</g>`;
    if (mood === 'dizzy') return ball + fine(line(`M${x - 9} 43l18 18M${x + 9} 43l-18 18`));
    if (['win', 'proud', 'feast', 'castled'].includes(mood)) return ball + line(`M${x - 13} 57q13-18 26 0`);
    if (isUp || mood === 'gulp') return ball + ink(0, 0, r * 0.26);
    return ball + ink(side * 7, perk === 'down' ? 9 : 2, r * 0.48) + (perk === 'down' || ['side', 'cool', 'think'].includes(mood) ? shape(`M${x - r} 53a${r} ${r} 0 0 1 ${r * 2} 0z`, dark) : '');
  };
  const float = (x, y) => round(x, y, 17, 13, yellow) + fine(line(`M${x - 8} ${y - 9}q-4 9 0 18`));
  const limb = {
    down: both(shape('M52 176q-34 4-36 24 4 14 20 10 14-10 28-12z', green) + float(38, 188)),
    up: both(shape('M60 190q-46-4-58-48 2-14 16-12 14 26 48 34z', green) + tilted(48, 26, 158, float(26, 158))),
    cheeks: both(shape('M56 206q-28-22-14-52 14-8 22 4-2 18 14 32z', green) + float(48, 182)),
  }[arms];
  const spout = isUp ? fine(shape('M206 6q-20-22-30-6 10 0 14 14M214 4q-2-30 14-24-2 8-4 24M218 10q20-14 24 6-10-2-18 8z', '#8fdcff')) : '';
  const ring = isLost ? 'M120 196c54 0 88 6 88 16s-34 14-88 14-88-4-88-14 34-16 88-16z' : 'M120 176c54 0 88 9 88 27s-34 29-88 29-88-11-88-29 34-27 88-27z';
  const stripes = isLost ? 'M52 200l24-3 8 28-22-1zM188 200l-24-3-8 28 22-1zM106 196h28v30h-28z' : 'M50 183l25-5 9 51-26-4q-22-8-24-24zM190 183l-25-5-9 51 26-4q22-8 24-24zM105 176h30l3 56h-36z';
  const water = shape('M10 224q12-10 24 0t24 0 24 0 24 0 28 0 24 0 24 0 24 0q22 18-14 19H26q-34-1-16-19z', '#4fb4f2');
  const fort = slides(shape('M22 230V166h26v14h24v-14h30v14h36v-14h30v14h24v-14h26v64z', '#f7d58b') + shape('M102 230v-20q18-20 36 0v20z', dark) + fine(line('M40 200h22M178 200h22M58 214h22M160 214h22')) + moved(7, 0, water), 80);
  const eyes = (r) => gaze(80, 126, r) + gaze(160, 126, r);
  return {
    tilt: 0, place: 'translate(120 130) scale(1.02 .96) translate(-120 -132)', wood: '#ffe0b0',
    behind: [spout, line('M206 128q20-6 16-40l-6-72'), shape('M206 6h18l3 26h-18z', pink), shape('M206 32h21l7 58q0 40-28 44l-4-14q14-8 12-28z', yellow), arms === 'down' ? limb : '', mood === 'castled' ? flag(215, 6, pink) : ''],
    head: [googly(66, 31, -1), googly(176, 24, 1), shape('M120 62c66 0 104 22 104 66 0 48-44 66-104 66S16 176 16 128c0-44 38-66 104-66z', green), flat(round(110, 76, 4, 5, INK) + round(130, 76, 4, 5, INK)),
      shape('M120 88c52 0 82 12 82 44 0 34-34 48-82 48s-82-14-82-48c0-32 30-44 82-44z', '#ffe0b0')],
    face: {
      castled: `${blush(58, 148, 13)}${stroke('M66 130q13-16 26 0M148 130q13-16 26 0M92 148q28 14 56 0')}`,
      calm: `${blush(58, 148, 13)}${eyes(9.5)}${stroke('M92 148q28 9 56 0')}`, hum: `${blush(58, 148, 13)}${eyes(9.5)}<circle class="mouth" cx="120" cy="150" r="7"/>`,
      feast: `${stroke('M66 126q13-16 26 0M148 126q13-16 26 0')}<ellipse class="cheek full" cx="72" cy="152" rx="25" ry="20"/><ellipse class="cheek full" cx="168" cy="152" rx="25" ry="20"/>${stroke('M104 152q16 8 32 0')}`,
      gulp: `${wideEye(80, 124, 20, 5)}${wideEye(160, 124, 20, 5)}${stroke('M88 156q8-9 16-1t16 0 16-1 16 1')}`,
      lose: `${stroke('M66 124q14 11 28 0M146 124q14 11 28 0')}${stream(80, 130, 62, 20)}${stream(160, 130, 62, 20)}${at('M100 160q20-16 40 0-20 7-40 0z', 'mouth')}`,
      shock: `${wideEye(78, 128, 28)}${wideEye(162, 128, 28)}${at('M94 162q26-12 52 0 0 10-26 10t-26-10z', 'mouth')}`,
    }[mood],
    over: [shape(ring, PAPER), flat(shape(stripes, pink)), line(ring), isLost ? fine(line('M44 214l12-4M92 222l6-8M150 222l-6-8M196 214l-12-4')) + water : '', arms === 'down' ? '' : limb, mood === 'castled' ? fort : ''],
  };
}

// Asleep, always. The costume is the one that pays attention, and it does all the worrying.
function owl({ mood, perk, arms }) {
  const purple = '#8a68e6', light = '#c3adff', pink = '#ff8fbe', yellow = '#ffc91f', y = 78;
  const big = (x, r, side) => {
    const disc = round(x, y, r, r, PAPER), ink = (dx, dy, size) => `<g class="pupil">${flat(round(x + dx, y + dy, size, size, INK) + round(x + dx - size * 0.35, y + dy - size * 0.4, size * 0.32, size * 0.32, PAPER))}</g>`;
    const lid = (low) => shape(`M${x - r} ${y + low}a${r} ${r} 0 0 1 ${r * 2} 0z`, light), arc = (up) => line(`M${x - r * 0.55} ${y + (up ? 7 : -3)}q${r * 0.55} ${up ? -22 : 20} ${r * 1.1} 0`);
    const drops = fine(shape(`M${x - r * 0.45} ${y + 6}h${r * 0.9}v${mood === 'lose' ? 74 : 16}q${-r * 0.45} 14 ${-r * 0.9} 0z`, '#8fdcff'));
    return {
      win: disc + arc(true), proud: disc + arc(true), feast: disc + arc(true), wink: side < 0 ? disc + ink(0, 0, r * 0.52) : disc + arc(false),
      greedy: disc + fine(shape(`M${x} ${y - r * 0.8}l7 14 15 2-11 11 3 16-14-8-14 8 3-16-11-11 15-2z`, yellow)), spark: round(x, y, r, r, INK) + flat(shape(`M${x} ${y - r * 0.8}l6 ${r * 0.6} ${r * 0.6} 6-${r * 0.6} 6-6 ${r * 0.6}-6-${r * 0.6}-${r * 0.6}-6 ${r * 0.6}-6z`, PAPER)),
      dizzy: disc + fine(line(`M${x} ${y}q6-8 11 1 1 13-13 13-17-2-16-17 4-19 21-18 20 4 19 22`)), shock: round(x, y, r + 4, r + 4, PAPER) + ink(0, 0, 5), gulp: disc + ink(0, 0, 6), nervous: disc + ink(side * 3, 2, 6),
      wince: disc + line(side < 0 ? `M${x - 10} ${y - 12}l20 12-20 12` : `M${x + 10} ${y - 12}l-20 12 20 12`), side: disc + ink(12, 8, r * 0.35) + lid(2), cool: disc, think: disc + ink(9, -9, r * 0.45), grin: disc + ink(2, 6, r * 0.42) + lid(-2), castled: disc + ink(side * -3, 8, r * 0.42) + lid(0),
      teary: round(x, y, r, r, PAPER) + ink(0, -2, r * 0.7) + drops, lose: disc + ink(0, -10, r * 0.4) + drops + lid(-8),
    }[mood] ?? disc + ink(side * -4, 2, r * 0.56);
  };
  const wing = {
    // Two wings shut like a gate, with a lock on it. The one inside sleeps on.
    castled: shape('M206 126q12 60-10 90-40 12-76 4v-98q50-8 86 4z', light) + fine(line('M148 142v62M176 142v60')),
    down: shape('M182 128q36 24 26 74-10 14-22 8-24-14-26-50z', light) + fine(line('M190 180q4 14 0 26')), cheeks: shape('M180 200q32-22 20-68-14-12-24 0-6 34-22 50z', light),
    up: shape('M172 160q26-8 40-52 12-8 20 4l-4 12 10 2-8 12 8 6-14 8 4 8q-18 34-48 34z', light),
  }[mood === 'castled' ? mood : arms];
  const lock = slides(line('M108 164v-10q12-20 24 0v10') + shape('M98 162h44v34H98z', yellow) + flat(round(120, 175, 5, 5, INK) + shape('M117 176h6l2 12h-10z', INK)), -90);
  const tuft = tilted({ up: -10, down: 30 }[perk] ?? 0, 186, 44, shape('M152 40q34-4 56-34 8 40-8 70z', purple));
  const cap = tilted({ up: -4, down: 10 }[perk] ?? 0, 120, 34, perk === 'up' ? shape('M72 36Q92-8 154-22 176-12 168 36 120 20 72 36z', pink) + round(158, -20, 12, 12, PAPER) : shape('M72 36Q96-14 160-10q46 14 58 62-10 8-18 2-14-26-32-18z', pink) + round(211, 56, 13, 13, PAPER));
  const mouth = { win: 'M110 162q10 12 20 0', proud: 'M112 163q8 7 16 0', grin: 'M110 162q12 9 22-3', lose: 'M112 167q8-7 16 0', teary: 'M112 167q8-7 16 0', think: 'M113 166l14-2', side: 'M113 166l14-2' }[mood];
  const asleep = `${blush(82, 157, 9)}${mood === 'shock' ? `${wideEye(98, 147, 11, 4)}${stroke('M132 148q9 7 18 0')}` : stroke('M89 146q9 8 18 0M133 146q9 8 18 0')}${mouth ? stroke(mouth) : '<ellipse class="mouth" cx="120" cy="165" rx="5" ry="4"/>'}`;
  const bubble = mood === 'shock' ? stroke('M142 160l8-5M144 168l10 0M141 175l8 5') : `<g>${at(`M126 166q4-${perk === 'up' ? 22 : 13} ${perk === 'up' ? 24 : 15}-${perk === 'up' ? 18 : 11}a${perk === 'up' ? 15 : 9} ${perk === 'up' ? 15 : 9} 0 1 1-${perk === 'up' ? 10 : 6} ${perk === 'up' ? 24 : 15}z`, 'drop')}</g>`;
  return {
    size: perk === 'up' ? '' : 'rotate(4 120 220)', tilt: 0, place: '', wood: CREAM,
    behind: [both(shape('M84 214l-8 16 14-4 6 8 8-8 12 4-4-16z', yellow))], 
    head: [both(tuft), shape('M120 24c54 0 84 40 88 100 4 64-24 98-88 98s-92-34-88-98c4-60 34-100 88-100z', purple), shape('M120 122c36 0 56 18 56 48 0 34-22 50-56 50s-56-16-56-50c0-30 20-48 56-48z', CREAM), fine(line('M98 194q6 7 12 0M130 194q6 7 12 0M114 206q6 7 12 0'))],
    face: asleep + bubble,
    front: [big(78, 37, -1), big(160, 31, 1), mood === 'cool' ? shape('M36 62q84-14 164 0l-6 28q-12 22-36 20-26-2-30-26h-18q-4 26-34 28-28 0-36-22z', INK) + flat(shape('M54 70h20l-14 24zM144 70h18l-14 22z', PAPER)) : '', shape('M108 96h24q0 18-12 26-12-8-12-26z', yellow), cap],
    over: [both(wing), mood === 'castled' ? lock + moved(6, -4, SNORES) : ''],
  };
}

// Hardly any bunny at all, under ears made of a pair of striped socks. One of them never stays up, whatever the clothes peg does.
function bunny({ mood, perk, arms }) {
  const rose = '#ffb8d2', deep = '#f0508c', isCrying = ['lose', 'teary'].includes(mood), tip = mood === 'shock' ? -26 : 4;
  // Each ear is one thick line, drawn from its tip, so both are as wide and have the same stripes, also around a bend.
  const layer = (d, color, width, more = '') => `<path d="${d}" style="fill:none;stroke:${color};stroke-width:${width};stroke-linecap:round;${more}"/>`;
  const ear = (d) => layer(d, INK, 41) + layer(d, rose, 31) + layer(d, deep, 31, 'stroke-linecap:butt;stroke-dasharray:9 17;stroke-dashoffset:18');
  const isHome = mood === 'castled'; // both ears make a gate, and for once the peg holds
  const left = isHome ? ear('M134-4C96-16 78 30 88 96') : tilted(perk === 'down' ? -58 : 0, 88, 94, ear(`M82 ${tip}Q80 44 90 96`));
  const right = ear(isHome ? 'M106-4C144-16 162 30 152 96' : isCrying ? 'M160 138C190 130 204 112 202 84 200 38 150 34 150 78' : perk === 'up' ? `M158 ${tip}Q160 44 150 96` : 'M203 92C207 62 203 25 177 25 152 25 150 52 150 96');
  const peg = moved(isHome ? -34 : -2, isHome ? -92 : isCrying ? 4 : 0, tilted(isHome ? 0 : perk === 'up' ? 6 : 10, 152, 82, fine(shape('M142 62l12-2 5 44-14 2zM157 60l12 0-3 45-10 1z', '#eebf7d') + line('M146 78l20-2'))));
  const foot = both(shape('M66 214q-4-22 22-24 30 2 30 22-2 14-28 14t-24-12z', rose) + flat(round(90, 214, 12, 7, PAPER)));
  const limb = { down: both(shape('M86 176q-22 6-22 26 4 10 14 6 10-10 18-14z', rose)), up: both(shape('M84 186q-34-6-46-38 4-14 18-10 10 20 36 28z', rose)), cheeks: both(shape('M76 198q-22-16-12-40 12-10 22 0-2 16 8 26z', rose)) }[arms];
  const teeth = (y) => at(`M112 ${y}h8v12h-8zM120 ${y}h8v12h-8z`, 'teeth');
  return {
    tilt: perk ? 0 : -3, whole: 0.97, place: 'translate(120 134) scale(.8) translate(-120 -134)', wood: CREAM,
    behind: [round(172, 196, 15, 15, PAPER), shape('M92 164h56q26 22 24 48-52 16-104 0-2-26 24-48z', rose), shape('M106 172h28q16 18 12 38-26 8-52 0-4-20 12-38z', PAPER), foot, arms === 'down' ? limb : ''],
    head: [left, isCrying ? '' : right, shape('M120 72c50 0 76 24 76 60 0 38-28 54-76 54s-76-16-76-54c0-36 26-60 76-60z', rose), shape('M120 92c38 0 58 14 58 40 0 28-22 40-58 40s-58-12-58-40c0-26 20-40 58-40z', CREAM), isCrying ? '' : peg],
    face: {
      castled: `${FEELINGS.proud}${teeth(158)}`, calm: `${blush(70, 152)}${gaze(92, 128, 9.5)}${gaze(148, 128, 9.5)}${stroke('M106 148q14 8 28 0')}${teeth(152)}`, proud: `${FEELINGS.proud}${teeth(158)}`, hum: `${blush(70, 152)}${gaze(92, 128, 9.5)}${gaze(148, 128, 9.5)}<circle class="mouth" cx="120" cy="152" r="5"/>`,
      win: `${FEELINGS.win}${at('M112 149h8v10h-8zM120 149h8v10h-8z', 'teeth')}`, spark: `${FEELINGS.spark}${at('M112 151h8v9h-8zM120 151h8v9h-8z', 'teeth')}`,
      lose: `${stroke('M78 124q14 11 28 0M134 124q14 11 28 0')}${stream(92, 130, 44)}${stream(148, 130, 44)}${stroke('M108 160q12-11 24 0')}${teeth(158)}`,
      shock: `${wideEye(92, 128, 24)}${wideEye(148, 128, 24)}${at('M106 158h28v18q-14 8-28 0z', 'mouth')}${teeth(158)}`,
    }[mood],
    front: isCrying ? [right, peg] : [], // a sock is just right for wiping tears
    over: [shape('M84 172q36 14 72 0l4 12q-40 16-80 0z', deep), arms === 'down' ? '' : limb],
  };
}

// A cat with a box, or a box with a cat. It goes up and down in there, but it does not come out.
function cat({ mood, perk, arms }) {
  const fur = '#aab8e8', stripe = '#5667ad', card = '#e0a25a', dark = '#b97c3b', tape = '#ffe6ae';
  const isHome = mood === 'castled', deep = { shock: 32, lose: 34, nervous: 32, teary: 26, dizzy: 6, wince: 4, gulp: 20 }[mood] ?? (perk === 'up' ? -16 : -2), isDeep = deep >= 20;
  const ear = tilted(isDeep && mood !== 'shock' && mood !== 'gulp' ? -34 : { down: -26 }[perk] ?? 0, 66, 56, shape('M44 84Q34 30 40 2q34 14 56 46z', fur) + fine(shape('M54 56q-4-18-2-32 14 8 24 22z', '#ff9db0')));
  const box = 'M36 156q84 12 168 0l-6 70q-78 9-156 0z';
  // Shut, with a slot to look out of.
  const looksOut = shape('M64 170h112v30H64z', INK) + flat([94, 146].map((x) => round(x, 185, 13, 11, PAPER) + round(x + 3, 186, 5, 9, INK)).join(''));
  const shut = [slides(shape('M28 158V116h26v14h26v-14h26v14h28v-14h26v14h26v-14h26v42z', card), -110), shape(box, card), looksOut];
  const paw = (x, y, turn = 0) => tilted(turn, x, y, round(x, y, 18, 14, fur) + fine(line(`M${x - 6} ${y + 1}v8M${x + 5} ${y + 1}v8`)));
  const flaps = perk === 'up' || mood === 'shock' ? shape('M42 158L6 120l26-20 34 44zM198 158l36-38-26-20-34 44z', card) : shape('M42 158l-38 10 8 26 34-8zM198 158l38 10-8 26-34-8z', card);
  const mouth = (y) => stroke(`M106 ${y}q7 7 14 0 7 7 14 0`), stare = (x, dx) => `<circle class="paper" cx="${x}" cy="126" r="19"/><g class="pupil"><ellipse class="fill" cx="${x + dx}" cy="130" rx="6" ry="10"/></g>${at(`M${x - 22} 102h44v20h-44z`, 'cover')}${stroke(`M${x - 20} 122h40`)}`;
  return {
    tilt: 0, place: 'translate(120 130) scale(.98) translate(-120 -132)', wood: '#fff3df',
    behind: [arms === 'up' ? '' : shape(perk === 'down' ? 'M192 206q30 8 40-14 6-10-6-14-10-2-14 8-6 6-20 2z' : 'M190 200q48 2 44-52-2-18 10-24-4-18-22-10-14 10-10 34 0 26-22 28z', fur), shape('M40 152q80-18 160 0l-4 20H44z', dark), perk === 'up' || mood === 'shock' ? flaps : '', isHome ? flag(224, 118, '#ff6f91') : ''],
    head: isHome ? [moved(0, 74, both(ear))] : [moved(0, deep, [both(ear), shape('M120 40c56 0 90 28 90 72 0 44-34 66-90 66s-90-22-90-66c0-44 34-72 90-72z', fur), flat(shape('M108 40h9l-2 30zM123 40h9l-7 30zM94 43l8-2 4 22zM146 43l-8-2-4 22zM30 104l24 4-23 9zM210 104l-24 4 23 9zM34 128l22-2-16 14zM206 128l-22-2 16 14z', stripe)),
      shape('M120 84c40 0 66 14 66 46 0 32-26 44-66 44s-66-12-66-44c0-32 26-46 66-46z', '#fff3df')].join(''))],
    face: moved(0, deep, {
      castled: ' ', calm: `${blush(68, 152)}${stare(92, 3)}${stare(148, -3)}${mouth(150)}`, hum: `${blush(68, 152)}${stare(92, 7)}${stare(148, 7)}${mouth(150)}`, proud: `${blush(68, 150)}${stroke('M79 130q13-18 26 0M135 130q13-18 26 0')}${mouth(146)}`, side: `${stare(92, 9)}${stare(148, 9)}${mouth(152)}`,
      gulp: `${wideEye(92, 113, 20, 5)}${wideEye(148, 113, 20, 5)}`, nervous: `${wideEye(92, 108, 15, 5)}${wideEye(148, 108, 15, 5)}`,
      shock: `${wideEye(92, 105, 23)}${wideEye(148, 105, 23)}`, lose: `${stroke('M78 112q14 11 28 0M134 112q14 11 28 0M80 101q10-2 17-8M160 101q-10-2-17-8')}`,
      teary: `${[92, 148].map((x) => `<circle class="fill" cx="${x}" cy="112" r="20"/><circle class="shine" cx="${x - 7}" cy="104" r="8"/><circle class="shine" cx="${x + 8}" cy="117" r="5"/>`).join('')}`,
    }[mood] ?? FEELINGS[mood]),
    over: isHome ? shut : [shape(box, card), flat(shape('M106 161h28v66h-28z', tape)), line(box), perk === 'up' || mood === 'shock' ? '' : flaps, fine(shape('M150 184q8-10 14 0 6-10 14 0 2 12-14 22-16-10-14-22z', '#ff6f91') + line('M62 214v-24M54 198l8-9 8 9M84 215v-24M76 199l8-9 8 9')),
      mood === 'lose' ? flat(shape('M84 148h17v66q-8 10-17 0zM140 148h17v66q-8 10-17 0z', '#8fdcff')) : '',
      arms === 'up' ? both(shape('M56 166Q22 150 14 104q8-18 26-8 6 34 42 54z', fur)) : both(paw(mood === 'shock' ? 82 : 68, mood === 'shock' ? 156 : 160))],
  };
}

// Built from what the kitchen could spare. The toast says everything that a robot shouldn't feel.
function robot({ mood, perk, arms }) {
  const steel = '#d5e0f5', shade = '#9fb2d8', coral = '#ff6b5e', gold = '#ffd35c', isBurnt = ['lose', 'dizzy', 'wince'].includes(mood), rise = { shock: -34, up: -26, down: 26 }[mood === 'shock' ? mood : perk] ?? 0;
  const bread = isBurnt ? '#4b3a3a' : '#f3b964', crumb = isBurnt ? '#6d5757' : '#ffe2a6';
  const toast = (x, y, turn) => tilted(turn, x, y + 30, shape(`M${x - 26} ${y + 58}V${y + 24}q-12-20 8-26 18-6 36 0 20 6 8 26v34z`, bread) + flat(shape(`M${x - 17} ${y + 56}V${y + 24}q-9-14 5-17 12-4 24 0 14 3 5 17v32z`, crumb)));
  // Bread that knows what a tower looks like.
  const tower = (x, y, turn) => slides(tilted(turn, x, y + 30, shape(`M${x - 28} ${y + 92}V${y}h15v13h10V${y}h6 6v13h10V${y}h15v92z`, bread) + flat(shape(`M${x - 18} ${y + 90}V${y + 24}h36v66z`, crumb)) + fine(line(`M${x - 6} ${y + 50}v-10q6-8 12 0v10z`))), 70);
  const smoke = isBurnt ? line('M92 8q-10-9 0-18t0-18M150 6q-10-9 0-18') : '';
  const hose = (d) => `<path class="stroke-only" style="stroke-width:20" d="${d}"/><path class="stroke-only" style="stroke:${shade};stroke-width:9" d="${d}"/>`;
  const mitt = (x, y, turn) => tilted(turn, x, y, shape(`M${x - 15} ${y + 14}q-6-22 4-32 14-10 24 4 4 8 2 12 12-4 12 6-4 12-14 14z`, coral) + shape(`M${x - 17} ${y + 10}h32v11h-32z`, PAPER));
  const limb = { down: both(hose('M60 186q-34-2-36 14') + mitt(26, 208, 180)), up: both(hose('M58 190q-34-6-36-44') + mitt(20, 134, -8)), cheeks: both(hose('M60 206q-34-8-22-42') + mitt(48, 150, 20)) }[arms];
  const cord = perk === 'down' ? 'M178 216q20 14 36 8' : perk === 'up' ? 'M176 214q40 4 34-28t18-44' : 'M176 214q32 12 36-10t14-20', [px, py, pt] = perk === 'down' ? [216, 224, 80] : perk === 'up' ? [228, 138, 10] : [227, 182, 20];
  const plug = tilted(pt, px, py, fine(line(`M${px - 5} ${py - 14}v-9M${px + 5} ${py - 14}v-9`)) + shape(`M${px - 11} ${py - 14}h22v12q-4 8-11 8t-11-8z`, coral));
  const light = { up: gold, down: '#5b6b8f' }[perk] ?? '#4fd08a', knob = tilted({ up: 100, down: -80 }[perk] ?? 0, 199, 116, round(199, 116, 12, 12, coral) + fine(line('M199 116v-9')));
  const eyes = (low = 0) => `${gaze(92, 126 + low, 10)}${gaze(148, 126 + low, 10)}`;
  return {
    size: 'translate(120 200) scale(.94) translate(-120 -200)', tilt: { up: 0, down: 3 }[perk] ?? -2, place: 'translate(112 118) scale(.86) translate(-120 -134)', wood: '#ffdfb4',
    behind: [line(cord), plug, shape('M74 172h92l8 42q-54 10-108 0z', steel), shape('M58 206q62 14 124 0 12 4 12 12t-12 10q-62 8-124 0-12-2-12-10t12-12z', '#5b6b8f'), fine(round(104, 196, 8, 8, light) + round(128, 196, 8, 8, gold) + line('M146 190h12M146 200h12')), arms === 'down' ? limb : ''],
    head: [smoke, ...(mood === 'castled' ? [tower(88, -34, -4), tower(152, -28, 5)] : [toast(94, 6 + rise, -7), toast(150, 14 + rise, 9)]), shape('M62 48h116q34 0 36 34l4 70q0 28-34 28H56q-34 0-34-28l4-70q2-34 36-34z', steel), flat(shape('M44 60q-10 10-10 34l-2 50q-4-6-2-20l2-40q2-18 12-24z', PAPER)), fine(shape('M66 50h42v9H66zM126 50h48v9h-48z', INK)),
      shape('M66 76h92q18 0 18 18v52q0 20-18 20H66q-18 0-18-20V94q0-18 18-18z', '#ffdfb4'), knob, fine(line('M190 140h18M190 150h18')), shape('M206 74h20v16h-20z', coral)],
    face: {
      castled: FEELINGS.proud, calm: `${blush(66, 152)}${eyes()}${at('M104 146h32q0 14-16 14t-16-14z', 'teeth')}${at('M115 147v12M126 147v12', 'line')}`, hum: `${blush(66, 152)}${eyes()}<circle class="mouth" cx="120" cy="152" r="5"/>`,
      lose: `${stroke('M78 124q14 11 28 0M134 124q14 11 28 0')}${stream(92, 130, 34)}${stream(148, 130, 34)}${stroke('M104 158l8-8 8 8 8-8 8 8')}`,
      shock: `${wideEye(92, 124, 23)}${wideEye(148, 124, 23)}${at('M102 154h36v14h-36z', 'teeth')}${at('M111 155v12M120 155v12M129 155v12', 'line')}`,
    }[mood],
    over: arms === 'down' ? [] : [limb],
  };
}

// All jaw. When things go wrong it bites shut, with everything it feels inside.
function dino({ mood, perk, arms }) {
  const teal = '#1fb3a6', dark = '#0d7f86', yellow = '#ffc91f', size = { up: 1.28, down: 0.72 }[perk] ?? 1, droop = perk === 'down' ? 22 : 0, isHome = mood === 'castled', shut = { castled: 74, lose: 30, nervous: 14, wince: 8 }[mood] ?? 0;
  const spikes = [[166, 8, 24], [202, 38, 52], [218, 84, 82], [214, 132, 108]].map(([x, y, turn]) => moved(x, y, `<g transform="rotate(${turn + droop}) scale(${size})">${shape('M-22 18Q-16-22 0-22T22 18z', yellow)}</g>`)).join('');
  const claw = (x, y, turn) => moved(x, y, tilted(turn, 0, 0, fine(shape('M-3-8l17 2-13 9zM-3 4l16 8-17 3z', PAPER))));
  const limb = both({
    down: shape('M168 190q24-8 38 8 5 9-4 14-18 6-34-4z', teal) + claw(203, 200, 20), up: shape('M168 200q24-6 32-42 10-12 22-2 6 40-44 58z', teal) + claw(214, 152, -70),
    cheeks: shape('M176 212q28-14 16-52-10-10-22 0-4 26-14 40z', teal) + claw(178, 160, -110),
  }[arms]);
  const googly = (x, side) => {
    const ball = round(x, 36, 18, 18, PAPER), ink = (dx, dy, r) => `<g class="pupil">${flat(round(x + dx, 36 + dy, r, r * 1.1, INK))}</g>`;
    if (mood === 'dizzy') return ball + fine(line(`M${x - 8} 28l16 16M${x + 8} 28l-16 16`));
    if (['win', 'proud', 'castled'].includes(mood)) return ball + fine(line(`M${x - 9} 40q9-14 18 0`));
    if (perk === 'up') return ball + ink(0, 0, 5.4);
    return ball + ink(side * 4, perk === 'down' ? 9 : 3, 8) + (perk === 'down' || ['side', 'cool'].includes(mood) ? shape(`M${x - 18} 37a18 18 0 0 1 36 0z`, dark) : '');
  };
  const jaw = (shut ? flat(shape(isHome ? 'M39 84q81-24 162 0 2 46-7 78-74-18-148 0-9-32-7-78z' : `M47 90q74-18 146 0l3 ${shut}q-76-18-152 0z`, teal)) : '') + moved(0, shut, fine(shape('M46 87q74-19 148 0l-12 15-13-18-12 14-13-17-12 15-12-16-12 16-12-15-13 17-12-14-13 18z', PAPER)));
  return {
    tilt: 0, place: '', wood: '#fff0d8',
    behind: [spikes, shape('M66 220q-50 8-58-40 24 18 62 8z', teal), arms === 'cheeks' ? '' : limb, shape('M88 178q32-10 64 0 4 24 24 34-56 14-112 0 20-10 24-34z', '#8fe3d2'), base(dark)],
    head: [shape('M36 142Q18 92 38 66 40 10 92 12q24-8 46 4 72 8 72 86 0 54-20 74-70 28-140 0-12-10-14-34z', teal), fine(line('M190 104q8 4 6 14M196 130q7 4 4 13M58 58q4-10 12-14')),
      googly(84, -1), googly(140, 1), flat(round(101, 66, 4, 5, INK) + round(123, 66, 4, 5, INK)), shape('M44 88q76-20 152 0 9 78-22 90-54 14-108 0-31-12-22-90z', '#fff0d8')],
    face: {
      castled: ' ', win: `${FEELINGS.win}${at('M103 148l6 12 8-10z', 'teeth')}`, spark: `${FEELINGS.spark}${at('M106 151l5 11 8-10z', 'teeth')}`,
      lose: `${stream(92, 130, 40, 18)}${stream(148, 130, 40, 18)}${stroke('M78 124q14 11 28 0M134 124q14 11 28 0')}`,
    }[mood],
    // Paper teeth above and below, so the face looks out of the mouth of the dinosaur.
    front: [isHome ? slides(jaw, -70) : jaw,
      fine(shape('M46 186l14-15 11 17 12-13 12 17 12-13 13 15 13-15 12 13 12-17 12 13 11-17 14 15-12 13q-56 18-124 0z', PAPER))],
    over: arms === 'cheeks' ? [limb] : [],
  };
}
export const COSTUMES = { fox, frog, owl, bear, bunny, cat, dino, robot };
