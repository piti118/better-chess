// Proves the app works with no internet: installs the web app, shuts the server down for good, cuts the
// network, reopens it, plays, reviews and fixes mistakes. Then does the same with the one-file version.
// Needs Playwright with Chromium. Usage: node tests/e2e/offline.js [folder for screenshots]
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { once } from 'node:events';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { server } from '../../tools/serve.js';
import { HAS_DAILY } from '../../src/daily.js';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..'), shots = process.argv[2];
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true };
const DESKTOP = { viewport: { width: 1200, height: 820 }, deviceScaleFactor: 2 };

async function launch(options) {
  const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'chess-')), options);
  // Count what reaches the speakers, since a test cannot listen.
  await context.addInitScript(() => {
    window.notes = 0;
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (...args) { if (this.buffer.duration > 5) window.notes++; return start.apply(this, args); }; // only the recordings are that long
  });
  const page = context.pages()[0], problems = [], requests = [];
  context.on('page', (p) => watch(p));
  const watch = (p) => {
    p.on('pageerror', (e) => { problems.push(e.stack); console.error(e.stack); });
    p.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()); });
    p.on('request', (r) => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
  };
  watch(page);
  process.on('unhandledRejection', (e) => { console.error(e, problems); process.exit(1); });
  context.setDefaultTimeout(30000);
  return { context, page, problems, requests };
}
const shot = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, `${name}.png`) }); };
// Scoped to the controls: the board's squares are buttons too, named like "e2, white pawn".
const tap = (page, name) => page.locator('nav, .panel, dialog[open]').getByRole('button', { name }).first().click();
// While playing there are no tabs, only a way out. Leaving twice gets from a review to its summary to the tabs.
async function goToTab(page, name) {
  const leave = page.locator('header .leave');
  for (let i = 0; i < 3 && await leave.isVisible(); i++) {
    await leave.click();
    const save = page.getByRole('button', { name: 'Save it for later' });
    if (await save.isVisible()) await save.click();
  }
  await tap(page, name);
}
const openMore = (page) => tap(page, /^More$/);
// What the More sheet says. Opens it, reads it and closes it again.
async function readMore(page) {
  await openMore(page);
  const text = await page.locator('dialog[open]').innerText();
  await tap(page, /^(Close|Keep playing)$/);
  return text;
}
const NOT_COUNTED = /this game won't change your level/i; // help was used, or the coach holds the hand
const setSound = (page, value) => page.getByRole('group', { name: 'Sound' }).getByRole('button', { name: value, exact: true }).click();
const square = (page, name) => page.locator(`.sq[aria-label^="${name}"]`);
const noSidewaysScroll = async (page) => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'page scrolls sideways');

async function move(page, from, to) {
  await page.locator('.sq.mine').first().waitFor({ timeout: 20000 })
    .catch(async (e) => { throw new Error(`Not my move. On screen: ${await page.locator('.panel').innerText()}\nSaved: ${await page.evaluate(() => localStorage.getItem('better-chess')?.slice(0, 300))}`, { cause: e }); });
  await square(page, from).click();
  await square(page, to).click();
}

// A beginner's game reviewed from Black's side. It has a hanging queen, a missed pawn and an ignored threat.
const PGN = '[White "Ann <b>x</b>"]\n[Black "Me"]\n[Result "1-0"]\n1. Na3 Na6 2. e4 f5 3. Nf3 fxe4 4. Ng5 Rb8 5. f3 exf3 6. Bxa6 e6 7. Nb5 bxa6 8. Nxe6 dxe6 9. Nxc7+ Qxc7 10. Qxf3 Qd8 11. a4 Ke7 12. Qc3 Nf6 13. Qg3 Qc7 14. Qxc7+ 1-0';

async function takePlacementTest(page, label) {
  await tap(page, 'Take the placement test');
  await shot(page, `${label}-0-placement`);
  const pick = await page.evaluate(() => { const el = document.querySelector('.sq.mine'); el.focus(); return el.dataset.q; });
  await page.locator(`.sq[data-q="${pick}"]`).click();
  await page.locator('.sq.target').first().click();
  for (let i = 0; i < 9; i++) await tap(page, "I don't know");
  await page.getByText(/Your starting level is \d+/).waitFor();
  await shot(page, `${label}-0-placed`);
  await tap(page, 'Set up a game');
}

