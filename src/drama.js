// Big moments on the board. The board below already shows the true position, so a scene is only a layer on top:
// stopping it at any time leaves everything right.
import { h, s } from './dom.js';
import { moveFrom, moveTo, castledRook, pieceColor, movePromo, lastCapture, PAWN, QUEEN } from './chess.js';
import { pieceSvg } from './pieces.js';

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

// A few seconds on a layer over the board. Any tap or key ends it, and then nothing of it is left.
export class Scene {
  constructor({ board, sound, onEnd }, kind) {
    Object.assign(this, { board, sound, onEnd, timers: [], moves: [], lit: [] });
    this.layer = h('div', { class: `drama scene ${kind}`, 'aria-hidden': 'true' });
    board.el.append(this.layer); board.el.classList.add('staged');
    this.skip = (e) => this.onSkip(e);
    addEventListener('pointerdown', this.skip, true); addEventListener('keydown', this.skip, true);
  }

  at(ms, run) { this.timers.push(setTimeout(run, ms)); }
  keep(animation) { this.moves.push(animation); return animation; }
  endAt(ms) {
    this.at(ms, () => this.layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, fill: 'forwards' }));
    this.at(ms + FADE_MS, () => this.stop());
  }
  mark(q, name) { const el = this.board.squares.get(q); el.classList.add(name); this.lit.push(el); return el; }

  // A picture on the layer that stands on a square. `hides` leaves out the real piece there until the scene is over.
  actor(q, picture, hides = q) {
    const el = h('div', { class: 'actor', style: place(this.board, q) });
    el.innerHTML = picture;
    this.layer.append(el); this.mark(hides, 'offstage');
    return el;
  }

  // An actor turns into another piece.
  become(el, piece) {
    el.innerHTML = pieceSvg(piece); this.layer.append(el);
    this.keep(el.firstElementChild.animate([{ transform: 'scale(.4)' }, { transform: 'scale(1.7)', offset: 0.5 }, { transform: 'none' }], { duration: 420, easing: this.easing }));
  }

  // Any tap or key goes straight to the final board. A tap on the scene does nothing else, and a button beside it still works.
  covers(target) { return this.board.el.contains(target); }
  onSkip(e) {
    if (e.type === 'pointerdown' && this.covers(e.target)) {
      e.stopPropagation();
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
    for (const el of this.lit) el.classList.remove('lit', 'flying', 'offstage');
    this.layer.remove(); this.board.el.classList.remove('staged');
    this.onEnd();
  }
}

// A look can extend this and draw its own land, beams, close and word. The order and the timing stay the same.
// The checkmate scene: the piece lands, the attack reaches the king, the ways out close one by one, the king falls.
export class MateScene extends Scene {
  // mate: { won, checkers, king, covered }. m is the last move; wasDropped: the player's own hand already put it there.
  constructor({ board, sound, m, mate, wasDropped, onEnd }) {
    super({ board, sound, onEnd }, mate.won ? 'won' : 'lost');
    this.mate = mate;
    const land = this.landing(m, wasDropped), beam = land + 90, covers = beam + BEAM_MS, step = Math.min(COVER_STEP_MS, COVER_MS / Math.max(1, mate.covered.length));
    const fall = covers + step * mate.covered.length + 60, word = fall + FALL_MS - 40, end = word + HOLD_MS + (mate.won ? 500 : 0);
    this.at(land, () => { sound.play('slam'); this.land(moveTo(m)); });
    this.at(beam, () => { sound.play('beam'); this.beams(); });
    this.at(beam + BEAM_MS * 0.8, () => { this.light(mate.king); this.hit(mate.king); });
    mate.covered.forEach((q, i) => this.at(covers + step * i, () => { sound.play('shut'); this.light(q); this.close(q); }));
    this.at(fall, () => this.topple());
    this.at(fall + FALL_MS * 0.55, () => sound.play('fall'));
    this.at(word, () => this.word());
    this.endAt(end);
  }

  land(q) { this.keep(shake(this.board, 9)); ring(this.board, this.layer, q, 'slam', 3.4); }
  hit(q) { ring(this.board, this.layer, q, 'check', 2); }
  close() {}

  // The words are hidden until this scene is over, so a tap there must not press what appears.
  covers(target) { return !target.closest?.('header'); }
  light(q) { this.mark(q, 'lit'); }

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
}

