// A capture as a short fight on the board itself: the piece comes alive, strikes, and the other one goes down on its
// square. The board stays in view. Each piece fights the way it moves. What flies off and the way to the pile are the
// same as for any capture (touches.js, taken.js).
import { h } from './dom.js';
import { Scene } from './drama.js';
import { landPiece } from './touches.js';
import { drawFighter } from './fighters.js';
import { moveFrom, moveTo, lastCapture, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING } from './chess.js';

const FRAME_MS = 40, UP = 100; // UP: one square, in the 800 by 800 of the board

export class BattleScene extends Scene {
  // m is the capture. isMine: the player's piece strikes. wasDropped: it already stands there, put down by hand.
  constructor({ board, sound, m, wasDropped, isMine, onEnd }) {
    super({ board, sound, onEnd }, 'battle');
    const { pos } = board.view, to = moveTo(m), capture = lastCapture(pos), taker = pos.board[to];
    this.capture = capture; this.to = board.center(to); this.from = wasDropped ? this.to : board.center(moveFrom(m)); this.square = to;
    this.loser = this.fighter(capture.piece, !isMine, this.from[0] < this.to[0]);
    // Which way the blow goes, and whoever strikes looks that way.
    this.way = this.from[0] > this.to[0] ? -1 : 1;
    this.taker = this.fighter(taker, isMine, (taker & 7) === KNIGHT || this.way < 0);
    // Where it comes from, measured from the square where it happens. Put down by hand, it takes a run of its own.
    this.run = wasDropped ? [-60 * this.way, 0] : [this.from[0] - this.to[0], this.from[1] - this.to[1]];
    this.at(ATTACKS[taker & 7](this, this.taker, this.loser, wasDropped), () => this.stop());
  }

  // Everything is measured from the square where it happens.
  fighter(piece, isMine, isLeft) {
    const el = this.actor(this.square, ''), turn = h('div', { class: isLeft ? 'turn' : '' });
    el.append(turn);
    return { el, pose: (name) => { turn.innerHTML = drawFighter(piece, isMine, name); } };
  }

  // frames: [part of the time, x and y from the square, turn, width, height]. y points down, like the board.
  act({ el }, delay, duration, frames) {
    const keyframes = frames.map(([offset, x, y, turn = 0, wide = 1, high = wide]) => ({ offset, transform: `translate(-50%,-50%) translate(${x}%,${y}%) rotate(${turn}deg) scale(${wide},${high})` }));
    this.keep(el.animate(keyframes, { delay, duration, easing: `steps(${Math.max(2, Math.round(duration / FRAME_MS))})`, fill: 'forwards' }));
  }

  strike(me) { landPiece(this.board, me.el.querySelector('svg'), this.square, 0, this.capture); }

  // The other one sees it coming.
  tremble(other, until) { this.act(other, 0, until, [[0, 0, 0], [0.25, 0, -6, 0, 1.3], [0.45, 0, -6, -5, 1.3], [0.65, 0, -6, 5, 1.3], [0.85, 0, -4, -5, 1.3], [1, 0, -4, 0, 1.3]]); }
  // The blow: from here on the one who struck is pleased, and stands on the square.
  hit(me, other, at, sound) { this.at(at, () => { this.sound.play(sound); other.pose('dizzy'); me.pose('proud'); this.strike(me); }); }
  // A point on the way: 1 is the start, 0 the square.
  on(part, more = 0) { const [x, y] = this.run, far = Math.hypot(x, y); return [x * part + (x / far) * more, y * part + (y / far) * more]; }
}

