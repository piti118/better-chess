// Big moments on the board. The board below already shows the true position, so a scene is only a layer on top:
// stopping it at any time leaves everything right.
import { h, s } from './dom.js';
import { moveFrom, moveTo } from './chess.js';

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const SLAM_MS = 620, HOP_MS = 420, BEAM_MS = 260, COVER_MS = 560, COVER_STEP_MS = 140, FALL_MS = 560, HOLD_MS = 850, FADE_MS = 240, PARTY_MS = 1500, SWALLOW_MS = 500;
const COLORS = ['#ffd666', '#7cc4f5', '#5fe0d3', '#ff8463', '#ffffff'];
const place = (board, q) => { const [x, y] = board.center(q); return `left:${x / 8}%;top:${y / 8}%`; };
export const bits = (count, make) => Array.from({ length: count }, (_, i) => make(i));

export function shake(board, size) {
  const at = (x, y, turn) => ({ transform: `translate(${x * size}px, ${y * size}px) rotate(${turn * size * 0.06}deg)` });
  return board.el.animate([at(0, 0, 0), at(-1, 0.8, -1), at(0.9, -0.7, 1), at(-0.6, 0.5, -0.6), at(0.4, -0.3, 0.4), at(0, 0, 0)], { duration: 340, easing: 'ease-out' });
}

function ring(board, layer, q, kind, scale = 3) {
  const el = h('i', { class: `ring ${kind}`, style: place(board, q) });
  layer.append(el);
  return el.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(-50%,-50%) scale(${scale})`, opacity: 0 }], { duration: 620, easing: 'ease-out', fill: 'forwards' });
}

function sparks(board, layer, q, count = 10) {
  bits(count, (i) => {
    const el = h('i', { class: 'spark', style: `${place(board, q)};background:${COLORS[i % 3]}` }), angle = (i / count) * Math.PI * 2, far = i % 2 ? 260 : 400;
    layer.append(el);
    el.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(angle) * far}%), calc(-50% + ${Math.sin(angle) * far}%)) scale(.2)`, opacity: 0 }], { duration: 700, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'forwards' });
  });
}

// A short accent that never holds the player up: a pulse for a check, sparks for a brilliant move or a promotion.
// `extra` draws what a look adds.
export function accent(board, kind, q, extra) {
  if (reducedMotion()) return;
  const layer = h('div', { class: 'drama', 'aria-hidden': 'true' });
  board.el.append(layer);
  ring(board, layer, q, kind, kind === 'check' ? 1.7 : 2.4);
  if (kind !== 'check') sparks(board, layer, q);
  extra?.(board, layer, q);
  if (kind === 'slam') shake(board, 4);
  setTimeout(() => layer.remove(), 750);
}

// An ordinary move.
export function slide(board, svg, m) {
  const [x1, y1] = board.center(moveFrom(m)), [x2, y2] = board.center(moveTo(m));
  svg.animate([{ transform: `translate(${x1 - x2}%, ${y1 - y2}%)` }, { transform: 'none' }], { duration: 280, easing: 'ease-out' });
}

