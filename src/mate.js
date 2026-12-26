// Small exact searches over every legal move. They answer at once, without the engine.

export const isStalemate = (pos) => !pos.inCheck() && !pos.legalMoves().length;
const isCheckmate = (pos) => pos.inCheck() && !pos.legalMoves().length;

function after(pos, m, read) {
  pos.make(m);
  try { return read(); } finally { pos.undo(); }
}

export const isStalemating = (pos, m) => after(pos, m, () => isStalemate(pos));

export const mateInOne = (pos) => pos.legalMoves().find((m) => after(pos, m, () => isCheckmate(pos)));

// The moves of a forced checkmate in one or two, or null. The longest defense is not searched for, any reply will do.
// Checks come first, because that is where a player should look too, and a check can never be stalemate.
export function shortMate(pos) {
  const now = mateInOne(pos);
  if (now !== undefined) return [now];
  const isCheck = (m) => after(pos, m, () => pos.inCheck());
  for (const m of pos.legalMoves().map((x) => [x, isCheck(x)]).sort((a, b) => b[1] - a[1]).map(([x]) => x)) {
    const rest = after(pos, m, () => {
      let line = null;
      for (const reply of pos.legalMoves()) {
        const finish = after(pos, reply, () => mateInOne(pos));
        if (finish === undefined) return null;
        line ??= [reply, finish];
      }
      return line; // null for a stalemate, which has no replies
    });
    if (rest) return [m, ...rest];
  }
  return null;
}