async function playAndReview(page, label) {
  if (label === 'phone') await takePlacementTest(page, label);
  else await tap(page, 'I know the rules');
  await tap(page, 'White');
  await tap(page, 'Marks only'); // the computer's replies vary, so a stop here would be luck
  await shot(page, `${label}-1-setup`);
  await tap(page, 'Start playing');
  await move(page, 'e2', 'e4');
  await move(page, 'd2', 'd3');
  await page.locator('.sq.mine').first().waitFor({ timeout: 20000 });
  await page.locator('.stamp').waitFor(); // the move is marked on the board
  assert.ok(await page.locator('nav').isHidden(), 'no tabs during a game');
  await shot(page, `${label}-2-play`);
  const heard = () => page.evaluate(() => window.notes);
  assert.ok(await heard() >= 3, 'moves make a sound');
  await openMore(page); await setSound(page, 'Off'); await shot(page, `${label}-2-more`); await tap(page, /^(Close|Keep playing)$/);
  const before = await heard();
  await move(page, 'a2', 'a3');
  await page.locator('.sq.mine').first().waitFor();
  assert.equal(await heard(), before, 'muted means silent');
  await openMore(page); await setSound(page, 'On'); await tap(page, /^(Close|Keep playing)$/);
  await tap(page, 'Hint'); await tap(page, 'Show the hint'); // the game still counts, so it asks first
  await page.locator('.hint').waitFor();
  // Leaving keeps the game for later.
  await page.getByRole('button', { name: 'Leave' }).click(); await tap(page, 'Save it for later');
  await page.getByRole('heading', { name: 'Your game is waiting' }).waitFor();
  await tap(page, 'Continue');
  // The way out also offers to resign. One tap too many never ends the game.
  await page.getByRole('button', { name: 'Leave' }).click(); await tap(page, 'Resign');
  await tap(page, 'Keep playing'); await page.locator('dialog[open]').waitFor({ state: 'detached' });
  await openMore(page); await tap(page, 'Resign'); await tap(page, 'Keep playing');
  await page.getByRole('button', { name: 'Leave' }).click(); await tap(page, 'Resign'); await tap(page, 'Resign and go over it');
  await page.getByRole('button', { name: 'Walk through the game' }).waitFor({ timeout: 25000 });

  await goToTab(page, 'Progress'); await tap(page, 'Settings'); await tap(page, 'Bring in a game');
  await page.locator('#pgn').fill(PGN);
  await tap(page, 'Black'); await tap(page, 'Review this game');
  const started = Date.now();
  await page.getByRole('button', { name: 'Practice just the 2 mistakes' }).waitFor({ timeout: 60000 });
  console.log(`${label}: a 14-move game was reviewed in ${((Date.now() - started) / 1000).toFixed(1)} s`);
  assert.equal(await page.locator('h2 b').count(), 0, 'names from a game are shown as plain text');
  await shot(page, `${label}-3-summary`);
  await tap(page, 'Practice just the 2 mistakes');
  // The moves before the mistake are played back first.
  await page.getByRole('heading', { name: 'What happened before' }).waitFor();
  await page.locator('.panel').getByText(/^(You|They) played /).waitFor();
  await page.getByRole('heading', { name: 'Find a better move' }).waitFor();
  await shot(page, `${label}-4-try`);
  await noSidewaysScroll(page);
  return page;
}

// Starts from a set position with White to move, plays one move, and leaves the coach to react.
async function coachMoment(page, coach, startFen, from, to, { opponent = 300, side = 0 } = {}) {
  await page.evaluate(([fen, setting, level, color]) => {
    const data = JSON.parse(localStorage.getItem('better-chess'));
    data.coach = setting;
    data.current = { id: 'coach', date: 1, startFen: fen, moves: [], side: color, kind: 'play', feel: 'challenging', opponent: level, title: '', result: null, reason: '', takebacks: 0, counted: false, scores: null };
    localStorage.setItem('better-chess', JSON.stringify(data));
    Storage.prototype.setItem = () => {}; // a review still running must not save over this before the reload
  }, [startFen, coach, opponent, side]);
  await page.reload();
  if (from) await move(page, from, to);
}

// On a phone the board, the text that was just asked for, and the next buttons must all be in view.
async function checkPhoneFit(page, label, text) {
  await page.waitForTimeout(100);
  const seen = await page.evaluate((selector) => {
    const box = (s) => document.querySelector(s)?.getBoundingClientRect().toJSON();
    return { board: box('.board'), text: box(selector), actions: box('.actions'), nav: box('nav'), width: document.documentElement.scrollWidth, height: innerHeight, innerWidth };
  }, text);
  const { board, actions, nav } = seen, isUpright = seen.innerWidth < seen.height, floor = nav?.height && isUpright ? nav.top : seen.height;
  assert.ok(seen.width <= seen.innerWidth, `${label}: page scrolls sideways`);
  assert.ok(!isUpright || seen.height < 660 || board.width === seen.innerWidth, `${label}: board not edge to edge`);
  assert.ok(board.top >= 0 && board.bottom <= seen.height, `${label}: board out of view`);
  assert.ok(actions.bottom <= floor + 1, `${label}: buttons hidden ${JSON.stringify(seen)}`);
  const top = isUpright ? board.bottom : 0;
  assert.ok(seen.text.top >= top - 1 && Math.min(seen.text.bottom, seen.text.top + 48) <= actions.top + 1, `${label}: ${text} hidden ${JSON.stringify(seen)}`);
}