// Castling: the king makes his two steps and lands, and then the rook jumps over him and lands beside him.
// This one only moves the pieces. A look can add a page, a word and a character in open() and word().
const OPEN_MS = 200, WALK_MS = 400, BREATH_MS = 140, LEAP_MS = 560, CASTLED_MS = 950;
export class CastleScene extends Scene {
  // m is the king's move. isMine: the player castled. form: which rival is playing.
  constructor({ board, sound, m, wasDropped, isMine, form, onEnd }) {
    super({ board, sound, onEnd }, isMine ? 'mine' : 'theirs');
    const pieceOn = (q) => pieceSvg(board.view.pos.board[q]), rook = castledRook(m);
    Object.assign(this, { isMine, form, rook, king: m, inward: board.center(moveTo(m))[1] > 400 ? -1 : 1 }); // inward: from the edge to the middle of the board
    this.rookPicture = pieceOn(moveTo(rook));
    this.open();
    const rookActor = this.actor(moveTo(rook), this.rookPicture), kingActor = this.actor(moveTo(m), pieceOn(moveTo(m)));
    const landed = OPEN_MS + WALK_MS, leap = landed + BREATH_MS, castled = leap + LEAP_MS;
    this.hop(kingActor, wasDropped ? moveTo(m) : moveFrom(m), moveTo(m), { delay: OPEN_MS, duration: WALK_MS, lift: 45, size: 1.25 });
    this.hop(rookActor, moveFrom(rook), moveTo(rook), { delay: leap, duration: LEAP_MS, lift: 190, size: 1.9 });
    this.at(OPEN_MS, () => sound.play('dash'));
    this.at(landed, () => { sound.play('stomp'); this.land(moveTo(m), 5); });
    this.at(leap, () => { sound.play('leap'); this.takeOff(rookActor); });
    this.at(castled, () => { sound.play('castled'); this.land(moveTo(rook), 10); this.word(rookActor); });
    this.endAt(castled + CASTLED_MS);
  }

  hop(el, from, to, { delay, duration, lift, size }) {
    const [x1, y1] = this.board.center(from), [x2, y2] = this.board.center(to);
    const at = (part, height, scale) => `translate(-50%,-50%) translate(${(x1 - x2) * part}%, ${(y1 - y2) * part + this.inward * height}%) scale(${scale})`;
    this.keep(el.animate([{ transform: at(1, 0, 1), easing: 'ease-out' }, { transform: at(0.5, lift, size), offset: 0.5, easing: 'ease-in' }, { transform: at(0, 0, 1) }], { delay, duration, easing: this.easing, fill: 'both' }));
  }

  open() {}
  takeOff() {}
  word() {}
  land(q, size) { this.keep(shake(this.board, size)); ring(this.board, this.layer, q, 'promotion', 2.4); }
}
CastleScene.prototype.easing = 'linear';

// A queen is taken for a real gain: the piece lands, and she flies off, spinning, until only a twinkle is left.
const STRIKE_MS = 300, FLIGHT_MS = 780, GONE_MS = 1000, CROWN_MS = 850, EDGE = 95;
export class QueenScene extends Scene {
  // m is the capture. isMine: the player took the rival's queen.
  constructor({ board, sound, m, wasDropped, isMine, form, onEnd }) {
    super({ board, sound, onEnd }, isMine ? 'won' : 'lost');
    const to = moveTo(m), piece = board.view.pos.board[to], promoted = movePromo(m), [x, y] = board.center(to);
    Object.assign(this, { isMine, form, square: to, sky: [800 - EDGE, EDGE] }); // the corner next to the pile of taken pieces
    const queen = this.actor(to, pieceSvg(QUEEN | ((pieceColor(piece) ^ 1) << 3))), taker = this.actor(to, pieceSvg(promoted ? PAWN | (pieceColor(piece) << 3) : piece)), [dx, dy] = wasDropped ? [0, 0] : board.center(moveFrom(m)).map((v, i) => v - [x, y][i]);
    const at = (part, scale) => `translate(-50%,-50%) translate(${dx * part}%, ${dy * part}%) scale(${scale})`;
    this.keep(taker.animate([{ transform: at(1, 1), easing: 'ease-out' }, { transform: at(0.4, 1.5), offset: 0.55, easing: 'ease-in' }, { transform: at(0, 1) }], { duration: STRIKE_MS, easing: this.easing, fill: 'both' }));
    const fly = (part, turn, scale) => `translate(-50%,-50%) translate(${(this.sky[0] - x) * part}%, ${(this.sky[1] - y) * part}%) rotate(${turn}deg) scale(${scale})`;
    this.at(STRIKE_MS, () => {
      sound.play('stomp'); sound.play('launch'); this.open(); this.layer.append(queen);
      this.keep(queen.animate([{ transform: fly(0, 0, 1), easing: 'ease-out' }, { transform: fly(0.45, 500, 3), offset: 0.45, easing: 'ease-in' }, { transform: fly(1, 1300, 0.1) }], { duration: FLIGHT_MS, easing: this.easing, fill: 'both' }));
    });
    const gone = STRIKE_MS + FLIGHT_MS;
    this.at(gone, () => { queen.remove(); sound.play('twinkle'); this.twinkle(); this.word(); });
    // A pawn that took her on the last row becomes a queen itself, once she is gone.
    if (promoted) this.at(gone + CROWN_MS, () => {
      sound.play('promotion'); this.crown(promoted);
      this.become(taker, piece);
    });
    this.endAt(gone + GONE_MS + (promoted ? CROWN_MS : 0));
  }

