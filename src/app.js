import { h, s, button, tool, icon } from './dom.js';
import { Board } from './board.js';
import { LinePlayer, PASS, playOn } from './line.js';
import { Forward } from './forward.js';
import { Sound } from './sound.js';
import { Brain } from './brain.js';
import { Position, START_FEN, parsePgn, moveToUci, moveFrom, moveTo, parseSquare } from './chess.js';
import { replay } from './engine.js';
import { reviewMove, explainStanding, hintsFor, describeMove, findIdea, trimLine, materialText, dangerCheck, puzzleFeedback, puzzleReason, explainEnd, capital, HABITS, VERDICTS } from './coach.js';
import { findOpening } from './openings.js';
import { FEELS, STARTS, START_SPREAD, newPlayer, updatePlayer, opponentRating, skillForRating, winChance, moveLoss, MAX_RATING } from './player.js';
import { Placement, PLACEMENT_LENGTH } from './placement.js';
import { Store, freshGame } from './store.js';
import { DAILY_SIZE, planDaily, gradePuzzle, isDailyDone, finishDaily } from './daily.js';

const BIG_CHANCE = 10, MAX_BAD = 6, MAX_GREAT = 4; // highlights in one game
const BIG_MISTAKES = 3, BOT_PAUSE_MS = 450, PRACTICE_SIZE = 5;
const LEAD_MOVES = 5; // how many moves before a mistake are played back as a reminder
const EASY_CHECKS = 3; // danger checks that show the answer straight away, before the player has to look first