// How each piece strikes. Each returns how long the fight takes.
const AFTER_MS = 420; // time to see what happened
const ATTACKS = {
  // Up and over along its L, and down on its seat.
  [KNIGHT](scene, me, other, wasDropped) {
    const { from, to, sound } = scene, [dx, dy] = [from[0] - to[0], from[1] - to[1]], [cornerX, cornerY] = Math.abs(dx) > Math.abs(dy) ? [0, dy] : [dx, 0];
    const crouch = wasDropped ? 0 : 110, rise = wasDropped ? 160 : 200, over = wasDropped ? 80 : 150, drop = 90, top = crouch + rise, above = top + over, hit = above + drop, big = 1.7, lift = UP * 0.75;
    me.pose('leap'); other.pose('scared');
    scene.act(other, 0, hit, [[0, 0, 0], [0.2, 0, -6, 0, 1.3], [0.45, 0, -6, -5, 1.3], [0.65, 0, -6, 5, 1.3], [0.85, 0, -4, -5, 1.25], [1, 0, 0, 0, 1.25, 1.1]]);
    if (crouch) scene.act(me, 0, crouch, [[0, dx, dy], [1, dx, dy + 8, 0, 1.25, 0.8]]);
    scene.act(me, crouch, rise, [[0, dx, dy, 0, 0.95, 1.2], [1, cornerX, cornerY - lift, 8, big]]);
    scene.act(me, top, over, [[0, cornerX, cornerY - lift, 0, big], [1, 0, -lift - 12, -6, big]]);
    scene.act(me, above, drop, [[0, 0, -lift, 0, big * 0.95, big * 1.05], [1, 0, -22, 0, 1.3, 1.5]]);
    scene.at(crouch, () => sound.play('leap'));
    // The pancake lies in front, so its face can be seen.
    scene.at(hit, () => { sound.play('bonk'); other.pose('flat'); me.pose('proud'); scene.layer.append(other.el); scene.strike(me); });
    scene.act(me, hit, 200, [[0, 0, -18, 0, 1.5, 1.05], [0.5, 0, -30, 0, 1.25, 1.4], [1, 0, -24, 0, 1.3]]);
    scene.act(other, hit, 200, [[0, 0, 0, 0, 1, 1.3], [0.5, 0, 0, 0, 1.6, 1.15], [1, 0, 0, 0, 1.4, 1.3]]);
    return hit + AFTER_MS;
  },

  // One step and a poke with the fork. The other one jumps up with a yelp and lands on its back.
  [PAWN](scene, me, other) {
    const { way, sound } = scene, step = 150, hit = 330;
    me.pose('go'); other.pose('scared'); scene.tremble(other, hit);
    scene.act(me, 0, step, [[0, ...scene.on(1)], [0.5, ...scene.on(0.9, 0), 0, 1.3, 1.2], [1, ...scene.on(0.8, 12), 0, 1.3]]);
    scene.act(me, step, hit - step, [[0, ...scene.on(0.8, 12), 0, 1.3], [0.6, ...scene.on(0.8, 30), -8 * way, 1.2, 1.35], [1, ...scene.on(0.4, 10), 6 * way, 1.4, 1.2]]);
    scene.at(20, () => sound.play('hop'));
    scene.hit(me, other, hit, 'poke');
    scene.act(me, hit, 240, [[0, ...scene.on(0.4, 10), 0, 1.35], [0.4, ...scene.on(0.4, 10), 0, 1.3], [1, 0, 0, 0, 1.25]]);
    scene.act(other, hit, 330, [[0, 0, -10, 0, 1.2, 1.5], [0.5, 30 * way, -115, 40 * way, 1.4], [0.85, 70 * way, 10, 90 * way, 1.25], [1, 70 * way, 4, 84 * way, 1.2]]);
    return hit + AFTER_MS;
  },

  // Slides along the diagonal, hat first, and the other one goes round and round like a skittle.
  [BISHOP](scene, me, other) {
    const { way, sound } = scene, lean = 90, slide = 230, hit = lean + slide;
    me.pose('go'); other.pose('scared'); scene.tremble(other, hit);
    scene.act(me, 0, lean, [[0, ...scene.on(1)], [1, ...scene.on(1, 10), -12 * way, 1.2]]);
    scene.act(me, lean, slide, [[0, ...scene.on(1, 10), 30 * way, 1.3], [1, ...scene.on(0, 45), 62 * way, 1.35]]);
    scene.at(lean, () => sound.play('dash'));
    scene.hit(me, other, hit, 'knock');
    scene.act(me, hit, 200, [[0, ...scene.on(0, 40), 50 * way, 1.3], [0.4, 0, 0, -10 * way, 1.3], [1, 0, 0, 0, 1.25]]);
    scene.act(other, hit, 360, [[0, 20 * way, -10, 0, 1.3], [0.2, 40 * way, -24, 12 * way, -1.3, 1.3], [0.4, 55 * way, -28, -12 * way, 1.3], [0.6, 65 * way, -20, 14 * way, -1.3, 1.3], [0.8, 75 * way, -4, 40 * way, 1.25], [1, 80 * way, 4, 86 * way, 1.2]]);
    return hit + AFTER_MS;
  },

  // Straight ahead like a train. The other one is squeezed flat like an accordion and springs open again.
  [ROOK](scene, me, other) {
    const { run: [x, y], sound } = scene, rev = 130, rush = 200, hit = rev + rush, isAcross = Math.abs(x) > Math.abs(y), [pushX, pushY] = scene.on(0, -52);
    const thin = isAcross ? [0.4, 1.5] : [1.6, 0.45], wide = isAcross ? [1.5, 1.15] : [1.1, 1.45];
    me.pose('go'); other.pose('scared'); scene.tremble(other, hit);
    scene.act(me, 0, rev, [[0, ...scene.on(1)], [0.3, ...scene.on(1, 6), -4, 1.25], [0.6, ...scene.on(1, 10), 4, 1.25], [1, ...scene.on(1, 16), -4, 1.3, 1.2]]);
    scene.act(me, rev, rush, [[0, ...scene.on(1, 16), 0, 1.35, 1.2], [1, ...scene.on(0, 20), 0, 1.4, 1.25]]);
    scene.at(rev, () => sound.play('dash'));
    scene.hit(me, other, hit, 'crash');
    if (pushY > 0) scene.at(hit, () => scene.layer.append(other.el)); // pushed toward the player, it is in front
    scene.act(me, hit, 200, [[0, ...scene.on(0, 14), 0, 1.15, 1.45], [0.5, 0, 0, 0, 1.35, 1.2], [1, 0, 0, 0, 1.25]]);
    scene.act(other, hit, 340, [[0, pushX * 0.8, pushY * 0.8, 0, ...thin], [0.35, pushX * 1.3, pushY * 1.3, 0, ...thin], [0.55, pushX * 1.4, pushY * 1.4, 0, ...wide], [0.75, pushX * 1.4, pushY * 1.4, 6, 1.1, 1.35], [1, pushX * 1.4, pushY * 1.4, 0, 1.2]]);
    return hit + AFTER_MS;
  },

  // Whirls over, and then the slipper. The other one goes up like a coin.
  [QUEEN](scene, me, other) {
    const { way, sound } = scene, whirl = 280, hit = whirl + 80, turns = [1, -1, 1, -1, 1, -1, 1];
    me.pose('go'); other.pose('scared'); scene.tremble(other, hit);
    scene.act(me, 0, whirl, turns.map((turn, i) => { const part = i / (turns.length - 1), size = 1.1 + part * 0.35; return [part, ...scene.on(1 - part, part * 48), 0, turn * size, size]; }));
    scene.act(me, whirl, hit - whirl, [[0, ...scene.on(0, 48), -22 * way, 1.45], [1, ...scene.on(0, 26), 26 * way, 1.45]]);
    scene.at(0, () => sound.play('whirl'));
    scene.hit(me, other, hit, 'slap');
    scene.act(me, hit, 200, [[0, ...scene.on(0, 26), 20 * way, 1.4], [1, 0, 0, 0, 1.25]]);
    scene.act(other, hit, 380, [[0, 10 * way, -20, 40 * way, 1.4], [0.45, 45 * way, -150, 330 * way, 1.5], [0.85, 75 * way, 8, 630 * way, 1.25], [1, 75 * way, 4, 624 * way, 1.2]]);
    return hit + AFTER_MS + 40;
  },

  // One step, one finger. For a moment nothing happens, and then the other one falls over.
  [KING](scene, me, other) {
    const { way, sound } = scene, step = 200, hit = step + 130, falls = hit + 170;
    me.pose('go'); other.pose('scared'); scene.tremble(other, step);
    scene.act(me, 0, step, [[0, ...scene.on(1)], [0.5, ...scene.on(0.85), -5 * way, 1.25], [1, ...scene.on(0.75), 0, 1.3]]);
    scene.act(me, step, hit - step, [[0, ...scene.on(0.75), 0, 1.3], [1, ...scene.on(0.6), 5 * way, 1.35]]);
    scene.at(0, () => sound.play('hop'));
    scene.hit(me, other, hit, 'boop');
    scene.act(me, hit, falls - hit, [[0, ...scene.on(0.6), 0, 1.3], [1, ...scene.on(0.6), 0, 1.3]]);
    scene.act(me, falls, 200, [[0, ...scene.on(0.6), 0, 1.3], [1, 0, 0, 0, 1.25]]);
    scene.act(other, hit, falls - hit, [[0, 0, -4, 0, 1.3], [0.5, 4 * way, -4, 7 * way, 1.3], [1, 0, -4, -7 * way, 1.3]]);
    scene.act(other, falls, 200, [[0, 20 * way, 0, 20 * way, 1.3], [0.7, 75 * way, 6, 94 * way, 1.25], [1, 75 * way, 4, 86 * way, 1.2]]);
    return falls + 330;
  },
};
