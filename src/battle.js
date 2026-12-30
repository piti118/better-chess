// A capture as a short battle, seen from the side: the two pieces face each other, one strikes, the other goes down.
// Each piece fights the way it moves on the board. The player's piece always stands on the left, so it is clear who was lost.
import { h, s } from './dom.js';
import { Scene, bits, shake } from './drama.js';
import { drawFighter } from './fighters.js';
import { moveTo, pieceColor, lastCapture, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING } from './chess.js';

const NAMES = { [PAWN]: 'pawn', [KNIGHT]: 'knight', [BISHOP]: 'bishop', [ROOK]: 'rook', [QUEEN]: 'queen', [KING]: 'king' };
const FLOOR = 640, STAND = 368, HORIZON = 500, LEFT = 205, RIGHT = 590; // in the 800 by 800 of the board; STAND is the size of a fighter
const page = (...parts) => s('svg', { class: 'page', viewBox: '0 0 800 800' }, ...parts);
const path = (kind, d, more = {}) => s('path', { class: kind, d, ...more });
const point = (x, y, r, angle) => `${(x + Math.cos(angle) * r).toFixed(1)} ${(y + Math.sin(angle) * r).toFixed(1)}`;
const star = (x, y, inner, outer, points) => `M${bits(points * 2, (i) => point(x, y, i % 2 ? inner : outer * (0.84 + ((i * 37) % 10) / 32), (i / points) * Math.PI)).join('L')}Z`;

// The ground is a chess board that runs away to the horizon, and other pieces watch from there.
function scenery() {
  const rows = [HORIZON, 540, 610, 720, 880], edge = (i, y) => 400 + (i - 5) * (90 + (y - HORIZON) * 0.42);
  const tiles = rows.slice(1).flatMap((bottom, r) => bits(10, (i) => path(`tile ${(i + r) % 2 ? 'odd' : ''}`, `M${edge(i, rows[r])} ${rows[r]}H${edge(i + 1, rows[r])}L${edge(i + 1, bottom)} ${bottom}H${edge(i, bottom)}Z`)));
  const crowd = bits(13, (i) => { const x = i * 68 - 8, y = HORIZON - 58 - ((i * 47) % 5) * 9; return `M${x - 30} ${HORIZON}Q${x - 10} ${y + 40} ${x - 12} ${y + 18}A22 22 0 1 1 ${x + 12} ${y + 18}Q${x + 10} ${y + 40} ${x + 30} ${HORIZON}Z`; }).join('');
  const rays = bits(16, (i) => { const a = Math.PI + ((i + 0.5) / 16) * Math.PI; return `M400 ${HORIZON}L${point(400, HORIZON, 900, a - 0.045)}L${point(400, HORIZON, 900, a + 0.045)}Z`; }).join('');
  return page(path('sky', 'M0 0H800V800H0Z'), path('rays', rays), path('crowd', crowd), ...tiles, path('rim-line', `M0 ${HORIZON}H800`));
}

export class BattleScene extends Scene {
  // m is the capture. isMine: the player's piece strikes. isQuick: without the stand-off, for when every capture has a battle.
  constructor({ board, sound, m, isMine, isQuick, onEnd }) {
    super({ board, sound, onEnd }, 'battle');
    const { pos } = board.view, { piece } = lastCapture(pos), taker = pos.board[moveTo(m)];
    Object.assign(this, { isMine, isQuick, dir: isMine ? 1 : -1 });
    this.layer.append(scenery());
    this.front = page(); // shadows and trails, behind the fighters
    this.layer.append(this.front);
    this.loser = this.fighter(piece, !isMine); this.taker = this.fighter(taker, isMine);
    this.plates = [this.plate(piece, !isMine), this.plate(taker, isMine)];
    this.enter();
    this.endAt(ATTACKS[taker & 7](this, this.taker, this.loser, isQuick ? 170 : 620));
  }

  fighter(piece, isMine) {
    const x = isMine ? LEFT : RIGHT, turn = h('div', { class: `turn ${isMine ? 'right' : 'left'}` }), el = h('div', { class: 'stand', style: `left:${(x - STAND / 2) / 8}%;top:${(FLOOR - STAND * 0.97) / 8}%` }, turn);
    const fighter = { el, x, pose: (name) => { turn.innerHTML = drawFighter(piece, isMine, name); } };
    fighter.pose('ready'); this.layer.append(el);
    return fighter;
  }
  plate(piece, isMine) {
    const el = h('div', { class: `plate ${isMine ? 'mine' : 'theirs'}` }, `${isMine ? 'Your' : 'Their'} ${NAMES[piece & 7]}`);
    this.layer.append(el);
    return el;
  }

  // Both slide in from their own side.
  enter() {
    this.keep(this.layer.animate([{ clipPath: 'polygon(0 42%,100% 58%,100% 58%,0 42%)' }, { clipPath: 'polygon(0 -20%,100% 0,100% 120%,0 100%)' }], { duration: 170, easing: 'steps(4)' }));
    for (const { el, x } of [this.loser, this.taker]) this.keep(el.animate([{ transform: `translateX(${x === LEFT ? -90 : 90}%)` }, { transform: 'none' }], { duration: 200, easing: 'steps(5)' }));
    this.sound.play('dash');
  }

