// Castling, the loss of a queen, a promotion and en passant in the comic look: a splash page, a word, and the character who enjoys it or suffers.
import { h, s } from './dom.js';
import { CastleScene, QueenScene, PromotionScene, PassingScene, shake } from './drama.js';
import { OPENING, page, focusLines, popBurst, splashPage } from './comic-scene.js';
import { moveFrom, moveTo, KNIGHT, BISHOP, ROOK, QUEEN } from './chess.js';
import { drawYou } from './friends.js';
import { drawRival } from './rival.js';

const PROMOTED = { [KNIGHT]: 'KNIGHT', [BISHOP]: 'BISHOP', [ROOK]: 'ROOK', [QUEEN]: 'QUEEN' };
const FRAMES = 'steps(14)', RANK = 100;
const pop = (el, delay = 0) => el.animate([{ transform: 'scale(.3)' }, { transform: 'scale(1.12)', offset: 0.6 }, { transform: 'none' }], { duration: 240, delay, easing: 'steps(5)', fill: 'backwards' });

// A character on the page. `side` is left or right, `size` the height in percent of the board.
function hero(layer, picture, side, size, floor = 0, margin = 3) {
  const el = h('div', { class: 'hero mini', style: `${side}:${margin}%;bottom:${floor}%;height:${size}%` });
  el.innerHTML = picture;
  layer.append(el); pop(el);
  return el;
}
// Big letters, one line after the other.
function shout(layer, lines, top) {
  const word = h('b', { class: 'word shorter', style: `top:${top}%` }, lines.map((line) => h('span', {}, line)));
  layer.append(word);
  [...word.children].forEach((el, i) => el.animate([{ transform: 'scale(2.6)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 230, delay: i * 150, easing: 'steps(5)', fill: 'backwards' }));
}

// The same, clear of the square at height `y` that the page leaves open.
const shoutBeside = (layer, y, lines) => shout(layer, lines, y < 300 ? Math.min(60, Math.max(38, (y + OPENING) / 8 + 16)) : Math.min(32, (y - OPENING) / 8 - 14));
const helloWords = (type, isMine) => (isMine ? ['HELLO,', `${PROMOTED[type]}!!`] : ['THEIR', `${PROMOTED[type]}…`]);

// The page covers all but the row the king and the rook are on, so both moves stay easy to follow.
// The rival is a castle himself, so when he castles he does the rook's jump in person.
// It starts with the grin of someone who knows what is coming. The payoff is each friend's own way to be safe behind a wall.
export class ComicCastle extends CastleScene {
  get isLow() { return this.inward < 0; }
  face(mood) { return this.isMine ? drawYou(mood) : drawRival(this.form, mood); }

  open() {
    const [x, y] = this.board.center(moveTo(this.king)), el = page(s('path', { class: 'ground', d: 'M-10 -10H810V810H-10Z' }), s('path', { class: 'focus-lines', d: focusLines(x, y, 1) }), s('path', { class: 'focus-lines', d: focusLines(x, y, 5) }), s('path', { class: 'edge', d: `M0 ${this.isLow ? 800 - RANK : RANK}H800` }));
    el.classList.add(this.isLow ? 'above' : 'below');
    this.layer.append(el);
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'steps(2)' });
    this.hero = hero(this.layer, this.face('grin'), x < 400 ? 'right' : 'left', 50, this.isLow ? RANK / 8 : 0);
  }

  takeOff(rookActor) {
    popBurst(this.layer, this.board.center(moveFrom(this.rook)), 50, 100, 300);
    if (this.isMine) return;
    rookActor.innerHTML = drawRival(this.form, 'gloat'); rookActor.classList.add('leaper');
  }

  land(q, size) { this.keep(shake(this.board, size)); popBurst(this.layer, this.board.center(q), 62, size > 5 ? 150 : 105, 380); }

  word(rookActor) {
    rookActor.innerHTML = this.rookPicture; rookActor.classList.remove('leaper');
    this.hero.innerHTML = this.face(this.isMine ? 'castled' : 'gloat'); pop(this.hero);
    this.trail(this.king, 74, 0); this.trail(this.rook, 112, 100);
    shout(this.layer, ['CASTLED!'], this.isLow ? 17 : 44);
  }

  // An arrow along the way a piece went: low for the king's two steps, high for the rook that jumped over the king.
  trail(m, start, height) {
    const [x1, y1] = this.board.center(moveFrom(m)), [x2] = this.board.center(moveTo(m)), y = y1 + this.inward * start, middle = (x1 + x2) / 2, top = y + this.inward * height * 2;
    const way = `M${x1} ${y}Q${middle} ${top} ${x2} ${y}`, angle = (Math.atan2(y - top, x2 - middle) * 180) / Math.PI;
    this.layer.append(page(s('path', { class: 'trail back', d: way }), s('path', { class: 'trail', d: way }), s('path', { class: 'tip', d: 'M20 0L-20-20V20Z', transform: `translate(${x2} ${y}) rotate(${angle.toFixed(1)})` })));
  }
}
ComicCastle.prototype.easing = FRAMES;

// Whoever loses the queen watches her go.
export class ComicQueen extends QueenScene {
  open() {
    const [x, y] = this.board.center(this.square);
    this.keep(shake(this.board, 11));
    splashPage(this.layer, x, y); popBurst(this.layer, [x, y], 78, 185, 400);
    this.side = x < 400 ? 'right' : 'left';
    this.hero = hero(this.layer, this.face('shock', 'stunned'), this.side, 40, 0, 9); // room to wave
  }

  face(mine, theirs) { return this.isMine ? drawRival(this.form, theirs) : drawYou(mine); }

  word() {
    this.hero.innerHTML = this.face('farewell', 'teary'); pop(this.hero);
    shoutBeside(this.layer, this.board.center(this.square)[1], ['BYE-BYE,', this.isMine ? 'QUEEN!!' : 'QUEEN…']);
  }

  crown(type) {
    const { board, layer, square } = this, y = board.center(square)[1];
    this.keep(shake(board, 8)); popBurst(layer, board.center(square), 70, 150, 500);
    this.hero.innerHTML = this.face('dizzy', 'meltdown'); pop(this.hero);
    layer.querySelector('.word').remove();
    shoutBeside(layer, y, helloWords(type, this.isMine));
  }
}
ComicQueen.prototype.easing = FRAMES;

// Whoever promotes enjoys it. Your friend is a pawn too, so nobody is happier about yours.
export class ComicPromotion extends PromotionScene {
  face(mood, theirs) { return this.isMine ? drawYou(mood) : drawRival(this.form, theirs); }

  open() {
    const [x, y] = this.board.center(this.square);
    this.keep(shake(this.board, 6));
    splashPage(this.layer, x, y);
    this.hero = hero(this.layer, this.face('gulp', 'smug'), x < 400 ? 'right' : 'left', 44);
  }

  crown(type) {
    const { board, layer, square } = this;
    this.keep(shake(board, 8)); popBurst(layer, board.center(square), 70, 150, 500);
    if (this.isAgain) return;
    this.hero.innerHTML = this.face('promoted', 'gloat'); pop(this.hero);
    shoutBeside(layer, board.center(square)[1], helloWords(type, this.isMine));
  }
}
ComicPromotion.prototype.easing = FRAMES;

// The page leaves the two files open where it happens, with every square the runaway and its catcher touch.
export class ComicPassing extends PassingScene {
  face(mood) { return this.isMine ? drawYou(mood) : drawRival(this.form, mood); }

  open() {
    const { board, layer } = this, [x, y] = board.center(this.skipped), [besideX] = board.center(this.taker), left = Math.min(x, besideX) - 50, top = y - 150, right = left + 200, bottom = top + 300;
    const el = page(s('path', { class: 'ground', d: 'M-10 -10H810V810H-10Z' }), s('path', { class: 'focus-lines', d: focusLines(x, y, 1) }), s('path', { class: 'focus-lines', d: focusLines(x, y, 5) }), s('path', { class: 'edge', d: `M${left} ${top}H${right}V${bottom}H${left}Z`, fill: 'none' }));
    const [l, t, r, b] = [left, top, right, bottom].map((v) => `${v / 8}%`);
    el.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${l} ${t}, ${l} ${b}, ${r} ${b}, ${r} ${t}, ${l} ${t})`;
    layer.append(el);
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120, easing: 'steps(2)' });
    this.isHigh = y < 400;
    this.hero = hero(layer, this.face('side'), x < 400 ? 'right' : 'left', this.isHigh ? 35 : 36, this.isHigh ? 18 : 0, 6); // room for what gets caught
  }

  // The dashed arrow over two squares stays, because it is the reason for what comes next.
  stopIt() {
    const { board, layer } = this, [x, y1] = board.center(this.start), [, y2] = board.center(this.runaway), way = Math.sign(y2 - y1), end = y2 - way * 62, line = `M${x} ${y1}V${end}`;
    this.keep(shake(board, 5));
    layer.append(page(s('path', { class: 'trail back', d: line }), s('path', { class: 'trail', d: line }), s('path', { class: 'tip', d: 'M20 0L-20-20V20Z', transform: `translate(${x} ${end}) rotate(${way * 90})` })));
    this.say('grin', ['NOT SO', 'FAST!']);
  }

  word() {
    const { board, layer } = this;
    this.keep(shake(board, 11)); popBurst(layer, board.center(this.skipped), 62, 140, 420);
    layer.querySelector('.word')?.remove();
    this.say(this.isMine ? 'snatched' : 'gloat', ['EN', 'PASSANT!']);
  }

  say(mood, lines) {
    this.hero.innerHTML = this.face(mood); pop(this.hero);
    shout(this.layer, lines, this.isHigh ? 79 : 13);
  }
}
ComicPassing.prototype.easing = FRAMES;