// Reported by a player: after being checkmated, the last move was never shown.
// Now the move plays out, the board stays, and the walk-through ends on that same move.
// The graph makes room for the words on a small phone, but its slider still works.
const toPly = (page, ply) => page.locator('#ply').evaluate((el, value) => { el.value = value; el.dispatchEvent(new Event('input')); }, ply);
async function checkMated(page, checkFit) {
  // The strongest opponent never misses a checkmate in one.
  await coachMoment(page, 'off', 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2', 'g2', 'g4', { opponent: 1655 });
  // The scene plays first, then makes way for the reason. It is over within a few seconds.
  await page.locator('.drama .word').waitFor(); const began = Date.now(); await shot(page, 'phone-mate-scene');
  assert.ok(await page.getByRole('heading', { name: 'Checkmate, you lost' }).isHidden());
  await page.getByRole('heading', { name: 'Checkmate, you lost' }).waitFor();
  assert.ok(Date.now() - began < 2500);
  assert.equal(await page.locator('.scene, .staged, .staging, .lit, .flying').count(), 0, 'the scene leaves nothing behind');
  assert.equal(await page.locator('.fallen').count(), 1);
  assert.ok(await page.locator('.board').isVisible());
  assert.equal(await page.locator('.sq.check').count(), 1);
  assert.equal(await page.locator('.arrow.bad').count(), 1);
  assert.equal(await page.locator('.sq.last').count(), 2);
  await checkFit(page, 'checkmated', '.why h2');
  await shot(page, 'phone-mated');
  await tap(page, 'Go over the game'); await tap(page, 'Walk through the game');
  // The walk-through ends on the same scene. A tap skips it, and presses nothing that was hidden under it.
  await toPly(page, '1');
  await page.locator('.scene').waitFor();
  const under = await page.locator('.panel .btn.main').boundingBox();
  await page.mouse.click(under.x + under.width / 2, under.y + under.height / 2);
  assert.equal(await page.locator('.scene, .staged, .staging, .lit').count(), 0, 'a tap skips the scene');
  await page.getByRole('heading', { name: 'Checkmate, you lost' }).waitFor({ timeout: 500 });
  // Going back in the middle of it is fine, and so is less motion.
  await toPly(page, '0'); await toPly(page, '1'); await page.locator('.scene').waitFor(); await toPly(page, '0');
  assert.equal(await page.locator('.scene, .staged, .fallen').count(), 0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await toPly(page, '1');
  await page.getByRole('heading', { name: 'Checkmate, you lost' }).waitFor({ timeout: 500 });
  assert.equal(await page.locator('.drama').count(), 0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.getByText(/^They played /).waitFor();
  assert.equal(await page.locator('.sq.covered').count(), 1);
  assert.equal(await page.locator('.arrow.bad').count(), 1);
  console.log('After checkmate the final board stays up, and the walk-through ends on it');
}

// Reported by a player: the coach said a pawn could be won, and there was nothing to tap to see how.
async function checkShowMe(page, checkFit) {
  await coachMoment(page, 'full', 'rnbqkbnr/ppp2ppp/8/3pp3/P5P1/5N2/1PPPPP1P/RNBQKB1R b KQkq - 0 1', 'f7', 'f6', { side: 1 });
  await page.locator('.panel').getByText('There was a way to win a pawn').waitFor();
  await page.locator('.sq.mine').first().waitFor(); // the computer has answered already
  const pieces = () => page.locator('.sq').evaluateAll((all) => all.map((el) => el.getAttribute('aria-label')).sort().join());
  const before = await pieces();
  await tap(page, 'Why?');
  await page.getByText('It chases their knight away first.').waitFor();
  await checkFit(page, 'the way to see it', '.note .looks');
  await shot(page, 'phone-why');
  await tap(page, 'Show better move');
  await checkFit(page, 'better move', '.line h3');
  await page.locator('.line .result.shown').getByText('You win a pawn.').waitFor();
  assert.ok(await square(page, 'g4, black bishop').isVisible(), 'the better move is played out on the board');
  await shot(page, 'phone-better');
  await tap(page, 'Back to the game');
  assert.equal(await pieces(), before, 'the game itself has not changed');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('better-chess')).current.takebacks), 0, 'looking at the better move is not help');
  await openMore(page); await page.locator('dialog').getByRole('button', { name: 'Show better move' }).click(); // the same from the More sheet
  await page.locator('.line h3').waitFor(); await tap(page, 'Back to the game');
  await move(page, 'a7', 'a6');
  console.log('A better move can be played out on the board, even after the computer has answered');
}

// A promotion gets its scene, and the check it gives a small accent after that. Then both are gone.
async function checkAccents(page) {
  await coachMoment(page, 'off', '7k/P7/8/8/8/8/8/K7 w - - 0 1', 'a7', 'a8');
  await page.locator('.promo').getByRole('button', { name: 'queen' }).click();
  await page.locator('.scene').waitFor(); await page.locator('.scene').waitFor({ state: 'detached' });
  await page.locator('.ring.check').waitFor({ state: 'attached' });
  await page.waitForFunction(() => !document.querySelector('.drama'));
  await page.locator('.sq.mine').first().waitFor();
}

// Reported by a player: castling out of check did nothing and said nothing, which looked like a missing rule.
async function checkRefused(page, checkFit) {
  const inCheck = 'rnbqk2r/pppp2pp/5p1n/4p2Q/1bB5/2N1P1P1/P1PP1P1P/R1B1K1NR b KQkq - 0 6', reason = (words) => page.locator('.refused').getByText(words).waitFor({ timeout: 2000 });
  const pick = async (from, to) => { await square(page, from).click(); await square(page, to).click(); };
  await coachMoment(page, 'full', inCheck, null, null, { side: 1 });
  await page.getByText('Their queen on h5 attacks your king.').waitFor();
  assert.equal(await page.locator('.arrow.check').count(), 1);
  await pick('e8', 'g8'); await reason("You can't castle while you are in check from their queen on h5.");
  await checkFit(page, 'refused castling', '.refused'); await shot(page, 'phone-refused');
  // The next tap clears it, and a piece that can't help says so when it is tapped.
  await square(page, 'e8').click(); assert.equal(await page.locator('.refused').count(), 0);
  await square(page, 'b8').click(); await reason("your knight can't stop that");
  // Dragging counts as trying too.
  const [a, b] = [await square(page, 'e8').boundingBox(), await square(page, 'h8').boundingBox()];
  await page.mouse.move(a.x + 9, a.y + 9); await page.mouse.down(); await page.mouse.move(a.x + 40, a.y + 9); await page.mouse.move(b.x + 9, b.y + 9); await page.mouse.up();
  await reason("You can't castle while you are in check");
  // Allowed: a tip the first time, the king onto the rook castles, and then the tip is gone for good.
  await coachMoment(page, 'full', 'r3k3/8/8/8/8/8/5PPP/4K2R w K - 0 1');
  await page.getByText('Tip: you can castle now.').waitFor(); await shot(page, 'phone-castle-tip');
  await pick('e1', 'h1');
  await square(page, 'g1, white king').waitFor(); await square(page, 'f1, white rook').waitFor();
  await page.locator('.sq.mine').first().waitFor({ timeout: 20000 });
  assert.equal(await page.locator('.tip').count(), 0);
  console.log('A move that is not allowed says why, and the king castles onto its rook');
}

