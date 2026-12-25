// The first lesson, for someone who has never played: what each step asks, and what a try leads to.
// Nothing here draws. A step is one small task on the board, always for White.
import { Position, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, ALL_SQUARES, moveFrom, moveTo, movePromo, parseSquare } from './chess.js';
import { nameAt } from './coach.js';

const EMPTY = '4k3/8/8/8/8/8/8/4K3 w - - 0 1', FINISH_MOVES = 3, MAX_SEARCH = 4;

// A board that also works without kings, so a lesson about one piece can show just that piece.
export class LessonPosition extends Position {
  constructor(placement) {
    super(EMPTY);
    this.board.fill(0); this.kings = [-1, -1];
    placement.split('/').forEach((row, i) => {
      let file = 0;
      for (const ch of row) {
        if (ch >= '1' && ch <= '8') { file += Number(ch); continue; }
        const type = ' PNBRQK'.indexOf(ch.toUpperCase()), color = ch === ch.toUpperCase() ? 0 : 1, square = (7 - i) * 16 + file++;
        this.board[square] = type | (color << 3);
        if (type === KING) this.kings[color] = square;
      }
    });
    this.computeHash();
  }
  inCheck() { return this.kings[this.turn] >= 0 && super.inCheck(); }
  make(m) { const { turn } = this, isSafe = super.make(m); return this.kings[turn] < 0 || isSafe; }
}

// kind: 'collect' (reach every star and take every black piece), 'safe' (take the piece without a guard),
// 'check', 'escape', 'mate' (in one move) and 'finish' (chase the king to checkmate).
// `pick`: the piece that is already chosen when the step opens, so its dots are there to see.
export const STEPS = [
  { id: 'rook', part: 'Rook', kind: 'collect', board: '8/8/8/8/8/8/3R4/8', stars: ['d6'], pick: 'd2', title: 'The rook goes straight', text: 'The dots show where it can go. Tap the star.', done: 'Up, down or sideways, as far as it likes.' },
  { id: 'rook-take', part: 'Rook', kind: 'collect', board: '8/8/2p3p1/8/8/8/2R5/8', pick: 'c2', title: 'Take both pawns', text: 'To take a piece, land on it.', done: 'Land on a piece and it leaves the board.' },
  { id: 'bishop', part: 'Bishop', kind: 'collect', board: '8/8/8/8/8/8/8/2B5', stars: ['g5'], pick: 'c1', title: 'The bishop goes diagonally', text: 'Tap the star.', done: 'It never leaves its own color.' },
  { id: 'bishop-take', part: 'Bishop', kind: 'collect', board: '3p4/8/1p6/8/8/4B3/8/8', pick: 'e3', title: 'Take both with the bishop', text: 'One after the other.', done: 'From corner to corner in one go.' },
  { id: 'queen', part: 'Queen', kind: 'collect', board: '8/8/8/8/8/8/8/3Q4', stars: ['d5', 'a8'], pick: 'd1', title: 'The queen does both', text: 'Straight or diagonal. Get both stars.', done: 'She is your strongest piece. Look after her.' },
  { id: 'knight', part: 'Knight', kind: 'collect', board: '8/8/8/8/8/8/8/1N6', stars: ['c3'], pick: 'b1', title: 'The knight jumps', text: 'Two steps straight, then one to the side.', done: 'Its jump looks like a big L. Mine took me weeks.' },
  { id: 'knight-take', part: 'Knight', kind: 'collect', board: '8/8/8/4p3/8/5p2/5PPP/6N1', pick: 'g1', title: 'Jump out and take both', text: 'A knight can jump over anything.', done: 'No other piece can jump.' },
  { id: 'pawn', part: 'Pawn', kind: 'collect', board: '8/8/8/8/8/8/4P3/8', stars: ['e5'], pick: 'e2', title: 'The pawn walks forward', text: 'One step, or two on its very first move.', done: 'Pawns never go back. Very brave of us.' },
  { id: 'pawn-take', part: 'Pawn', kind: 'collect', board: '8/8/5p2/3pp3/3P4/8/8/8', pick: 'd4', want: ['e5', 'f6'], title: 'Pawns take diagonally', text: 'Take two pawns, one after the other.', done: 'Forward to walk, diagonally to take. A piece right in front blocks it.' },
  { id: 'king', part: 'King', kind: 'collect', board: '8/8/8/4r3/8/5K2/8/8', pick: 'f3', title: 'The king takes one step', text: "Sneak up and take the rook. Striped squares aren't safe.", done: 'If your king is trapped, you lose the game. So it never steps into an attack.' },
  { id: 'safe', part: 'Look first', kind: 'safe', board: '8/8/4p3/3p3p/8/8/8/3Q4', want: ['h5'], title: 'Take the free pawn', text: 'One of them has a guard that would take your queen.', done: 'Look for a guard before you take.' },
  { id: 'check', part: 'Check', kind: 'check', board: '4k3/8/8/8/8/1R6/5PPP/6K1', title: 'Attack the king', text: 'That is called check. Line your rook up with the black king.', done: 'Check! Now they have to save their king.' },
  { id: 'escape-run', part: 'Check', kind: 'escape', board: '4r1k1/5ppp/8/8/8/8/8/4K3', title: 'You are in check. Run!', text: 'Move your king out of the attack.', done: 'Running is the first way out.' },
  { id: 'escape-take', part: 'Check', kind: 'escape', board: '6k1/5ppp/8/8/7B/8/6PP/4r2K', title: 'Check again. Take it!', text: 'Your bishop can take the rook.', done: 'Taking the attacker is the second way out.' },
  { id: 'escape-block', part: 'Check', kind: 'escape', board: '6k1/5ppp/8/8/3B4/8/6PP/4r2K', title: 'And again. Block it!', text: 'Put your bishop in between.', done: 'Run, take or block. Those are the only three.' },
  { id: 'mate', part: 'Checkmate', kind: 'mate', board: '6k1/5ppp/8/8/8/8/5PPP/3R2K1', title: 'Check with no way out', text: 'That is checkmate, and it wins the game. Try it with your rook.', done: 'It can’t run, take or block. You win!' },
  { id: 'mate-guard', part: 'Checkmate', kind: 'mate', board: '6k1/5p1p/5P1Q/8/8/8/5PPP/6K1', title: 'Checkmate with the queen', text: 'Go right up to the king, on a square your pawn guards.', done: 'The pawn guards the queen, so the king can’t take her.' },
  { id: 'finish', part: 'Your win', kind: 'finish', board: '8/8/4k3/R7/1R6/8/5PPP/6K1', title: 'Now win one yourself', text: 'One rook holds a row. The other gives check on the next. Then swap.', done: 'Row by row, right to the edge. That was all you!' },
];
export const PARTS = [...new Set(STEPS.map(({ part }) => part))];

