// A capture as a short fight on the board itself: the piece comes alive, strikes, and the other one goes down on its
// square. The board stays in view. Each piece fights the way it moves. What flies off and the way to the pile are the
// same as for any capture (touches.js, taken.js).
import { h } from './dom.js';
import { Scene } from './drama.js';
import { landPiece } from './touches.js';
import { drawFighter } from './fighters.js';
import { moveFrom, moveTo, lastCapture, PAWN, KNIGHT } from './chess.js';

const FRAME_MS = 40, UP = 100; // UP: one square, in the 800 by 800 of the board

export class BattleScene extends Scene {
  // m is the capture. isMine: the player's piece strikes. wasDropped: it already stands there, put down by hand.
  constructor({ board, sound, m, wasDropped, isMine, onEnd }) {
    super({ board, sound, onEnd }, 'battle');
    const { pos } = board.view, to = moveTo(m), capture = lastCapture(pos), taker = pos.board[to];
    this.capture = capture; this.to = board.center(to); this.from = wasDropped ? this.to : board.center(moveFrom(m)); this.square = to;
    this.loser = this.fighter(capture.piece, !isMine, this.from[0] < this.to[0]);
    this.taker = this.fighter(taker, isMine, true);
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
}

// How each piece strikes. Each returns how long the fight takes.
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
    return hit + 420;
  },
};
export const hasBattle = (taker, loser) => (taker & 7) === KNIGHT && (loser & 7) === PAWN;
