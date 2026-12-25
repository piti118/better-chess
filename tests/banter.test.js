import test from 'node:test';
import assert from 'node:assert/strict';
import { rivalWords, isUpset } from '../src/banter.js';
import { RIVAL_MOODS } from '../src/rival.js';

const says = (options) => rivalWords({ mood: 'calm', ply: 4, isThinking: false, taken: 0, ...options });

test('the rival names what he took, and calls a trade a swap', () => {
  assert.match(says({ mood: 'greedy', taken: 2 }), /knight/);
  assert.match(says({ mood: 'gloat', taken: 5 }), /queen/);
  assert.equal(says({ mood: 'side', taken: 2, ply: 4 }), 'A fair swap.');
});

test('after an ordinary move of his own he leaves the words to the coach', () => assert.equal(says({}), null));

test('while he thinks he always has a line, and only the visible moods change it', () => {
  const plain = says({ isThinking: true });
  for (const mood of RIVAL_MOODS) {
    const line = says({ isThinking: true, mood });
    assert.ok(line);
    assert.equal(line === plain, !isUpset(mood), mood);
  }
});