const HOW = {
  [PAWN]: 'A pawn walks straight ahead and takes diagonally.', [KNIGHT]: 'A knight goes two steps straight, then one to the side.', [BISHOP]: 'A bishop only goes diagonally.',
  [ROOK]: 'A rook only goes straight, never diagonally.', [QUEEN]: 'A queen goes straight or diagonally, in one line.', [KING]: 'A king goes just one step.',
};
const typeOn = (pos, q) => pos.board[q] & 7;
const isBlack = (pos, q) => pos.board[q] > 0 && pos.board[q] >> 3 === 1;
const isMate = (pos) => pos.inCheck() && !pos.legalMoves().length;
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// Would the piece reach this square if nothing stood in the way?
function isInLine(pos, from, to) {
  const rows = Math.abs((to >> 4) - (from >> 4)), files = Math.abs((to & 7) - (from & 7)), type = typeOn(pos, from), isStraight = !rows || !files, isSlanted = rows === files;
  return (isStraight && [ROOK, QUEEN].includes(type)) || (isSlanted && [BISHOP, QUEEN].includes(type));
}

// How Black answers: takes something if possible, otherwise the king heads for the right-hand side.
export function replyTo(pos) {
  const worth = (m) => (pos.board[moveTo(m)] ? 1000 * typeOn(pos, moveTo(m)) : 0) + (typeOn(pos, moveFrom(m)) === KING ? 100 : 0) + (moveTo(m) & 7);
  return pos.legalMoves().sort((a, b) => worth(b) - worth(a))[0];
}

// One go at a step. It knows the board, what is left to do, and what every try leads to.
export class LessonTask {
  constructor(step) { this.step = step; this.reset(); }
  reset() {
    const { step } = this;
    this.pos = new LessonPosition(step.board); this.last = 0; this.moves = 0;
    this.stars = (step.stars ?? []).map(parseSquare);
    this.prey = step.want ? step.want.map(parseSquare) : step.kind === 'collect' ? ALL_SQUARES.filter((q) => isBlack(this.pos, q)) : [];
  }
  get picked() { return this.step.pick ? (this.moves ? moveTo(this.last) : parseSquare(this.step.pick)) : -1; }
  // Squares next to a king that it can't step on. Shown from the start, since the lesson is about them.
  get covered() {
    const { pos, step } = this;
    return step.id === 'king' ? ALL_SQUARES.filter((q) => pos.attackersOf(q, 1).length) : [];
  }