// Reported by a player: two queens up, one careless move, and it was a draw.
async function checkStalemate(page, checkFit) {
  const fen = '8/p1k4p/8/7K/4q3/4q3/8/8 b - - 0 60', warned = page.getByRole('heading', { name: 'That would be a draw' });
  await coachMoment(page, 'full', fen, 'e4', 'f4', { side: 1 });
  await warned.waitFor({ timeout: 1000 }); await checkFit(page, 'stalemate warning', '.panel p'); await shot(page, 'phone-stalemate');
  await square(page, 'e4, black queen').waitFor(); // still where it was
  await tap(page, 'Another move'); await warned.waitFor({ state: 'detached' });
  await move(page, 'e4', 'f4'); await warned.waitFor(); await tap(page, 'Play it anyway');
  await page.getByRole('heading', { name: 'Stalemate, a draw' }).waitFor(); await page.locator('.panel').getByText('You had checkmate in 2').waitFor(); // the words for screen readers say it too
  await tap(page, 'Go over the game'); await tap(page, 'Walk through the game');
  await page.getByRole('heading', { name: 'Stalemate threw the win away' }).waitFor({ timeout: 20000 }); await shot(page, 'phone-stalemate-review');
  // It waits under Practice, to be won this time.
  await goToTab(page, 'Practice'); await page.getByText('From your own game').waitFor(); await shot(page, 'phone-practice');
  // Silent means silent.
  await coachMoment(page, 'off', fen, 'e4', 'f4', { side: 1 });
  await page.getByRole('heading', { name: 'Stalemate, a draw' }).waitFor({ timeout: 3000 });
  // Practice: a stalemate can be taken back, and a checkmate leads to the next ending.
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('better-chess')); d.current = null; d.endings = 1; d.cards = []; localStorage.setItem('better-chess', JSON.stringify(d)); Storage.prototype.setItem = () => {}; });
  await page.reload(); await tap(page, 'Practice'); await page.getByText(/^1 of \d won/).waitFor();
  await tap(page, 'Endings'); await shot(page, 'phone-ending');
  await move(page, 'e4', 'f4'); await page.getByRole('heading', { name: 'Stalemate, a draw' }).waitFor(); await tap(page, 'Take it back');
  await move(page, 'e3', 'c5'); await page.locator('.sq.mine').first().waitFor({ timeout: 20000 });
  await move(page, 'e4', 'g6'); await page.getByRole('heading', { name: 'You finished it' }).waitFor({ timeout: 20000 }); await tap(page, 'Next ending');
  await page.getByText('Queen and king, up close').waitFor({ state: 'attached' }); // a full header hides it
  console.log('A stalemate that throws a win away gets a warning, a review and practice');
}

async function checkLeaving(page) {
  await coachMoment(page, 'off', 'r3k3/8/8/8/8/8/5PPP/4K2R w K - 0 1');
  const leave = page.getByRole('button', { name: 'Leave' });
  await leave.click(); await page.getByRole('heading', { name: 'Your game is waiting' }).waitFor(); // nothing played, nothing to ask
  await tap(page, 'Continue'); await move(page, 'h2', 'h3'); await leave.click(); await shot(page, 'phone-leave');
  await page.waitForTimeout(1500); // the computer answers behind the question, which stays
  const spot = await page.locator('dialog').getByRole('button', { name: 'Resign' }).boundingBox();
  await page.mouse.dblclick(spot.x + spot.width / 2, spot.y + spot.height / 2); // an accident: still playing
  await page.locator('dialog[open]').waitFor({ state: 'detached' }); await leave.click();
  await tap(page, 'Resign'); await shot(page, 'phone-resign'); await tap(page, 'Resign and go over it');
  await page.getByRole('button', { name: 'Walk through the game' }).waitFor({ timeout: 25000 });
  console.log('Leaving a game asks to save it or resign, and resigning leads to the review');
}

async function checkDanger(page, checkFit) {
  // White's queen on g4 can be taken by the knight; Black's rook on a5 is free.
  const fen = '4k3/8/5n2/r7/6Q1/8/3B4/4K3 w - - 0 1', open = () => coachMoment(page, 'off', fen);
  const setChecks = (n) => page.evaluate((checks) => { const d = JSON.parse(localStorage.getItem('better-chess')); d.checks = checks; localStorage.setItem('better-chess', JSON.stringify(d)); }, n);
  await setChecks(0); await open();
  await tap(page, 'Danger check'); await tap(page, 'Check for danger');
  await page.getByText('Your queen on g4 can be taken by their knight on f6').waitFor();
  assert.equal(await page.locator('.sq.danger').count(), 1);
  assert.equal(await page.locator('.sq.free').count(), 1);
  await checkFit(page, 'danger check', '.checklist');
  assert.match(await readMore(page), NOT_COUNTED);
  // Once they know the button, players look first. Finding everything is not help.
  await setChecks(5); await open();
  await tap(page, 'Danger check'); await page.getByText('If you miss something').waitFor(); await tap(page, 'Check for danger');
  await page.getByRole('heading', { name: 'What can be taken?' }).waitFor();
  await checkFit(page, 'danger check question', '.panel h2');
  await square(page, 'g4').click(); await square(page, 'a5').click();
  assert.equal(await page.locator('.sq.pick').count(), 2);
  await tap(page, 'Check my 2');
  await page.getByText('Exactly right.').waitFor();
  assert.doesNotMatch(await readMore(page), NOT_COUNTED);
  await open(); await tap(page, 'Danger check'); await tap(page, 'Check for danger'); await tap(page, 'Nothing is free');
  await page.getByText('You found 0 of 2.').waitFor();
  assert.match(await readMore(page), NOT_COUNTED);
}