export function startApp({ root, workerSource, offline }) {
  let storage;
  try { storage = window.localStorage; } catch { storage = { getItem: () => null, setItem: () => { throw new Error('no storage'); } }; }
  const store = new Store(storage), brain = new Brain(workerSource), board = new Board(), sound = new Sound(() => store.data.sound);
  for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, () => sound.unlock(), true);
  let isQuiet = false; // while moves fly by, a knock for each would only rattle
  board.onShown = (pos) => isQuiet || sound.play(pos.inCheck() ? 'check' : pos.undoCaptured[pos.ply - 1] ? 'capture' : 'move');
  navigator.storage?.persist?.().catch(() => {});

  // ---------- shell ----------
  const speaker = s('path', { d: 'M4 9v6h4l5 4V5L8 9z' }), waves = s('path', { class: 'waves', d: 'M16 9q2 3 0 6M18.500 6.500q4 5.500 0 11' }), slash = s('path', { class: 'slash', d: 'M16 9l6 6M22 9l-6 6' });
  const soundButton = h('button', { type: 'button', class: 'sound', 'aria-label': 'Sound', onclick: () => { store.data.sound = !store.data.sound; store.save(); showSound(); sound.unlock(); sound.play('move'); } }, s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, speaker, waves, slash));
  const showSound = () => soundButton.setAttribute('aria-pressed', String(store.data.sound));
  showSound();
  const panel = h('div', { class: 'panel' }), nav = h('nav', { 'aria-label': 'Main' });
  const live = h('p', { class: 'sr', 'aria-live': 'polite' });
  const leaveButton = h('button', { type: 'button', class: 'leave', 'aria-label': 'Leave', onclick: () => screen.leave() }, icon('close')), where = h('p', { class: 'where' });
  // Everything that is not needed for the next move lives in this sheet, one tap away.
  const more = h('div', { class: 'extras' }), sheet = h('dialog', { class: 'sheet', 'aria-label': 'More', onclose: () => more.replaceChildren(), onclick: (e) => { if (e.target === sheet) sheet.close(); } }, more, h('div', { class: 'done' }, button('Close', () => sheet.close(), 'wide')));
  root.replaceChildren(h('header', {}, leaveButton, h('h1', {}, 'Better Chess'), where, nav, soundButton), h('main', {}, h('div', { class: 'stage' }, board.el), panel), sheet, live);
  let screen = null;

  const TABS = [['play', 'Play', () => open(setupScreen())], ['fix', 'Practice', () => open(mistakesScreen())], ['progress', 'Progress', () => open(progressScreen())]];

  // A screen is { tab, view(): board settings, panel(): elements, close?(), plain?, idle?(), leave?(), where?(), more?() }.
  // Only the open one may draw. A screen with `leave` is for playing: no tabs, just a way out, the board and what matters now.
  // `where` is the short text beside the way out, and `more` fills the sheet behind the More button.
  // `idle` says that reopening the app now would lose nothing.
  // `plain` screens don't need the board, so phones leave it out.
  function open(next) {
    screen?.close?.(); sheet.close();
    screen = next;
    next.start?.();
    draw(next);
    panel.scrollTop = 0; window.scrollTo(0, 0);
  }

  // Swaps in the new elements but leaves one that is in both lists attached, so a drag on it carries on.
  function replaceChanged(parent, next) {
    const kept = new Set(next);
    for (const node of [...parent.childNodes]) if (!kept.has(node)) node.remove();
    next.forEach((node, i) => { if (parent.childNodes[i] !== node) parent.insertBefore(node, parent.childNodes[i] ?? null); });
  }

  function draw(from = screen) {
    if (from !== screen) return;
    const due = store.dueCards().length;
    nav.replaceChildren(...TABS.map(([id, label, go]) => h('button', { type: 'button', 'aria-current': screen.tab === id ? 'page' : null, onclick: go }, label, id === 'fix' && due ? h('span', { class: 'count', 'aria-label': `${due} ready` }, String(due)) : null)));
    root.classList.toggle('plain', Boolean(screen.plain)); root.classList.toggle('focus', Boolean(screen.leave));
    where.textContent = screen.where?.() ?? '';
    board.set(screen.view());
    const notices = [];
    if (!store.saves) notices.push(h('p', { class: 'notice' }, "This device won't let the app save. Your progress will be lost when you close it."));
    if (offline.update) notices.push(h('p', { class: 'notice' }, 'A new version is ready. Your progress is saved. ', button('Update now', offline.update, 'small')));
    fill(panel, [screen.leave ? [] : notices, screen.panel()]); // a notice never interrupts a game
    if (sheet.open) fill(more, screen.more());
  }
  // Redrawing replaces buttons, so hand keyboard focus to the same button in its new form.
  function fill(parent, elements) {
    const focusText = parent.contains(document.activeElement) ? document.activeElement.textContent : null;
    replaceChanged(parent, elements.flat(3).filter(Boolean));
    if (focusText) [...parent.querySelectorAll('button')].find((b) => b.textContent === focusText)?.focus({ preventScroll: true });
  }
  const moreButton = () => tool('more', 'More', () => { fill(more, screen.more()); sheet.showModal(); sheet.scrollTop = 0; });
  const soundChoice = () => button(store.data.sound ? 'Turn sound off' : 'Turn sound on', () => { soundButton.click(); draw(); });
  // The buttons for the next step. They stay in view when the text above them is long.
  const actions = (...buttons) => h('div', { class: 'row actions' }, buttons);
  // New text always comes first, so showing it means going back to the top.
  const toTop = () => { panel.scrollTop = 0; };
  const say = (text) => { live.textContent = text; };
  const isOpen = (candidate) => screen === candidate;

  // ---------- analysis, kept so nothing is worked out twice ----------
  const known = new Map();
  function analyze(startFen, moves, urgent = false) {
    const key = `${startFen}|${moves.join(' ')}`;
    if (!known.has(key)) {
      if (known.size > 1500) known.clear();
      known.set(key, brain.run({ kind: 'analyze', startFen, moves }, urgent));
      known.get(key).catch(() => known.delete(key));
    }
    return known.get(key);
  }

  const sansOf = (game) => {
    const pos = new Position(game.startFen);
    return game.moves.map((uci) => { const m = pos.findUci(uci), san = pos.san(m); pos.make(m); return san; });
  };

  const reviewsByGame = new WeakMap();
  // Reviews the player's own moves. Needs game.scores.
  function reviewsOf(game) {
    if (reviewsByGame.has(game)) return reviewsByGame.get(game);
    const opening = game.startFen === START_FEN ? findOpening(sansOf(game)) : { name: null, known: 0 };
    const pos = new Position(game.startFen), reviews = [];
    game.moves.forEach((uci, ply) => {
      const m = pos.findUci(uci);
      if (pos.turn === game.side) reviews[ply] = reviewMove(pos, m, game.scores[ply], game.scores[ply + 1], { inBook: ply < opening.known });
      pos.make(m);
    });
    const result = { reviews, opening: opening.name };
    reviewsByGame.set(game, result);
    return result;
  }

  // The biggest mistakes that come with a reason a beginner can use, in the order they were played.
  function momentsOf(game) {
    const bad = [];
    reviewsOf(game).reviews.forEach((review, ply) => {
      if (isBad(review) && review.why.tag !== 'subtle') bad.push({ ply, review });
    });
    return bad.sort((a, b) => b.review.loss - a.review.loss).slice(0, BIG_MISTAKES).sort((a, b) => a.ply - b.ply)
      .map(({ ply, review }) => ({ startFen: game.startFen, moves: game.moves.slice(0, ply), played: game.moves[ply], tag: review.why.tag, number: Math.floor(ply / 2) + 1 }));
  }

  // The moves worth going back to: the biggest mistakes, and the times the player punished one of theirs.
  function highlightsOf(game) {
    const { reviews } = reviewsOf(game), bad = [], great = [];
    reviews.forEach((review, ply) => {
      if (isBad(review)) { if (review.why.tag !== 'subtle') bad.push({ ply, kind: 'bad', review }); return; }
      const theyLost = ply > 0 ? moveLoss(game.scores[ply - 1].score, -game.scores[ply].score) : 0;
      if (ply === game.moves.length - 1 && game.result === 1 && game.reason === 'checkmate' || isSpecial(review) || theyLost >= BIG_CHANCE && review.why.strong) great.push({ ply, kind: 'great', review, theyLost });
    });
    bad.sort((a, b) => b.review.loss - a.review.loss);
    great.sort((a, b) => isSpecial(b.review) - isSpecial(a.review) || b.theyLost - a.theyLost);
    return [...bad.slice(0, MAX_BAD), ...great.slice(0, MAX_GREAT)].sort((a, b) => a.ply - b.ply);
  }
  const isBad = (review) => ['slip', 'mistake', 'blunder'].includes(review?.verdict);
  const isSpecial = (review) => ['brilliant', 'great'].includes(review?.verdict);
  const KINDS = { bad: 'Your mistake', great: 'Well played' };
  const moveNumber = (game, ply) => { const first = new Position(game.startFen); return first.full + Math.floor((ply + first.turn) / 2); };
  const dot = (kind) => h('i', { class: `dot ${kind}`, 'aria-hidden': 'true' });

  // ---------- small shared pieces ----------
  const badge = (verdict) => h('span', { class: `badge ${verdict}` }, VERDICTS[verdict]);
  const reason = (why) => h('div', { class: 'why' }, h('h2', {}, why.title), h('p', {}, why.text));
  const choice = (label, options, value, pick) => h('fieldset', { class: 'choice' }, h('legend', {}, label), options.map(([key, name, note]) =>
    h('button', { type: 'button', 'aria-pressed': String(key === value), onclick: () => pick(key) }, h('strong', {}, name), note ? h('span', {}, note) : null)));
  const coachChoice = (pick) => choice('Coach while you play', [['full', 'Talks', 'Speaks up at big moments'], ['marks', 'Marks only', 'Marks every move, never stops'], ['off', 'Silent', 'Only after the game']], store.data.coach, pick);
  // Shows a finished game on the board: what attacks the king, and the squares it could not go to.
  function endMarks(pos, side) {
    const { covered, checkers, king } = explainEnd(pos, side);
    return { covered, arrows: checkers.map((from) => ({ from, to: king, kind: pos.turn === side ? 'bad' : 'best' })) };
  }
  // Every line that backs up what the coach says about a move, so words never come without a way to see it.
  // What the reason is about comes first.
  function proofsOf({ review, m, base }) {
    const bad = isBad(review), better = { label: 'Better move', title: 'The better move', kind: 'best', moves: review.best };
    if (!bad && review.verdict !== 'okay') return review.reply.length && review.why.strong ? [{ label: 'How it works', title: 'How it works', kind: 'best', moves: [m, ...review.reply] }] : [];
    if (!review.best.length || review.best[0] === m) return [];
    if (review.why.side !== 'reply' || !review.reply.length) return [better];
    return [{ label: 'What goes wrong', title: `After ${describeMove(base, m)}`, kind: 'bad', moves: [m, ...review.reply] }, better];
  }
  // What happens if they take the offered piece, or ignore the threat. The engine works out the rest.
  async function followUpLine(base, m, first) {
    const next = base.clone(), side = base.turn;
    next.make(m); playOn(next, first);
    const { pv } = await brain.run({ kind: 'analyze', startFen: next.fen(), moves: [] }, true);
    return [m, first, ...trimLine(next, pv, side)];
  }
  const sideName = (side) => (side ? 'Black' : 'White');

  function standingBox(pos, side, score) {
    const standing = explainStanding(pos, side, score), chance = Math.round(winChance(score));
    const title = { winning: "You're winning", ahead: "You're ahead", even: 'About even', behind: "You're behind", losing: "You're losing" }[standing.fragile ? 'even' : standing.state];
    return { standing, el: h('section', { class: 'standing' },
      h('div', { class: 'bar', role: 'img', 'aria-label': `Your chances: ${chance} in 100` }, h('i', { style: `width:${chance}%` })),
      h('h3', {}, title), h('p', {}, standing.text), h('p', { class: 'goal' }, h('strong', {}, 'Next goal: '), standing.goal)) };
  }

  // ---------- set up a game ----------
  function setupScreen() {
    const { data } = store;
    const start = () => {
      const side = data.side === 'random' ? Math.floor(Math.random() * 2) : data.side;
      const game = freshGame({ side, feel: data.feel, opponent: opponentRating(data.player, data.feel) });
      data.current = game; store.save();
      open(playScreen(game));
    };
    const pick = (key) => (value) => { data[key] = value; store.save(); draw(); };
    let asking = false;
    const waiting = (game) => [
      h('h2', {}, 'Your game is waiting'),
      h('p', {}, `You play ${sideName(game.side)}, and it is move ${moveNumber(game, game.moves.length)}.`),
      button('Continue', () => open(playScreen(game)), 'main wide'),
      asking ? h('div', { class: 'ask' }, h('p', {}, 'End this game as a loss?'), h('div', { class: 'row' }, button('Yes, resign', () => playScreen(game).resign()), button('Keep it', () => { asking = false; draw(); })))
        : button('Resign and start another', () => { asking = true; draw(); }, 'wide'),
      today(),
      h('p', { class: 'offline' }, offline.text()),
    ];
    const today = () => (isDailyDone(store) ? null : h('div', { class: 'today' }, h('span', {}, `Today's ${DAILY_SIZE} puzzles are ready.`), button('Start', startDaily, 'small')));
    return {
      tab: 'play', plain: true, idle: () => true,
      view: () => ({ pos: new Position(), flip: data.side === 1 }),
      panel: () => (!data.player ? [
        h('h2', {}, 'How much chess have you played?'),
        h('p', {}, `Take a short placement test: ${PLACEMENT_LENGTH} positions, find the best move in each. It sets your first opponent, and your games fine-tune it after that.`),
        button('Take the placement test', () => open(placementScreen()), 'main wide'),
        h('p', { class: 'quiet' }, 'Or skip the test and pick what fits:'),
        h('div', { class: 'stack' }, Object.entries(STARTS).map(([key, { name }]) => button(name, () => { data.player = newPlayer(STARTS[key].rating, START_SPREAD); store.save(); draw(); }, 'wide'))),
      ] : data.current ? waiting(data.current) : [
        h('h2', {}, 'Play a game'),
        today(),
        choice('How should it feel?', Object.entries(FEELS).map(([k, f]) => [k, f.name, f.note]), data.feel, pick('feel')),
        choice('Your pieces', [[0, 'White'], ['random', 'Random'], [1, 'Black']], data.side, pick('side')),
        coachChoice(pick('coach')),
        actions(button('Start playing', start, 'main wide')),
        h('p', { class: 'quiet' }, data.player.games < 5 ? 'The computer is still learning your level. The first few games may feel too easy or too hard.' : 'The computer follows your level as you get better.'),
        h('p', { class: 'offline' }, offline.text()),
      ]),
    };
  }

  // ---------- placement test ----------
  function placementScreen() {
    const test = new Placement();
    let pos = new Position(test.current.fen), feedback = null, last = 0;
    const answer = (m) => {
      const solved = test.answer(m === null ? null : moveToUci(m));
      feedback = m === null ? 'Skipped.' : solved ? 'Yes, that was the move.' : 'Not the best one.';
      if (m !== null) sound.play(solved ? 'right' : 'wrong');
      say(feedback);
      if (test.done) return finish();
      pos = new Position(test.current.fen); last = 0; draw(me);
    };
    function finish() {
      const { rating, spread } = test.result(), old = store.data.player;
      store.data.player = { ...newPlayer(rating, spread), games: old?.games ?? 0, history: old?.history ?? [] };
      store.save();
      open(resultScreen());
    }
    const missed = () => test.answered.filter((a) => !a.solved && a.uci).map((a) => ({ startFen: a.position.fen, moves: [], played: a.uci, tag: 'line' }));
    function resultScreen() {
      const solved = test.answered.filter((a) => a.solved).length, items = missed();
      return { tab: 'play', plain: true, view: () => ({ pos, flip: pos.turn === 1 }), panel: () => [
        h('h2', {}, `You solved ${solved} of ${test.answered.length}`),
        h('p', {}, `Your starting level is ${store.data.player.rating} on this app's own scale, which runs from 0 to ${MAX_RATING}. It is not a chess.com rating.`),
        h('p', {}, 'It is a first guess. Your next few games will settle it.'),
        button('Set up a game', () => open(setupScreen()), 'main wide'),
        items.length ? button(`Learn from the ${items.length} you missed`, () => open(trainScreen(items, { back: () => open(setupScreen()), backLabel: 'Set up a game' }))) : null] };
    }
    const me = {
      tab: 'play', leave: () => open(setupScreen()), where: () => `${test.answered.length + 1} of ${PLACEMENT_LENGTH}`,
      view: () => ({ pos, last, flip: pos.turn === 1, canMove: true, onMove: answer }),
      panel: () => [
        h('h2', {}, `You play ${sideName(pos.turn)}. Find the best move.`),
        h('p', {}, feedback ? `Last one: ${feedback.charAt(0).toLowerCase()}${feedback.slice(1)}` : 'Take your time. It is fine not to know.'),
        actions(button("I don't know", () => answer(null))),
      ],
    };
    return me;
  }

  // ---------- play ----------
  function playScreen(game) {
    let pos = replay(game.startFen, game.moves), last = pos.ply ? pos.undoMove[pos.ply - 1] : 0, thinking = false, hint = -1, hints = null, asking = false;
    // note: the coach's view of the player's last move. While `answer` is set, the game waits for the player.
    let note = null, answer = null, line = null, following = false, turnId = 0;
    // check: the danger check. First the player looks for the danger ('spot'), then the answer is shown ('shown').
    let check = null, isOver = false, looking = false; // looking: a line about the last move is on the board, the game waits behind it
    const me = {
      tab: 'play', close: () => line?.stop(), idle: () => pos.turn === game.side && !isOver && !looking && !answer && !check && hint < 0 && !sheet.open,
      leave: () => open(isOver ? summaryScreen(game) : setupScreen()), resign: () => finish(0, 'you resigned'),
      start: () => { game.moves.forEach((_, i) => analyze(game.startFen, game.moves.slice(0, i + 1))); next(); },
      view: () => (isOver ? { pos, last, flip: game.side === 1, ...endMarks(pos, game.side) } : line ? { ...line.boardView(), flip: game.side === 1 } : check?.stage === 'spot' ? { pos, flip: game.side === 1, picks: check.picks, onPick: pickSquare } : {
        pos, last, flip: game.side === 1, danger: check?.found.mine.map((x) => x.square), free: check?.found.theirs.map((x) => x.square), stamp: note && pos.board[moveTo(note.m)] >> 3 === game.side && pos.board[moveTo(note.m)] && (speaksUp() || store.data.coach === 'marks') ? { square: moveTo(note.m), verdict: note.review.verdict } : null, canMove: !thinking && pos.turn === game.side && !pos.outcome(), onMove: play,
        marks: hint >= 0 ? hints[hint].squares : [], arrows: hint >= 0 && hints[hint].arrow ? [{ from: parseSquare(hints[hint].arrow[0]), to: parseSquare(hints[hint].arrow[1]), kind: 'best' }] : [],
      }),
      panel: () => (isOver ? [reason(explainEnd(pos, game.side)), actions(button('Go over the game', me.leave, 'main'))] : answer ? bigMoment() : looking ? [line.render(), actions(button('Back to the game', stopLooking, 'main'))] : check?.stage === 'spot' ? spotPanel() : [
        // One thing at a time: what was asked for, else what the coach has to say, else whose move it is.
        hint >= 0 ? h('p', { class: 'hint' }, hints[hint].text) : checkResult() ?? coachNote() ?? h('h2', { class: 'turn' }, thinking ? 'They are thinking' : pos.inCheck() ? 'You are in check' : 'Your move'),
        actions(
          tool('hint', hint < 0 ? 'Hint' : 'More help', showHint, thinking || hint >= 2),
          tool('danger', 'Danger check', startCheck, thinking || check || pos.turn !== game.side),
          tool('undo', 'Take back', takeBack, game.moves.length < 1 + game.side || thinking),
          moreButton()),
      ]),
      more: () => [
        note ? h('section', {}, h('p', {}, badge(note.review.verdict), ` You played ${describeMove(note.base, note.m)}.`), looks(), reason(note.review.why)) : null,
        h('section', {}, last && pos.turn === game.side ? h('p', {}, `They played ${lastWords()}.`) : null, materialLine(pos, game.side),
          h('p', { class: 'quiet' }, `You play ${sideName(game.side)}. ${FEELS[game.feel]?.name ?? ''} game.${game.takebacks ? ' You used help, so this game will not change your level.' : ''}`)),
        game.moves.length ? moveList(game) : null,
        coachChoice((value) => { store.data.coach = value; store.save(); if (value === 'off') note = null; draw(me); }),
        asking ? h('div', { class: 'ask' }, h('p', {}, 'End this game as a loss?'), h('div', { class: 'row' }, button('Yes, resign', me.resign), button('Keep playing', () => { asking = false; draw(me); })))
          : h('div', { class: 'row' }, soundChoice(), button('Resign', () => { asking = true; draw(me); })),
      ],
    };
    // Ordinary moves pass without a word. The reason for them is still under More.
    const speaksUp = () => isSpecial(note.review) || isBad(note.review) || note.followed || following;
    function lastWords() {
      const before = replay(game.startFen, game.moves.slice(0, -1));
      return describeMove(before, before.findUci(game.moves.at(-1)));
    }
    // The first few checks show the danger straight away. After that the player looks first.
    function startCheck() {
      check = { stage: 'spot', picks: [], found: dangerCheck(pos), score: null };
      hint = -1;
      if (store.data.checks++ < EASY_CHECKS) { check.stage = 'shown'; game.takebacks++; }
      store.save(); draw(me); toTop();
    }
    function pickSquare(q) {
      if (!pos.board[q]) return;
      check.picks = check.picks.includes(q) ? check.picks.filter((x) => x !== q) : [...check.picks, q];
      draw(me);
    }
    function spotPanel() {
      return [
        h('h2', {}, 'What can be taken?'),
        h('p', {}, 'Tap every piece that could be taken for a gain right now, yours and theirs.'),
        actions(button(check.picks.length ? `Check my ${check.picks.length}` : 'Nothing is free', finishSpot, 'main'), button('Cancel', () => { check = null; draw(me); })),
      ];
    }
    function finishSpot() {
      const wanted = [...check.found.mine, ...check.found.theirs].map((x) => x.square), hits = check.picks.filter((q) => wanted.includes(q)).length;
      check.score = { hits, total: wanted.length, extra: check.picks.length - hits };
      check.stage = 'shown';
      const perfect = hits === wanted.length && !check.score.extra;
      if (!perfect) game.takebacks++;
      sound.play(perfect ? 'right' : 'wrong');
      store.save(); draw(me); toTop();
    }
    function checkResult() {
      if (check?.stage !== 'shown') return null;
      const { found: { mine, theirs, inCheck }, score } = check, count = mine.length + theirs.length;
      const verdict = !score ? null : score.hits === score.total && !score.extra ? 'Exactly right.'
        : `You found ${score.hits} of ${score.total}.${score.extra ? ` ${score.extra} of your picks ${score.extra === 1 ? 'is' : 'are'} not worth taking right now.` : ''}`;
      return h('section', { class: 'hint' },
        verdict ? h('p', {}, h('strong', {}, verdict)) : null,
        inCheck ? h('p', {}, 'You are in check, so your king comes first.') : null,
        count ? h('ul', { class: 'checklist' }, mine.map((x) => h('li', {}, x.text)), theirs.map((x) => h('li', { class: 'free' }, x.text)))
          : inCheck ? null : h('p', {}, 'Nothing can be taken for a gain right now, on either side.'),
        theirs.length ? h('p', { class: 'quiet' }, 'Before you take, look once more: a free piece can be a trap.') : null);
    }
    function coachNote() {
      if (!note || !speaksUp() || pos.inCheck()) return null;
      const { review, m, base, open: isShown, followed } = note;
      return h('section', { class: 'note' },
        h('div', { class: 'row' }, h('p', {}, badge(review.verdict), ' ', h('strong', {}, following ? 'Look for the next step.' : followed ? 'That was the follow-up.' : review.why.title)), button(isShown ? 'Hide' : 'Why?', () => { note.open = !isShown; draw(me); toTop(); }, 'small')),
        isShown ? looks() : null, // before the text, so a long reason can't push them out of view
        isShown ? h('p', {}, `You played ${describeMove(base, m)}. `, following || followed ? `${review.why.title}. ` : '', review.why.text) : null);
    }
    const looks = () => { const proofs = proofsOf(note); return proofs.length ? h('div', { class: 'row looks' }, proofs.map((proof) => button(proofs.length === 1 ? `Show ${proof.title.charAt(0).toLowerCase()}${proof.title.slice(1)}` : proof.label, () => look(proof), line?.label === proof.title ? 'on' : ''))) : null; };
    // Plays a line about the last move, even after the computer has answered. The game itself does not change.
    function look({ title, kind, moves }) {
      if (!isBad(note.review) && note.review.verdict !== 'okay') { game.takebacks++; store.save(); } // it gives the plan away
      sheet.close(); line?.stop();
      line = new LinePlayer({ start: note.base.clone(), moves, side: game.side, label: title, kind, onChange: () => draw(me) });
      looking = !answer;
      line.play(); toTop();
    }
    function stopLooking() { line?.stop(); line = null; looking = false; draw(me); }
    // The game stops here until the player picks what to do.
    function bigMoment() {
      const { review, m, base, revealed } = note, bad = isBad(review);
      const title = { brilliant: 'Brilliant move!', great: 'Great move!', mistake: 'That was a mistake', blunder: 'That was a blunder' }[review.verdict];
      return [
        ...(revealed ? [h('p', {}, badge(review.verdict), ` You played ${describeMove(base, m)}.`), reason(review.why)] : [h('h2', {}, title), h('p', {}, `You played ${describeMove(base, m)}. `, bad ? 'Can you see what they can do now?' : 'Can you see why it works, and what comes next?')]),
        revealed && bad ? looks() : null,
        line?.render(),
        actions(bad ? button('Take it back', () => answer('back'), 'main') : button(revealed ? 'Play on' : "I'll follow through", () => answer(revealed ? 'on' : 'follow'), 'main'),
          revealed ? null : button('Show me why', reveal), bad ? button('Play on', () => answer('on')) : null),
      ];
    }
    async function reveal() {
      const { review, m, base } = note, bad = isBad(review), id = turnId;
      note.revealed = true;
      if (!bad) { game.takebacks++; store.save(); }
      draw(me); toTop();
      if (bad) { const [proof] = proofsOf(note); return proof && look(proof); }
      const moves = review.bait ? await followUpLine(base, m, review.bait) : [m, ...review.reply];
      if (!isOpen(me) || id !== turnId || !answer || moves.length < 2) return;
      line = new LinePlayer({ start: base.clone(), moves, side: game.side, label: review.bait ? 'If they take it' : 'How it works', kind: 'best', onChange: () => draw(me) });
      line.play();
    }
    // Judges the player's last move. Resolves to 'on', 'follow' or 'back' once the game may continue.
    async function coachMove() {
      const id = turnId, moves = [...game.moves], base = replay(game.startFen, moves.slice(0, -1)), m = base.findUci(moves.at(-1));
      const [before, after] = await Promise.all([analyze(game.startFen, moves.slice(0, -1), true), analyze(game.startFen, moves, true)]);
      if (!isOpen(me) || id !== turnId || store.data.coach === 'off') return 'on';
      const inBook = game.startFen === START_FEN && findOpening(sansOf(game)).known >= moves.length;
      const review = reviewMove(base, m, before, after, { inBook }), wasFollowing = following;
      following = false;
      note = { review, m, base, open: false, revealed: false, followed: wasFollowing && ['best', 'great', 'brilliant'].includes(review.verdict) };
      const isBig = isSpecial(review) || ['mistake', 'blunder'].includes(review.verdict) && review.why.tag !== 'subtle';
      if (speaksUp() || store.data.coach === 'marks') say(`${VERDICTS[review.verdict]}. ${review.why.title}`);
      if (isBig) sound.play(isBad(review) ? 'wrong' : 'right');
      if (!isBig || store.data.coach !== 'full') { draw(me); return 'on'; }
      const choiceMade = await new Promise((resolve) => { answer = resolve; draw(me); toTop(); });
      line?.stop(); line = null; answer = null;
      following = choiceMade === 'follow';
      return choiceMade;
    }
    function play(m) {
      if (pos.turn === game.side) note = null;
      check = null;
      game.moves.push(moveToUci(m)); pos.make(m); last = m; hint = -1; hints = null;
      analyze(game.startFen, [...game.moves]);
      store.save();
      next();
    }
    async function next() {
      const end = pos.outcome();
      if (end) return finish(end.winner === null ? 0.5 : end.winner === game.side ? 1 : 0, end.reason);
      if (pos.turn === game.side) { analyze(game.startFen, [...game.moves]); return draw(me); }
      thinking = true; draw(me);
      const id = ++turnId;
      const verdict = store.data.coach !== 'off' && game.moves.length ? await coachMove() : 'on';
      if (!isOpen(me) || id !== turnId) return;
      if (verdict === 'back') return takeBack();
      draw(me);
      const [m] = await Promise.all([
        brain.run({ kind: 'play', startFen: game.startFen, moves: [...game.moves], skill: skillForRating(game.opponent) }, true),
        new Promise((done) => setTimeout(done, BOT_PAUSE_MS)),
      ]);
      if (!isOpen(me) || id !== turnId) return;
      thinking = false;
      say(`They played ${describeMove(pos, m)}`);
      play(m);
    }
    async function showHint() {
      if (!hints) {
        const { pv } = await analyze(game.startFen, [...game.moves], true);
        if (!isOpen(me) || thinking || !pv.length) return;
        hints = hintsFor(pos, pv);
      }
      if (hint < 2) hint++;
      game.takebacks++; store.save(); draw(me); toTop();
    }
    function takeBack() {
      const count = pos.turn === game.side ? 2 : 1;
      game.moves.splice(-count); game.takebacks++;
      pos = replay(game.startFen, game.moves); last = 0; hint = -1; hints = null; note = null; check = null; following = false; thinking = false;
      store.save(); next();
    }
    function finish(result, why) {
      turnId++;
      Object.assign(game, { result, reason: why });
      sound.play(result === 1 ? 'win' : result === 0 ? 'lose' : 'draw');
      store.data.current = null;
      if (game.moves.length >= 2) store.data.games.unshift(game);
      store.save();
      if (why === 'you resigned') return open(game.moves.length >= 2 ? summaryScreen(game) : setupScreen());
      // The last move and the final board stay up until the player moves on.
      isOver = true; looking = false; line?.stop(); line = null; thinking = false; note = null; check = null; hint = -1; sheet.close();
      say(explainEnd(pos, game.side).title);
      draw(me); toTop();
    }
    return me;
  }

  const materialLine = (pos, side) => h('p', { class: 'material' }, materialText(pos, side));

  function moveList(game, current = -1, pick = null, highlights = []) {
    const kindAt = new Map(highlights.map((x) => [x.ply, x.kind]));
    const sans = sansOf(game), first = new Position(game.startFen), offset = first.turn, rows = [];
    for (let i = -offset; i < sans.length; i += 2) {
      const cell = (ply) => (ply < 0 ? h('span', {}, '…') : ply >= sans.length ? null : pick
        ? h('button', { type: 'button', 'aria-current': ply === current ? 'step' : null, onclick: () => pick(ply) }, sans[ply], kindAt.has(ply) ? [dot(kindAt.get(ply)), h('span', { class: 'sr' }, KINDS[kindAt.get(ply)])] : null) : h('span', {}, sans[ply]));
      rows.push(h('li', {}, h('b', {}, `${first.full + (i + offset) / 2}.`), cell(i), cell(i + 1)));
    }
    return h('ol', { class: 'moves', 'aria-label': 'Moves' }, rows);
  }

  // ---------- after the game ----------
  function summaryScreen(game) {
    let done = 0, moments = null, note = '';
    const total = game.moves.length + 1;
    const me = {
      tab: 'play', plain: true, start: work,
      view: () => ({ pos: replay(game.startFen, game.moves), last: 0, flip: game.side === 1 }),
      panel: () => {
        const title = game.kind === 'import' ? game.title || 'Imported game' : game.result === 1 ? 'You won' : game.result === 0 ? 'You lost' : 'A draw';
        const head = [h('h2', {}, title), game.reason ? h('p', { class: 'quiet' }, `By ${game.reason}.`.replace('By you resigned', 'You resigned').replace('By the same', 'It was the same').replace('By not enough', 'There were not enough')) : null];
        if (!game.scores) return [...head, h('p', {}, 'The coach is going through your game, right here on your device.'), h('progress', { max: total, value: done, 'aria-label': 'Review progress' })];
        const main = commonTag(moments), finishFrom = lostLead(game);
        return [...head,
          note ? h('p', {}, note) : null,
          moments.length ? h('p', {}, `You had ${countBad(game)} to learn from. Walk through the game: it plays back quickly, slows down at the big moments, and you can try those again.`)
            : h('p', {}, reviewsOf(game).reviews.filter(Boolean).length < 8 ? 'That was too short to find a good lesson.' : 'No big mistakes that a clear lesson could fix. Well played.'),
          button('Walk through the game', () => open(reviewScreen(game)), 'main wide'),
          button('New game', () => open(setupScreen()), 'wide'),
          highlightList(game),
          main ? h('section', { class: 'habit' }, h('h3', {}, HABITS[main][0]), h('p', {}, HABITS[main][1])) : null,
          finishFrom ? h('section', { class: 'habit' }, h('h3', {}, 'You were winning'), h('p', {}, `At move ${Math.floor(finishFrom.length / 2) + 1} you had a winning position. Play on from there and bring it home.`), button('Finish it', () => open(finishScreen({ startFen: game.startFen, moves: finishFrom, side: game.side, back: () => open(summaryScreen(game)) })))) : null,
          moments.length ? button(`Practice just the ${moments.length === 1 ? 'mistake' : `${moments.length} mistakes`}`, () => open(trainScreen(moments, { back: () => open(summaryScreen(game)), backLabel: 'Back to the game' }))) : null,
        ];
      },
    };
    async function work() {
      if (!game.scores) {
        const scores = await Promise.all(Array.from({ length: total }, (_, i) => analyze(game.startFen, game.moves.slice(0, i)).then((r) => { done++; if (done % 3 === 0) draw(me); return r; })));
        game.scores = scores;
      }
      moments = momentsOf(game);
      if (game.kind === 'play' && !game.counted) {
        game.counted = true;
        note = updateLevel(game);
        for (const m of moments) store.addCard(replay(m.startFen, m.moves).fen(), m.played, m.tag);
      } else if (game.kind === 'import' && !game.counted) {
        game.counted = true;
        for (const m of moments) store.addCard(replay(m.startFen, m.moves).fen(), m.played, m.tag);
      }
      store.save(); draw(me);
    }
    return me;
  }

  function highlightList(game) {
    const items = highlightsOf(game);
    return items.length ? h('section', { class: 'habit' }, h('h3', {}, 'Highlights'), h('ul', { class: 'games highlights' }, items.map(({ ply, kind, review }) =>
      h('li', {}, h('button', { type: 'button', onclick: () => open(reviewScreen(game, ply, { withLead: true })) }, dot(kind), h('strong', {}, review.why.title), h('span', {}, `Move ${moveNumber(game, ply)}`)))))) : null;
  }

  function updateLevel(game) {
    if (game.takebacks) return 'You used help, so your level stays the same.';
    const losses = reviewsOf(game).reviews.filter(Boolean).map((r) => r.loss), before = store.data.player.rating;
    store.data.player = updatePlayer(store.data.player, { result: game.result, opponent: game.opponent, moves: losses.length, averageLoss: losses.reduce((a, b) => a + b, 0) / Math.max(1, losses.length) });
    const change = store.data.player.rating - before;
    return change > 5 ? 'Your level went up. Your next opponent will be a little stronger.' : change < -5 ? 'Your next opponent will go a little easier on you.' : 'Your level stays about the same.';
  }

  function countBad(game) {
    const n = reviewsOf(game).reviews.filter((r) => r && ['mistake', 'blunder', 'slip'].includes(r.verdict) && r.why.tag !== 'subtle').length;
    return n === 1 ? '1 move' : `${n} moves`;
  }
  const commonTag = (items) => {
    const count = {};
    for (const { tag } of items) if (HABITS[tag]) count[tag] = (count[tag] ?? 0) + 1;
    return Object.keys(count).sort((a, b) => count[b] - count[a])[0] ?? null;
  };

  // The last moment the player was clearly winning, with a reason they can use, in a game they did not win.
  function lostLead(game) {
    if (game.result === 1 || game.result === null) return null;
    for (let i = game.moves.length - 1; i >= 0; i--) {
      const pos = replay(game.startFen, game.moves.slice(0, i));
      if (pos.turn !== game.side) continue;
      const { score } = game.scores[i], { state, fragile } = explainStanding(pos, game.side, score);
      if (state === 'winning' && !fragile) return game.moves.slice(0, i);
    }
    return null;
  }

  // ---------- try a mistake again ----------
  function trainScreen(items, { back, backLabel, leave = back, offset = 0, onGrade = null, withLead = true }) {
    let leadPly = 0, forward = null;
    const leadText = h('p', {}), skipLead = actions(button('Skip', () => forward?.finish(), 'main')); // kept while moves play, so a tap is never lost
    let index = 0, item, base, original, before, review, attempt, stage, hint, clean, line, lines;
    const me = {
      tab: 'fix', leave, start: () => load(0),
      where: () => (offset + items.length > 1 ? `${offset + index + 1} of ${offset + items.length}` : item.number ? `From move ${item.number}` : ''),
      close: () => { forward?.stop(); line?.stop(); },
      view: () => {
        if (stage === 'lead') {
          const pos = replay(item.startFen, item.moves.slice(0, leadPly));
          return { pos, last: leadPly ? pos.undoMove[pos.ply - 1] : 0, flip: base.turn === 1, onPick: () => forward?.finish() };
        }
        if (line) return { ...line.boardView(), flip: base.turn === 1 };
        const shown = base.clone(), afterRight = stage === 'right' && attempt;
        if (afterRight) shown.make(attempt.m);
        const hints = hint >= 0 && before ? hintsFor(base, before.pv)[hint] : null;
        return {
          pos: shown, flip: base.turn === 1, last: afterRight ? attempt.m : 0, canMove: stage === 'try', onMove: tryMove,
          marks: hints?.squares ?? (afterRight ? attempt.review.why.squares : []),
          arrows: hints?.arrow ? [{ from: parseSquare(hints.arrow[0]), to: parseSquare(hints.arrow[1]), kind: 'best' }] : stage === 'try' ? [{ from: moveFrom(original), to: moveTo(original), kind: 'bad' }] : [],
        };
      },
      panel: () => {
        const you = describeMove(base, original);
        if (stage === 'lead') return [h('h2', {}, 'What happened before'), leadText, skipLead];
        if (stage === 'try') {
          return [h('h2', {}, 'Find a better move'),
            hint >= 0 && before ? h('p', { class: 'hint' }, hintsFor(base, before.pv)[hint].text)
              : h('p', {}, `You played ${you}, the red arrow. What would you play now?`),
            actions(tool('hint', hint < 0 ? 'Hint' : 'More help', () => { clean = false; hint = Math.min(2, hint + 1); draw(me); toTop(); }, !before || hint >= 2), tool('explain', 'Explain it', explain, !before), withLead && item.moves.length ? tool('replay', 'Replay', playLead) : null)];
        }
        if (stage === 'fine') return [h('h2', {}, 'This one was fine after all'), h('p', {}, `The coach was wrong to mark ${you} as a mistake. It is off your list.`), actions(nextButton('main'))];
        if (stage === 'checking') return [h('h2', {}, 'Checking your move')];
        if (stage === 'wrong') {
          return [h('p', {}, badge(attempt.review.verdict), ` You tried ${describeMove(base, attempt.m)}.`), reason(attempt.review.why), line?.render(),
            actions(button('Try again', () => { line?.stop(); line = null; stage = 'try'; draw(me); }, 'main'), button('Explain it', explain))];
        }
        if (stage === 'right') {
          return [h('p', {}, badge(attempt.review.verdict), ` You played ${describeMove(base, attempt.m)}.`), reason(attempt.review.why),
            actions(button("Why my first move didn't work", explain, 'main'), nextButton())];
        }
        return [h('p', {}, badge(review.verdict), ` You played ${you}.`), reason(review.why),
          h('div', { class: 'tabs' }, lines.map((l) => button(l.label, () => { line.stop(); line = l; line.index = 0; line.play(); }, l === line ? 'on' : ''))),
          line?.render(),
          HABITS[review.why.tag] ? h('p', { class: 'goal' }, h('strong', {}, 'Next time: '), HABITS[review.why.tag][1]) : null,
          actions(nextButton('main'))];
      },
    };
    const nextButton = (kind = '') => (index + 1 < items.length ? button('Next mistake', () => load(index + 1), kind) : button(backLabel, back, kind));
    // Plays the moves that led up to the mistake, so it is clear what was going on.
    function playLead() {
      forward?.stop();
      const end = item.moves.length, show = () => {
        const pos = replay(item.startFen, item.moves.slice(0, Math.max(0, leadPly - 1)));
        leadText.textContent = leadPly ? `${pos.turn === base.turn ? 'You' : 'They'} played ${describeMove(pos, pos.findUci(item.moves[leadPly - 1]))}.` : 'From the start of the game.';
        draw(me);
      };
      stage = 'lead'; hint = -1; leadPly = Math.max(0, end - LEAD_MOVES); show();
      forward = new Forward({ from: leadPly, to: end, slowMoves: LEAD_MOVES, hold: 900, onStep: (at) => { leadPly = at; show(); }, onDone: () => { forward = null; stage = 'try'; draw(me); } });
    }
    async function load(i) {
      forward?.stop(); line?.stop();
      index = i; item = items[i]; line = null; lines = []; stage = 'try'; hint = -1; clean = true; before = null; attempt = null;
      base = replay(item.startFen, item.moves); original = base.findUci(item.played);
      if (withLead && item.moves.length) playLead(); else draw(me);
      const [a, b] = await Promise.all([analyze(item.startFen, item.moves, true), analyze(item.startFen, [...item.moves, item.played], true)]);
      if (index !== i || !isOpen(me)) return;
      before = a; review = reviewMove(base, original, a, b);
      // The coach has learned since this was saved: it no longer counts as a mistake.
      if (!isBad(review)) {
        const card = cardOf();
        if (card) store.removeCard(card);
        forward?.stop(); item.scored = true; onGrade?.(true); stage = 'fine';
      }
      draw(me);
    }
    async function tryMove(m) {
      stage = 'checking'; hint = -1; attempt = { m }; draw(me);
      const at = index, start = await analyze(item.startFen, item.moves, true), after = await analyze(item.startFen, [...item.moves, moveToUci(m)], true);
      if (!isOpen(me) || at !== index) return;
      attempt.review = reviewMove(base, m, start, after);
      const solved = m !== original && !isBad(attempt.review);
      sound.play(solved ? 'right' : 'wrong');
      if (solved) { stage = 'right'; grade(clean); }
      else { stage = 'wrong'; clean = false; line = lineFor(attempt.review, m); line?.play(); }
      say(attempt.review.why.title);
      draw(me);
    }
    const makeLine = (label, kind, moves) => new LinePlayer({ start: base.clone(), moves, side: base.turn, label, kind, onChange: () => draw(me) });
    // The line that proves the point: the punishment, or for a missed chance, the chance itself (only once it is explained).
    const lineFor = (r, m) => (r.reply.length ? makeLine(`After ${describeMove(base, m)}`, 'bad', [m, ...r.reply]) : null);
    function explain() {
      if (!review) return;
      if (stage !== 'right') grade(false);
      line?.stop(); stage = 'why';
      lines = proofsOf({ review, m: original, base }).map(({ title, kind, moves }) => makeLine(title, kind, moves));
      line = lines[0];
      line?.play();
      draw(me);
    }
    const cardOf = () => store.data.cards.find((c) => c.fen === base.fen() && c.move === item.played);
    function grade(firstTry) {
      if (!item.scored) { item.scored = true; onGrade?.(firstTry); }
      const card = cardOf();
      if (card && !item.graded) { item.graded = true; store.gradeCard(card, firstTry); }
    }
    return me;
  }

  // ---------- walk through a whole game ----------
  // Without `startPly` it plays from the first move to the first highlight. `withLead` plays the moves just before.
  function reviewScreen(game, startPly, { withLead = false } = {}) {
    const highlights = highlightsOf(game), firstStop = startPly ?? highlights[0]?.ply ?? 0;
    let ply = startPly === undefined ? 0 : withLead ? Math.max(0, startPly - LEAD_MOVES) : startPly, line = null, forward = null;
    const { reviews, opening } = reviewsOf(game), last = game.moves.length - 1;
    const goTo = (p) => { forward?.stop(); forward = null; line?.stop(); line = null; ply = Math.max(0, Math.min(last, p)); draw(me); };
    const track = timeline(game, highlights, goTo);
    // These stay the same elements while the moves fly by, so a tap on them is never lost.
    const forwardTitle = h('h2', { class: 'turn' }), skip = actions(button('Skip ahead', () => forward?.finish(), 'main'));
    function runTo(target) {
      goTo(ply);
      if (target <= ply) return;
      forward = new Forward({ from: ply, to: target,
        onStep: (at, isFast) => { ply = at; isQuiet = isFast; draw(me); isQuiet = false; },
        onDone: () => { forward = null; draw(me); } });
      draw(me);
    }
    const makeLine = (label, kind, start, moves) => { line?.stop(); line = new LinePlayer({ start, moves, side: game.side, label, kind, onChange: () => draw(me) }); line.play(); };
    const me = {
      tab: 'play', close: () => { forward?.stop(); line?.stop(); }, start: () => runTo(firstStop), leave: () => open(summaryScreen(game)),
      where: () => { const at = highlights.findIndex((x) => x.ply === ply); return `${at >= 0 && !forward ? `Highlight ${at + 1} of ${highlights.length}, move` : 'Move'} ${moveNumber(game, ply)}`; },
      view: () => {
        if (line) return { ...line.boardView(), flip: game.side === 1 };
        const pos = replay(game.startFen, game.moves.slice(0, ply + 1)), review = reviews[ply];
        if (forward) return { pos, last: pos.undoMove[pos.ply - 1], flip: game.side === 1, onPick: () => forward?.finish() };
        const best = isBad(review) ? review.best[0] : 0;
        if (pos.outcome()) return { pos, last: pos.undoMove[pos.ply - 1], flip: game.side === 1, ...endMarks(pos, game.side) };
        return { pos, last: pos.undoMove[pos.ply - 1], flip: game.side === 1, stamp: review ? { square: moveTo(pos.undoMove[pos.ply - 1]), verdict: review.verdict } : null, marks: review?.why.squares ?? [], arrows: best ? [{ from: moveFrom(best), to: moveTo(best), kind: 'best' }] : [] };
      },
      panel: () => {
        if (forward) {
          forwardTitle.textContent = `On the way to move ${moveNumber(game, forward.to)}`;
          return [track.show(ply), forwardTitle, skip];
        }
        const base = replay(game.startFen, game.moves.slice(0, ply)), m = base.findUci(game.moves[ply]), review = reviews[ply];
        const after = base.clone(); after.make(m);
        const next = highlights.find((x) => x.ply > ply);
        return [
          track.show(ply),
          review ? yourMove(base, m, review) : theirMove(base, m, after),
          line?.render(),
          actions(tool('back', 'Back', () => goTo(ply - 1), !ply), tool('next', 'Next', () => goTo(ply + 1), ply === last),
            next ? button('Next highlight', () => runTo(next.ply), 'main') : ply < last ? button('Play to the end', () => runTo(last), 'main') : button('Done', me.leave, 'main'), moreButton()),
        ];
      },
      more: () => {
        const after = replay(game.startFen, game.moves.slice(0, ply + 1)), score = after.turn === game.side ? game.scores[ply + 1].score : -game.scores[ply + 1].score;
        const { standing, el } = standingBox(after, game.side, score), over = after.outcome();
        const canFinish = !over && !standing.fragile && ['winning', 'ahead'].includes(standing.state);
        return [
          over ? null : el,
          canFinish ? button('Finish it from here', () => open(finishScreen({ startFen: game.startFen, moves: game.moves.slice(0, ply + 1), side: game.side, back: () => open(reviewScreen(game, ply)) }))) : null,
          chart(game, ply),
          moveList(game, ply, (at) => { sheet.close(); goTo(at); }, highlights),
          opening ? h('p', { class: 'quiet' }, `Opening: ${opening}`) : null,
          h('div', { class: 'row' }, soundChoice(), button('Back to the summary', me.leave)),
        ];
      },
    };
    function yourMove(base, m, review) {
      const bad = isBad(review), start = () => base.clone(), played = game.moves.slice(0, ply + 1);
      const followUp = async (first, label) => {
        const moves = await followUpLine(base, m, first);
        if (isOpen(me) && played.length === ply + 1) makeLine(label, 'best', start(), moves);
      };
      return h('div', { class: 'stack' },
        h('p', {}, badge(review.verdict), ` You played ${describeMove(base, m)}.`), reason(review.why),
        h('div', { class: 'row looks' },
          bad ? button('Try it yourself', () => open(trainScreen([{ startFen: game.startFen, moves: game.moves.slice(0, ply), played: game.moves[ply], tag: review.why.tag, number: base.full }], { back: () => open(reviewScreen(game, ply)), backLabel: 'Back to the game', withLead: false }))) : null,
          proofsOf({ review, m, base }).map(({ label, title, kind, moves }) => button(label, () => makeLine(title, kind, start(), moves))),
          review.bait ? button('What if they take it?', () => followUp(review.bait, 'If they take it')) : null,
          review.threat ? button('What if they ignore it?', () => followUp(PASS, 'If they ignore it')) : null));
    }
    function theirMove(base, m, after) {
      const loss = moveLoss(game.scores[ply].score, -game.scores[ply + 1].score), text = `They played ${describeMove(base, m)}.`;
      const pv = trimLine(after, game.scores[ply + 1].pv, game.side), idea = loss >= 10 && pv.length ? findIdea(after, pv, "your opponent's") : null;
      if (after.outcome()) return h('div', { class: 'stack' }, h('p', {}, text), reason(explainEnd(after, game.side)));
      if (loss < 10 || !pv.length) return h('p', {}, text);
      return h('div', { class: 'stack' }, h('p', {}, text), reason({ title: 'This gives you a chance', text: idea ? `You can answer with ${describeMove(after, pv[0])}. ${idea.text}` : `The strongest answer is ${describeMove(after, pv[0])}. I can't name a simple pattern, so watch the moves to see what it does.` }),
        button('Show the chance', () => makeLine('Your chance', 'best', after.clone(), pv)));
    }
    return me;
  }

  // The whole game as one line, with a mark for each highlight. Drag or tap anywhere on it; letting go near a mark lands on that move.
  function timeline(game, highlights, goTo) {
    const n = game.moves.length, snap = Math.max(1, Math.round(n * 0.03)), left = (ply) => `${n > 1 ? (ply / (n - 1)) * 100 : 0}%`;
    const now = h('i', { class: 'at' });
    const marks = highlights.map(({ ply, kind }) => { const mark = dot(kind); mark.style.left = left(ply); return mark; });
    const land = () => {
      const value = Number(slider.value), near = [...highlights].sort((a, b) => Math.abs(a.ply - value) - Math.abs(b.ply - value))[0];
      if (near && near.ply !== value && Math.abs(near.ply - value) <= snap) goTo(near.ply);
    };
    const slider = h('input', { type: 'range', id: 'ply', min: 0, max: n - 1, 'aria-label': 'Move', oninput: () => goTo(Number(slider.value)), onpointerup: land });
    const el = h('div', { class: 'timeline' }, h('div', { class: 'marks', 'aria-hidden': 'true' }, now, marks), slider);
    return { show(ply) {
      now.style.left = left(ply);
      slider.value = ply;
      slider.setAttribute('aria-valuetext', `Move ${moveNumber(game, ply)}`);
      marks.forEach((mark, i) => mark.classList.toggle('on', highlights[i].ply === ply));
      return el;
    } };
  }

  // Winning chances over the game, from the player's side.
  function chart(game, ply) {
    const first = new Position(game.startFen).turn, n = game.moves.length, x = (i) => ((i / n) * 600).toFixed(1);
    const points = game.scores.map(({ score }, i) => `${x(i)},${(100 - winChance((first + i) % 2 === game.side ? score : -score)).toFixed(1)}`).join(' ');
    return h('div', { class: 'chart' }, h('span', {}, 'Your chances through the game'), s('svg', { viewBox: '0 0 600 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
      s('polygon', { points: `0,100 ${points} 600,100` }), s('line', { x1: 0, x2: 600, y1: 50, y2: 50 }), s('line', { class: 'now', x1: x(ply + 1), x2: x(ply + 1), y1: 0, y2: 100 })));
  }

  // ---------- finish a winning position ----------
  function finishScreen({ startFen, moves: from, side, back }) {
    let moves = [...from], pos = replay(startFen, moves), last = 0, stage = 'play', slip = null, line = null, hint = -1, hints = null, tries = 1;
    const skill = skillForRating(opponentRating(store.data.player ?? newPlayer(STARTS.some.rating, START_SPREAD), 'hard'));
    const me = {
      tab: 'play', start: next, close: () => line?.stop(), leave: back, where: () => 'Finish it',
      view: () => (line ? { ...line.boardView(), flip: side === 1 } : stage === 'won' || stage === 'over' ? { pos, last, flip: side === 1, ...endMarks(pos, side) } : {
        pos, last, flip: side === 1, canMove: stage === 'play' && pos.turn === side, onMove: play, marks: hint >= 0 ? hints[hint].squares : [],
        arrows: hint >= 0 && hints[hint].arrow ? [{ from: parseSquare(hints[hint].arrow[0]), to: parseSquare(hints[hint].arrow[1]), kind: 'best' }] : [],
      }),
      panel: () => {
        if (stage === 'won') return [h('h2', {}, 'You finished it'), h('p', {}, explainEnd(pos, side).text), h('p', {}, tries === 1 ? 'You turned a winning position into a win.' : `It took ${tries} tries, and now you know the way.`), actions(button('Done', back, 'main'), button('Do it again', restart))];
        if (stage === 'over') return [h('h2', {}, 'It got away'), h('p', {}, explainEnd(pos, side).text), actions(button('Start over', restart, 'main'), button('Leave', back))];
        if (stage === 'slip') return [h('h2', {}, 'That lets them back in'), reason(slip.why), line?.render(), actions(button('Take it back', undo, 'main'), button('Play on anyway', () => { line?.stop(); line = null; stage = 'play'; next(true); }))];
        return [hint >= 0 ? h('p', { class: 'hint' }, hints[hint].text) : moves.length === from.length ? h('p', {}, 'You have the better position. Win it. The coach stops you if a move throws the lead away.') : null,
          stage === 'thinking' ? h('h2', { class: 'turn' }, 'They are thinking') : me.score === undefined ? null : standingBox(pos, side, me.score).el,
          actions(tool('hint', hint < 0 ? 'Hint' : 'More help', showHint, stage !== 'play' || hint >= 2), tool('replay', 'Start over', restart, stage === 'thinking'))];
      },
    };
    async function next(skipCheck = false) {
      const end = pos.outcome();
      if (end) { stage = end.winner === side ? 'won' : 'over'; sound.play(stage === 'won' ? 'win' : 'lose'); return draw(me); }
      draw(me);
      if (pos.turn === side) {
        const at = moves.length, { score } = await analyze(startFen, [...moves], true);
        if (isOpen(me) && at === moves.length) { me.score = score; draw(me); }
        return;
      }
      stage = 'thinking'; draw(me);
      const now = [...moves];
      if (moves.length > from.length && skipCheck !== true) {
        const [before, after] = await Promise.all([analyze(startFen, now.slice(0, -1), true), analyze(startFen, now, true)]);
        if (!isOpen(me)) return;
        if (moveLoss(before.score, -after.score) >= 10) {
          const base = replay(startFen, now.slice(0, -1)), m = base.findUci(now.at(-1));
          slip = reviewMove(base, m, before, after); stage = 'slip'; sound.play('wrong');
          const { title, kind, moves: shown } = proofsOf({ review: slip, m, base })[0] ?? { title: 'After your move', kind: 'bad', moves: [m, ...slip.reply] };
          line = new LinePlayer({ start: base, moves: shown, side, label: title, kind, onChange: () => draw(me) });
          line.play();
          return;
        }
      }
      const [m] = await Promise.all([brain.run({ kind: 'play', startFen, moves: now, skill }, true), new Promise((done) => setTimeout(done, BOT_PAUSE_MS))]);
      if (!isOpen(me) || stage !== 'thinking') return;
      stage = 'play';
      apply(m); next();
    }
    function apply(m) { moves.push(moveToUci(m)); pos.make(m); last = m; hint = -1; hints = null; }
    function play(m) { apply(m); next(); }
    function undo() { line?.stop(); line = null; moves.pop(); pos = replay(startFen, moves); last = 0; stage = 'play'; next(); }
    function restart() { if (stage === 'thinking') return; line?.stop(); line = null; tries++; moves = [...from]; pos = replay(startFen, moves); last = 0; hint = -1; hints = null; stage = 'play'; next(); }
    async function showHint() {
      if (!hints) {
        const { pv } = await analyze(startFen, [...moves], true);
        if (!isOpen(me) || stage !== 'play' || !pv.length) return;
        hints = hintsFor(pos, pv);
      }
      if (hint < 2) hint++;
      draw(me); toTop();
    }
    return me;
  }

  // ---------- mistakes to practice ----------
  // A saved mistake is one position. If its game is still here, the moves that led to it come along.
  function toItem({ fen, move, tag }) {
    for (const game of store.data.games) {
      const pos = new Position(game.startFen);
      for (let ply = 0; ply < game.moves.length; ply++) {
        if (game.moves[ply] === move && pos.fen() === fen) return { startFen: game.startFen, moves: game.moves.slice(0, ply), played: move, tag, number: pos.full };
        pos.make(pos.findUci(game.moves[ply]));
      }
    }
    return { startFen: fen, moves: [], played: move, tag };
  }
  function mistakesScreen() {
    const cards = store.ownCards, due = store.dueCards(), learned = cards.filter((c) => c.step >= 4).length, tag = commonTag(cards), { days } = store.data.daily;
    const practice = (list) => () => open(trainScreen(list.slice(0, PRACTICE_SIZE).map(toItem), { back: () => open(mistakesScreen()), backLabel: 'Done' }));
    return {
      tab: 'fix', plain: true, idle: () => true,
      view: () => ({ pos: new Position() }),
      panel: () => [
        h('h2', {}, `Daily ${DAILY_SIZE}`),
        h('p', {}, isDailyDone(store) ? 'Done for today. Come back tomorrow, or do some more now.' : 'A few minutes a day: spot free pieces, give checkmate in one, and fix mistakes from your own games.'),
        button(isDailyDone(store) ? `Do ${DAILY_SIZE} more` : "Start today's puzzles", startDaily, isDailyDone(store) ? '' : 'main wide'),
        days ? h('p', { class: 'quiet' }, `You have done this on ${days} ${days === 1 ? 'day' : 'days'}.`) : null,
        h('section', { class: 'habit' }, h('h3', {}, due.length ? `${due.length} ${due.length === 1 ? 'mistake' : 'mistakes'} to fix` : cards.length ? 'No mistakes to fix today' : 'No mistakes yet'),
          h('p', {}, due.length ? 'These come from your own games. Solve one and it comes back later, until it sticks.' : cards.length ? 'Your fixed mistakes come back in a few days to check that they stuck.' : 'Play a game, or bring in one you played elsewhere. The coach collects your biggest mistakes here.'),
          cards.length ? button(due.length ? `Practice ${Math.min(PRACTICE_SIZE, due.length)}` : 'Practice anyway', practice(due.length ? due : cards)) : button('Bring in a game', () => open(importScreen())),
          cards.length ? h('p', { class: 'quiet' }, `${cards.length} collected, ${learned} learned.`) : null),
        tag ? h('section', { class: 'habit' }, h('h3', {}, `Most common: ${HABITS[tag][0].toLowerCase()}`), h('p', {}, HABITS[tag][1])) : null,
      ],
    };
  }

  // ---------- the daily puzzles ----------
  function startDaily() {
    const { puzzles, own } = planDaily(store);
    let solved = 0;
    const count = (firstTry) => { if (firstTry) solved++; };
    const finish = () => { finishDaily(store); open(dailyDoneScreen(solved)); };
    const thenOwn = own.length ? () => open(trainScreen(own.map(toItem), { back: finish, leave: () => open(mistakesScreen()), backLabel: 'Finish', offset: puzzles.length, onGrade: count })) : finish;
    if (puzzles.length) open(puzzleScreen(puzzles, { total: DAILY_SIZE, onDone: thenOwn, onGrade: count })); else thenOwn();
  }
  function dailyDoneScreen(solved) {
    return { tab: 'fix', plain: true, view: () => ({ pos: new Position() }), panel: () => [
      h('h2', {}, 'Done for today'), h('p', {}, `You solved ${solved} of ${DAILY_SIZE} on the first try.${solved < DAILY_SIZE ? ' The ones you missed come back later, so you get another go at them.' : ''}`),
      h('div', { class: 'row' }, button('Play a game', () => TABS[0][2](), 'main'), button(`Do ${DAILY_SIZE} more`, startDaily))] };
  }
  function puzzleScreen(puzzles, { total, onDone, onGrade }) {
    let index = 0, pos, answer, stage, feedback, clean, last;
    const TITLES = { mate: 'Checkmate in one', free: 'One piece is free. Take it.' };
    const ASKS = { mate: 'Find the move that attacks the king and leaves it no way out.', free: 'Find the piece nothing protects. Check what can take back before you decide.' };
    const load = (i) => { index = i; pos = new Position(puzzles[i].fen); answer = pos.findUci(puzzles[i].answer); stage = 'try'; feedback = ''; clean = true; last = 0; };
    const settle = (firstTry) => { gradePuzzle(store, puzzles[index], firstTry); onGrade(firstTry); };
    const why = () => puzzleReason(new Position(puzzles[index].fen), answer, puzzles[index].kind);
    load(0);
    const me = {
      tab: 'fix', leave: () => open(mistakesScreen()), where: () => `${index + 1} of ${total}`,
      view: () => ({ pos, last, flip: new Position(puzzles[index].fen).turn === 1, canMove: stage === 'try', onMove: tryMove, arrows: stage === 'shown' ? [{ from: moveFrom(answer), to: moveTo(answer), kind: 'best' }] : [] }),
      panel: () => {
        const { kind, card } = puzzles[index], you = `You play ${sideName(new Position(puzzles[index].fen).turn)}.`;
        if (stage === 'try') return [h('h2', {}, TITLES[kind]), feedback ? h('p', { class: 'hint' }, feedback) : h('p', {}, `${you} ${card ? 'You missed this one before.' : ASKS[kind]}`), actions(tool('look', 'Show me', show))];
        return [h('h2', {}, stage === 'right' ? clean ? 'Yes!' : 'Got it' : 'Here it is'), h('p', {}, why()), clean ? null : h('p', { class: 'quiet' }, 'This one comes back tomorrow.'),
          actions(button(index + 1 < total ? 'Next' : 'Finish', () => { if (index + 1 < puzzles.length) { load(index + 1); draw(me); } else onDone(); }, 'main'))];
      },
    };
    function tryMove(m) {
      if (m === answer) { settle(clean); stage = 'right'; last = m; pos.make(m); sound.play('right'); say('Yes!'); }
      else { clean = false; feedback = `${capital(describeMove(pos, m))}: ${puzzleFeedback(pos, m, puzzles[index].kind)} Try again.`; sound.play('wrong'); say(feedback); }
      draw(me); if (feedback && stage === 'try') toTop();
    }
    function show() { clean = false; settle(false); stage = 'shown'; draw(me); }
    return me;
  }

  // ---------- bring in a game ----------
  function importScreen() {
    let error = '', side = 0;
    const text = h('textarea', { id: 'pgn', rows: 7, spellcheck: 'false', placeholder: '1. e4 e5 2. Nf3 Nc6 ...' });
    return {
      tab: 'progress', plain: true, view: () => ({ pos: new Position(), flip: side === 1 }),
      panel: () => [h('h2', {}, 'Bring in a game'), h('label', { for: 'pgn' }, 'Paste the moves (PGN) from chess.com, Lichess or anywhere else.'), text,
        choice('Which side were you?', [[0, 'White'], [1, 'Black']], side, (v) => { side = v; draw(); }),
        error ? h('p', { class: 'notice', role: 'alert' }, error) : null,
        h('div', { class: 'row' }, button('Review this game', () => {
          try {
            const { startFen, moves, tags } = parsePgn(text.value);
            const title = tags.White && tags.Black ? `${tags.White} against ${tags.Black}`.slice(0, 80) : 'Imported game';
            const result = { '1-0': 1 - side, '0-1': side, '1/2-1/2': 0.5 }[tags.Result] ?? null;
            const game = freshGame({ kind: 'import', startFen, moves, side, title, result });
            store.data.games.unshift(game); store.save();
            open(summaryScreen(game));
          } catch (e) { error = e.message; draw(); }
        }, 'main'), button('Cancel', () => open(progressScreen())))],
    };
  }

  // ---------- progress ----------
  function progressScreen() {
    let message = '';
    const { player, games } = store.data;
    const file = h('input', { type: 'file', id: 'restore', accept: '.json,application/json', class: 'sr', onchange: async () => {
      try {
        const [picked] = file.files;
        if (!picked) return;
        if (picked.size > 6e6) throw new Error('That file is too big to be a backup.');
        store.restore(await picked.text());
        showSound();
        open(Object.assign(progressScreen(), {})); say('Backup restored');
      } catch (e) { message = e instanceof SyntaxError ? 'That file is not a Better Chess backup.' : e.message; draw(); }
    } });
    const download = () => {
      const link = h('a', { href: URL.createObjectURL(new Blob([store.backup()], { type: 'application/json' })), download: `better-chess-backup-${new Date().toLocaleDateString('sv')}.json` });
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    };
    return {
      tab: 'progress', plain: true, view: () => (games[0] ? { pos: replay(games[0].startFen, games[0].moves), flip: games[0].side === 1 } : { pos: new Position() }),
      panel: () => [
        h('h2', {}, 'Your progress'),
        player?.history.length > 1 ? levelChart(player.history) : h('p', {}, 'Your level line starts after two finished games.'),
        h('div', { class: 'row' }, button('Bring in a game', () => open(importScreen())), button('Take the placement test', () => open(placementScreen()))),
        games.length ? h('ul', { class: 'games' }, games.map((g) => h('li', {}, h('button', { type: 'button', onclick: () => open(summaryScreen(g)) },
          h('strong', {}, g.kind === 'import' ? g.title || 'Imported game' : { 1: 'Won', 0: 'Lost', 0.5: 'Draw' }[g.result] ?? 'Game'),
          h('span', {}, `${new Date(g.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${Math.ceil(g.moves.length / 2)} moves${g.feel ? `, ${FEELS[g.feel].name.toLowerCase()}` : ''}`))))) : null,
        h('section', { class: 'habit' }, h('h3', {}, 'Keep it safe'), h('p', {}, 'Everything is saved on this device only. Clearing your browser data erases it, so save a backup file now and then.'),
          h('div', { class: 'row' }, button('Save a backup', download), button('Restore a backup', () => (message = 'Restoring replaces what is on this device. Choose the file to go ahead.', draw()))),
          message ? h('p', { class: 'notice' }, message, ' ', h('label', { for: 'restore', class: 'btn small' }, 'Choose file')) : null, file),
        h('p', { class: 'offline' }, offline.text()),
        offline.version ? h('p', { class: 'offline' }, `Version ${offline.version.slice(0, 6)}`) : null,
      ],
    };
  }

  function levelChart(history) {
    const recent = history.slice(-40), low = Math.min(...recent) - 20, high = Math.max(...recent) + 20;
    const points = recent.map((r, i) => `${((i / (recent.length - 1)) * 600).toFixed(1)},${(100 - ((r - low) / (high - low)) * 100).toFixed(1)}`).join(' ');
    return h('div', { class: 'chart level' }, h('span', {}, `Your level: ${recent.at(-1)}`), s('svg', { viewBox: '0 0 600 100', preserveAspectRatio: 'none', role: 'img', 'aria-label': `Level over your last ${recent.length} games, from ${recent[0]} to ${recent.at(-1)}` }, s('polyline', { points })),
      h('p', { class: 'quiet' }, "This is the app's own scale. It is not a chess.com rating."));
  }

  offline.isIdle = () => screen?.idle?.() === true;
  offline.onChange(() => { if (['play', 'progress'].includes(screen?.tab)) draw(); });
  open(store.data.current ? playScreen(store.data.current) : setupScreen());
}
