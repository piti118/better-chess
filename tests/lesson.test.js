import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, PARTS, LessonTask, LessonPosition, replyTo } from '../src/lesson.js';
import { Position, parseSquare, moveToUci, moveTo } from '../src/chess.js';
import { Engine } from '../src/engine.js';
import { chooseMove, GENTLE } from '../src/opponent.js';
import { firstTip } from '../src/first-tips.js';
import { cleanData, emptyData } from '../src/store.js';
import { feelsFor } from '../src/player.js';

const at = (id) => new LessonTask(STEPS.find((s) => s.id === id));
const go = (task, uci) => { const m = task.pos.findUci(uci); assert.notEqual(m, null, `${uci} is legal`); return task.play(m); };

test('every step can be solved by following its own hints', () => {
  for (const step of STEPS) {
    const task = new LessonTask(step);
    let result = { state: 'more' }, moves = 0;
    while (result.state !== 'done') {
      assert.ok(++moves <= 4, `${step.id} takes too long`);
      const m = task.hint();
      assert.notEqual(m, null, `${step.id} has a hint`);
      result = task.play(m);
      assert.notEqual(result.state, 'wrong', `${step.id}: its hint is wrong`);
      if (result.state === 'reply') task.reply(result.reply);
    }
  }
  assert.equal(new Set(STEPS.map((s) => s.id)).size, STEPS.length);
  assert.ok(PARTS.length <= 11);
});

test('no words name a square, and every text is short', () => {
  for (const { id, title, text, done } of STEPS) {
    for (const words of [title, text, done]) { assert.doesNotMatch(words, /\b[a-h][1-8]\b/, id); assert.ok(words.length <= 85, `${id}: ${words.length}`); }
  }
});

test('every wrong move gets a reason, never a stalemate, and can be taken back', () => {
  for (const step of STEPS.filter((s) => s.kind !== 'collect')) {
    const start = new LessonTask(step).pos.fen();
    for (const m of new LessonTask(step).pos.legalMoves()) {
      const task = new LessonTask(step), result = task.play(m), name = `${step.id} ${moveToUci(m)}`;
      if (result.state !== 'wrong') continue;
      assert.ok(result.text.length > 10, name); assert.doesNotMatch(result.text, /\b[a-h][1-8]\b/);
      assert.ok(task.pos.legalMoves().length, `${name} is a stalemate`);
      if (result.reply) task.reply(result.reply);
      task.retry(result.isStuck);
      assert.equal(task.pos.fen().split(' ')[0], start.split(' ')[0], name); assert.equal(task.pos.turn, 0);
    }
  }
});

test('the guarded pawn costs the queen, and the unguarded queen is taken', () => {
  const safe = go(at('safe'), 'd1d5');
  assert.equal(safe.text, 'Their pawn takes your queen. That pawn had a guard.');
  assert.equal(moveTo(safe.reply), parseSquare('d5'));
  assert.equal(go(at('mate-guard'), 'h6f8').text, 'The king takes your queen. Nothing was guarding it.');
});

test('a pawn that walked past its goal starts again', () => {
  const task = at('pawn-take');
  assert.equal(go(task, 'd4e5').state, 'more');
  const past = go(task, 'e5e6');
  assert.equal(past.state, 'wrong'); assert.ok(past.isStuck);
  task.retry(true);
  assert.equal(task.moves, 0); assert.equal(task.prey.length, 2);
});

test('each way out of check is the only one that is taught there', () => {
  for (const m of at('escape-run').pos.legalMoves()) assert.equal(at('escape-run').pos.board[m & 127] & 7, 6);
  for (const [id, uci] of [['escape-take', 'h4e1'], ['escape-block', 'd4g1']]) assert.deepEqual(at(id).pos.legalMoves().map(moveToUci), [uci]);
});

test('refused moves say how the piece moves', () => {
  const no = (id, from, to) => at(id).refuse(parseSquare(from), parseSquare(to)).text;
  assert.match(no('rook', 'd2', 'e3'), /never diagonally/);
  assert.match(no('rook-take', 'c2', 'c8'), /in the way/);
  assert.match(no('pawn-take', 'd4', 'd5'), /right in front/);
  assert.match(no('king', 'f3', 'e3'), /attacked/);
  assert.match(no('escape-run', 'e1', 'e2'), /attacked/);
  assert.match(no('knight-take', 'g1', 'h2'), /own piece/);
});

test('a board without kings has no check', () => {
  const pos = new LessonPosition('8/8/8/8/8/8/3R4/8');
  assert.equal(pos.inCheck(), false); assert.equal(pos.legalMoves().length, 14);
  assert.ok(replyTo(new LessonPosition('4k3/8/8/8/8/8/8/8')) === undefined, 'White is to move');
});

test('the gentle opponent plays legal moves and holds back an early checkmate', () => {
  const engine = new Engine(), pos = new Position('rnbqkbnr/pppp1ppp/8/4p3/6P1/5P2/PPPPP2P/RNBQKBNR b KQkq - 0 2');
  for (let i = 0; i < 60; i++) { const m = chooseMove(engine, pos, GENTLE); assert.ok(pos.legalMoves().includes(m)); assert.notEqual(moveToUci(m), 'd8h4'); }
});

test('rules the lesson leaves out are told when they matter', () => {
  const tip = (fen) => firstTip(new Position(fen), { feel: 'gentle', moves: ['a', 'b'] })?.id;
  assert.equal(firstTip(new Position(), { feel: 'gentle', moves: [] }).id, 'start');
  assert.equal(tip('4k3/P7/8/8/8/8/8/4K3 w - - 0 1'), 'promotion');
  assert.equal(tip('4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1'), 'passing');
  assert.equal(tip('4k3/8/8/8/8/8/P7/4K3 w - - 0 1'), undefined);
});

test('a place in the lesson is saved, and older progress still opens', () => {
  const old = emptyData(); delete old.lesson; old.player = { rating: 300, spread: 90, games: 4, history: [280, 300] };
  assert.deepEqual(cleanData(old).lesson, { at: '', isDone: false }); assert.deepEqual(cleanData(old).player, old.player);
  assert.deepEqual(cleanData({ ...old, lesson: { at: 'knight', isDone: false } }).lesson, { at: 'knight', isDone: false });
  assert.deepEqual(cleanData({ ...old, lesson: { at: 7, isDone: 'yes' } }).lesson, { at: '', isDone: false });
  assert.deepEqual(feelsFor({ rating: 100 }, true, 'easy')[0], 'gentle'); assert.deepEqual(feelsFor({ rating: 100 }, false, 'easy')[0], 'easy');
});
