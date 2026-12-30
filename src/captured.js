// The pieces each side has taken, and who is ahead by how much. It follows whatever position is on the board.
import { h, icon } from './dom.js';
import { PAWN, QUEEN, lastCapture } from './chess.js';
import { pieceSvg } from './pieces.js';
import { reducedMotion } from './drama.js';
import { countMaterial, listPieces } from './coach.js';
import { standing } from './standing.js';

// What each side has taken in the moves these positions remember: two lists of piece types, the biggest first.
// The lead comes from the pieces on the board now, so a pawn that became a queen counts as a queen.
export function capturedSoFar(positions, side) {
  const taken = [[], []], total = countMaterial(positions.at(-1));
  for (const pos of positions) for (let i = 0; i < pos.ply; i++) { const piece = pos.undoCaptured[i]; if (piece) taken[(piece >> 3) ^ 1].push(piece & 7); }
  taken.forEach((list) => list.sort((a, b) => b - a));
  return { yours: taken[side], theirs: taken[side ^ 1], lead: total[side] - total[side ^ 1] };
}

// The piece that stands out in the pile: what the last move took. In a game that is being played, the player's own capture
// also stays marked while the other side answers with a quiet move, or it would be gone before anyone has seen it.
export function newestTaken(pos, side, isLive) {
  const piece = lastCapture(pos)?.piece ?? 0;
  return piece || (isLive && pos.turn === side && pos.ply > 1 ? pos.undoCaptured[pos.ply - 2] : 0);
}

// Beside the pieces there are words, because a number doesn't say whose lead it is.
const leadLabel = (lead) => (lead > 0 ? "You're ahead" : lead < 0 ? "You're behind" : 'Even');

// The whole row in words, for someone who can't see it.
export function capturedWords(positions, side) {
  const { yours, theirs } = capturedSoFar(positions, side), counts = (list) => Array.from({ length: QUEEN + 1 }, (_, t) => list.filter((x) => x === t).length);
  const took = (who, list) => (list.length ? `${who} took ${listPieces(counts(list))}.` : `${who} took nothing yet.`);
  return `${took('You', yours)} ${took('They', theirs)}`;
}

const picture = (piece) => { const el = h('i', {}); el.innerHTML = pieceSvg(piece); return el; };
const SHOWN = 3; // more pieces of one kind than this are a picture with a number
// How the game stands, as short as it goes: a title, the extra pieces of each side drawn in their own color, and a line at most.
export function standingParts({ title, text, extra }, side, faces = {}) {
  const group = (counts, color, face, name) => {
    const pieces = counts.flatMap((n, type) => (n > SHOWN ? [[picture(type | color << 3), h('small', {}, `×${n}`)]] : n ? [Array.from({ length: n }, () => picture(type | color << 3))] : [])).reverse();
    if (!pieces.length) return null;
    const who = h('span', { class: face ? 'taker' : '' }, name);
    if (face) who.innerHTML = face;
    return h('span', { class: 'has' }, who, pieces);
  };
  return [h('strong', {}, title), extra ? h('span', { class: 'extra', role: 'img', 'aria-label': extra.words }, 'Extra', group(extra.yours, side, faces.you, 'You'), group(extra.theirs, side ^ 1, faces.them, 'They')) : null, text ? h('span', {}, text) : null].filter(Boolean);
}

const NARROWEST = 7; // pixels a piece needs beside the next one to be told apart
const MANY = 6; // from here on, pieces of one kind share a picture with a number

// A small row for the top of the screen. A tap says how the game stands, in words.
export class CapturedRow {
  // onTap: runs when the words open.
  constructor(onTap) {
    this.note = h('div', { class: 'tally-note', role: 'status', hidden: true });
    this.el = h('button', { type: 'button', class: 'tally', hidden: true, onclick: () => { this.note.hidden = !this.note.hidden; if (!this.note.hidden) { onTap(); this.look(); } } });
    addEventListener('resize', () => this.fit());
    addEventListener('pointerdown', (e) => { if (!this.el.contains(e.target)) this.note.hidden = true; }, true);
  }