  // Plays a legal move. Returns { state } with 'done', 'more', or 'wrong' and a reason. After 'wrong', `retry` goes back.
  play(m) {
    const { pos, step } = this, taken = pos.board[moveTo(m)] > 0;
    this.before = m;
    pos.make(m); this.last = m; this.moves++;
    if (step.kind === 'collect') {
      const to = moveTo(m);
      this.stars = this.stars.filter((q) => q !== to); this.prey = this.prey.filter((q) => q !== to);
      pos.turn = 0; // nobody answers here
      if (!this.stars.length && !this.prey.length) return { state: 'done' };
      return this.hint() === null ? { state: 'wrong', isStuck: true, text: typeOn(pos, to) === PAWN ? "Now it can't get there, and pawns never go back." : "Now it can't get there." } : { state: 'more' };
    }
    if (step.kind === 'safe') return this.prey.includes(moveTo(m)) ? { state: 'done' } : taken ? this.answer() : this.undone("That doesn't take a pawn. One of them is free.");
    if (step.kind === 'escape') return { state: 'done' };
    if (step.kind === 'check') return pos.inCheck() ? { state: 'done' } : this.undone("That doesn't attack the king yet.");
    if (isMate(pos)) return { state: 'done' };
    if (!pos.inCheck()) return this.undone("That isn't check yet. Attack the king.");
    if (step.kind === 'finish') {
      const reply = replyTo(pos);
      if (!pos.board[moveTo(reply)]) {
        pos.make(reply);
        const next = findFinish(pos, FINISH_MOVES);
        pos.undo();
        if (next) return { state: 'reply', reply };
      }
    }
    return this.answer();
  }
  undone(text) { return { state: 'wrong', text }; }
  // Black shows what is wrong with the move.
  answer() {
    const { pos } = this, reply = replyTo(pos), target = moveTo(reply), name = nameAt(pos, moveFrom(reply));
    const text = pos.board[target] ? `${name === 'king' ? 'The' : 'Their'} ${name} takes your ${nameAt(pos, target)}. ${this.step.kind === 'safe' ? 'That pawn had a guard.' : 'Nothing was guarding it.'}` : 'The king just steps away. Close every way out.';
    return { state: 'wrong', text, reply };
  }
  reply(m) { this.pos.make(m); this.last = m; }
  // Back to just before the wrong move, or to the start of the step when the piece is stuck.
  retry(isStuck) {
    if (isStuck) return this.reset();
    while (this.pos.undoMove[this.pos.ply - 1] !== this.before) this.pos.undo();
    this.pos.undo(); this.last = 0; this.moves--;
  }

  // A good move from here, or null.
  hint() {
    const { pos, step } = this;
    if (step.kind === 'collect') { for (let depth = 1; depth <= MAX_SEARCH; depth++) { const m = findWay(pos, [...this.stars, ...this.prey], depth); if (m !== null) return m; } return null; }
    if (step.kind === 'finish') return findFinish(pos, FINISH_MOVES);
    const isGood = { safe: (m) => this.prey.includes(moveTo(m)), escape: () => true, check: () => pos.inCheck(), mate: () => isMate(pos) }[step.kind];
    return pos.legalMoves().find((m) => { pos.make(m); const good = isGood(m); pos.undo(); return good; }) ?? null;
  }

  // Why the piece on `from` can't go to `to`, without naming any square. squares and arrows point at the reason.
  refuse(from, to) {
    const { pos } = this, none = { squares: [], arrows: [] };
    if (from < 0) return pos.inCheck() && pos.board[to] && !isBlack(pos, to) ? { text: "That one can't help. Save your king first.", squares: pos.attackersOf(pos.kings[0], 1), arrows: [] } : null; // the board already shows who gives check
    const type = typeOn(pos, from), list = [];
    pos.pseudoMoves(list);
    const m = list.find((x) => moveFrom(x) === from && moveTo(x) === to);
    if (m !== undefined) {
      pos.make(m);
      const now = pos.kings[0], attackers = pos.attackersOf(now, 1);
      pos.undo();
      return { text: type === KING ? "Your king can't go there. It would be attacked." : 'Your king would still be attacked.', squares: attackers, arrows: pos.inCheck() ? [] : attackers.map((q) => [q, now]) };
    }
    if (pos.board[to] && !isBlack(pos, to)) return { ...none, text: 'Your own piece is standing there.' };
    if (type === PAWN && to === from + 16) return { ...none, text: "Something is right in front, so this pawn can't walk on. It takes diagonally." };
    return { ...none, text: isInLine(pos, from, to) ? "Something is in the way, and it can't jump." : HOW[type] };
  }
}

// The first move of the shortest way to every goal in at most `depth` moves.
function findWay(pos, goals, depth) {
  for (const m of pos.legalMoves()) {
    if (movePromo(m)) continue; // a pawn that turns into a queen is not what the step is about
    const left = goals.filter((q) => q !== moveTo(m));
    if (!left.length) return m;
    if (depth === 1 || left.length > depth - 1) continue;
    pos.make(m); pos.turn = 0;
    const next = findWay(pos, left, depth - 1);
    pos.turn = 1; pos.undo();
    if (next !== null) return m;
  }
  return null;
}

// A check that leads to checkmate in at most `moves` moves, against the way Black answers here.
function findFinish(pos, moves) {
  for (const m of pos.legalMoves()) {
    pos.make(m);
    let works = isMate(pos);
    if (!works && moves > 1 && pos.inCheck()) {
      const reply = replyTo(pos);
      if (!pos.board[moveTo(reply)]) { pos.make(reply); works = findFinish(pos, moves - 1) !== null; pos.undo(); }
    }
    pos.undo();
    if (works) return m;
  }
  return null;
}
