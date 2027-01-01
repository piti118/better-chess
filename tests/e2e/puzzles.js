// Plays one daily puzzle of every kind on a phone: the rival moves first, a wrong move gets its reason and another try,
// the right ones lead to the end, and the level and the missed ones are saved.
// Needs `node tools/build.js --puzzles` while the puzzles are not released. Usage: node tests/e2e/puzzles.js [folder for screenshots]
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { APP, browser } from './game.js';
import { Position, moveToUci, parseSquare } from '../../src/chess.js';
import { PUZZLES } from '../../src/puzzles.js';
import { puzzleById } from '../../src/daily.js';

const shots = process.argv[2], kinds = [...new Set(PUZZLES.map(([, kind]) => kind))];
const SIZES = { phone: { width: 390, height: 844 }, small: { width: 320, height: 568 } };

async function start(puzzle, { viewport = SIZES.phone } = {}) {
  const page = await (await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: true })).newPage();
  page.setDefaultTimeout(40000);
  page.on('pageerror', (e) => { console.error(puzzle.id, e.stack); process.exitCode = 1; });
  await page.goto(APP);
  await page.getByRole('button', { name: 'I know the rules' }).click();
  // Every other puzzle is done already, and the level is where this one comes first.
  await page.evaluate(([done, level]) => {
    const d = JSON.parse(localStorage.getItem('better-chess'));
    Object.assign(d.daily, { done, level, answers: 20 }); d.battles = 'off';
    localStorage.setItem('better-chess', JSON.stringify(d));
  }, [PUZZLES.map(([id]) => id).filter((id) => id !== puzzle.id), puzzle.rating + 260]);
  await page.reload();
  const tap = (name) => page.locator('nav, .panel').getByRole('button', { name }).first().click();
  await tap('Practice'); await tap('Daily 5');
  return { page, tap, shot: async (name) => { if (shots) { await page.waitForTimeout(500); await page.screenshot({ path: join(shots, `${name}.png`) }); } },
    saved: () => page.evaluate(() => JSON.parse(localStorage.getItem('better-chess'))),
    fits: async (what) => { const box = await page.locator('.panel .actions').boundingBox(); assert.ok(box && box.y + box.height <= viewport.height + 1, `${puzzle.kind} ${what}: buttons out of view`); },
    move: async (uci) => { for (const name of [uci.slice(0, 2), uci.slice(2, 4)]) await page.locator(`.sq[data-q="${parseSquare(name)}"]`).click(); if (uci[4]) await page.locator('.promo button').first().click(); } };
}
const question = ({ before, fen, moves }) => { const pos = new Position(before ?? fen); if (before) pos.make(pos.findUci(moves[0])); return pos; };
const lineOf = ({ before, moves }) => moves.slice(before ? 1 : 0);

async function solve(puzzle, size) {
  const { page, tap, shot, saved, fits, move } = await start(puzzle, { viewport: SIZES[size] }), { kind, answers, isTrap } = puzzle, line = lineOf(puzzle), name = `${kind}${isTrap ? '-trap' : ''}-${size}`;
  if (kind === 'bait') await page.getByRole('button', { name: 'Take it' }).waitFor(); else await page.locator('.sq.mine').first().waitFor();
  await fits('question'); await shot(`${name}-1-question`);
  if (kind === 'bait') await tap(isTrap ? 'Leave it' : 'Take it');
  else if (answers) await move(answers[0]);
  else for (let i = 0; i < line.length; i += 2) { await move(line[i]); if (i + 2 < line.length) await page.getByRole('heading', { name: 'Good. What now?' }).waitFor(); }
  await page.getByText(/^Puzzle level/).waitFor();
  if (kind.startsWith('mate')) await page.waitForTimeout(3500);
  await fits('answer'); await shot(`${name}-2-right`);
  const { daily, cards } = await saved();
  assert.ok(daily.level > puzzle.rating + 260, `${puzzle.id} moved the level up`); assert.equal(daily.done[0], puzzle.id); assert.equal(cards.length, 0);
  assert.equal(await page.locator('header .where').innerText(), '1 of 5');
  await page.context().close();
}

async function miss(puzzle) {
  const { page, tap, shot, saved, fits, move } = await start(puzzle), { kind, answers, isTrap } = puzzle, line = lineOf(puzzle);
  if (kind === 'bait') { await page.getByRole('button', { name: 'Take it' }).waitFor(); await tap(isTrap ? 'Take it' : 'Leave it'); } else {
    await page.locator('.sq.mine').first().waitFor();
    const right = [line[0], ...(answers ?? [])], wrong = question(puzzle).legalMoves().map(moveToUci).find((uci) => !right.includes(uci) && uci.length === 4);
    await move(wrong);
    await page.getByRole('button', { name: /^(Try again|Next)$/ }).waitFor();
    await fits('wrong move'); await shot(`${kind}-3-wrong`);
    if (await page.getByRole('button', { name: 'Next' }).isVisible()) return page.context().close(); // that move worked too
    await tap('Try again'); await page.locator('.sq.mine').first().waitFor();
    await tap('Show me');
  }
  await page.getByText(/^Puzzle level/).waitFor(); await fits('shown'); await shot(`${kind}${isTrap ? '-trap' : ''}-4-shown`);
  const { daily, cards } = await saved();
  assert.ok(daily.level < puzzle.rating + 260); assert.deepEqual(cards.map(({ kind, tag }) => [kind, tag]), [['puzzle', puzzle.id]]);
  await tap('Next'); await page.getByText('2 of 5').waitFor();
  await page.context().close();
}

const some = kinds.flatMap((kind) => { const list = PUZZLES.filter((p) => p[1] === kind).map(([id]) => puzzleById(id)); return kind === 'bait' ? [list.find((p) => p.isTrap), list.find((p) => !p.isTrap)] : [list[list.length >> 1]]; }).filter(Boolean);
const jobs = some.flatMap((puzzle) => [() => solve(puzzle, 'phone'), () => solve(puzzle, 'small'), () => miss(puzzle)]);
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await jobs.shift()(); }));
console.log(`Puzzles of ${kinds.length} kinds: played to the end, missed and saved`);
await browser.close();