// A look can extend this and draw its own land, beams, close and word. The order and the timing stay the same.
// The checkmate scene: the piece lands, the attack reaches the king, the ways out close one by one, the king falls.
export class MateScene {
  // mate: { won, checkers, king, covered }. m is the last move; wasDropped: the player's own hand already put it there.
  constructor({ board, sound, m, mate, wasDropped, onEnd }) {
    Object.assign(this, { board, sound, mate, onEnd, timers: [], moves: [], lit: [] });
    this.layer = h('div', { class: `drama scene ${mate.won ? 'won' : 'lost'}`, 'aria-hidden': 'true' });
    board.el.append(this.layer); board.el.classList.add('staged');
    this.skip = (e) => this.onSkip(e);
    addEventListener('pointerdown', this.skip, true); addEventListener('keydown', this.skip, true);

    const land = this.landing(m, wasDropped), beam = land + 90, covers = beam + BEAM_MS, step = Math.min(COVER_STEP_MS, COVER_MS / Math.max(1, mate.covered.length));
    const fall = covers + step * mate.covered.length + 60, word = fall + FALL_MS - 40, end = word + HOLD_MS + (mate.won ? 500 : 0);
    this.at(land, () => { sound.play('slam'); this.land(moveTo(m)); });
    this.at(beam, () => { sound.play('beam'); this.beams(); });
    this.at(beam + BEAM_MS * 0.8, () => { this.light(mate.king); this.hit(mate.king); });
    mate.covered.forEach((q, i) => this.at(covers + step * i, () => { sound.play('shut'); this.light(q); this.close(q); }));
    this.at(fall, () => this.topple());
    this.at(fall + FALL_MS * 0.55, () => sound.play('fall'));
    this.at(word, () => this.word());
    this.at(end, () => this.layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, fill: 'forwards' }));
    this.at(end + FADE_MS, () => this.stop());
  }

  land(q) { this.keep(shake(this.board, 9)); ring(this.board, this.layer, q, 'slam', 3.4); }
  hit(q) { ring(this.board, this.layer, q, 'check', 2); }
  close() {}

  at(ms, run) { this.timers.push(setTimeout(run, ms)); }
  keep(animation) { this.moves.push(animation); return animation; }
  light(q) {
    const el = this.board.squares.get(q);
    el.classList.add('lit'); this.lit.push(el);
  }

  // Up, across, and down hard. Returns when it hits the board.
  landing(m, wasDropped) {
    const { board } = this, el = board.squares.get(moveTo(m)), piece = el.firstElementChild, duration = wasDropped ? HOP_MS : SLAM_MS;
    const [x1, y1] = board.center(moveFrom(m)), [x2, y2] = board.center(moveTo(m)), [dx, dy] = wasDropped ? [0, 0] : [x1 - x2, y1 - y2];
    const at = (part, lift, size) => `translate(${dx * part}%, ${dy * part - lift}%) scale(${size})`;
    el.classList.add('flying'); this.lit.push(el);
    if (piece) {
      this.keep(piece.animate([
        { transform: at(1, 0, 1), easing: 'ease-out' }, { transform: at(0.9, 18, 1.3), offset: 0.3, easing: 'ease-in-out' },
        { transform: at(0, 30, 1.5), offset: 0.8, easing: 'cubic-bezier(.7,0,1,.6)' }, { transform: at(0, 0, 1) }], { duration }));
    }
    return duration;
  }

  beams() {
    const { board, mate } = this, svg = s('svg', { viewBox: '0 0 800 800' });
    this.layer.prepend(svg);
    for (const q of mate.checkers) {
      const [x1, y1] = board.center(q), [x2, y2] = board.center(mate.king), length = Math.hypot(x2 - x1, y2 - y1);
      for (const kind of ['glow', 'core']) {
        const path = s('path', { class: kind, d: `M${x1} ${y1}L${x2} ${y2}`, 'stroke-dasharray': length });
        svg.append(path);
        path.animate([{ strokeDashoffset: length }, { strokeDashoffset: 0 }], { duration: BEAM_MS, easing: 'ease-in', fill: 'both' });
      }
    }
  }

  topple() {
    const king = this.board.squares.get(this.mate.king).firstElementChild;
    if (!king) return;
    this.keep(king.animate([
      { transform: 'none', easing: 'ease-in-out' }, { transform: 'rotate(-14deg)', offset: 0.3, easing: 'cubic-bezier(.6,0,1,.7)' },
      { transform: 'rotate(90deg)', offset: 0.68, easing: 'ease-out' }, { transform: 'rotate(80deg)', offset: 0.82, easing: 'ease-in' }, { transform: 'rotate(90deg)' }], { duration: FALL_MS, fill: 'forwards' }));
  }

  word() {
    const { mate, layer, sound, board } = this, word = h('b', { class: 'word' }, 'CHECKMATE');
    layer.append(h('i', { class: 'shade', style: `--x:${board.center(mate.king)[0] / 8}%;--y:${board.center(mate.king)[1] / 8}%` }), word);
    word.animate([{ transform: 'translate(-50%,-50%) scale(3.2) rotate(-7deg)', opacity: 0, easing: 'cubic-bezier(.6,0,.9,.5)' }, { transform: 'translate(-50%,-50%) scale(.94) rotate(-4deg)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-4deg)', opacity: 1 }], { duration: 300 });
    this.at(200, () => { this.keep(shake(board, 6)); sound.play(mate.won ? 'triumph' : 'defeat'); if (mate.won) this.party(); });
  }

  party() {
    bits(50, (i) => {
      const el = h('i', { class: 'confetti', style: `left:${Math.random() * 100}%;background:${COLORS[i % COLORS.length]}` }), drift = Math.random() * 50 - 25;
      this.layer.append(el);
      el.animate([{ transform: 'translateY(-10cqh) rotate(0)' }, { transform: `translate(${drift}cqw, 115cqh) rotate(${(i % 2 ? 1 : -1) * (400 + Math.random() * 500)}deg)` }], { duration: PARTY_MS - Math.random() * 600, delay: Math.random() * 300, easing: 'cubic-bezier(.3,.2,.7,1)', fill: 'both' });
    });
  }

  // Any tap or key goes straight to the final board. That tap must not also press a button that appears under it.
  onSkip(e) {
    if (e.type === 'pointerdown' && !e.target.closest?.('header')) {
      const until = performance.now() + SWALLOW_MS, swallow = (click) => { removeEventListener('click', swallow, true); if (performance.now() < until) { click.stopPropagation(); click.preventDefault(); } };
      addEventListener('click', swallow, true);
      setTimeout(() => removeEventListener('click', swallow, true), SWALLOW_MS);
    }
    this.stop();
  }

  stop() {
    if (this.isDone) return;
    this.isDone = true;
    removeEventListener('pointerdown', this.skip, true); removeEventListener('keydown', this.skip, true);
    this.timers.forEach(clearTimeout); this.moves.forEach((animation) => animation.cancel());
    for (const el of this.lit) el.classList.remove('lit', 'flying');
    this.layer.remove(); this.board.el.classList.remove('staged');
    this.onEnd();
  }
}
