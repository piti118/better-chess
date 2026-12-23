import test from 'node:test';
import assert from 'node:assert/strict';
import { START_FEN, parsePgn } from '../src/chess.js';
import { Engine, replay } from '../src/engine.js';

const engine = new Engine();
const LINES = ['1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 7. Bb3 d6 8. c3 O-O',
    '1. d4 d5 2. c4 e6 3. Nc3 Nf6 4. Bg5 Be7 5. e3 O-O 6. Nf3 h6 7. Bh4 b6',
    '1. e4 c5 2. Nf3 d6 3. d4 cxd4 4. Nxd4 Nf6 5. Nc3 a6 6. Be2 e5 7. Nb3 Be7',
    '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d3 d6 6. O-O O-O'];
for (const line of LINES) {
  test(`sound opening theory is not called a mistake: ${line.slice(0, 24)}`, () => {
    const { moves } = parsePgn(line);
    const scores = [];
    for (let i = 0; i <= moves.length; i++) scores.push(engine.search(replay(START_FEN, moves.slice(0, i)), { nodes: 120000 }).score);
    moves.forEach((uci, i) => assert.ok(scores[i] + scores[i + 1] < 110, `${line} at ${uci}: lost ${scores[i] + scores[i + 1]}`));
  });
}