  open() { this.keep(shake(this.board, 8)); ring(this.board, this.layer, this.square, 'check', 2.4); }
  twinkle() {
    const [x, y] = this.sky, star = h('i', { class: 'twinkle', style: `left:${x / 8}%;top:${y / 8}%` });
    this.layer.append(star);
    this.keep(star.animate([{ transform: 'translate(-50%,-50%) scale(0)' }, { transform: 'translate(-50%,-50%) scale(1.2) rotate(20deg)', offset: 0.4 }, { transform: 'translate(-50%,-50%) scale(0) rotate(45deg)' }], { duration: 520, easing: this.easing, fill: 'both' }));
  }
  word() {}
  crown() { ring(this.board, this.layer, this.square, 'brilliant', 3); sparks(this.board, this.layer, this.square); }
}
QueenScene.prototype.easing = 'linear';

// A pawn reaches the last row and becomes what the player chose. Shorter than the end of a queen, and shorter still
// when the same side has done it before in this game: then it is only the change itself.
const ARRIVE_MS = 280, WAIT_MS = 330, CHEER_MS = 1000, AGAIN_MS = 450;
export class PromotionScene extends Scene {
  constructor({ board, sound, m, wasDropped, isMine, isAgain, form, onEnd }) {
    super({ board, sound, onEnd }, isMine ? 'won' : 'lost');
    const to = moveTo(m), piece = board.view.pos.board[to], [x, y] = board.center(to), [x1, y1] = board.center(moveFrom(m));
    Object.assign(this, { isMine, isAgain, form, square: to });
    const pawn = this.actor(to, pieceSvg(PAWN | (pieceColor(piece) << 3))), at = (part, scale) => `translate(-50%,-50%) translate(${(x1 - x) * part}%, ${(y1 - y) * part}%) scale(${scale})`;
    if (!wasDropped) this.keep(pawn.animate([{ transform: at(1, 1) }, { transform: at(0.5, 1.3), offset: 0.5 }, { transform: at(0, 1) }], { duration: ARRIVE_MS, easing: this.easing, fill: 'both' }));
    const landed = wasDropped ? 0 : ARRIVE_MS, crowned = landed + (isAgain ? 0 : WAIT_MS);
    if (!isAgain) this.at(landed, () => { sound.play('stomp'); this.open(); this.layer.append(pawn); });
    this.at(crowned, () => { sound.play('promotion'); this.crown(movePromo(m)); this.become(pawn, piece); });
    this.endAt(crowned + (isAgain ? AGAIN_MS : CHEER_MS));
  }

  open() { this.keep(shake(this.board, 5)); }
  crown() { ring(this.board, this.layer, this.square, 'brilliant', 3); if (this.isMine) sparks(this.board, this.layer, this.square); }
}
PromotionScene.prototype.easing = 'linear';

// En passant looks like a mistake in the app, so the scene plays the reason too: the pawn runs two squares, past the
// other one, and that one takes it on the square it skipped. `onCaught` sends the pawn to the pile.
const LOOK_MS = 240, RUN_MS = 460, HEY_MS = 620, CATCH_MS = 340, CAUGHT_MS = 1150;
export class PassingScene extends Scene {
  constructor({ board, sound, m, isMine, form, onCaught, onEnd }) {
    super({ board, sound, onEnd }, isMine ? 'mine' : 'theirs');
    const to = moveTo(m), { square, piece } = lastCapture(board.view.pos), start = 2 * to - square;
    Object.assign(this, { isMine, form, taker: moveFrom(m), skipped: to, start, runaway: square });
    this.open();
    const runner = this.actor(square, pieceSvg(piece)), taker = this.actor(to, pieceSvg(board.view.pos.board[to]));
    this.go(runner, start, square, { delay: LOOK_MS, duration: RUN_MS, size: 1.15 });
    const ran = LOOK_MS + RUN_MS, caught = ran + HEY_MS + CATCH_MS;
    this.go(taker, this.taker, to, { delay: ran + HEY_MS, duration: CATCH_MS, size: 1.6 });
    this.at(LOOK_MS, () => sound.play('dash'));
    this.at(ran, () => { sound.play('stomp'); this.stopIt(); });
    this.at(ran + HEY_MS, () => { sound.play('leap'); this.layer.append(taker); });
    this.at(caught, () => { sound.play('capture'); runner.remove(); onCaught(); this.word(); });
    this.endAt(caught + CAUGHT_MS);
  }

  // Across the board in a straight line; `size` is how far the piece comes up halfway.
  go(el, from, to, { delay, duration, size }) {
    const [x1, y1] = this.board.center(from), [x2, y2] = this.board.center(to), at = (part, scale) => `translate(-50%,-50%) translate(${(x1 - x2) * part}%, ${(y1 - y2) * part}%) scale(${scale})`;
    this.keep(el.animate([{ transform: at(1, 1) }, { transform: at(0.5, size), offset: 0.5 }, { transform: at(0, 1) }], { delay, duration, easing: this.easing, fill: 'both' }));
  }

  open() {}
  stopIt() { ring(this.board, this.layer, this.skipped, 'promotion', 2); }
  word() { this.keep(shake(this.board, 7)); ring(this.board, this.layer, this.skipped, 'promotion', 2.6); }
}
PassingScene.prototype.easing = 'linear';
