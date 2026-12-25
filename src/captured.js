// The pieces each side has taken, and who is ahead by how much. It follows whatever position is on the board.
import { h } from './dom.js';
import { PAWN, QUEEN } from './chess.js';
import { pieceSvg } from './pieces.js';
import { lastCapture } from './taken.js';
import { reducedMotion } from './drama.js';
import { countMaterial, materialText, listPieces } from './coach.js';

// What each side has taken in the moves these positions remember: two lists of piece types, the biggest first.
// The lead comes from the pieces on the board now, so a pawn that became a queen counts as a queen.
export function capturedSoFar(positions, side) {
  const taken = [[], []], total = countMaterial(positions.at(-1));
  for (const pos of positions) for (let i = 0; i < pos.ply; i++) { const piece = pos.undoCaptured[i]; if (piece) taken[(piece >> 3) ^ 1].push(piece & 7); }
  taken.forEach((list) => list.sort((a, b) => b - a));
  return { yours: taken[side], theirs: taken[side ^ 1], lead: total[side] - total[side ^ 1] };
}

export function capturedWords(positions, side) {
  const { yours, theirs, lead } = capturedSoFar(positions, side), counts = (list) => Array.from({ length: QUEEN + 1 }, (_, t) => list.filter((x) => x === t).length);
  const took = (who, list) => (list.length ? `${who} took ${listPieces(counts(list))}.` : `${who} took nothing yet.`);
  return [materialText(positions.at(-1), side), took('You', yours), took('They', theirs),
    lead ? `+${Math.abs(lead)} is the size of the lead: a pawn counts 1, a knight or bishop 3, a rook 5, a queen 9.` : null].filter(Boolean).join(' ');
}

const MANY = 6; // from here on, pieces of one kind share a picture with a number

// A small row for the top of the screen. A tap says the same in words.
export class CapturedRow {
  // onTap: runs when the words open.
  constructor(onTap) {
    this.note = h('p', { class: 'tally-note', role: 'status', hidden: true });
    this.el = h('button', { type: 'button', class: 'tally', hidden: true, onclick: () => { this.note.hidden = !this.note.hidden; if (!this.note.hidden) onTap(); } });
    addEventListener('pointerdown', (e) => { if (!this.el.contains(e.target)) this.note.hidden = true; }, true);
  }

  // The place of the piece that was taken by the last move. It stands out until the next one.
  slot() { return this.el.querySelector('.new'); }
  wait(isWaiting) { this.el.classList.toggle('waiting', isWaiting); }
  land() {
    if (!reducedMotion()) this.slot()?.animate([{ transform: 'scale(2.1)' }, { transform: 'none' }], { duration: 320, easing: 'ease-out' });
  }

  // `positions` is null where there is no game to follow.
  show(positions, side) {
    const sum = positions && capturedSoFar(positions, side), isEmpty = !sum || !sum.yours.length && !sum.theirs.length && !sum.lead;
    this.el.hidden = isEmpty;
    if (isEmpty) { this.note.hidden = true; return; }
    const newest = lastCapture(positions.at(-1))?.piece ?? 0, words = capturedWords(positions, side), row = (list, color, lead) => {
      const isMany = list.length >= MANY, shown = isMany ? [...new Set(list)] : list;
      const pieces = shown.flatMap((type, i) => {
        const isNew = (type | color << 3) === newest && type !== shown[i + 1], el = h('i', { class: `${type === PAWN && shown[i - 1] === PAWN ? 'again' : ''} ${isNew ? 'new' : ''}` }), count = list.filter((x) => x === type).length;
        el.innerHTML = pieceSvg(type | color << 3);
        return isMany && count > 1 ? [el, h('small', {}, String(count))] : [el];
      });
      return !pieces.length && lead <= 0 ? null : h('span', { class: 'row' }, pieces.length ? h('span', { class: 'set' }, pieces) : null, lead > 0 ? h('b', {}, `+${lead}`) : null);
    };
    this.el.replaceChildren(...[row(sum.theirs, side, -sum.lead), row(sum.yours, side ^ 1, sum.lead)].filter(Boolean));
    this.el.setAttribute('aria-label', `Pieces taken. ${words}`);
    this.note.textContent = words;
  }
}
