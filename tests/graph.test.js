import test from 'node:test';
import assert from 'node:assert/strict';
import { chancesOf } from '../src/graph.js';

// Scores are always from the side to move, so the sign flips after every move.
test('high on the graph means you were ahead, with either color', () => {
  const scores = [0, -500, 500, -500].map((score) => ({ score })); // White is a rook up after every move
  assert.ok(chancesOf(scores, 0, 0).every((chance) => chance > 80));
  assert.ok(chancesOf(scores, 0, 1).every((chance) => chance < 20));
  assert.equal(chancesOf(scores, 0, 0).length, 3);
});