// Reported by a player: finishing with a checkmate the engine had not picked was called a slip.
async function checkOtherCheckmate(page) {
  const fen = '2k5/5Q2/6Q1/8/1p5R/8/P7/3K2N1 w - - 0 1';
  await page.evaluate((f) => {
    const d = JSON.parse(localStorage.getItem('better-chess'));
    d.current = null; d.cards = [{ fen: f, move: 'g6g8', tag: 'missedmate', kind: 'own', step: 0, due: 0, place: 'open' }];
    d.games = [{ id: 'mate', date: 1, startFen: f, moves: ['g6g8'], side: 0, kind: 'play', feel: 'easy', opponent: 300, title: '', result: 1, reason: 'checkmate', takebacks: 0, counted: true, scores: null }];
    localStorage.setItem('better-chess', JSON.stringify(d)); Storage.prototype.setItem = () => {};
  }, fen);
  await page.reload();
  await goToTab(page, 'Practice');
  await page.getByText('None waiting').waitFor();
  await goToTab(page, 'Progress');
  await page.locator('.games button').first().click();
  await tap(page, 'Walk through the game');
  await page.getByRole('heading', { name: 'Checkmate!' }).waitFor();
  assert.equal(await page.locator('.badge').first().innerText(), 'Best move');
  assert.equal(await page.getByText('You missed checkmate').count(), 0);
  console.log('Any checkmate counts as the best move');
}

// The look can be changed in Settings, and is remembered. What is set there is set in a game too.
async function checkLooks(page) {
  const worn = () => page.evaluate(() => [document.documentElement.dataset.look, document.documentElement.dataset.colors].filter(Boolean).join(' '));
  await goToTab(page, 'Progress'); await tap(page, 'Settings');
  assert.equal(await worn(), 'comic sky');
  await tap(page, /^Forest/); assert.equal(await worn(), 'comic forest');
  await tap(page, /^Classic/); assert.equal(await worn(), 'classic');
  await page.reload(); assert.equal(await worn(), 'classic');
  assert.ok(await page.locator('.cast').first().isHidden());
  await goToTab(page, 'Progress'); await tap(page, 'Settings'); await tap(page, /^Clear sky/);
  assert.ok(await page.locator('.cast').first().isVisible());
  console.log('Looks: changed, remembered and changed back');
}

// While the daily puzzles are away nothing leads to them, and what was saved about them stays.
async function checkNoDaily(page) {
  const missed = { fen: '5k2/8/1p4Q1/4B3/4PK2/8/8/8 w - - 5 56', move: 'e5d6', tag: 'puzzle', kind: 'mate', step: 1, due: 5 }, daily = { day: '2026-01-02', days: 4, free: 9, mate: 6 };
  const saved = () => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('better-chess')); return [d.daily, d.cards]; });
  await page.evaluate(([card, days]) => { const d = JSON.parse(localStorage.getItem('better-chess')); Object.assign(d, { current: null, cards: [card], daily: days }); localStorage.setItem('better-chess', JSON.stringify(d)); }, [missed, daily]);
  await page.reload();
  await goToTab(page, 'Play'); await page.getByRole('heading', { name: 'Play a game' }).waitFor();
  assert.equal(await page.locator('.panel').getByText(/puzzle/i).count(), 0);
  await goToTab(page, 'Practice');
  assert.deepEqual(await page.locator('.tile strong').allInnerTexts(), ['Endings', 'Your mistakes', 'How the pieces move']);
  const end = await page.locator('.tile').last().boundingBox(); assert.ok(end.y + end.height <= page.viewportSize().height, 'Practice fits without scrolling'); await shot(page, 'phone-practice-three');
  await goToTab(page, 'Play'); await tap(page, 'White'); // saves everything again
  assert.deepEqual(await saved(), [daily, [missed]]);
  console.log('The daily puzzles are out of sight, and their progress is kept');
}

