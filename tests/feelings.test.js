import test from 'node:test';
import assert from 'node:assert/strict';
import { Position, START_FEN } from '../src/chess.js';
import { feelingsOf, isQueenLost, isImportantCapture, lastExchange } from '../src/feelings.js';
import { MOODS } from '../src/cast.js';
import { RIVAL_MOODS } from '../src/rival.js';
import { VERDICTS } from '../src/coach.js';

const after = (moves, fen = START_FEN) => { const pos = new Position(fen); for (const uci of moves.split(' ').filter(Boolean)) pos.make(pos.findUci(uci)); return pos; };
const feelings = (pos, options = {}) => feelingsOf({ pos, side: 0, coach: 'full', ...options });
const moods = (...args) => { const { coach, rival } = feelings(...args); return [coach.mood, rival.mood]; };

test('the coach and the rival react to a judged move as opposites', () => {
  const pos = after('e2e4');
  assert.deepEqual(moods(pos, { verdict: 'blunder' }), ['shock', 'gloat']);
  assert.deepEqual(moods(pos, { verdict: 'brilliant' }), ['spark', 'stunned']);
  assert.deepEqual(moods(pos, { verdict: 'slip' }), ['side', 'smug']);
});

test('with the coach on Silent, no face depends on how good the move was', () => {
  for (const pos of [after('e2e4'), after('e2e4 d7d5 e4d5'), after('e2e4 e7e5 d1h5 b8c6 h5f7'), after('e2e4 d7d5 e4d5 d8d5')]) {
    const silent = feelings(pos, { coach: 'off' });
    for (const verdict of Object.keys(VERDICTS)) assert.deepEqual(feelings(pos, { coach: 'off', verdict }), silent);
  }
});

test('with Marks only, the rival gives nothing away', () => {
  const pos = after('e2e4 d7d5 e4d5'), before = feelings(pos, { coach: 'marks' }).rival;
  for (const verdict of Object.keys(VERDICTS)) assert.deepEqual(feelings(pos, { coach: 'marks', verdict }).rival, before);
});

test('a bigger loss is felt more, and a trade is not a loss', () => {
  // A pawn, a knight and a queen, each taken for free.
  const pawn = after('e8e4', '4r1k1/8/8/8/4P3/8/8/6K1 b - - 0 1'), knight = after('e8e4', '4r1k1/8/8/8/4N3/8/8/6K1 b - - 0 1'), queen = after('e8e4', '4r1k1/8/8/8/4Q3/8/8/6K1 b - - 0 1');
  assert.deepEqual([pawn, knight, queen].map((pos) => feelings(pos).coach.mood), ['wince', 'teary', 'dizzy']);
  assert.deepEqual([pawn, knight, queen].map((pos) => feelings(pos).coach.power), [1, 2, 3]);
  // They take a pawn back, or take a knight that is protected.
  assert.equal(lastExchange(after('e2e4 d7d5 e4d5 d8d5'), 0), 0);
  assert.equal(feelings(after('e2e4 d7d5 e4d5 d8d5')).coach.mood, 'hum');
  assert.equal(feelings(after('f6e4', '6k1/8/5n2/8/4N3/3P4/8/6K1 b - - 0 1')).coach.mood, 'hum');
});

test('between moves the faces follow the pieces on the board', () => {
  const ahead = new Position('4k3/8/8/8/8/8/8/R3K3 w - - 0 1'), behind = new Position('r3k3/8/8/8/8/8/8/4K3 w - - 0 1');
  assert.deepEqual(moods(ahead, { isSettled: true }), ['cool', 'sweat']);
  assert.deepEqual(moods(behind, { isSettled: true }), ['nervous', 'smug']);
});

test('checkmate is a win for one and a meltdown for the other', () => {
  const pos = after('f2f3 e7e5 g2g4 d8h4');
  assert.deepEqual(moods(pos), ['lose', 'gloat']);
  assert.deepEqual(moods(pos, { side: 1 }), ['win', 'meltdown']);
});

test('ordinary moves do not get the same face every time, and every mood can be drawn', () => {
  const seen = new Set(), line = 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6 d2d3 f8c5 b1c3 d7d6 e1g1 e8g8'.split(' ');
  for (let i = 1; i <= line.length; i++) for (const verdict of [undefined, ...Object.keys(VERDICTS)]) {
    const [coach, rival] = moods(after(line.slice(0, i).join(' ')), { verdict });
    assert.ok(MOODS.includes(coach), coach); assert.ok(RIVAL_MOODS.includes(rival), rival);
    if (verdict === 'best') seen.add(coach);
  }
  assert.ok(seen.has('proud') && seen.has('wink'));
});

test('a queen is only lost when it was not a trade', () => {
  assert.ok(isQueenLost(after('c3d5', '4k3/ppp2ppp/8/3q4/8/2N5/PPP2PPP/3RK3 w - - 0 1')));
  assert.ok(isQueenLost(after('b4c5', '4k3/1p1p4/3p4/2q5/1P6/8/8/4K3 w - - 0 1')), 'a pawn for a queen, even if it is taken back');
  // Reported by a player: a pawn took the queen on the last row and became one, and nothing happened.
  const last = '3qk3/2P5/8/8/8/8/2p5/3QK3 w - - 0 1', theirs = last.replace(' w ', ' b ');
  assert.ok(isQueenLost(after('c7d8q', last)), 'the king can take back, but that only costs the pawn');
  assert.ok(isQueenLost(after('c7d8n', last)));
  assert.ok(isQueenLost(after('c2d1q', theirs)));
  assert.equal(feelings(after('c2d1q', theirs)).coach.mood, 'dizzy');
  const trade = '3qk3/ppp2ppp/8/8/8/8/PPP2PPP/3QK3 w - - 0 1';
  assert.ok(!isQueenLost(after('d1d8', trade)));
  assert.ok(!isQueenLost(after('d1d8 e8d8', trade)));
  assert.ok(!isQueenLost(after('')));
});

test('castling pleases whoever did it', () => {
  const fen = 'r3k2r/pppqbppp/2n2n2/3pp3/3PP3/2N2N2/PPPQBPPP/R3K2R w KQkq - 0 1';
  assert.equal(feelings(after('e1g1', fen)).coach.mood, 'grin');
  assert.equal(feelings(after('a2a3 e8c8', fen)).rival.mood, 'gloat');
});

test('a battle is for a piece that is really lost, and for a queen', () => {
  const free = (piece) => after('e8e4', `4r1k1/8/8/8/4${piece}3/8/8/6K1 b - - 0 1`), guarded = (piece) => after('e8e4', `4r1k1/8/8/8/4${piece}3/3P4/8/6K1 b - - 0 1`);
  assert.deepEqual(['P', 'N', 'B', 'R', 'Q'].map((piece) => isImportantCapture(free(piece))), [false, true, true, true, true]);
  assert.deepEqual(['P', 'N', 'R', 'Q'].map((piece) => isImportantCapture(guarded(piece))), [false, false, false, true]);
  // Queens are traded: the first one counts, and taking back does not.
  const trade = '3qk3/8/8/8/8/8/8/3QK3 w - - 0 1';
  assert.deepEqual([isImportantCapture(after('d1d8', trade)), isImportantCapture(after('d1d8 e8d8', trade))], [true, false]);
  assert.equal(isImportantCapture(after('e2e4')), false);
});
