import test from 'node:test';
import assert from 'node:assert/strict';
import { chancesOf, turningPoint } from '../src/graph.js';

// Scores are always from the side to move, so the sign flips after every move.
test('high on the graph means you were ahead, with either color', () => {
  const scores = [0, -500, 500, -500].map((score) => ({ score })); // White is a rook up after every move
  assert.ok(chancesOf(scores, 0, 0).every((chance) => chance > 80));
  assert.ok(chancesOf(scores, 0, 1).every((chance) => chance < 20));
  assert.equal(chancesOf(scores, 0, 0).length, 3);
});

test('the game turned where the side that ended ahead took the lead for good', () => {
  assert.equal(turningPoint([50, 52, 48, 70, 50, 45, 30, 20, 10]), 6);
  assert.equal(turningPoint([50, 40, 20, 30, 60, 72, 80, 90, 95]), 5);
});

test('a game that stayed even, was one-sided or was very short has no turning point', () => {
  assert.equal(turningPoint([50, 52, 48, 55, 50, 45, 50, 52]), -1);
  assert.equal(turningPoint(Array(10).fill(80)), -1);
  assert.equal(turningPoint([50, 20]), -1);
  assert.equal(turningPoint([]), -1);
});