async function checkDaily(page) {
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('better-chess')); d.current = null; d.cards = []; localStorage.setItem('better-chess', JSON.stringify(d)); });
  await page.reload();
  await goToTab(page, 'Practice'); await tap(page, 'Daily 5');
  await page.getByRole('heading', { name: 'One piece is free. Take it.' }).waitFor();
  await checkPhoneFit(page, 'puzzle', '.panel h2');
  // A wrong move gets a reason and another try.
  const from = await page.locator('.sq.mine').evaluateAll((all) => all.map((el) => el.dataset.q));
  for (const q of from) { await page.locator(`.sq[data-q="${q}"]`).click(); const quiet = page.locator('.sq.target:not(:has(svg))').first(); if (await quiet.count()) { await quiet.click(); break; } }
  await page.getByText("That doesn't take anything").first().waitFor();
  await checkPhoneFit(page, 'puzzle feedback', '.hint');
  for (let i = 1; i <= 5; i++) {
    await tap(page, 'Show me');
    await page.getByRole('heading', { name: 'Here it is' }).waitFor();
    await checkPhoneFit(page, 'puzzle answer', '.panel h2');
    if (i === 1) await shot(page, 'phone-puzzle');
    await tap(page, i < 5 ? 'Next' : 'Finish');
  }
  await page.getByText('You solved 0 of 5 on the first try.').waitFor();
  const saved = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('better-chess')); return { daily: d.daily, kinds: d.cards.map((c) => c.kind) }; });
  assert.deepEqual([saved.daily.days, saved.daily.free, saved.daily.mate, saved.kinds.length], [1, 3, 2, 5]);
  console.log('Danger check and daily puzzles work, and missed puzzles are kept for later');
}

