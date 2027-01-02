import { h, s } from './dom.js';
import { pieceSvg } from './pieces.js';
import { slideIn } from './looks.js';
import { castleOnto } from './rules.js';
import { landPiece, glideBack, popIn, twinkle } from './touches.js';
import { ALL_SQUARES, QUEEN, moveFrom, moveTo, movePromo, isCastle, castledRook, squareName, parseSquare, lastCapture } from './chess.js';

const NAMES = ['', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
const SLIDE_MS = 230; // about how long a piece slides to its square
const STAMPS = { brilliant: '!!', great: '!', best: '★', good: '✓', okay: '–', hard: '…', book: '✓', slip: '?', missed: '?!', mistake: '?', blunder: '??' };

export class Board {
  constructor() {
    this.selected = -1; this.asked = 0; this.view = null; this.pieces = new Map(); this.flip = null;
    this.grid = h('div', { class: 'grid', role: 'group', 'aria-label': 'Chess board' });
    this.arrows = s('svg', { class: 'arrows', viewBox: '0 0 800 800', 'aria-hidden': 'true' });
    this.stamp = h('span', { class: 'stamp', role: 'img' });
    this.promo = h('div', { class: 'promo', hidden: true, role: 'dialog', 'aria-label': 'Choose a piece' });
    this.labels = h('div', { class: 'labels', 'aria-hidden': 'true' }, Array.from({ length: 16 }, (_, i) => h('span', { class: i < 8 ? 'rank' : 'file', style: `--i:${i % 8}` })));
    this.el = h('div', { class: 'board' }, this.grid, this.labels, this.arrows, this.stamp, this.promo);
    this.squares = new Map(ALL_SQUARES.map((q) => [q, h('button', { type: 'button', class: `sq ${((q >> 4) + q) & 1 ? 'light' : 'dark'}`, 'data-q': q })]));
    this.grid.addEventListener('pointerdown', (e) => this.onDown(e));
    this.grid.addEventListener('keydown', (e) => this.onKey(e));
    this.grid.addEventListener('click', (e) => { if (e.detail === 0) this.tap(this.squareOf(e.target)); });
  }

  squareOf(target) { const el = target.closest?.('.sq'); return el ? Number(el.dataset.q) : -1; }

  // view: { pos, flip, canMove, last, marks, arrows: [{ from, to, kind }], onMove, danger, free, picks, covered, stars, onPick }.
  // isLive: a game that is being played, where big moves get a scene. isSacrifice: the queen was given up on purpose.
  // isPassing: the board only passes by here, on the way to another move, so nothing slides, flies or sounds.
  // mate: { won, checkers, king, covered } once the game has ended in checkmate; the king lies down.
  // unsafe: moves that lose the piece. Their squares are marked while it is picked up. The first tap on one only asks
  // why, with onAsk(m, isTap), and the second goes there. Dragging asks on the way (0 when it leaves the square) and never stops the move.
  // onSelect tells that another piece, or none, was picked up.
  // danger, free, picks, covered, stars and room (where their king can still go) are lists of squares. With onPick, a tap picks a square instead of moving.
  set(view) {
    const { pos, flip = false, last = 0, marks = [], arrows = [], canMove = false, danger = [], free = [], picks = [], covered = [], stars = [], room = [], mate = null } = view;
    this.view = view; this.promo.hidden = true;
    this.legal = canMove ? pos.legalMoves() : [];
    this.unsafe = canMove ? view.unsafe ?? [] : [];
    if (!this.legal.some((m) => moveFrom(m) === this.selected)) this.selected = -1;
    if (moveFrom(this.asked) !== this.selected) this.asked = 0;
    if (flip !== this.flip) {
      this.flip = flip;
      const order = [...ALL_SQUARES].sort((a, b) => (flip ? (a >> 4) - (b >> 4) || (b & 7) - (a & 7) : (b >> 4) - (a >> 4) || (a & 7) - (b & 7)));
      this.grid.replaceChildren(...order.map((q) => this.squares.get(q)));
      order.forEach((q, i) => {
        if (i % 8 === 0) this.labels.children[i / 8].textContent = squareName(q)[1];
        if (i >= 56) this.labels.children[8 + i - 56].textContent = squareName(q)[0];
      });
    }
    const marked = new Set(marks.map(parseSquare)), checked = pos.inCheck() ? pos.kings[pos.turn] : -1;
    for (const [q, el] of this.squares) {
      const piece = pos.board[q];
      if (this.pieces.get(q) !== piece) {
        el.innerHTML = piece ? pieceSvg(piece) : '';
        this.pieces.set(q, piece);
      }
      el.setAttribute('aria-label', piece ? `${squareName(q)}, ${piece >> 3 ? 'black' : 'white'} ${NAMES[piece & 7]}` : stars.includes(q) ? `${squareName(q)}, star` : squareName(q));
      el.classList.toggle('star', stars.includes(q));
      el.classList.toggle('last', last !== 0 && (q === moveFrom(last) || q === moveTo(last)));
      el.classList.toggle('mark', marked.has(q));
      el.classList.toggle('check', q === checked);
      el.classList.toggle('danger', danger.includes(q));
      el.classList.toggle('free', free.includes(q));
      el.classList.toggle('pick', picks.includes(q));
      el.classList.toggle('room', room.includes(q));
      el.classList.toggle('covered', covered.includes(q));
      el.classList.toggle('fallen', q === mate?.king);
      el.tabIndex = q === (this.focusSquare ?? 4) ? 0 : -1;
    }
    this.drawArrows(arrows);
    this.drawStamp(view.stamp);
    this.showTargets();
    const isNew = last && last !== this.slid && pos.ply !== this.slidPly;
    if (mate && !this.isMate) { this.onMate?.(last, mate, this.dropped); this.dropped = false; }
    else if (isNew && !mate && !view.isPassing) {
      if (this.onScene?.(pos, last, this.dropped)) this.dropped = false;
      else { this.onTaken?.(pos, this.dropped); this.slide(last); this.onShown?.(pos, last); }
    }
    if (!mate && this.isMate) this.onMate?.(0, null);
    this.isMate = Boolean(mate); this.slid = last; this.slidPly = pos.ply;
  }

  center(q) {
    const file = q & 7, rank = q >> 4;
    return this.flip ? [(7 - file) * 100 + 50, rank * 100 + 50] : [file * 100 + 50, (7 - rank) * 100 + 50];
  }

  // The coach's mark on the square a piece moved to, like !! or ??. Only a picture: it hangs over the squares around it, so a
  // tap goes through to the board.
  drawStamp(stamp) {
    this.stamp.hidden = !stamp;
    if (!stamp) { this.stamped = ''; return; }
    const key = `${stamp.verdict}${stamp.square}`;
    const isFresh = key !== this.stamped && !this.view.isPassing;
    this.stamped = key;
    const [x, y] = this.center(stamp.square);
    this.stamp.className = `stamp ${stamp.verdict}`; this.stamp.setAttribute('aria-label', `${stamp.label}, ${squareName(stamp.square)}`);
    this.stamp.textContent = STAMPS[stamp.verdict];
    this.stamp.style.left = `${Math.min(x + 40, 750) / 8}%`; this.stamp.style.top = `max(${Math.max(y - 40, 28) / 8}%, var(--stamp-top, 0px))`;
    if (!isFresh) return;
    popIn(this.stamp);
    if (stamp.verdict === 'brilliant') this.onBrilliant?.(stamp.square);
    if (stamp.verdict === 'brilliant' || stamp.verdict === 'great') twinkle(this, stamp.square);
  }

  drawArrows(arrows) {
    this.arrows.replaceChildren(...arrows.map(({ from, to, kind }) => {
      const [x1, y1] = this.center(from), [x2, y2] = this.center(to), length = Math.hypot(x2 - x1, y2 - y1);
      const [ux, uy] = [(x2 - x1) / length, (y2 - y1) / length], tip = [x2 - ux * 12, y2 - uy * 12], neck = [tip[0] - ux * 42, tip[1] - uy * 42];
      const shaft = `M${x1 + ux * 28} ${y1 + uy * 28}L${neck[0]} ${neck[1]}`, head = `M${tip[0]} ${tip[1]}L${neck[0] - uy * 27} ${neck[1] + ux * 27}L${neck[0] + uy * 27} ${neck[1] - ux * 27}Z`;
      return s('g', { class: `arrow ${kind}` },
        s('path', { class: 'edge', d: shaft, 'stroke-width': 31, fill: 'none' }), s('path', { class: 'edge', d: head, 'stroke-width': 15 }),
        s('path', { d: shaft, 'stroke-width': 17, fill: 'none' }),
        s('path', { class: 'head', d: head }));
    }));
  }

  slide(m) {
    const svg = this.squares.get(moveTo(m)).firstElementChild;
    if (isCastle(m)) { const rook = castledRook(m); slideIn(this, this.squares.get(moveTo(rook)).firstElementChild, rook); }
    if (!svg) { this.dropped = false; return; }
    if (!this.dropped) slideIn(this, svg, m);
    landPiece(this, svg, moveTo(m), this.dropped ? 0 : SLIDE_MS, lastCapture(this.view.pos));
    this.dropped = false;
  }

  unsafeMove(from, to) { return this.unsafe.find((m) => moveFrom(m) === from && moveTo(m) === to) ?? 0; }
  ask(m, isTap = false) { if (m !== this.asked) { this.asked = m; this.view.onAsk?.(m, isTap); } }
  select(q) {
    const isNew = q !== this.selected;
    this.selected = q; this.showTargets();
    if (isNew) { this.asked = 0; this.view.onSelect?.(q); }
  }

  showTargets() {
    const targets = new Set(this.legal.filter((m) => moveFrom(m) === this.selected).map(moveTo));
    for (const [q, el] of this.squares) {
      el.classList.toggle('selected', q === this.selected);
      const isUnsafe = targets.has(q) && this.unsafeMove(this.selected, q) !== 0;
      el.classList.toggle('target', targets.has(q));
      el.classList.toggle('unsafe', isUnsafe);
      if (isUnsafe) el.setAttribute('aria-description', 'Not safe'); else el.removeAttribute('aria-description');
      el.classList.toggle('mine', this.legal.some((m) => moveFrom(m) === q));
    }
  }

  tap(q) {
    if (q >= 0 && this.view.onPick) return this.view.onPick(q);
    if (q < 0 || !this.legal?.length) return;
    const from = this.selected, risk = this.unsafeMove(from, q);
    if (risk && risk !== this.asked) return this.ask(risk, true);
    if (from >= 0 && this.tryMove(from, q)) return;
    this.select(q !== from && this.legal.some((m) => moveFrom(m) === q) ? q : -1);
    if (from !== q) this.onRefused?.(from, q, true); // from is -1 when nothing was selected
  }

  tryMove(from, to) {
    const options = this.legal.filter((m) => moveFrom(m) === from && moveTo(m) === to);
    if (!options.length) {
      const castle = castleOnto(this.legal, from, to);
      if (castle !== undefined) options.push(castle); else return false;
    }
    this.selected = -1;
    if (options.length === 1) { this.view.onMove(options[0]); return true; }
    const color = this.view.pos.turn << 3;
    this.promo.replaceChildren(...[QUEEN, 2, 4, 3].map((type) => {
      const pick = h('button', { type: 'button', 'aria-label': NAMES[type], onclick: () => { this.promo.hidden = true; this.view.onMove(options.find((m) => movePromo(m) === type)); } });
      pick.innerHTML = pieceSvg(type | color);
      return pick;
    }));
    this.promo.hidden = false;
    this.promo.firstChild.focus();
    return true;
  }

  // One finger or mouse handles both styles: tap a piece then a square, or drag the piece there.
  onDown(e) {
    const from = this.squareOf(e.target);
    if (from < 0 || e.button) return;
    const canDrag = this.legal?.some((m) => moveFrom(m) === from);
    if (!canDrag) { this.tap(from); return; }
    e.preventDefault();
    this.squares.get(from).focus({ preventScroll: true });
    const wasSelected = this.selected === from;
    const before = this.selected;
    if (before >= 0 && !wasSelected && this.tryMove(before, from)) return;
    this.select(from);
    if (before >= 0 && !wasSelected) this.onRefused?.(before, from);
    const svg = this.squares.get(from).firstElementChild, startX = e.clientX, startY = e.clientY;
    let moved = false;
    const move = (ev) => {
      const dx = ev.clientX - startX, dy = ev.clientY - startY;
      if (!moved && Math.hypot(dx, dy) < 6) return;
      moved = true;
      svg.classList.add('dragging');
      svg.style.transform = `translate(${dx}px, ${dy}px) scale(1.15)`;
      this.ask(this.unsafeMove(from, this.squareOf(document.elementFromPoint(ev.clientX, ev.clientY) ?? document.body)));
    };
    const stop = (ev) => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop);
      svg.classList.remove('dragging'); svg.style.transform = '';
      if (!moved) { if (wasSelected) this.select(-1); return; }
      const to = this.squareOf(document.elementFromPoint(ev.clientX, ev.clientY) ?? document.body);
      this.dropped = true;
      if (ev.type !== 'pointerup' || !this.tryMove(from, to)) { this.dropped = false; this.ask(0); glideBack(svg, ev.clientX - startX, ev.clientY - startY); if (ev.type === 'pointerup' && to >= 0 && to !== from) this.onRefused?.(from, to); }
    };
    addEventListener('pointermove', move); addEventListener('pointerup', stop); addEventListener('pointercancel', stop);
  }

  onKey(e) {
    const step = { ArrowUp: 16, ArrowDown: -16, ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = this.squareOf(e.target) + (this.flip ? -step : step);
    if (next & 0x88) return;
    this.focusSquare = next;
    for (const [q, el] of this.squares) el.tabIndex = q === next ? 0 : -1;
    this.squares.get(next).focus();
  }
}