  // The place of the piece that stands out.
  slot() { return this.el.querySelector('.new'); }
  wait(isWaiting) { this.el.classList.toggle('waiting', isWaiting); }
  land() {
    if (!reducedMotion()) this.slot()?.animate([{ transform: 'scale(2.1)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
  }

  // Makes room for every piece and the words. style.css says what each step gives up.
  fit() {
    const header = this.el.closest('header');
    if (!header) return;
    const rightOf = (el) => el.getBoundingClientRect().right; // a drawing is wider than its place, so scrollWidth of a row says nothing
    const isFitting = () => this.el.scrollWidth <= this.el.clientWidth + 1 && [...this.el.querySelectorAll('.set')].every((el) => rightOf(el.lastElementChild) <= rightOf(el) + 1) && [...this.el.querySelectorAll('i')].every((el) => el.offsetWidth >= NARROWEST);
    delete header.dataset.room;
    if (!this.el.hidden) for (const step of ['arrow', 'short', 'faces', 'where']) { if (isFitting()) break; header.dataset.room = `${header.dataset.room ?? ''} ${step}`; }
  }

  // Asks for what the pieces alone don't tell, once for each position and only while someone is reading.
  async look() {
    const { key, sight } = this;
    if (!sight || this.asked === key) return;
    this.asked = key;
    const more = await sight();
    if (this.key !== key || !more) return;
    this.more = more; this.write();
  }
  write() {
    const { title, text, extra } = this.stands, { more } = this;
    this.note.replaceChildren(...standingParts(more?.title ? more : { title, extra, text: more?.text ?? text }, this.side, this.faces));
  }

  // `positions` is null where there is no game to follow. `sight` resolves to what the coach adds, or null.
  // `faces` ({ you, them }) are drawings of who took the pieces in each row, for looks that have characters.
  show(positions, side, { sight = null, faces = {}, isLive = false } = {}) {
    const sum = positions && capturedSoFar(positions, side), isEmpty = !sum || !sum.yours.length && !sum.theirs.length && !sum.lead;
    this.el.hidden = isEmpty;
    if (isEmpty) { this.note.hidden = true; this.fit(); return; }
    const pos = positions.at(-1), newest = newestTaken(pos, side, isLive), row = (list, color, face) => {
      const isMany = list.length >= MANY, shown = isMany ? [...new Set(list)] : list;
      const pieces = shown.flatMap((type, i) => {
        const isNew = (type | color << 3) === newest && type !== shown[i + 1], el = h('i', { class: `${type === PAWN && shown[i - 1] === PAWN ? 'again' : ''} ${isNew ? 'new' : ''}` }), count = list.filter((x) => x === type).length;
        el.innerHTML = pieceSvg(type | color << 3);
        return isMany && count > 1 ? [el, h('small', {}, String(count))] : [el];
      });
      if (!pieces.length) return null;
      const taker = h('span', { class: 'taker' });
      taker.innerHTML = face ?? '';
      return h('span', { class: 'row' }, h('span', { class: 'set' }, face ? taker : null, pieces));
    };
    this.el.replaceChildren(...[row(sum.theirs, side, faces.them), row(sum.yours, side ^ 1, faces.you)].filter(Boolean), h('b', {}, leadLabel(sum.lead)), icon('down'));
    const key = `${side} ${pos.fen()} ${Boolean(sight)}`;
    if (key !== this.key) this.more = this.asked = null;
    const stands = standing(pos, side);
    Object.assign(this, { key, sight, stands, side, faces });
    this.el.setAttribute('aria-label', ['How the game stands:', `${stands.title}.`, stands.extra?.words, stands.text, capturedWords(positions, side)].filter(Boolean).join(' '));
    this.write(); this.fit();
    if (!this.note.hidden) this.look();
  }
}