// A saved mistake is replayed with the moves before it, as long as its game is still on the device.
async function checkLeadUp(page) {
  await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('better-chess')), moves = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6', 'd2d3', 'f8c5', 'f3e5', 'c6e5'];
    d.current = null; d.daily.day = '';
    d.games = [{ id: 'lead', date: 1, startFen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', moves, side: 0, kind: 'play', feel: 'easy', opponent: 300, title: '', result: 0, reason: 'you resigned', takebacks: 0, counted: true, scores: null }];
    d.cards = [{ fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/3P1N2/PPP2PPP/RNBQK2R w KQkq - 1 5', move: 'f3e5', tag: 'badtrade', kind: 'own', step: 0, due: 0, place: 'open' }];
    localStorage.setItem('better-chess', JSON.stringify(d)); Storage.prototype.setItem = () => {};
  });
  await page.reload();
  await goToTab(page, 'Practice'); await page.locator('.panel').getByRole('button', { name: 'Your mistakes' }).click();
  await page.getByRole('heading', { name: 'What happened before' }).waitFor();
  await checkPhoneFit(page, 'lead-up', '.panel h2');
  await page.getByText('You played bishop to c4.').waitFor();
  await shot(page, 'phone-lead');
  await page.getByText('They played bishop to c5.').waitFor();
  await page.getByRole('heading', { name: 'Find a better move' }).waitFor();
  await tap(page, 'Replay'); await tap(page, 'Skip');
  await page.getByRole('heading', { name: 'Find a better move' }).waitFor();
  await checkPhoneFit(page, 'try again', '.panel h2');
  console.log('A saved mistake comes with the moves that led to it');
}

// The computer has answered: the tools for the next move are ready.
const theyPlayed = (page) => page.locator('.tool:enabled').getByText('Danger check').waitFor();

async function checkPhones(page) {
  for (const [width, height] of [[320, 568], [375, 548], [390, 664], [390, 844], [568, 320], [844, 340]]) {
    const label = `${width}x${height}`;
    await page.setViewportSize({ width, height });
    await coachMoment(page, 'full', 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3', 'd1', 'g4');
    await page.getByRole('button', { name: 'Show me why' }).waitFor();
    await checkPhoneFit(page, label, '.panel h2');
    await tap(page, 'Show me why');
    await page.locator('.line .result.shown').waitFor();
    await checkPhoneFit(page, label, '.line .result');
    await tap(page, 'Play on');
    await page.getByRole('button', { name: 'Why?' }).waitFor();
    await theyPlayed(page);
    await page.locator('.scene').waitFor({ state: 'detached' }); // they took the queen, which shakes the board
    await checkPhoneFit(page, label, '.note .badge');
    await tap(page, 'Why?');
    await checkPhoneFit(page, label, '.note');
    await tap(page, 'Hint');
    await page.locator('.hint').waitFor();
    await checkPhoneFit(page, label, '.hint');
  }
  console.log('Phones: board, text and buttons stay in view on six sizes, upright and sideways');
}

async function checkCoach(page) {
  const offer = '5r1k/6pp/7N/8/2Q5/8/6PP/6K1 w - - 0 1', fork = '2q3k1/5ppp/8/3N4/8/8/5PPP/6K1 w - - 0 1';
  const opening = 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 3';
  const theyHaveNot = () => page.evaluate(() => !document.querySelector('.panel').innerText.includes('Your move') && JSON.parse(localStorage.getItem('better-chess')).current.moves.length === 1);

  // Follow a queen sacrifice through to checkmate without being told how.
  await coachMoment(page, 'full', offer, 'c4', 'g8');
  await page.locator('.ring.brilliant').waitFor({ state: 'attached' });
  await page.getByRole('heading', { name: 'Brilliant move!' }).waitFor();
  await shot(page, 'coach-1-brilliant');
  assert.ok(await theyHaveNot(), 'the computer waits for the answer');
  await tap(page, "I'll find it");
  await theyPlayed(page);
  assert.match(await readMore(page), NOT_COUNTED);
  await move(page, 'h6', 'f7');
  // The final board stays up, with the reason, until the player moves on.
  await page.getByRole('heading', { name: 'Checkmate, you won!' }).waitFor();
  assert.match(await page.locator('.why').textContent(), /Your knight on f7 attacks their king/);
  await tap(page, 'Go over the game');
  await page.getByRole('heading', { name: 'You won' }).waitFor();

  // Ask for the reason.
  await coachMoment(page, 'full', fork, 'd5', 'e7');
  await page.getByRole('heading', { name: 'Great move!' }).waitFor();
  await tap(page, 'Show me why');
  await page.locator('.line .result.shown').waitFor();
  assert.match(await page.locator('.why').textContent(), /attacks the queen on c8 and the king on g8/);
  await shot(page, 'coach-2-why');
  await tap(page, 'Play on');
  await theyPlayed(page);
  assert.match(await readMore(page), NOT_COUNTED);

  // See what is wrong with a blunder, then take it back.
  await coachMoment(page, 'full', opening, 'd1', 'g4');
  await page.getByRole('heading', { name: 'That was a blunder' }).waitFor();
  await tap(page, 'Show me why');
  await page.locator('.line .result.shown').waitFor();
  await shot(page, 'coach-3-blunder');
  await tap(page, 'Take it back');
  await page.locator('.sq.mine').first().waitFor();
  assert.ok(await square(page, 'd1, white queen').isVisible());
  // An ordinary move passes without a word, but its reason is there for anyone who asks.
  await move(page, 'b1', 'c3');
  await theyPlayed(page); await page.locator('.sq.mine').first().waitFor();
  assert.equal(await page.locator('.note').count(), 0);
  assert.ok(await page.locator('.stamp').isHidden());
  assert.match(await readMore(page), /You played knight to c3/);

  // Turned down, it only marks the blunder and plays on. Turned off, it does nothing.
  await coachMoment(page, 'marks', opening, 'd1', 'g4');
  await theyPlayed(page);
  assert.equal(await page.locator('.note').count(), 0); assert.match(await readMore(page), /Blunder/, 'the reason waits under More');
  await coachMoment(page, 'off', opening, 'd1', 'g4');
  await theyPlayed(page);
  assert.equal(await page.locator('.note').count(), 0);
  assert.ok(await page.locator('.stamp').isHidden());
  console.log('Coach: stopped at a brilliant move, a great move and a blunder, and stayed quiet when told to');
}

async function installedApp() {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://localhost:${server.address().port}/`;
  const { context, page, problems, requests } = await launch(PHONE);
  await page.goto(url);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await goToTab(page, 'Progress');
  await tap(page, 'Settings'); await page.getByText('Ready for offline').waitFor();
  await page.close();

  server.closeAllConnections();
  await new Promise((done) => server.close(done));
  await context.setOffline(true);
  await assert.rejects(fetch(url), 'the server is really gone');
  const later = await context.newPage();
  requests.length = 0;
  await later.goto(url);
  await playAndReview(later, 'phone');
  await later.reload();
  await goToTab(later, 'Progress');
  assert.ok(await later.locator('.games li').count() >= 2, 'games are still there after a restart');
  await shot(later, 'phone-5-progress');
  await goToTab(later, 'Practice');
  await later.locator('.panel').getByRole('button', { name: /mistakes/ }).waitFor();
  assert.ok(requests.every((r) => r.startsWith(url)), `asked for something outside the app: ${requests}`);
  assert.deepEqual(problems, []);
  await context.close();
  console.log('Web app: opened, played, reviewed and kept progress with the server gone and the network off');
}

// The one-file version, opened from disk with the network off from the start.
async function oneFile() {
  const { context, page, problems, requests } = await launch(DESKTOP);
  await context.setOffline(true);
  await page.goto(pathToFileURL(join(root, 'dist', 'better-chess.html')).href);
  await page.getByText('Have you played chess?').waitFor();
  await playAndReview(page, 'desktop');

  // Repeat the mistake: the coach must show why, play the punishment, and let us try again.
  await page.locator('.arrow.bad').first().waitFor({ state: 'attached' });
  await tap(page, 'Explain it');
  await page.locator('.line .result.shown').waitFor({ timeout: 20000 });
  await shot(page, 'desktop-5-why');
  const why = await page.locator('.why').innerText();
  assert.ok(why.length > 40 && !/better move available/i.test(why));
  console.log(`Coach said: ${why.replace(/\n+/g, ' | ')}`);
  await tap(page, 'Next mistake');
  await page.getByRole('heading', { name: 'Find a better move' }).waitFor();
  await tap(page, 'Hint');
  await page.locator('.hint').waitFor();
  await tap(page, 'More help'); await tap(page, 'More help');
  await shot(page, 'desktop-6-hint');
  // Playing the shown move solves it; playing the bad move again shows the punishment.
  const best = await page.locator('.hint').innerText();
  assert.match(best, /^The move is /);
  await page.locator('.sq.mark').first().waitFor();
  await square(page, 'd8').click(); await square(page, 'c7').click(); // the queen blunder, again
  await page.getByRole('button', { name: 'Try again' }).waitFor();
  assert.match(await page.locator('.why').innerText(), /queen/);
  await page.locator('.line .result.shown').waitFor();
  await shot(page, 'desktop-6-refuted');
  await tap(page, 'Try again');
  await page.getByRole('heading', { name: 'Find a better move' }).waitFor();

  await goToTab(page, 'Progress');
  await page.locator('.games button').first().click();
  await tap(page, 'Finish it');
  await page.getByText('You have the better position').waitFor();
  await page.locator('.panel .says').waitFor();
  await shot(page, 'desktop-6-finish');

  // Back up, wipe, restore.
  await goToTab(page, 'Progress');
  const [file] = await Promise.all([page.waitForEvent('download'), tap(page, 'Save a backup')]);
  const saved = await file.path(), games = await page.locator('.games li').count();
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await goToTab(page, 'Progress');
  assert.equal(await page.locator('.games li').count(), 0);
  await tap(page, 'Settings'); await tap(page, 'Restore a backup');
  await page.locator('#restore').setInputFiles(saved);
  await page.locator('.games li').first().waitFor();
  assert.equal(await page.locator('.games li').count(), games);

  await page.locator('.games button').first().click();
  await tap(page, 'Walk through the game');
  // It opens on the first highlight, and "Next highlight" visits every marked move.
  await page.getByText('Highlight 1 of').waitFor();
  const marked = Number((await page.locator('.where').textContent()).match(/of (\d+)/)[1]), said = () => page.locator('#ply').getAttribute('aria-valuetext');
  assert.ok(marked >= 3);
  await shot(page, 'desktop-7-highlight');
  // The graph: a bar for every move, words over it for every move, and the turning points behind More.
  assert.equal(await page.locator('.marks rect').count(), 27);
  const words = new Set();
  for (let ply = 0; ply < 27; ply++) { await page.locator('#ply').fill(String(ply)); words.add((await said()).replace(/^Move \d+\. /, '')); }
  console.log(`Graph said: ${[...words].join(' | ')}`);
  assert.ok([...words].some((text) => /here|This/.test(text)), 'no swing was named');
  await openMore(page); const swing = page.locator('dialog .games.highlights button').first(), label = await swing.locator('strong').innerText();
  await swing.click(); assert.ok((await said()).endsWith(label));
  await page.locator('#ply').fill('0'); await tap(page, 'Next highlight'); await tap(page, 'Skip ahead');
  await page.getByText('Highlight 1 of').waitFor();
  // The moves in between play one by one, each named; a tap on the board skips to the stop.
  await tap(page, 'Next highlight');
  await page.getByText(/^On the way to move \d+$/).waitFor();
  await page.locator('.panel').getByText(/^(You|They) played .+\.$/).waitFor();
  await page.getByText(`Highlight 2 of ${marked}`).waitFor({ timeout: 20000 });
  await tap(page, 'Previous');
  await openMore(page); await page.locator('.moves button:has(.sign)').first().click(); await page.getByText(`Highlight 1 of ${marked}`).waitFor();
  await tap(page, 'Next highlight');
  await page.getByText(/On the way to move/).waitFor();
  await square(page, 'e4').click();
  await page.getByText(`Highlight 2 of ${marked}`).waitFor({ timeout: 300 });
  for (let i = 3; i <= marked; i++) { await tap(page, 'Next highlight'); await tap(page, 'Skip ahead'); await page.getByText(`Highlight ${i} of ${marked}`).waitFor(); }
  await openMore(page);
  assert.equal(await page.locator('.moves .sign').count(), marked);
  await page.locator('dialog .standing').waitFor(); await shot(page, 'desktop-7-more');
  await tap(page, /^(Close|Keep playing)$/);
  // Dragging along the timeline follows the finger the whole way.
  const plot = await page.locator('.timeline').boundingBox(), seen = new Set();
  await page.mouse.move(plot.x + plot.width * 0.95, plot.y + plot.height / 2);
  await page.mouse.down();
  for (const part of [0.8, 0.6, 0.4, 0.15]) { await page.mouse.move(plot.x + plot.width * part, plot.y + plot.height / 2); seen.add(await page.locator('.where').innerText()); }
  await page.mouse.up();
  assert.equal(seen.size, 4, `timeline drag stopped: ${[...seen]}`);
  // A mistake can be tried again on the spot, and then the walk goes on from there.
  await openMore(page); await page.locator('.moves button:has(.sign:not(.great))').first().click();
  await tap(page, 'Let me find it');
  await page.getByRole('heading', { name: 'Find a better move' }).waitFor();
  await tap(page, 'Back to review');
  await page.getByText(/^Highlight \d of/).waitFor();
  // Wherever the coach criticises a move, there is a button that plays the proof on the board, and it works.
  let shown = 0;
  for (let ply = 0; ply < 27; ply++) {
    await page.locator('#ply').fill(String(ply));
    if (!await page.locator('.panel').locator('.badge.slip, .badge.missed, .badge.mistake, .badge.blunder').count()) continue;
    await page.locator('.looks').getByRole('button', { name: /^Show (mistake|better move)$/ }).first().click();
    await page.locator('.panel .line li').first().waitFor(); shown++;
  }
  assert.ok(shown >= 5, `only ${shown} criticised moves in a game full of mistakes`);
  await page.locator('#ply').fill('10');
  await shot(page, 'desktop-7-walk');
  assert.deepEqual(requests, []);
  assert.deepEqual(problems, []);
  await context.close();
  console.log('One file: opened from disk, played, reviewed and explained with the network off and no requests made');
}

// Features that each start from a set position, in a browser of their own.
async function feature(...checks) {
  const { context, page, problems, requests } = await launch({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await context.setOffline(true);
  await page.goto(pathToFileURL(join(root, 'dist', 'better-chess.html')).href);
  await tap(page, 'I know the rules');
  for (const check of checks) await check(page);
  assert.deepEqual([problems, requests], [[], []]);
  await context.close();
}
const small = (check) => async (page) => { await page.setViewportSize({ width: 320, height: 568 }); await check(page, checkPhoneFit); };

// Two at a time: more would slow the engine down enough to hit the time limits.
await Promise.all([installedApp(), oneFile()]);
await Promise.all([feature(checkLooks, checkCoach, small(checkMated), checkAccents, small(checkRefused), small(checkLeaving), small(checkStalemate), small(checkShowMe), small(checkDanger), small(checkOtherCheckmate), small(checkLeadUp), small(HAS_DAILY ? checkDaily : checkNoDaily)), feature(checkPhones)]);