  // frames: [part of the time, x and y from where it stands, turn, width, height]. x points at the other one, y points up.
  act({ el }, delay, duration, frames, steps = Math.max(3, Math.round(duration / 45))) {
    const keyframes = frames.map(([offset, x, y, turn = 0, wide = 1, high = 1]) => ({ offset, transform: `translate(${(x * this.dir * 100) / STAND}%,${(-y * 100) / STAND}%) rotate(${turn * this.dir}deg) scale(${wide},${high})` }));
    this.keep(el.animate(keyframes, { delay, duration, easing: `steps(${steps})`, fill: 'forwards' }));
  }

  shadow(x) { const el = s('ellipse', { class: 'shadow', cx: x, cy: FLOOR + 2, rx: 165, ry: 20 }); this.front.append(el); return el; }

  // The moment it lands: a star, a shake, a word, and the loser's name crossed off.
  strike(x, y, word) {
    const boom = page(path('hit-star', star(x, y, 150, 300, 13)), path('hit-star inner', star(x, y, 105, 210, 13)));
    boom.style.transformOrigin = `${x / 8}% ${y / 8}%`;
    this.front.after(boom);
    this.keep(boom.animate([{ transform: 'scale(.3)' }, { transform: 'scale(1.12)', offset: 0.5 }, { transform: 'none' }], { duration: 200, easing: 'steps(4)' }));
    this.keep(shake(this.board, 11));
    const el = h('b', { class: 'word shorter', style: 'top:15%' }, h('span', {}, word));
    this.layer.append(el);
    el.firstChild.animate([{ transform: 'scale(2.4)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 190, easing: 'steps(4)' });
    this.at(130, () => this.crossOff(this.plates[0]));
  }
  crossOff(plate) {
    const line = h('i');
    plate.append(line);
    this.keep(line.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: 120, easing: 'steps(3)' }));
  }
}

// How each piece strikes. `start` is when it may begin. Each returns when the page can close.
const ATTACKS = {
  // Up and over, like its move on the board, and down on its seat.
  [KNIGHT](scene, me, other, start) {
    const { dir, sound, isQuick } = scene, across = Math.abs(other.x - me.x), high = 330;
    const crouch = isQuick ? 70 : 150, rise = 170, over = isQuick ? 130 : 240, drop = 130, up = start + crouch, top = up + rise, above = top + over, hit = above + drop;
    if (!isQuick) scene.act(other, 240, 330, [[0, 0, 0], [0.25, 0, 0, -3], [0.5, 0, 0, 3], [0.75, 0, 0, -3], [1, 0, 0]]);
    scene.act(me, start, crouch, [[0, 0, 0], [1, -14, 0, -7, 1.14, 0.8]]);
    scene.act(me, up, rise, [[0, -10, 0, -10, 0.84, 1.2], [1, 0, high, -8]]);
    scene.act(me, top, over, [[0, 0, high, 6], [1, across, high, 12]]);
    scene.act(me, above, drop, [[0, across, high, 0, 0.92, 1.1], [1, across, 46, 0, 0.9, 1.14]], 3);
    scene.at(up, () => { sound.play('leap'); me.pose('leap'); });
    const trail = (from, to) => scene.front.append(path('way', `M${from}L${to}`), path('way top', `M${from}L${to}`)), roof = FLOOR - high - 130;
    scene.at(top, () => {
      other.pose('scared'); trail(`${me.x} ${FLOOR - 40}`, `${me.x} ${roof}`);
      const shadow = scene.shadow(other.x);
      shadow.style.transformOrigin = `${other.x}px ${FLOOR}px`;
      scene.keep(shadow.animate([{ transform: 'scale(.2)' }, { transform: 'none' }], { duration: over + drop, easing: 'steps(6)' }));
    });
    scene.at(above, () => trail(`${me.x} ${roof}`, `${other.x} ${roof}`));
    // The pancake lies in front, so its face can be seen.
    scene.at(hit, () => { sound.play('bonk'); other.pose('flat'); me.pose('proud'); scene.layer.append(other.el); scene.strike(other.x, FLOOR - 120, 'BONK!'); });
    if (!isQuick) scene.at(hit + 480, () => { sound.play('flag'); other.pose('flag'); });
    scene.act(me, hit, 260, [[0, across, 40, 0, 1.2, 0.72], [0.45, across, 74, 0, 0.95, 1.08], [1, across, 46]]);
    scene.act(other, hit, 260, [[0, 0, 0, 0, 0.8, 1], [0.5, 0, 0, 0, 1.18, 0.9], [1, 0, 0]]);
    return hit + (isQuick ? 420 : 900);
  },
};
export const hasBattle = (taker, loser) => (taker & 7) === KNIGHT && (loser & 7) === PAWN;
