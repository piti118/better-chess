import { h, s, button, tool, icon, speedButton } from './dom.js';
import { Board } from './board.js';
import { PASS, playOn } from './line.js';
import { Forward } from './forward.js';
import { SPEEDS, nextSpeed, readSpeedFrom } from './pace.js';
import { Sound } from './sound.js';
import { whyRefused, whyStuck, checkReason, checkArrows } from './rules.js';
import { gameGraph, chancesOf, sign, KINDS } from './graph.js';
import { CapturedRow, standingParts } from './captured.js';
import { shakeHead, twinkle, countUp, BACK_MS } from './touches.js';
import { Taken } from './taken.js';
import { reducedMotion } from './drama.js';
import { Rival, RIVAL_FORMS, drawRival } from './rival.js';
import { feelingsOf, isQueenLost, isImportantCapture } from './feelings.js';
import { rivalWords, isUpset } from './banter.js';
import { LOOKS, hasCharacters, wearLook, playScene, playAccent, playCutIn, lookSounds } from './looks.js';
import { Cast, drawFace, moodOf } from './cast.js';
import { tile, tiles } from './tiles.js';
import { sidePicture, coachPicture } from './choice-pictures.js';
import { levelChart, levelNote, resultTag, shortDate } from './level-chart.js';
import { drawYou, isPon, pickFriend } from './friends.js';
import { Brain } from './brain.js';
import { Workload, LOOK_COST, CARE_COST } from './workload.js';
import { Position, START_FEN, QUEEN, parsePgn, moveToUci, moveFrom, moveTo, movePromo, isCastle, isEnPassant, lastCapture, pieceColor, squareName, parseSquare } from './chess.js';
import { replay } from './engine.js';
import { judgeWithCare, judgePractice, judgeChance, judgeStanding, judgeCount, judgeSwing, judgePawnSlip, isBad, isDrop, isSpecial } from './judge.js';
import { isRealMistake, sortOldCards } from './mistakes.js';
import { Awake } from './awake.js';
import { judgeGame, reviewMoves, settleMove, pickHighlights, chanceAfter, sansOf } from './review.js';
import { writeGameLog } from './gamelog.js';
import { coachBox, coachLine, playProof, lettered } from './coachbox.js';
import { hintsFor, describeMove, trimLine, dangerCheck, explainEnd, mateNews, stalemateWarning, lossWords, listWords, capital, HABITS, VERDICTS } from './coach.js';
import { realDangers } from './danger.js';
import { whyUnsafe } from './unsafe.js';
import { standing, drawNear } from './standing.js';
import { findOpening } from './openings.js';
import { FEELS, STARTS, feelsFor, START_SPREAD, newPlayer, updatePlayer, updateHelped, moveHelped, matchedPlayer, opponentRating, skillForRating } from './player.js';
import { Placement, PLACEMENT_LENGTH } from './placement.js';
import { Store, readBackup, freshGame } from './store.js';
import { playerScreens, facePicture } from './player-screens.js';
import { installScreens } from './install-screens.js';
import { newsScreens } from './news-screen.js';
import { GENTLE } from './opponent.js';
import { lessonScreens } from './lesson-screen.js';
import { firstTip } from './first-tips.js';
import { ENDINGS, countWon, freshEnding, gradeEnding, ownEnding } from './endings.js';
import { isPawnEnding } from './pawn-table.js';
import { hasBox, hasMethod, roomOf, stepOf } from './ending-method.js';
import { endingScreens } from './endings-screen.js';
import { DAILY_SIZE, isDailyDone, puzzleLevel } from './daily.js';
import { puzzleScreens } from './puzzle-screen.js';

const BIG_SWING = 15;
const BIG_MISTAKES = 3, BOT_PAUSE_MS = 450, PRACTICE_SIZE = 5;
const LEAD_MOVES = 5; // how many moves before a mistake are played back as a reminder
const REACT_MS = 2400, GLANCE_MS = 1100; // how long the faces react to a move, and look at it
const GENTLE_QUIET = 8; // half-moves between two stops by the coach in a gentle game
const UPSET_PAUSE_MS = 1300, FACE_HEIGHT = 58; // time to read what an upset rival says; less room than this and the faces stay away, like in comic.css
const JUST_ARRIVED_MS = 500; // a tap this soon after the moves stopped was still aimed at "Skip ahead"
const ALONE_EVERY = 3; // after this many games with the coach holding their hand, suggest one that counts
const QUIET_TRIES = 3; // moves that aren't allowed in one position before a quiet screen says why
const SAVE_MS = 1500; // how often a review that is going on is saved
const FIRST_GAMES = 5; // how many games Progress lists before "Show all"
const LEVEL_UP = 'Your level went up.', SETTLED_AFTER = 3; // a new best means something after this many games that count
const EASY_CHECKS = 3; // danger checks that show the answer straight away, before the player has to look first

export function startApp({ root, workerSource, sounds, news, offline, installer }) {
  let storage;
  try { storage = window.localStorage; } catch { storage = { getItem: () => null, removeItem: () => {}, setItem: () => { throw new Error('no storage'); } }; }
  const store = new Store(storage), brain = new Brain(workerSource), board = new Board(), sound = new Sound(() => store.data.sound, lookSounds), cast = new Cast(), rival = new Rival();
  readSpeedFrom(() => store.data.speed);
  const captured = new CapturedRow(() => showCapture()), taken = new Taken(board, captured);
  wearLook(store.data.look);
  sound.load(sounds);
  for (const type of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(type, () => sound.unlock(), true); // browsers differ in which of these count
  const awake = new Awake({ wakeLock: navigator.wakeLock, isVisible: () => !document.hidden, isNeeded: () => screen && (screen.isBusy?.() ?? !screen.plain) });
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => awake.touch(), true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) sound.sleep(); else { sound.wake(); brain.wake(); }
    awake.update();
  });
  board.onShown = (pos, m) => {
    const isPromotion = movePromo(m) > 0;
    sound.play(pos.inCheck() ? 'check' : isPromotion ? 'promotion' : pos.undoCaptured[pos.ply - 1] ? 'capture' : 'move');
    if (isPromotion) playAccent(board, 'promotion', moveTo(m));
    else if ((pos.undoCaptured[pos.ply - 1] & 7) === QUEEN) playAccent(board, 'queen', moveTo(m));
    if (pos.inCheck()) playAccent(board, pos.outcome() ? 'slam' : 'check', pos.kings[pos.turn]);
  };
  // Every capture is shown leaving the board, wherever a move is played: by the player, the computer or the coach.
  board.onTaken = (pos, wasDropped) => {
    const capture = lastCapture(pos);
    if (capture) taken.fly(capture, { isLoss: pieceColor(capture.piece) === screen.side, wasDropped, room: screen.room?.() }); else taken.stop();
  };
  // Plays the capture on the board once more. Nothing changes: it is only the picture of it.
  function showCapture() {
    const { pos } = board.view, capture = lastCapture(pos);
    if (!capture || scene || reducedMotion()) return;
    if (board.view.isLive && isEnPassant(capture.m)) return startScene('passing', pos, capture.m, false); // the square alone would not explain it
    board.slide(capture.m); sound.play('capture'); board.onTaken(pos, false);
  }
  board.onBrilliant = (square) => playAccent(board, 'brilliant', square);
  // The words wait until the scene is over; `mate` is null when the board has moved on.
  let scene = null;
  board.onMate = (m, mate, wasDropped) => {
    scene?.stop();
    if (!mate) return;
    if (!m || reducedMotion()) return sound.play(mate.won ? 'win' : 'lose');
    root.classList.add('staging');
    scene = playScene('mate', { board, sound, m, mate, wasDropped, onEnd: () => { scene = null; root.classList.remove('staging'); fitWords(); } });
  };
  // Castling, a lost queen, a promotion and en passant get a scene too, but only in a game that is being played: going over one keeps its pace.
  // Giving the queen up on purpose, for something better, is no disaster.
  // The game waits until it is over, and the words beside the board stay as they are.
  let sceneOver = Promise.resolve();
  // Has the side that just moved promoted before in this game?
  const hasPromoted = (pos) => { for (let i = pos.ply - 3; i >= 0; i -= 2) if (movePromo(pos.undoMove[i])) return true; return false; };
  board.onScene = (pos, m, wasDropped) => {
    const { isLive, isSacrifice } = board.view, isMine = pos.turn !== screen.side;
    const { battles } = store.data, isGift = !isMine && isSacrifice, capture = lastCapture(pos);
    const hasBattleNow = () => capture && battles !== 'off' && !pos.outcome() && (battles === 'all' || !isGift && isImportantCapture(pos));
    // One scene for one move. Whoever switched the battles off doesn't want the queen's either; the others are about a rule, not about taking.
    const kind = isCastle(m) ? 'castle' : battles !== 'off' && isQueenLost(pos) && !isGift ? 'queen' : movePromo(m) && !pos.outcome() ? 'promotion' : isEnPassant(m) && !pos.outcome() ? 'passing' : hasBattleNow() ? 'battle' : null;
    if (!kind || !isLive || reducedMotion()) return false;
    startScene(kind, pos, m, wasDropped);
    return true;
  };
  function startScene(kind, pos, m, wasDropped) {
    let isWaiting = ['queen', 'passing', 'battle'].includes(kind); // the scene brings the piece to the pile, or sends it there halfway or at its end
    scene?.stop();
    if (kind === 'promotion') board.onTaken(pos, wasDropped);
    if (isWaiting) { taken.stop(); captured.wait(true); }
    sceneOver = new Promise((resolve) => {
      scene = playScene(kind, { board, sound, m, wasDropped, isMine: pos.turn !== screen.side, onCaught: () => { isWaiting = false; board.onTaken(pos, true); }, isAgain: hasPromoted(pos), form: screen.form ?? 'challenging', onEnd: () => {
        scene = null; resolve();
        if (kind === 'battle') board.onTaken(pos, true); // back on the board, the piece leaves its square like any other
        else if (isWaiting) { captured.wait(false); captured.land(); }
        if (pos.inCheck()) { sound.play('check'); playAccent(board, 'check', pos.kings[pos.turn]); }
      } });
    });
  }
  navigator.storage?.persist?.().catch(() => {});

  // ---------- shell ----------
  const speaker = s('path', { d: 'M4 9v6h4l5 4V5L8 9z' }), waves = s('path', { class: 'waves', d: 'M16 9q2 3 0 6M18.500 6.500q4 5.500 0 11' }), slash = s('path', { class: 'slash', d: 'M16 9l6 6M22 9l-6 6' });
  const soundButton = h('button', { type: 'button', class: 'sound', 'aria-label': 'Sound', onclick: () => { store.data.sound = !store.data.sound; store.save(); showSound(); sound.unlock(); sound.play('move'); } }, s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, speaker, waves, slash));
  // A screen that was opened from another one names it here, so nobody has to guess what the cross gives up.
  function showLeave({ leaveTo = '' }) {
    if (leaveButton.dataset.to === leaveTo) return;
    leaveButton.dataset.to = leaveTo;
    leaveButton.setAttribute('aria-label', leaveTo ? `Back to ${leaveTo.toLowerCase()}` : 'Leave');
    leaveButton.replaceChildren(icon(leaveTo ? 'back' : 'close'), leaveTo);
  }
  const showSound = () => soundButton.setAttribute('aria-pressed', String(store.data.sound));
  showSound();
  // Who is playing, on every screen that has tabs. A tap changes it.
  const playerButton = h('button', { type: 'button', class: 'player', onclick: () => open(people.who()) });
  function showPlayer() {
    const { name, face } = store.me, key = `${face} ${name}`;
    if (playerButton.dataset.key === key) return;
    playerButton.dataset.key = key;
    playerButton.setAttribute('aria-label', name ? `${name} is playing. Change player` : 'Players');
    playerButton.replaceChildren(facePicture(face), h('span', {}, name || 'Players'));
  }
  const panel = h('div', { class: 'panel' }), nav = h('nav', { 'aria-label': 'Main' });
  const live = h('p', { class: 'sr', 'aria-live': 'polite' });
  const leaveButton = h('button', { type: 'button', class: 'leave', onclick: () => screen.leave() }), where = h('p', { class: 'where' });
  // Everything that is not needed for the next move lives in this sheet, one tap away.
  const sheetTop = h('div', { class: 'banner' }), closing = h('div', { class: 'done row' });
  const more = h('div', { class: 'extras' }), sheet = h('dialog', { class: 'sheet', 'aria-label': 'More', onclose: () => more.replaceChildren(), onclick: (e) => { if (e.target === sheet) sheet.close(); } }, sheetTop, more, closing);
  const readMore = h('button', { type: 'button', class: 'read-more', 'aria-label': 'Read the rest', onclick: () => panel.scrollBy({ top: panel.clientHeight * 0.6, behavior: reducedMotion() ? 'auto' : 'smooth' }) }, icon('down'));
  // Text that runs on behind the buttons fades out, with an arrow to get to the rest.
  const showReadMore = () => panel.classList.toggle('has-more', panel.scrollHeight - panel.clientHeight - panel.scrollTop > 6);
  // Beside a board, words should fit without scrolling. Each step gives something up until they do: narrower buttons, a line
  // that shows one step at a time, the long reason behind "Why?", no graph, no name of the move. style.css has the details.
  function fitWords() {
    const isFitting = () => panel.scrollHeight - panel.clientHeight <= 2 && [...panel.querySelectorAll('.looks')].every((el) => el.scrollWidth <= el.clientWidth + 1);
    delete panel.dataset.room;
    if (screen?.leave) for (const step of ['snug', 'steps', 'brief', 'bare', 'least']) { if (isFitting()) break; panel.dataset.room = `${panel.dataset.room ?? ''} ${step}`; }
    showReadMore();
  }
  panel.addEventListener('scroll', showReadMore, { passive: true }); new ResizeObserver(fitWords).observe(panel); panel.addEventListener('refit', () => { toTop(); fitWords(); });
  // With room for both, the rival stands beside the coach instead of in the header.
  const showDuet = () => root.classList.toggle('duet', Boolean(cast.other) && cast.el.isConnected && cast.el.clientHeight > FACE_HEIGHT);
  new ResizeObserver(showDuet).observe(cast.el);
  root.replaceChildren(h('header', {}, leaveButton, rival.el, h('h1', {}, 'Pon Chess'), where, captured.el, captured.note, nav, playerButton, soundButton), h('main', {}, h('div', { class: 'stage' }, board.el), panel), sheet, live);
  let screen = null;

  const TABS = [['play', 'Play', () => open(setupScreen())], ['fix', 'Practice', () => open(mistakesScreen())], ['progress', 'Progress', () => open(progressScreen())]];

  // A screen is { tab, view(): board settings, panel(): elements, close?(), plain?, isBusy?(), idle?(), leave?(), where?(), more?() }.
  // Only the open one may draw. A screen with `leave` is for playing: no tabs, just a way out, the board and what matters now.
  // `leaveTo` names the screen that `leave` goes back to. Without it the way out is a cross.
  // With `side`, the pieces that were taken are shown from that player's side.
  // `where` is the short text beside the way out, and `more` fills the sheet behind the More button.
  // `idle` says that reopening the app now would lose nothing.
  // `onRefused` replaces the usual reason for a move that is not allowed.
  // `isAsking` hides everything that leads past the question.
  // `plain` screens don't need the board, so phones leave it out. A phone stays on at a board, and while a screen `isBusy`.
  function open(next) {
    screen?.close?.(); sheet.close(); scene?.stop(); taken.stop();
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

  // A move that is not allowed gets its reason in place of the usual text, until the next tap. On a screen that
  // `isQuiet` the board shows it alone, and the words come when the player keeps trying.
  let refusal = null, refused = { key: '', tries: 0 };
  board.onRefused = (from, to, isTap) => {
    if (screen.onRefused) return screen.onRefused(from, to, isTap);
    const { pos } = board.view, rule = whyRefused(pos, from, to) ?? (isTap ? whyStuck(pos, to) : null);
    if (!rule) return;
    const key = pos.fen(), tries = refused.key === key ? refused.tries + 1 : 1;
    refused = { key, tries }; refusal = { rule, key, hasWords: !screen.isQuiet || tries >= QUIET_TRIES };
    say(rule.text); draw(); toTop();
    shakeHead(board.squares.get(from < 0 ? to : from).firstElementChild, isTap ? 0 : BACK_MS);
  };
  addEventListener('pointerdown', (e) => {
    if (!refusal || readMore.contains(e.target)) return;
    refusal = null;
    if (board.el.contains(e.target)) draw(); // elsewhere, redrawing now could take the button away from under the finger
  }, true);
  const attack = ([from, to]) => ({ from, to, kind: 'check' });

  function draw(from = screen) {
    if (from !== screen) return;
    nav.replaceChildren(...TABS.map(([id, label, go]) => h('button', { type: 'button', 'aria-current': screen.tab === id ? 'page' : null, onclick: go }, label, id === 'progress' ? whatsNew.sign() : null)));
    root.classList.toggle('plain', Boolean(screen.plain)); root.classList.toggle('focus', Boolean(screen.leave)); root.classList.toggle('asking', Boolean(screen.isAsking));
    showPlayer();
    showLeave(screen); where.replaceChildren(...[screen.where?.() ?? ''].flat());
    let view = screen.view();
    const isChecked = view.canMove && view.pos.inCheck(), rule = refusedRule(view);
    if (rule) view = { ...view, marks: rule.squares.map(squareName), arrows: rule.arrows.map(attack) };
    else if (isChecked) view = { ...view, arrows: [...checkArrows(view.pos).map(attack), ...(view.arrows ?? [])] };
    board.set(view);
    captured.show(screen.side === undefined ? null : view.history ? [view.history, view.pos] : [view.pos], screen.side, { sight: screen.sight, faces: smallFaces(screen.form), isLive: view.isLive });
    drawWords();
    if (sheet.open && isMoreOpen) fillSheet(screen.more());
    awake.update();
  }
  const refusedRule = (view) => (view.canMove && refusal?.key === view.pos.fen() ? refusal.rule : null);
  // The words and the faces, without touching the board.
  function drawWords() {
    const rule = refusal?.hasWords ? refusedRule(screen.view()) : null;
    const notices = [];
    if (!store.saves) notices.push(h('p', { class: 'notice' }, "This device won't let the app save. Your progress will be lost when you close it."));
    if (offline.update) notices.push(h('p', { class: 'notice' }, 'A new version is ready. ', button('Update now', offline.update, 'small')));
    const elements = screen.panel();
    // The reason stands in for the text; the buttons stay.
    fill(panel, arrange([screen.leave ? [] : notices, rule ? [h('p', { class: 'refused' }, rule.text), elements.flat(3).filter((el) => el?.classList?.contains('actions'))] : elements], rule)); // a notice never interrupts a game
    if (screen.leave) panel.querySelector('.foot, .actions')?.append(readMore);
    fitWords(); showDuet();
  }
  // A screen with an opponent has feelings(): how the player's friend and the rival look, and the teacher if he has a mood
  // of his own. Other screens have one mood(), for the teacher, or for the player's friend where `isYours`.
  function showFaces(isRefused = false) {
    const { you, rival: other, teacher = you } = screen.feelings?.() ?? { you: { mood: screen.mood?.() ?? 'calm' } };
    const speaker = isRefused ? (screen.isQuiet ? 'you' : 'teacher') : screen.rivalSays?.() ? 'rival' : screen.isYours || screen.isTeaching?.() === false ? 'you' : 'teacher', { mood, power } = speaker === 'teacher' ? teacher : you;
    const isPointing = speaker === 'teacher' && Boolean(screen.leave), beside = other && screen.form ? drawRival(screen.form, other.mood) : '';
    rival.show(other && screen.form, other?.mood, other?.power);
    pickFriend(store.me.face);
    // There is only one Pon. Whoever plays as him is taught by himself.
    if (isPon() && speaker === 'teacher') return cast.show({ teacher: '', you: drawYou(mood, { isTeaching: isPointing }), other: beside, speaker: 'you', mood, power });
    const figure = other ? { win: 'champion', lose: 'beaten' }[you.mood] : null; // the end of a game against someone
    return cast.show({ teacher: drawFace(teacher.mood, { isTeaching: isPointing }), you: drawYou(figure ?? you.mood), other: beside, speaker, mood, power });
  }
  // Both glance at the square of the last move, and look back a moment later.
  function glanceAt(square) {
    const box = board.el.getBoundingClientRect(), [x, y] = board.center(square);
    for (const { el } of [cast, rival]) {
      const face = el.querySelector('svg')?.getBoundingClientRect();
      if (!face?.width) continue;
      const dx = box.left + (box.width * x) / 800 - face.left - face.width / 2, dy = box.top + (box.height * y) / 800 - face.top - face.height / 2, far = Math.hypot(dx, dy) || 1;
      el.style.setProperty('--glance-x', `${(dx / far) * 7}px`); el.style.setProperty('--glance-y', `${(dy / far) * 7}px`);
      setTimeout(() => { el.style.removeProperty('--glance-x'); el.style.removeProperty('--glance-y'); }, GLANCE_MS);
    }
  }
  // Puts loose text together so a look can draw a balloon around it, and gives the coach's face its place:
  // above the buttons while playing, beside the title everywhere else.
  function arrange(content, rule = null) {
    const face = showFaces(Boolean(rule)), elements = content.flat(3).filter(Boolean);
    if (!screen.leave) {
      const at = elements.findIndex((el) => el.tagName === 'H2');
      if (at < 0) return elements;
      return [...elements.slice(0, at), h('div', { class: 'banner' }, elements[at], face), ...inBalloons(elements.slice(at + 1), true)];
    }
    const result = inBalloons(elements);
    const end = result.findIndex((el) => el.matches('.actions, .foot'));
    return result.toSpliced(end < 0 ? result.length : end, 0, face);
  }
  // On a menu a small note stays on the page, unless it goes with something that is said.
  function inBalloons(elements, isMenu = false) {
    const isNote = (el) => el.matches('.quiet, .offline'), isText = (el) => (['H2', 'P'].includes(el.tagName) || el.matches('.hint')) && !(isMenu && el.matches('.notice, .offline')), result = [];
    for (const el of elements) {
      if (!isText(el)) result.push(el);
      else if (result.at(-1)?.className === 'says') result.at(-1).append(el);
      else result.push(h('div', { class: 'says' }, el));
    }
    return isMenu ? result.flatMap((el) => (el.className === 'says' && [...el.children].every(isNote) ? [...el.children] : [el])) : result;
  }
  const endMood = (pos, side) => (!pos.inCheck() ? 'think' : pos.turn === side ? 'lose' : 'win');
  // Redrawing replaces buttons, so hand keyboard focus to the same button in its new form.
  function fill(parent, elements) {
    const focusText = parent.contains(document.activeElement) ? document.activeElement.textContent : null;
    replaceChanged(parent, elements.flat(3).filter(Boolean));
    if (focusText) [...parent.querySelectorAll('button')].find((b) => b.textContent === focusText)?.focus({ preventScroll: true });
  }
  let isMoreOpen = false; // the sheet shows More, which follows the game, or a question, which stays put until it is answered
  let guestMood; // how the rival looks on the sheet
  function openSheet(label, elements, mood = 'side') {
    guestMood = mood;
    isMoreOpen = label === 'More'; sheet.setAttribute('aria-label', label);
    closing.hidden = !isMoreOpen; // a question has its own way back
    fillSheet(elements);
    coverHead();
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
  }
  // On a phone the strip above the board stays empty in the color of the page, like the bar with the clock over it.
  const coverHead = () => sheet.style.setProperty('--head', `${Math.max(0, leaveButton.parentElement.getBoundingClientRect().bottom)}px`);
  addEventListener('resize', () => { if (sheet.open) coverHead(); });
  // The title and whoever is there get a panel of their own, as on a menu: the rival during a game, Pon in a review, the player anywhere else.
  function fillSheet(elements) {
    const all = elements.flat(3).filter(Boolean), title = all.find((el) => el.tagName === 'H2'), guest = h('span', { class: 'guest', 'aria-hidden': 'true' });
    guest.innerHTML = screen.form ? drawRival(screen.form, guestMood) : screen.leave ? drawFace('calm', { isTeaching: true }) : (pickFriend(store.me.face), drawYou('calm'));
    sheetTop.classList.toggle('theirs', Boolean(screen.form));
    fill(sheetTop, [title, guest]);
    fill(more, inBalloons(all.filter((el) => el !== title)));
    if (isMoreOpen) fill(closing, screen.moreEnd?.() ?? [button('Close', () => sheet.close(), 'main')]);
  }
  // Every way to give up asks here. `game` needs resign(), playAgain() and hasReview.
  function askResign({ resign, playAgain, hasReview }) {
    openSheet('Resign?', [
      h('h2', {}, 'Resign?'),
      h('p', {}, hasReview ? 'This counts as a loss.' : 'This game just started, so it will not be kept.'),
      button('Keep playing', () => sheet.close(), 'main wide'),
      button('Resign and play again', playAgain, 'wide'),
      hasReview ? button('Resign and go over it', resign, 'wide') : button('Resign', resign, 'wide'),
    ], 'greedy');
    ignoreDoubleTap();
  }
  // The second half of a double tap must not answer the question it opened. It closes the sheet instead.
  function ignoreDoubleTap() { more.inert = true; setTimeout(() => { more.inert = false; }, 350); }
  function ask(title, elements) { openSheet(title, [h('h2', {}, title), ...elements]); ignoreDoubleTap(); }
  const moreButton = () => tool('more', 'More', () => openSheet('More', screen.more()));
  // Puts the game on the clipboard as text. If the browser refuses, the text is shown to copy by hand.
  function copyLogButton(write) {
    const el = button('Copy game log', async () => {
      const text = write();
      try { await navigator.clipboard.writeText(text); el.textContent = 'Copied. Now paste it in a chat'; say(el.textContent); } catch {
        const box = h('textarea', { rows: 8, readonly: true, 'aria-label': 'Game log' });
        box.value = text;
        openSheet('Game log', [h('h2', {}, 'Game log'), h('p', {}, 'Select all of this text and copy it.'), box, button('Done', () => sheet.close(), 'main wide')]);
        box.focus(); box.select();
      }
    });
    return el;
  }
  const logOf = (game, extra) => writeGameLog({ game, version: offline.version, coach: game.isGuided ? 'full' : store.data.coach, ...extra });
  const finishedLog = (game, viewing) => logOf(game, { ...reviewsOf(game), highlights: highlightsOf(game), viewing });
  // It stays the same element while the page is drawn again, so it can glide.
  function progressBar(label) {
    const fill = h('i', {}), el = h('div', { class: 'progress', role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0 }, fill);
    return { el, show: (share) => { const percent = Math.round(share * 100); fill.style.width = `${percent}%`; el.setAttribute('aria-valuenow', percent); } };
  }
  // The buttons for the next step. They stay in view when the text above them is long.
  const actions = (...buttons) => h('div', { class: 'row actions' }, buttons);
  // New text always comes first, so showing it means going back to the top.
  const toTop = () => { panel.scrollTop = 0; };
  const say = (text) => { live.textContent = text; };
  const isOpen = (candidate) => screen === candidate;

  // ---------- analysis, kept so nothing is worked out twice ----------
  const known = new Map();
  function askEngine(key, request, urgent, isSpare) {
    const kept = known.get(key);
    if (kept) { if (!isSpare) brain.hurry(kept.request, urgent); return kept.answer; }
    if (known.size > 1500) known.clear();
    const entry = { request, isDone: false, answer: brain.run(request, urgent, isSpare) };
    known.set(key, entry);
    entry.answer.then(() => { entry.isDone = true; }, () => known.delete(key));
    return entry.answer;
  }
  const lookKey = (startFen, moves, isLong) => `${isLong ? 'long' : ''}${startFen}|${moves.join(' ')}`;
  const analyze = (startFen, moves, urgent = false, isLong = false, isSpare = false) => askEngine(lookKey(startFen, moves, isLong), { kind: 'analyze', startFen, moves, isLong }, urgent, isSpare);
  // Judges a move away from the page, because that takes long enough to freeze it.
  const judgeAway = async (request, isSpare = false) => {
    const { startFen, moves, before, after, inBook } = request, judgement = await askEngine(`judge ${inBook} ${before.score} ${after.score} ${lookKey(startFen, moves)}`, { kind: 'judge', ...request }, false, isSpare);
    return { ...judgement, base: replay(startFen, moves.slice(0, -1)) };
  };
  // Reviews the last move of a game that goes on, in time nobody else needs, so little is left to wait for at the end.
  function reviewAhead({ startFen, moves }) {
    const game = { startFen, moves: [...moves] };
    settleMove(game, moves.length - 1, { look: (ply, isLong) => analyze(startFen, game.moves.slice(0, ply), false, isLong, isLong), judge: (request) => judgeAway(request, true) }).catch((error) => console.error(error));
  }
  // What the coach thinks of the last of `moves`. Every screen asks here.
  const judge = (startFen, moves, options) => judgeWithCare(replay(startFen, moves.slice(0, -1)), moves, (list, isLong) => analyze(startFen, list, true, isLong), options);

  const reviewsByGame = new WeakMap();
  // Reviews the player's own moves. Needs game.scores.
  function reviewsOf(game) {
    if (reviewsByGame.has(game)) return reviewsByGame.get(game);
    const result = judgeGame(game);
    reviewsByGame.set(game, result);
    return result;
  }

  // The biggest mistakes that come with a reason a beginner can use, in the order they were played. Small slips are only in the review.
  function momentsOf(game) {
    const bad = [];
    reviewsOf(game).reviews.forEach((review, ply) => {
      if (isRealMistake(review)) bad.push({ ply, review });
    });
    return bad.sort((a, b) => b.review.loss - a.review.loss).slice(0, BIG_MISTAKES).sort((a, b) => a.ply - b.ply)
      .map(({ ply, review }) => ({ startFen: game.startFen, moves: game.moves.slice(0, ply), played: game.moves[ply], tag: review.why.tag, number: Math.floor(ply / 2) + 1 }));
  }

  const highlightsOf = (game) => pickHighlights(game, reviewsOf(game).reviews);
  const chancesFor = (game) => chancesOf(game.scores, new Position(game.startFen).turn, game.side);
  // The moves that swung the game, with what they were about. A swing without a reason on the board gets no words.
  function swingsOf(game) {
    const { reviews } = reviewsOf(game), chances = chancesFor(game), pos = new Position(game.startFen), end = replay(game.startFen, game.moves), swings = [];
    game.moves.forEach((uci, ply) => {
      const m = pos.findUci(uci), isLast = ply === game.moves.length - 1;
      if (isLast || ply > 0 && Math.abs(chances[ply] - chances[ply - 1]) >= BIG_SWING) {
        const after = pos.clone(); after.make(m);
        const judgement = reviews[ply] ?? (after.outcome() ? null : judgeChance(after, game.scores[ply + 1]));
        const label = judgeSwing(pos, [...end.undoMove.slice(pos.ply, Math.min(pos.ply + 5, end.ply))], game.side, judgement);
        if (label) swings.push({ ply, label });
      }
      pos.make(m);
    });
    return swings;
  }
  const moveNumber = (game, ply) => { const first = new Position(game.startFen); return first.full + Math.floor((ply + first.turn) / 2); };

  // ---------- small shared pieces ----------
  const endBox = (pos, side) => { const { title, text } = explainEnd(pos, side); return h('div', { class: 'why' }, h('h2', {}, lettered(title)), h('p', {}, text)); };
  // Who is who, small: beside the taken pieces and beside the timeline.
  const smallFaces = (form) => (hasCharacters() ? { you: (pickFriend(store.me.face), drawYou('calm')), them: drawRival(RIVAL_FORMS.includes(form) ? form : 'challenging', 'calm') } : {});
  function rivalPicture(form) {
    const el = h('span', { class: 'form', 'aria-hidden': 'true' });
    el.innerHTML = drawRival(form, form === store.data.feel ? 'smug' : 'calm');
    return el;
  }
  // `kind` gives a row its color. What the chosen one means is written once, below the row, where it has its room before anyone taps.
  const choice = (label, options, value, pick, { picture, kind = '', more = '' } = {}) => {
    const notes = options.some(([, , note]) => note), chosen = options.find(([key]) => key === value);
    return h('fieldset', { class: `choice ${kind}`, style: `--columns:${options.length > 4 ? 3 : options.length}` }, h('legend', {}, label), options.map(([key, name, note, color]) =>
      h('button', { type: 'button', class: `pick-${key}`, 'aria-pressed': String(key === value), 'aria-description': note, style: color && `--tint:${color}`, onclick: () => pick(key) }, picture?.(key), h('strong', {}, name))),
    notes ? h('p', { class: 'fact' }, [chosen?.[2] && `${chosen[2]}.`, more].filter(Boolean).join(' ')) : null);
  };
  const coachChoice = (pick, more) => choice('Coach while you play', [['full', 'Holds your hand', 'Warns and explains'], ['marks', 'Marks only', 'Marks your moves'], ['off', 'Silent', 'Only after the game']], store.data.coach, pick, { kind: 'coaches', picture: coachPicture, more });
  const battleChoice = () => choice('Battle scenes', [['all', 'Every capture'], ['important', 'Important only'], ['off', 'Off']], store.data.battles, (value) => { store.data.battles = value; store.save(); draw(); }, { kind: 'scenes' });
  const soundChoice = () => choice('Sound', [[true, 'On'], [false, 'Off']], store.data.sound, (value) => { if (value !== store.data.sound) soundButton.click(); draw(); }, { kind: 'sounds' });
  const speedChoice = () => choice('When moves play by themselves', Object.entries(SPEEDS), store.data.speed, (value) => { store.data.speed = value; store.save(); draw(); }, { kind: 'speeds' });
  // How the game behaves, in the same order and words wherever it can be set: under More in a game and on the Settings page.
  const playChoices = (pickCoach) => [coachChoice(pickCoach), soundChoice(), battleChoice()];
  // Shows a finished game on the board: what attacks the king, and the squares it could not go to.
  function endMarks(pos, side) {
    const { covered, checkers, king } = explainEnd(pos, side), won = pos.turn !== side;
    return { covered, mate: checkers.length ? { won, checkers, king, covered } : null, arrows: checkers.map((from) => ({ from, to: king, kind: pos.turn === side ? 'bad' : 'best' })) };
  }
  // The line that a discovered check runs along.
  // What the board shows beside a judgement: only the one idea its title is about. What they can do now gets its arrow. A
  // move the player missed gets none, because its piece may have left: "Show better move" shows it from where it stood.
  function pictureOf(review, pos) {
    if (!review) return {};
    const { side, squares, line } = review.why, reply = side === 'reply' && isBad(review) ? review.reply?.[0] : 0;
    if (reply) return { marks: squares, arrows: [{ from: moveFrom(reply), to: moveTo(reply), kind: 'bad' }] };
    const isThere = (name) => pos.board[parseSquare(name)] && (side !== 'best' || parseSquare(name) !== moveTo(review.m));
    return { marks: squares.filter(isThere), arrows: line?.every(isThere) ? [{ from: parseSquare(line[0]), to: parseSquare(line[1]), kind: 'check' }] : [] };
  }
  // What happens if they take the offered piece, or ignore the threat. The engine works out the rest.
  async function followUpLine(base, m, first) {
    const next = base.clone(), side = base.turn;
    next.make(m); playOn(next, first);
    const { pv } = await brain.run({ kind: 'analyze', startFen: next.fen(), moves: [] }, true);
    return [m, first, ...trimLine(next, pv, side)];
  }
  const sideName = (side) => (side ? 'Black' : 'White');

  const standingTitle = ({ state, fragile }) => ({ winning: "You're winning", ahead: "You're ahead", even: 'About even', behind: "You're behind", losing: "You're losing" }[fragile ? 'even' : state]);
  const goalLine = ({ goal }) => h('p', { class: 'goal' }, h('strong', {}, 'Next goal: '), goal);
  function standingWords(pos, side, view) {
    const standing = judgeStanding(pos, side, view);
    return [h('h2', { class: 'turn' }, standingTitle(standing)), h('p', {}, standing.text), goalLine(standing)];
  }
  function standingBox(pos, side, view, onShow = null) {
    const standing = judgeStanding(pos, side, view);
    return { standing, el: h('section', { class: 'standing' },
      h('h3', {}, standingTitle(standing)), h('p', {}, standing.text), onShow ? standing.proofs.map((proof) => button('Show the way to checkmate', () => onShow(proof), 'small')) : null, goalLine(standing)) };
  }

  // ---------- set up a game ----------
  function startGame() {
    const { data } = store, side = data.side === 'random' ? Math.floor(Math.random() * 2) : data.side;
    const game = freshGame({ side, feel: data.feel, opponent: opponentRating(matchedPlayer(data), data.feel) });
    data.current = game; store.save();
    open(playScreen(game));
  }
  // Someone who came through the lesson gets the gentle opponent, and White.
  function playFirstGame() {
    const { data } = store;
    data.player ??= newPlayer(STARTS.new.rating, START_SPREAD);
    data.feel = 'gentle'; data.side = 0;
    startGame();
  }
  const lessons = lessonScreens({ store, board, sound, open, draw, isOpen: (x) => isOpen(x), say: (x) => say(x), actions: (...x) => actions(...x), endMarks, playFirstGame });
  const { startDaily } = puzzleScreens({ store, board, sound, open, draw, isOpen: (x) => isOpen(x), say: (x) => say(x), actions: (...x) => actions(...x), endMarks, judge: (...x) => judge(...x), analyze: (...x) => analyze(...x), settled: () => sceneOver, leave: () => open(mistakesScreen()), playGame: () => TABS[0][2]() });

  // ---------- who is playing ----------
  const home = () => (store.data.current ? playScreen(store.data.current) : setupScreen());
  const people = playerScreens({ store, open, draw, playAs, welcome, ask, closeSheet: () => sheet.close(), say: (x) => say(x) });
  // Puts in a backup, from a file or pasted. Returns what went wrong, or nothing.
  // `isWarned` says the player was already told that it replaces what is here.
  function restoreText(text, isWarned = false) {
    let backup;
    try { backup = readBackup(text); } catch (e) { return e instanceof SyntaxError ? 'That is not a Pon Chess backup.' : e.message; }
    const done = () => { sheet.close(); welcome(); open(progressScreen()); say('Backup restored'); };
    const { players } = backup, [{ data }] = players;
    if (store.isShared || players.length > 1) { people.askRestore(backup, done); return ''; }
    const replace = () => {
      if (store.replaceMine(data)) done();
      else ask('It does not fit', [h('p', {}, "This device won't let the app save, so this is only here until you close the app."), button('Close', done, 'main wide')]);
    };
    // One player here and one in the backup: there is nothing to choose, unless it would wipe out something unannounced.
    if (isWarned || store.isEmpty) { replace(); return ''; }
    const count = (n) => `${n} ${n === 1 ? 'game' : 'games'}`;
    ask('Replace what is here?', [
      h('p', {}, `The ${count(data.games.length)} you bring in will replace the ${count(store.data.games.length)} and the level in this app.`),
      button('Keep what is here', () => sheet.close(), 'main wide'), button('Replace it', replace, 'wide')]);
    return '';
  }
  const install = installScreens({ store, installer, open, draw, restoreText, isOpen: (x) => isOpen(x), say: (x) => say(x) });
  const whatsNew = newsScreens({ store, news, open: (x) => open(x), draw: () => draw(), actions });
  // Puts on what the current player picked, and finishes what they left.
  function welcome() { wearLook(store.data.look); showSound(); countLeftovers(); }
  function playAs(id) {
    if (id !== store.id) { store.switchTo(id); welcome(); }
    store.touch();
    open(home());
    if (store.isShared) say(`${store.me.name} is playing`);
  }
  // With several players, the button that goes on says who it is for.
  const asMe = (words) => (store.isShared ? `${words} as ${store.me.name}` : null);

  // The level means what the player can do alone. A guided game still moves the unseen estimate that picks the opponent.
  const HELPS = { hint: 'used a hint', check: 'used the danger check', takeback: 'took a move back', plan: 'looked at the best moves' };
  const HELP_QUESTIONS = { hint: ['Use a hint?', 'Show the hint'], check: ['Use the danger check?', 'Check for danger'], takeback: ['Take your move back?', 'Take it back'], plan: ['See the best moves?', 'Show the moves'] };
  const NOT_COUNTED = "This game won't change your level.";
  function setupScreen() {
    const { data } = store;
    const feelChoices = () => {
      const feels = feelsFor(matchedPlayer(data), data.lesson.isDone, data.feel);
      return feels.map((key) => [key, FEELS[key].name, key === 'easy' && feels.includes('gentle') ? 'The next step up' : FEELS[key].note]);
    };
    const learn = () => lessons.start(() => open(setupScreen()));
    const isNewcomer = () => !data.lesson.isDone && (lessons.isStarted() || (data.player.rating < 200 && data.player.games + (data.helped?.games ?? 0) < 3));
    const pick = (key) => (value) => { data[key] = value; store.save(); draw(); };
    const waiting = (game) => [
      h('h2', {}, 'Your game is waiting'),
      h('p', {}, `You play ${sideName(game.side)}. Move ${moveNumber(game, game.moves.length)}.`),
      button(asMe('Continue') ?? 'Continue', () => open(playScreen(game)), 'main wide'),
      button('Resign', () => askResign(playScreen(game)), 'wide'),
      today(),
      h('p', { class: 'offline' }, offline.text()),
    ];
    const today = () => (isNewcomer() ? tile({ picture: 'lesson', name: 'New to chess?', fact: lessons.isStarted() ? 'Carry on with the lesson' : 'Learn how the pieces move', onOpen: learn, isSlim: true })
      : isDailyDone(store) ? null : tile({ picture: 'daily', name: `Today's ${DAILY_SIZE} puzzles`, fact: `Puzzle level ${puzzleLevel(store)}`, onOpen: startDaily, isSlim: true }));
    return {
      tab: 'play', plain: true, isYours: Boolean(data.player), idle: () => true,
      view: () => ({ pos: new Position(), flip: data.side === 1 }),
      panel: () => (!data.player ? [
        h('h2', {}, 'Have you played chess?'),
        install.welcomeRow(() => open(setupScreen())),
        button(lessons.isStarted() ? 'Carry on with the lesson' : "I've never played. Teach me", learn, 'main wide'),
        h('p', {}, `Know the moves? ${PLACEMENT_LENGTH} puzzles find your level.`),
        button('Take the placement test', () => open(placementScreen()), 'wide'),
        h('p', { class: 'quiet' }, 'Or pick what fits:'),
        h('div', { class: 'stack' }, Object.entries(STARTS).map(([key, { name }]) => button(name, () => { data.player = newPlayer(STARTS[key].rating, START_SPREAD); store.save(); draw(); }, 'wide'))),
      ] : data.current ? waiting(data.current) : [
        h('h2', {}, 'Play a game'),
        today(),
        choice('How should it feel?', feelChoices(), data.feel, pick('feel'), { kind: 'feels', picture: rivalPicture }),
        choice('Your pieces', [[0, 'White'], ['random', 'Random'], [1, 'Black']], data.side, pick('side'), { kind: 'your-side', picture: sidePicture }),
        coachChoice(pick('coach'), data.coach === 'full' || data.feel === 'gentle' ? NOT_COUNTED : ''),
        actions(button(asMe('Play') ?? 'Start playing', startGame, 'main wide')),
        install.playRow(() => open(setupScreen())),
        h('p', { class: 'offline' }, offline.text()),
      ]),
    };
  }

  // ---------- placement test ----------
  function placementScreen(leaveTo) {
    const test = new Placement(), isAgain = Boolean(store.data.player);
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
      // Taken again, the new level is the next point on the line. The games before it stay.
      store.data.player = { ...newPlayer(rating, spread), games: old?.games ?? 0, history: old?.history.length ? [...old.history, rating].slice(-200) : [] };
      store.data.helped = null; // if the level was off, so was this
      store.save();
      open(resultScreen());
    }
    const missed = () => test.answered.filter((a) => !a.solved && a.uci).map((a) => ({ startFen: a.position.fen, moves: [], played: a.uci, tag: 'line' }));
    function resultScreen() {
      const solved = test.answered.filter((a) => a.solved).length, items = missed();
      return { tab: 'play', plain: true, view: () => ({ pos, flip: pos.turn === 1 }), panel: () => [
        h('h2', {}, `You solved ${solved} of ${test.answered.length}`),
        h('p', {}, `Your ${isAgain ? 'level is now' : 'starting level is'} ${store.data.player.rating}. It is not a chess.com rating.`),
        button('Set up a game', () => open(setupScreen()), 'main wide'),
        items.length ? button(`Learn from the ${items.length} you missed`, () => open(trainScreen(items, { back: () => open(setupScreen()), backLabel: 'Set up a game', leaveTo: 'Play' })), 'wide') : null] };
    }
    const me = {
      tab: 'play', leave: () => open(leaveTo ? settingsScreen() : setupScreen()), leaveTo, where: () => `${test.answered.length + 1} of ${PLACEMENT_LENGTH}`, mood: () => 'think',
      view: () => ({ pos, last, flip: pos.turn === 1, canMove: true, onMove: answer }),
      panel: () => [
        h('h2', {}, `You play ${sideName(pos.turn)}. Find the best move.`),
        h('p', {}, feedback ? `Last one: ${feedback.charAt(0).toLowerCase()}${feedback.slice(1)}` : 'It is fine not to know.'),
        actions(button("I don't know", () => answer(null))),
      ],
    };
    return me;
  }

  // ---------- play ----------
  function playScreen(game) {
    let pos = replay(game.startFen, game.moves), last = pos.ply ? pos.undoMove[pos.ply - 1] : 0, thinking = false, hint = -1, hints = null;
    // note: the coach's view of the player's last move. While `answer` is set, the game waits for the player.
    let note = null, answer = null, line = null, following = false, turnId = 0, tipAt = null, stoppedAt = -GENTLE_QUIET;
    const matesAt = new Set(); // the player's moves after which the coach announced a checkmate
    const tipsAt = {}, isGentle = game.feel === 'gentle';
    // check: the danger check. First the player looks for the danger ('spot'), then the answer is shown ('shown').
    let warning = null; // a move that would throw the win away by stalemate, held back until the player decides
    let dangers = []; // what the coach points out by himself while he holds the player's hand
    // unsafe: the moves that lose the moved piece, marked while it is picked up. picked: its square. risk: the one that was asked about.
    let unsafe = [], picked = -1, risk = null;
    const toldAt = new Map(); // since which move each danger has been pointed out. The words come once, the red squares stay
    let check = null, isOver = false, looking = false, settledPly = pos.ply; // settledPly: the faces are done reacting to this move; looking: a line about the last move is on the board, the game waits behind it
    const me = {
      tab: 'play', side: game.side, close: () => line?.stop(), idle: () => pos.turn === game.side && !isOver && !looking && !answer && !check && !warning && hint < 0 && !sheet.open,
      form: RIVAL_FORMS.includes(game.feel) ? game.feel : null,
      feelings: () => {
        const both = feelingsOf({ pos, side: game.side, coach: store.data.coach, verdict: note?.review.verdict, isSettled: settledPly === pos.ply }), isTalking = note && (looking || pos.turn === game.side && settledPly === pos.ply && hasRemark());
        return { rival: both.rival, you: both.you, teacher: risk || warning || isWarning() ? { mood: 'gulp', power: 2 } : check || hint >= 0 ? { mood: 'think' } : isTalking || (answer && note) ? { mood: moodOf(note.review.verdict) } : { mood: 'calm' } };
      },
      isTeaching: () => !isOver && (isExplaining() || (!thinking && pos.inCheck() && isCoached())),
      get isQuiet() { return !isCoached(); },
      // What counting the pieces leaves out, for a player whose hand the coach holds. On the other settings a look at the
      // lead stays with the pieces and the rules, so that it never costs a game that counts.
      get sight() { return store.data.coach === 'full' && !isOver && !looking ? lookBeyond : null; },
      // The rival talks while it is his turn and right after he took something. The coach's words always go first.
      rivalSays: () => {
        if (!me.form || !hasCharacters() || isOver || isExplaining() || (!thinking && (pos.inCheck() || settledPly === pos.ply))) return null;
        return rivalWords({ mood: me.feelings().rival.mood, ply: pos.ply, isThinking: thinking, taken: pos.ply ? pos.undoCaptured[pos.ply - 1] & 7 : 0 });
      },
      get leaveTo() { return looking ? 'Game' : isOver ? 'Summary' : ''; },
      leave: () => (looking ? stopLooking() : isOver ? openSummary(game, 'play') : game.moves.length < 1 + game.side ? open(setupScreen()) : openSheet('Leave this game?', leaving(), 'smug')),
      get hasReview() { return isKept(game); },
      resign: () => { record(0, 'you resigned'); if (isKept(game)) openSummary(game, 'play'); else open(setupScreen()); },
      playAgain: () => { record(0, 'you resigned'); if (isKept(game)) countLater(game); startGame(); },
      start: () => {
        game.moves.forEach((_, i) => { const moves = game.moves.slice(0, i + 1); analyze(game.startFen, moves); if (replay(game.startFen, moves).turn !== game.side) reviewAhead({ ...game, moves }); });
        next();
      },
      view: () => (isOver ? { pos, last, flip: game.side === 1, ...endMarks(pos, game.side) } : line ? { ...line.boardView(), flip: game.side === 1 } : check?.stage === 'spot' ? { pos, flip: game.side === 1, picks: check.picks, onPick: pickSquare } : {
        pos, last, flip: game.side === 1, isLive: true, isSacrifice: Boolean(note && isSpecial(note.review)), danger: (check?.found.mine ?? (hint < 0 && !warning ? dangers : [])).map((x) => x.square), free: check?.found.theirs.map((x) => x.square), stamp: note && pos.board[moveTo(note.review.m)] >> 3 === game.side && pos.board[moveTo(note.review.m)] && hasMark() ? { square: moveTo(note.review.m), verdict: note.review.verdict, label: VERDICTS[note.review.verdict] } : null, canMove: !thinking && pos.turn === game.side && !pos.outcome(), onMove: tryPlay, unsafe: unsafe.map(({ m }) => m), onSelect: pickUp, onAsk: askRisk,
        marks: warning ? [squareName(warning.king)] : hint >= 0 ? hints[hint].squares : [], arrows: warning ? [{ from: moveFrom(warning.m), to: moveTo(warning.m), kind: 'bad' }] : risk ? [{ from: risk.by, to: risk.to, kind: 'bad' }] : hint >= 0 && hints[hint].arrow ? [{ from: parseSquare(hints[hint].arrow[0]), to: parseSquare(hints[hint].arrow[1]), kind: 'best' }] : isWarning() ? [{ from: dangers[0].by, to: dangers[0].to, kind: 'bad' }] : [],
      }),
      panel: () => (isOver ? [endBox(pos, game.side), actions(button('Go over the game', me.leave, 'main'))] : answer ? bigMoment() : warning ? [h('h2', {}, warning.title), h('p', {}, warning.text), actions(button('Another move', () => { warning = null; draw(me); }, 'main'), button('Play it anyway', () => play(warning.m)))] : looking ? [line.render(), actions(button('Back to the game', stopLooking, 'main'))] : check?.stage === 'spot' ? spotPanel() : [
        // One thing at a time: what was asked for, else what the coach has to say, else whose move it is.
        risk ? [h('h2', { class: 'turn' }, lettered(risk.title)), h('p', {}, risk.text, risk.isTap ? ' Tap again to go there anyway.' : '')] : hint >= 0 ? h('p', { class: 'hint' }, hints[hint].text) : checkResult() ?? (!thinking && pos.inCheck() ? [h('h2', { class: 'turn' }, 'You are in check'), h('p', {}, checkReason(pos)), coachNote()]
          : isWarning() ? [h('h2', { class: 'turn' }, lettered(dangers[0].title)), h('p', {}, dangers[0].text), coachNote() ?? lossNote()]
          : hasRemark() ? [coachNote(), lossNote()] : rareNote() ?? [h('h2', { class: 'turn' }, me.rivalSays() ?? (thinking ? 'They are thinking' : 'Your move')), signTip() ?? lossNote() ?? lessonTip() ?? castleTip()]),
        actions(
          tool('hint', hint < 0 ? 'Hint' : 'More help', () => askHelp('hint', showHint), thinking || hint >= 2),
          tool('danger', 'Danger check', () => askHelp('check', startCheck), thinking || check || pos.turn !== game.side),
          tool('undo', 'Take back', () => askHelp('takeback', takeBack), game.moves.length < 1 + game.side || thinking),
          moreButton(), whyButton()),
      ]),
      more: () => [
        h('h2', {}, 'Paused'),
        note ? coachBox(note.review, told()) : null,
        [last && pos.turn === game.side ? h('p', {}, `They played ${lastWords()}.`) : null, standingLine(pos, game.side),
          h('p', { class: 'quiet' }, `You play ${sideName(game.side)}. ${FEELS[game.feel]?.name ?? ''} game.${game.isGuided || game.takebacks || store.data.coach === 'full' || game.feel === 'gentle' ? ` ${game.takebacks && !game.isGuided && game.feel !== 'gentle' ? `${helpWords(game)}, so this` : 'This'} game won't change your level.` : ''}`)],
        game.moves.length ? moveList(game) : null,
        playChoices((value) => { store.data.coach = value; store.save(); if (value === 'off') note = null; forgetDangers(); draw(me); lookForDanger(); }),
        game.moves.length ? copyLogButton(() => logOf(game, { reviews: note ? { [note.ply]: note.review } : {}, viewing: note?.ply ?? game.moves.length - 1 })) : null,
      ],
      moreEnd: () => [button('Resign', () => askResign(me)), button('Keep playing', () => sheet.close(), 'main')],
    };
    // The way out of a game that has started. Saving is one tap, giving up takes two.
    const leaving = () => [h('h2', {}, 'Leave this game?'), button('Save it for later', () => open(setupScreen()), 'main wide'),
      button('Resign', () => askResign(me), 'wide'), button('Keep playing', () => sheet.close(), 'wide')];
    // The coach helped here, so the game says nothing about what the player can do alone, whatever they pick later.
    // Help the player asked for. The game remembers which, to say later why it doesn't count.
    function countHelp(kind) { game.takebacks++; game.help.push({ kind, ply: game.moves.length }); store.save(); }
    // The first help in a game that counts costs the level change, so ask before that. Going back costs nothing.
    let hasAgreed = false;
    function askHelp(kind, use) {
      if (hasAgreed || game.takebacks || game.isGuided || isCoached() || game.feel === 'gentle') return use();
      const [title, yes] = HELP_QUESTIONS[kind], isTest = kind === 'check' && store.data.checks >= EASY_CHECKS;
      ask(title, [h('p', {}, isTest ? "You look first. If you miss something, this game won't change your level." : "Then this game won't change your level."),
        button('Keep playing', () => sheet.close(), 'main wide'), button(yes, () => { hasAgreed = true; sheet.close(); use(); }, 'wide')]);
    }
    function holdHand() { if (!game.isGuided) { game.isGuided = true; store.save(); } }
    async function lookBeyond() {
      const at = pos.clone(), moves = [...game.moves], ask = async (isLong) => judgeCount(at, game.side, await analyze(game.startFen, moves, true, isLong));
      const found = await ask(false) && await ask(true); // like any criticism, it needs a second, longer look
      if (!found || !isOpen(me) || game.moves.length !== moves.length || store.data.coach !== 'full') return null;
      holdHand();
      return found;
    }
    const isNew = ({ key }) => toldAt.get(key) === pos.ply;
    // Is the coach pointing at a danger right now? Something the player asked for goes first.
    const isWarning = () => dangers.length > 0 && isNew(dangers[0]) && !isOver && !thinking && !answer && !warning && !looking && !check && hint < 0;
    const forgetDangers = () => { dangers = []; unsafe = []; picked = -1; risk = null; };
    async function findUnsafe() {
      const { ply } = pos, found = await brain.run({ kind: 'unsafe', startFen: game.startFen, moves: [...game.moves] }, true);
      if (!isOpen(me) || isOver || pos.ply !== ply || pos.turn !== game.side || store.data.coach !== 'full') return;
      unsafe = found;
      if (hasSigns()) holdHand();
      draw(me);
    }
    const hasSigns = () => unsafe.some(({ m }) => moveFrom(m) === picked);
    function pickUp(square) {
      const isShown = risk || signTip();
      picked = square; risk = null;
      if (hasSigns()) holdHand();
      if (isShown || signTip()) draw(me);
    }
    // The player taps a marked square, or drags the piece over it. `m` is 0 when they leave it again.
    function askRisk(m, isTap) {
      risk = m ? { ...whyUnsafe(pos, unsafe.find((x) => x.m === m)), isTap } : null;
      if (risk) { say(`${risk.title}. ${risk.text}`); store.data.knowsSigns = true; store.save(); }
      draw(me); toTop();
    }
    // What the signs mean, until the player has asked about one.
    const signTip = () => (!thinking && hasSigns() && !store.data.knowsSigns ? h('p', { class: 'tip' }, "The warning sign means you'd lose the piece there. Tap one to see why.") : null);
    async function lookForDanger() {
      const { ply } = pos;
      if (store.data.coach !== 'full' || isOver || pos.turn !== game.side || pos.outcome()) return;
      findUnsafe();
      if (note?.review.why.mate) return; // they are about to give checkmate, and nothing else matters now
      const found = await realDangers(pos, (taken) => brain.run({ kind: 'analyze', startFen: taken.fen(), moves: [] }, true));
      await sceneOver;
      if (!isOpen(me) || isOver || pos.ply !== ply || pos.turn !== game.side || store.data.coach !== 'full') return;
      for (const key of toldAt.keys()) if (!found.some((x) => x.key === key)) toldAt.delete(key); // over, so it is news if it comes back
      if (!found.length) return;
      for (const { key } of found) if (!toldAt.has(key)) toldAt.set(key, ply);
      dangers = found.sort((a, b) => isNew(b) - isNew(a));
      holdHand();
      if (isWarning()) say(`${found[0].title}. ${found[0].text}`);
      draw(me); toTop();
    }
    // On the other settings nobody steps into the game: the coach speaks only when he is asked, or before a stalemate.
    const isCoached = () => store.data.coach === 'full';
    // Ordinary moves pass without a word. The reason for them is under More, and behind the "Why?" below the board.
    const speaksUp = () => isSpecial(note.review) || isDrop(note.review) || note.review.why.mate || note.review.why.tag === 'lostmate' || note.followed || following;
    // A remark about the player's move stays until their next move, whatever the computer answers.
    const hasRemark = () => Boolean(note && ((isCoached() && speaksUp()) || note.asked));
    const hasMark = () => speaksUp() || store.data.coach === 'marks';
    function askWhy(isAsked) {
      note.open = note.asked = isAsked;
      draw(me); toTop();
    }
    // The way to the reason behind a mark, while nothing else is being said. It lies over the picture, so nothing moves for it.
    const whyButton = () => (note && hasMark() && !isExplaining() ? button('Why?', () => askWhy(true), 'small ask-why') : null);
    function lastWords() {
      const before = replay(game.startFen, game.moves.slice(0, -1));
      return describeMove(before, before.findUci(game.moves.at(-1)));
    }
    // The first few checks show the danger straight away. After that the player looks first.
    function startCheck() {
      check = { stage: 'spot', picks: [], found: dangerCheck(pos), score: null };
      hint = -1;
      if (store.data.checks++ < EASY_CHECKS) { check.stage = 'shown'; countHelp('check'); }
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
      if (!perfect) countHelp('check');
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
    const isExplaining = () => Boolean(risk || signTip() || isWarning() || answer || warning || looking || check || hint >= 0 || hasRemark() || rareNote() || lessonTip());
    // For someone who took the lesson: each rule it left out, once a game.
    function lessonTip() {
      if (thinking || !store.data.lesson.isDone || !isCoached()) return null;
      const tip = firstTip(pos, game), now = game.moves.length;
      if (!tip || (tipsAt[tip.id] ??= now) !== now) return null;
      return h('p', { class: 'tip' }, tip.text);
    }
    // Which piece the rival just took, until the player moves. It is easy to miss, and then hard to remember.
    function lossNote() {
      const words = !thinking && last && pos.turn === game.side ? lossWords(pos) : null;
      return words && h('p', { class: 'loss' }, words, ' ', button('Show again', showCapture, 'small'));
    }
    // The two moves that look like a mistake in the app, so say what happened.
    const rareNote = () => (!isCoached() || !last ? null : isCastle(last) ? castleNote() : isEnPassant(last) ? passingNote() : null);
    function castleNote() {
      return [h('h2', { class: 'turn' }, thinking ? 'You castled' : 'They castled'), h('p', {}, 'The king took two steps, and the rook jumped over it to stand guard.')];
    }
    function passingNote() {
      const [runner, taker, may] = thinking ? ['Their', 'yours', 'you may'] : ['Your', 'theirs', 'they may'];
      return [h('h2', { class: 'turn' }, thinking ? 'You took en passant' : 'They took en passant'),
        h('p', { class: 'loss' }, `${runner} pawn jumped two squares, past ${taker}. Then ${may} take it as if it moved only one, but only right away. `, thinking ? null : button('Show again', showCapture, 'small'))];
    }
    // Shown on the first turn of a game when castling is possible, until the player has castled once.
    function castleTip() {
      const now = game.moves.length;
      if (thinking || store.data.hasCastled || store.data.coach !== 'full' || (tipAt !== null && tipAt !== now) || !pos.legalMoves().some(isCastle)) return null;
      tipAt = now;
      return h('p', { class: 'tip' }, 'Tip: you can castle now. Move your king two squares toward a rook, and the rook jumps over it. It usually makes your king safer.');
    }
    function coachNote() {
      if (!hasRemark()) return null;
      const { review, open: isShown, followed } = note, isNews = review.why.mate || review.why.tag === 'lostmate';
      const title = isNews ? review.why.title : following ? 'Now find the next step.' : followed ? 'Yes, that was the next step.' : review.why.title;
      const clue = review.why.mate && !thinking && pos.turn === game.side ? [button('Give me a clue', () => askHelp('hint', showHint))] : [];
      return coachLine(review, { ...told(), extra: clue, title, isOpen: isShown, onToggle: () => { if (!isCoached()) return askWhy(!isShown); note.open = !isShown; draw(me); toTop(); } });
    }
    const told = () => ({ did: `You played ${describeMove(note.review.base, note.review.m)}.${wentAnotherWay() ? ' They went another way, but this was possible.' : ''}`, onShow: (proof) => (isPlan() ? askHelp('plan', () => look(proof)) : look(proof)), shown: line?.label });
    // The computer has answered, and not with the move that the reason is about.
    function wentAnotherWay() {
      const { review: { why, reply }, ply } = note, answered = game.moves[ply + 1];
      return isBad(note.review) && why.side === 'reply' && answered !== undefined && reply.length > 0 && moveToUci(reply[0]) !== answered;
    }
    // The moves behind a good move give away what to do next.
    const isPlan = () => !isDrop(note.review) && note.review.verdict !== 'okay';
    // Plays a line about the last move, even after the computer has answered. The game itself does not change.
    function look(proof) {
      if (isPlan()) countHelp('plan');
      sheet.close(); line?.stop();
      line = playProof(proof, { start: note.review.base, history: replay(game.startFen, game.moves.slice(0, note.ply)), side: game.side, onChange: () => draw(me) });
      looking = !answer;
      draw(me); toTop();
    }
    function stopLooking() { line?.stop(); line = null; looking = false; draw(me); }
    // The game stops here until the player picks what to do.
    function bigMoment() {
      const { review, revealed } = note, { mate } = review.why, bad = isBad(review), { did } = told();
      const title = { brilliant: 'Brilliant move!', great: mate ? review.why.title : 'Great move!', missed: 'You missed a chance', mistake: 'That was a mistake', blunder: 'That was a blunder' }[review.verdict];
      return [
        ...(revealed ? [coachBox(review, told())] : [h('h2', { class: `shout ${bad && review.verdict !== 'missed' ? 'bad' : ''}` }, lettered(title)), h('p', {}, `${did} `, mate ? `${mateNews(mate)} Can you find it?` : !bad ? 'Can you see why it works, and what comes next?' : review.why.side === 'best' ? 'There was something better. Can you see it?' : 'Can you see what they can do now?')]),
        line?.render(),
        actions(bad ? button('Take it back', () => answer('back'), 'main') : button(revealed ? 'Play on' : mate ? "I'll find it" : "I'll follow through", () => answer(revealed ? 'on' : 'follow'), 'main'),
          revealed ? null : button(mate ? 'Show me the moves' : 'Show me why', reveal), bad ? button('Play on', () => answer('on')) : null),
      ];
    }
    async function reveal() {
      const { review } = note, { m, base } = review, bad = isBad(review), id = turnId;
      note.revealed = true;
      draw(me); toTop();
      if (bad || !review.bait) return look(review.proofs[0]);
      const moves = await followUpLine(base, m, review.bait);
      if (!isOpen(me) || id !== turnId || !answer) return;
      look({ title: 'If they take it', kind: 'best', moves });
    }
    // Judges the player's last move. Resolves to 'on', 'follow' or 'back' once the game may continue.
    async function coachMove() {
      const id = turnId, inBook = game.startFen === START_FEN && findOpening(sansOf(game)).known >= game.moves.length;
      const ply = game.moves.length - 1, isChasing = matesAt.has(ply - 2);
      const review = await judge(game.startFen, [...game.moves], { inBook, isChasing }), wasFollowing = following;
      if (!isOpen(me) || id !== turnId || store.data.coach === 'off') return 'on';
      following = false;
      if (review.why.mate) matesAt.add(ply); else matesAt.delete(ply);
      note = { review, ply, open: false, revealed: false, followed: wasFollowing && ['best', 'great', 'brilliant'].includes(review.verdict) };
      // Someone in their first games slips on most moves, so there only the worst ones stop the game, and not all the time.
      // A checkmate stops it once, when it comes into sight. After that the count is enough.
      const isBig = isSpecial(review) && !(review.why.mate && isChasing) || (isGentle ? review.verdict === 'blunder' && game.moves.length - stoppedAt >= GENTLE_QUIET : ['missed', 'mistake', 'blunder'].includes(review.verdict));
      if (speaksUp() || store.data.coach === 'marks') say(`${VERDICTS[review.verdict]}. ${review.why.title}`);
      if (isBig) sound.play(isBad(review) ? 'wrong' : 'right');
      if (!isBig || store.data.coach !== 'full') { draw(me); return 'on'; }
      holdHand();
      stoppedAt = game.moves.length;
      const choiceMade = await new Promise((resolve) => {
        answer = resolve; draw(me); toTop();
        if (me.form && !['missed', 'mistake'].includes(review.verdict)) playCutIn(board, drawRival(me.form, me.feelings().rival.mood), moveTo(review.m));
      });
      line?.stop(); line = null; answer = null;
      following = choiceMade === 'follow';
      return choiceMade;
    }
    // A stalemate can't be undone in a real game, so the coach speaks before the move is played, except on Silent. A warning nobody asked for is not help.
    function tryPlay(m) {
      warning = store.data.coach === 'off' ? null : stalemateWarning(pos, m);
      if (!warning) return play(m);
      hint = -1; check = null; risk = null;
      sound.play('wrong'); say(warning.title);
      draw(me); toTop();
    }
    function play(m) {
      warning = null; forgetDangers();
      if (pos.turn === game.side) { note = null; if (store.data.coach === 'full') game.isGuided = true; if (isCastle(m)) store.data.hasCastled = true; }
      check = null;
      game.moves.push(moveToUci(m)); pos.make(m); last = m; hint = -1; hints = null;
      analyze(game.startFen, [...game.moves]);
      if (pos.turn !== game.side) reviewAhead(game);
      store.save();
      next();
      const { ply } = pos;
      if (!isOver) glanceAt(moveTo(m));
      sceneOver.then(() => setTimeout(() => { if (isOpen(me) && pos.ply === ply && !isOver) { settledPly = ply; drawWords(); } }, REACT_MS));
    }
    async function next() {
      const end = pos.outcome();
      if (end) return finish(end.winner === null ? 0.5 : end.winner === game.side ? 1 : 0, end.reason);
      if (pos.turn === game.side) { analyze(game.startFen, [...game.moves]); draw(me); return lookForDanger(); }
      thinking = true; draw(me);
      const id = ++turnId;
      await sceneOver;
      if (!isOpen(me) || id !== turnId) return;
      const verdict = store.data.coach !== 'off' && game.moves.length ? await coachMove() : 'on';
      if (!isOpen(me) || id !== turnId) return;
      if (verdict === 'back') return takeBack();
      draw(me);
      const [m] = await Promise.all([
        brain.run({ kind: 'play', startFen: game.startFen, moves: [...game.moves], skill: isGentle ? GENTLE : skillForRating(game.opponent) }, true),
        new Promise((done) => setTimeout(done, me.rivalSays() && isUpset(me.feelings().rival.mood) ? UPSET_PAUSE_MS : BOT_PAUSE_MS)),
        taken.landed, // or the answer would cut the way to the pile short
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
      countHelp('hint'); draw(me); toTop();
    }
    function takeBack() {
      const count = pos.turn === game.side ? 2 : 1;
      countHelp('takeback'); game.moves.splice(-count);
      pos = replay(game.startFen, game.moves); last = 0; settledPly = pos.ply; hint = -1; hints = null; note = null; check = null; following = false; thinking = false; forgetDangers();
      for (const [key, ply] of toldAt) if (ply >= pos.ply) toldAt.delete(key);
      store.save(); next();
    }
    function record(result, why) {
      turnId++;
      Object.assign(game, { result, reason: why });
      if (pos.outcome()?.reason !== 'checkmate') sound.play(result === 1 ? 'win' : result === 0 ? 'lose' : 'draw'); // a checkmate has its own scene
      store.data.current = null;
      if (isKept(game)) store.data.games.unshift(game);
      store.save();
    }
    function finish(result, why) {
      record(result, why);
      // The last move and the final board stay up until the player moves on.
      isOver = true; looking = false; line?.stop(); line = null; thinking = false; note = null; check = null; hint = -1; sheet.close();
      say(explainEnd(pos, game.side).title);
      draw(me); toTop();
    }
    return me;
  }

  const standingLine = (pos, side) => h('p', { class: 'stands' }, standingParts(standing(pos, side), side, smallFaces(screen.form)));

  function moveList(game, current = -1, pick = null, highlights = []) {
    const kindAt = new Map(highlights.map((x) => [x.ply, x.kind]));
    const sans = sansOf(game), first = new Position(game.startFen), offset = first.turn, rows = [];
    for (let i = -offset; i < sans.length; i += 2) {
      const cell = (ply) => (ply < 0 ? h('span', {}, '…') : ply >= sans.length ? null : pick
        ? h('button', { type: 'button', 'aria-current': ply === current ? 'step' : null, onclick: () => pick(ply) }, sans[ply], kindAt.has(ply) ? [sign(kindAt.get(ply)), h('span', { class: 'sr' }, KINDS[kindAt.get(ply)])] : null) : h('span', {}, sans[ply]));
      rows.push(h('li', {}, h('b', {}, `${first.full + (i + offset) / 2}.`), cell(i), cell(i + 1)));
    }
    return h('ol', { class: 'moves', 'aria-label': 'Moves' }, rows);
  }

  // ---------- after the game ----------
  const isKept = (game) => game.moves.length >= 2;
  // A review is saved while it goes on, so a phone that locks or closes the app costs a second or two of it.
  let saving = null;
  function saveSoon() { saving ??= setTimeout(saveNow, SAVE_MS); }
  function saveNow() { if (saving === null) return; clearTimeout(saving); saving = null; store.save(); }
  // Scores a finished game, and the first time also counts it: the level, and the mistakes to practice.
  async function reviewGame(game, onShare) {
    const { data } = store, isNew = !game.scores || !game.isChecked, looks = isNew ? game.looks ??= { quick: {}, long: {} } : null, load = new Workload(onShare);
    const look = async (ply, isLong = false) => {
      if (!isLong && game.scores) return game.scores[ply];
      const seen = isLong ? looks.long : looks.quick, moves = game.moves.slice(0, ply);
      if (!seen[ply]) {
        // What was worked out during the game takes no time now.
        const isOver = known.get(lookKey(game.startFen, moves, isLong))?.isDone ? null : load.add(isLong ? CARE_COST : LOOK_COST);
        seen[ply] = await analyze(game.startFen, moves, false, isLong); isOver?.();
        if (store.data === data) saveSoon();
      }
      return seen[ply];
    };
    if (isNew || !reviewsByGame.has(game)) {
      const { scores, ...result } = await reviewMoves(game, { look, judge: judgeAway, load });
      // The summary and the background may be at it together. Whoever is first settles it.
      if (!game.isChecked || !game.scores) Object.assign(game, { scores, isChecked: true, knowsRepeats: true });
      if (isNew || !reviewsByGame.has(game)) reviewsByGame.set(game, result);
    }
    if (isNew) { game.looks = null; if (store.data === data) saveSoon(); }
    // A backup restored in the meantime has its own games and level.
    if (game.counted || store.data !== data) return '';
    game.counted = true;
    const note = game.kind === 'play' ? updateLevel(game) : '';
    for (const m of momentsOf(game)) store.addCard(replay(m.startFen, m.moves).fen(), m.played, m.tag);
    store.save();
    return note;
  }
  // Counts a game nobody is looking at. The computer's moves go first, and what a closed app cuts short is picked up at the next start.
  const countLater = (game) => reviewGame(game).catch((error) => console.error(error));
  // It stops when somebody else plays, so a game never counts for the wrong person.
  async function countLeftovers() {
    await new Promise((done) => setTimeout(done)); // the first screen comes first
    const { data } = store;
    if (sortOldCards(data)) { store.save(); if (screen.plain) draw(); }
    for (const game of data.games.filter((g) => g.kind === 'play' && g.result !== null && !g.counted)) { if (store.data !== data) return; await countLater(game); }
  }

  // Where the summary was opened from, 'play' after a game or 'progress' from the list. It stays that tab's screen.
  let summaryTab = 'play';
  const openSummary = (game, tab) => { summaryTab = tab; open(summaryScreen(game)); };
  function summaryScreen(game) {
    let moments = null, note = '';
    const bar = progressBar('Review progress');
    const level = h('b', { class: 'level' }); // stays while the page is drawn again, so it can count
    const me = {
      tab: summaryTab, plain: true, isYours: true, isBusy: () => !moments, start: work, mood: () => ({ 1: 'win', 0: 'lose' }[game.result] ?? 'calm'),
      view: () => ({ pos: replay(game.startFen, game.moves), last: 0, flip: game.side === 1 }),
      panel: () => {
        const title = game.kind === 'import' ? game.title || 'Imported game' : game.result === 1 ? 'You won' : game.result === 0 ? 'You lost' : 'A draw';
        const head = [h('h2', {}, title), game.reason ? h('p', { class: 'quiet' }, `By ${game.reason}.`.replace('By you resigned', 'You resigned').replace('By the same', 'It was the same').replace('By not enough', 'There were not enough')) : null];
        if (!moments) return [...head, h('p', {}, 'The coach is going through your game.'), bar.el];
        const main = commonTag(moments), finishFrom = lostLead(game);
        const practice = moments.length ? button(`Practice just the ${moments.length === 1 ? 'mistake' : `${moments.length} mistakes`}`, () => open(trainScreen(moments, { back: () => open(summaryScreen(game)), backLabel: 'Back to the summary', leaveTo: 'Summary' }))) : null;
        return [...head,
          note ? h('p', {}, note) : null,
          moments.length ? h('p', {}, `You had ${countBad(game)} to learn from.`)
            : h('p', {}, reviewsOf(game).reviews.filter(Boolean).length < 8 ? 'Too short to learn from.' : 'No clear mistakes. Well played.'),
          button('Walk through the game', () => open(reviewScreen(game)), 'main wide'),
          summaryTab === 'progress' ? button('Back to your games', () => open(progressScreen()), 'wide') : button('New game', () => open(setupScreen()), 'wide'),
          highlightList(game, practice),
          main ? h('section', { class: 'box' }, h('h3', {}, HABITS[main][0]), h('p', {}, HABITS[main][1])) : null,
          finishFrom ? h('section', { class: 'box' }, h('h3', {}, 'You were winning'), h('p', {}, `Play on from move ${Math.floor(finishFrom.length / 2) + 1}.`), button('Finish it', () => open(finishScreen({ startFen: game.startFen, moves: finishFrom, side: game.side, back: () => open(summaryScreen(game)), leaveTo: 'Summary' })))) : null,
          h('section', { class: 'box' }, h('h3', {}, 'Does something look wrong?'), h('p', {}, 'Your name is not in the log.'), copyLogButton(() => finishedLog(game))),
        ];
      },
    };
    async function work() {
      const { rating, history } = store.data.player ?? {};
      note = await reviewGame(game, bar.show);
      moments = momentsOf(game);
      const now = store.data.player?.rating, isUp = note === LEVEL_UP;
      if (isUp) { level.textContent = now; note = ['Your level went up to ', level, '.']; }
      draw(me);
      if (isUp && isOpen(me)) countUp(level, rating, now, history.length >= SETTLED_AFTER && now > Math.max(...history));
    }
    return me;
  }

  function highlightList(game, practice) {
    const items = highlightsOf(game);
    return items.length ? h('section', { class: 'box' }, h('h3', {}, 'Highlights'), h('ul', { class: 'games highlights' }, items.map(({ ply, kind, review }) =>
      h('li', {}, h('button', { type: 'button', onclick: () => open(reviewScreen(game, ply, { withLead: true })) }, sign(kind), h('strong', {}, review.why.title), h('span', {}, `Move ${moveNumber(game, ply)}`))))), practice) : practice;
  }

  // Which help it was. Games saved by an older version only know that there was some.
  const helpWords = ({ help }) => (help.length ? `You ${listWords([...new Set(help.map(({ kind }) => HELPS[kind]))])}` : 'You used help');
  function updateLevel(game) {
    if (game.feel === 'gentle') return game.result === 1 ? 'You beat the gentle Baron. Ready for Easy?' : 'A gentle game, so your level stays the same.';
    const losses = reviewsOf(game).reviews.filter(Boolean).map((r) => r.loss), before = store.data.player.rating;
    const played = { result: game.result, opponent: game.opponent, moves: losses.length, averageLoss: losses.reduce((a, b) => a + b, 0) / Math.max(1, losses.length) };
    if (game.isGuided) {
      store.data.helped = updateHelped(store.data.player, store.data.helped, played);
      return `The coach held your hand, so your level stays the same.${store.data.helped.games % ALONE_EVERY ? '' : ' Pick "Marks only" and the next one counts.'}`;
    }
    if (game.takebacks) return `${helpWords(game)}, so your level stays the same.`;
    store.data.player = updatePlayer(store.data.player, played);
    game.level = [before, store.data.player.rating];
    const change = store.data.player.rating - before;
    store.data.helped = moveHelped(store.data.helped, change);
    return change > 5 ? LEVEL_UP : change < -5 ? 'Your next opponent will go a little easier on you.' : 'Your level stays about the same.';
  }

  function countBad(game) {
    const n = reviewsOf(game).reviews.filter((r) => isBad(r) && r.why.tag !== 'subtle').length;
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
      const { state, fragile } = judgeStanding(pos, game.side, game.scores[i]);
      if (state === 'winning' && !fragile) return game.moves.slice(0, i);
    }
    return null;
  }

  // ---------- try a mistake again ----------
  // Whatever opens on top of the walk-through keeps this button at the left end of the bottom row, in every stage.
  const backToReview = (go, kind = '') => button('Back to review', go, `back ${kind}`);

  // With `inReview` it is a side step from the walk-through, which has the explanations already.
  function trainScreen(items, { back, backLabel, leave = back, leaveTo, offset = 0, onGrade = null, withLead = true, inReview = false }) {
    let leadPly = 0, forward = null;
    const leadText = h('p', {}), skipLead = actions(button('Skip', () => forward?.finish(), 'main')); // kept while moves play, so a tap is never lost
    let index = 0, item, base, original, before, review, attempt, stage, hint, clean, line;
    const me = {
      tab: 'fix', leave, leaveTo, start: () => load(0), mood: () => ({ right: 'spark', wrong: 'shock', fine: 'win', why: 'calm' }[stage] ?? 'think'),
      where: () => (offset + items.length > 1 ? `${offset + index + 1} of ${offset + items.length}` : item.number ? `${inReview ? 'Trying' : 'From'} move ${item.number}` : ''),
      close: () => { forward?.stop(); line?.stop(); }, room: () => forward?.room,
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
            tryTools()];
        }
        if (stage === 'fine') return [h('h2', {}, 'This one was fine after all'), h('p', {}, `The coach was wrong to mark ${you} as a mistake. It is off your list.`), actions(nextButton('main'))];
        if (stage === 'checking') return [h('h2', {}, 'Checking your move'), tryTools(true)];
        if (stage === 'wrong') {
          return [coachBox(attempt.review, told(attempt.review, 'You tried')), line?.render(),
            actions(inReview ? backToReview(back) : tool('explain', 'Explain it', explain), button('Try again', () => { line?.stop(); line = null; stage = 'try'; draw(me); }, 'main'))];
        }
        if (stage === 'right') {
          return [coachBox(attempt.review, told(attempt.review)), line?.render(),
            inReview ? actions(backToReview(back, 'main')) : actions(button("Why my first move didn't work", explain, 'main'), nextButton())];
        }
        return [coachBox(review, told(review)),
          line?.render(),
          HABITS[review.why.tag] ? h('p', { class: 'goal' }, h('strong', {}, 'Next time: '), HABITS[review.why.tag][1]) : null,
          actions(nextButton('main'))];
      },
    };
    const tryTools = (isOff = false) => actions(inReview ? backToReview(back) : null,
      tool('hint', hint < 0 ? 'Hint' : 'More help', () => { clean = false; hint = Math.min(2, hint + 1); draw(me); toTop(); }, isOff || !before || hint >= 2),
      inReview ? null : tool('explain', 'Explain it', explain, isOff || !before), withLead && item.moves.length ? tool('replay', 'Replay', playLead, isOff) : null);
    const told = ({ base: start, m }, did = 'You played') => ({ did: `${did} ${describeMove(start, m)}.`, onShow: show, shown: line?.label });
    function show(proof) { const isShown = line?.label === proof.title; line?.stop(); line = isShown ? null : playProof(proof, { start: base, side: base.turn, onChange: () => draw(me) }); draw(me); }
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
      index = i; item = items[i]; line = null; stage = 'try'; hint = -1; clean = true; before = null; attempt = null;
      base = replay(item.startFen, item.moves); original = base.findUci(item.played);
      if (withLead && item.moves.length) playLead(); else draw(me);
      const judged = await judge(item.startFen, [...item.moves, item.played]);
      if (index !== i || !isOpen(me)) return;
      review = judged; before = review.before;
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
      const at = index, judged = await judge(item.startFen, [...item.moves, moveToUci(m)]);
      if (!isOpen(me) || at !== index) return;
      const solved = judgePractice(judged, review ?? await judge(item.startFen, [...item.moves, item.played]));
      if (!isOpen(me) || at !== index) return;
      attempt.review = solved ?? judged;
      sound.play(solved ? 'right' : 'wrong');
      if (solved) twinkle(board, moveTo(m));
      if (solved) { stage = 'right'; grade(clean); }
      else { stage = 'wrong'; clean = false; const [proof] = attempt.review.proofs; if (proof?.kind === 'bad') show(proof); } // a better move is only shown on request
      say(attempt.review.why.title);
      draw(me);
    }
    function explain() {
      if (!review) return;
      if (stage !== 'right') grade(false);
      stage = 'why';
      show(review.proofs[0]);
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
    let ply = startPly === undefined ? 0 : withLead ? Math.max(0, startPly - LEAD_MOVES) : startPly, line = null, forward = null, arrivedAt = 0, isHeld = false;
    const { reviews, opening } = reviewsOf(game), last = game.moves.length - 1;
    const goTo = (p) => { forward?.stop(); forward = null; arrivedAt = 0; line?.stop(); line = null; ply = Math.max(0, Math.min(last, p)); draw(me); };
    const speed = speedButton(changeSpeed);
    const swings = swingsOf(game), track = gameGraph({ chances: chancesFor(game), highlights, labels: new Map(swings.map(({ ply, label }) => [ply, label])), moveNumber: (at) => moveNumber(game, at), goTo, onHold: (is) => { isHeld = is; goTo(ply); },
      faces: smallFaces(game.feel), beside: speed.el });
    showSpeed();
    function showSpeed() { speed.show(SPEEDS[store.data.speed], Object.keys(SPEEDS).indexOf(store.data.speed) + 1); }
    function changeSpeed() {
      store.data.speed = nextSpeed(store.data.speed); store.save();
      showSpeed(); say(`Speed: ${SPEEDS[store.data.speed]}`); forward?.repace(); line?.repace();
    }
    // These stay the same elements while the moves play, so a tap on them is never lost.
    const forwardTitle = h('h2', { class: 'turn' }), forwardText = h('p', {});
    // One short line for the move on the board, while the moves play and while a finger is on the timeline.
    function passing(title) {
      const pos = replay(game.startFen, game.moves.slice(0, ply));
      forwardTitle.textContent = title;
      forwardText.textContent = `${pos.turn === game.side ? 'You' : 'They'} played ${describeMove(pos, pos.findUci(game.moves[ply]))}.`;
      return [track.show(ply), forwardTitle, forwardText, showBar()];
    }
    // The bottom row is one row from start to finish. Only two things ever change in it: while a line plays, the way back
    // stands in for Previous and Next, and while the moves play the big button skips ahead.
    const steps = [tool('back', 'Previous', () => goTo(ply - 1)), tool('next', 'Next', () => goTo(ply + 1))], back = backToReview(closeLine);
    const onward = button('', goOn, 'main'), bar = h('div', { class: 'row actions walk' }), foot = h('div', { class: 'foot' }), others = tool('more', 'More', () => { if (forward) goTo(ply); openSheet('More', me.more()); });
    const nextStop = () => highlights.find((x) => x.ply > ply);
    function skipAhead() { forward?.finish(); arrivedAt = 0; }
    function goOn() {
      if (forward) return skipAhead();
      if (Date.now() - arrivedAt < JUST_ARRIVED_MS) return; // this tap was meant for "Skip ahead"
      if (ply === last && !line) return open(summaryScreen(game));
      if (ply === last) return closeLine();
      runTo(nextStop()?.ply ?? last);
    }
    // The coach's buttons stand right above that row, apart from his words: opening the reason or playing a line never moves them.
    function showBar(looks = null) {
      steps.forEach((step, i) => { step.disabled = ply === (i ? last : 0); step.classList.toggle('off', step.disabled); });
      onward.textContent = forward ? 'Skip ahead' : nextStop() ? 'Next highlight' : ply < last ? 'Play to the end' : 'Done';
      replaceChanged(bar, [...(line ? [back] : steps), onward, others]);
      replaceChanged(foot, [looks, bar].filter(Boolean));
      return foot;
    }
    function closeLine() { line?.stop(); line = null; draw(me); }
    function runTo(target) {
      goTo(ply);
      if (target <= ply) return;
      forward = new Forward({ from: ply, to: target,
        onStep: (at) => { ply = at; draw(me); },
        onDone: () => { forward = null; arrivedAt = Date.now(); draw(me); } });
      draw(me);
    }
    const showFrom = (start) => (proof) => { sheet.close(); if (line?.label === proof.title) return line.play(); line?.stop(); line = playProof(proof, { start, side: game.side, onChange: () => draw(me) }); draw(me); };
    const me = {
      tab: 'play', side: game.side, close: () => { forward?.stop(); line?.stop(); }, room: () => forward?.room, start: () => runTo(firstStop), leave: () => (line ? closeLine() : open(summaryScreen(game))),
      get leaveTo() { return line ? 'Review' : 'Summary'; },
      mood: () => { if (isHeld) return 'think'; const pos = replay(game.startFen, game.moves.slice(0, ply + 1)); return pos.outcome() ? endMood(pos, game.side) : forward ? 'think' : moodOf(reviews[ply]?.verdict); },
      where: () => { const at = highlights.findIndex((x) => x.ply === ply); const number = moveNumber(game, ply); return at >= 0 && !forward && !isHeld ? [h('span', { class: 'long' }, 'Highlight '), `${at + 1} of ${highlights.length}`, h('span', {}, `, move ${number}`)] : h('span', { class: 'long' }, `Move ${number}`); },
      view: () => {
        if (line) return { ...line.boardView(), flip: game.side === 1, onPick: () => line.pause() };
        const pos = replay(game.startFen, game.moves.slice(0, ply + 1)), review = reviews[ply];
        if (isHeld) return { pos, last: pos.undoMove[pos.ply - 1], flip: game.side === 1, isPassing: true };
        if (pos.outcome()) return { pos, last: pos.undoMove[pos.ply - 1], flip: game.side === 1, ...endMarks(pos, game.side) };
        if (forward) return { pos, last: pos.undoMove[pos.ply - 1], flip: game.side === 1, onPick: () => goTo(ply) }; // a tap stops here; the big button goes on
        return { pos, last: pos.undoMove[pos.ply - 1], flip: game.side === 1, stamp: review ? { square: moveTo(pos.undoMove[pos.ply - 1]), verdict: review.verdict, label: VERDICTS[review.verdict] } : null, ...pictureOf(review, pos) };
      },
      panel: () => {
        if (isHeld) return passing(track.brief(ply));
        if (forward) return passing(`On the way to move ${moveNumber(game, forward.to)}`);
        const base = replay(game.startFen, game.moves.slice(0, ply)), m = base.findUci(game.moves[ply]), review = reviews[ply];
        const after = base.clone(); after.make(m);
        const words = review ? yourMove(base, m, review) : theirMove(base, m, after);
        if (isBad(review)) store.markSeen(base.fen(), game.moves[ply]);
        return [
          track.show(ply),
          words,
          line?.render(),
          showBar(words.querySelector('.looks')),
        ];
      },
      more: () => {
        const after = replay(game.startFen, game.moves.slice(0, ply + 1));
        const { standing, el } = standingBox(after, game.side, game.scores[ply + 1], showFrom(after)), over = after.outcome();
        const canFinish = !over && !standing.fragile && ['winning', 'ahead'].includes(standing.state);
        return [
          h('h2', {}, 'About this game'),
          over ? null : el,
          canFinish ? button('Finish it from here', () => open(finishScreen({ startFen: game.startFen, moves: game.moves.slice(0, ply + 1), side: game.side, back: () => open(reviewScreen(game, ply)), leaveTo: 'Review' }))) : null,
          swings.length ? h('div', { class: 'stack' }, h('h3', {}, 'What decided the game'), h('ul', { class: 'games highlights' }, swings.map(({ ply: at, label }) => h('li', {}, h('button', { type: 'button', onclick: () => { sheet.close(); goTo(at); } }, h('strong', {}, label), h('span', {}, `Move ${moveNumber(game, at)}`)))))) : null,
          moveList(game, ply, (at) => { sheet.close(); goTo(at); }, highlights),
          opening ? h('p', { class: 'quiet' }, `Opening: ${opening}`) : null,
          soundChoice(),
          h('div', { class: 'row' }, copyLogButton(() => finishedLog(game, ply)), button('Back to the summary', () => open(summaryScreen(game)))),
        ];
      },
    };
    function yourMove(base, m, review) {
      const at = ply, onShow = showFrom(base);
      const followUp = async (first, title) => {
        const moves = await followUpLine(base, m, first);
        if (isOpen(me) && at === ply) onShow({ title, kind: 'best', moves });
      };
      return coachBox(review, { did: `You played ${describeMove(base, m)}.`, onShow, shown: line?.label, extra: [
        isBad(review) ? button('Let me find it', () => open(trainScreen([{ startFen: game.startFen, moves: game.moves.slice(0, ply), played: game.moves[ply], tag: review.why.tag, number: base.full }], { back: () => open(reviewScreen(game, ply)), backLabel: 'Back to review', leaveTo: 'Review', withLead: false, inReview: true }))) : null,
        review.bait && !review.proofs.some(({ title }) => title === 'If they take it') ? button('What if they take it?', () => followUp(review.bait, 'If they take it')) : null,
        review.threat ? button('What if they ignore it?', () => followUp(PASS, 'If they ignore it')) : null].filter(Boolean) });
    }
    function theirMove(base, m, after) {
      const did = `They played ${describeMove(base, m)}.`;
      if (after.outcome()) return h('div', { class: 'stack' }, h('p', {}, did), endBox(after, game.side));
      const chance = chanceAfter(game, ply, after);
      return chance ? coachBox(chance, { did, onShow: showFrom(after), shown: line?.label }) : h('p', {}, did);
    }
    return me;
  }

  // ---------- finish a winning position ----------
  // `ending` is set when it comes from the practice endings. Wherever a known method fits the pieces (src/ending-method.js),
  // the hints follow it, and the rival defends as well as he can.
  function finishScreen({ startFen, moves: from, side, back, leaveTo, ending = null }) {
    let moves = [...from], pos = replay(startFen, moves), last = 0, stage = 'play', slip = null, line = null, hint = -1, hints = null, tries = 1, isClean = true, boxBefore = 0;
    const wayBack = (kind) => (leaveTo === 'Review' ? backToReview(back, kind) : null), backButton = (kind) => wayBack(kind) ?? button(ending ? 'Back to endings' : 'Done', back, kind);
    const skill = skillForRating(opponentRating(store.data.player ?? newPlayer(STARTS.some.rating, START_SPREAD), 'hard'));
    const ask = (kind, list) => askEngine(`${kind} ${lookKey(startFen, list)}`, { kind, startFen, moves: list }, true);
    const me = {
      tab: 'play', side, start: next, close: () => line?.stop(), leave: back, leaveTo, where: () => ending?.name ?? 'Finish it', mood: () => ({ won: 'win', over: 'lose', stale: 'dizzy', slip: 'shock', thinking: 'think' }[stage] ?? 'calm'),
      view: () => (line ? { ...line.boardView(), flip: side === 1 } : ['won', 'over', 'stale'].includes(stage) ? { pos, last, flip: side === 1, ...endMarks(pos, side) } : {
        pos, last, flip: side === 1, canMove: stage === 'play' && pos.turn === side, onMove: play, marks: hint >= 0 ? hints[hint].squares : [],
        room: stage === 'play' && (hint >= 0 || boxBefore) && hasBox(pos, side) ? roomOf(pos, side) : [],
        arrows: hint >= 0 && hints[hint].arrow ? [{ from: parseSquare(hints[hint].arrow[0]), to: parseSquare(hints[hint].arrow[1]), kind: 'best' }] : [],
      }),
      panel: () => {
        if (stage === 'won') return [h('h2', {}, 'You finished it'), h('p', {}, explainEnd(pos, side).text), tries > 1 ? h('p', {}, `It took ${tries} tries.`) : null,
          ending ? actions(backButton(ending.demo ? '' : 'main'), ending.demo ? button('One more', () => playEnding(freshEnding(ending)), 'main') : null) : actions(backButton('main'), button('Do it again', restart))];
        if (stage === 'stale') return [endBox(pos, side), actions(wayBack(), button('Take it back', () => undo(), 'main'), button('Start over', restart))];
        if (stage === 'over') return [h('h2', {}, 'It got away'), h('p', {}, explainEnd(pos, side).text), actions(backButton(), button('Start over', restart, 'main'))];
        if (stage === 'slip') return [slip.isExact ? null : h('h2', {}, 'That lets them back in'), coachBox(slip, { did: `You played ${describeMove(slip.base, slip.m)}.`, onShow: show, shown: line?.label }), line?.render(), actions(wayBack(), button('Take it back', () => undo(), 'main'), button('Play on anyway', () => { line?.stop(); line = null; stage = 'play'; next(true); }))];
        const isOut = stage === 'play' && hint < 0 && boxBefore > 0;
        return [words(isOut), actions(wayBack(), tool('hint', hint < 0 ? 'Hint' : 'More help', showHint, stage !== 'play' || hint >= 2),
          ending?.demo ? tool('look', 'Show me how', () => endings.openDemo(ending, () => open(me)), stage === 'thinking') : null,
          isOut ? tool('undo', 'Take it back', () => undo(2)) : tool('replay', 'Start over', restart, stage === 'thinking'))];
      },
    };
    // One thing at a time: what was asked for, else what can go wrong, else the way to start, else how it stands.
    function words(isOut) {
      if (hint >= 0) return h('p', { class: 'hint' }, hints[hint].text);
      if (stage === 'thinking') return h('h2', { class: 'turn' }, 'They are thinking');
      const near = drawNear(pos);
      if (near) return [h('h2', {}, near.title), h('p', {}, near.text)];
      if (isOut) return [h('h2', {}, 'Their king got out'), h('p', {}, `Its box had ${boxBefore} squares. Now it has ${roomOf(pos, side).length}.`)];
      if (moves.length === from.length) return h('p', {}, ending ? ending.tip : 'You have the better position. Win it.');
      if (hasBox(pos, side)) { const { length } = roomOf(pos, side); return [h('h2', { class: 'turn' }, 'Your move'), h('p', {}, `Their king's box: ${length} ${length === 1 ? 'square' : 'squares'}.`)]; }
      return me.seen && !hasMethod(pos, side) ? standingWords(pos, side, me.seen) : h('h2', { class: 'turn' }, 'Your move');
    }
    async function next(skipCheck = false) {
      const end = pos.outcome();
      if (end) {
        const wasPlaying = stage !== 'won';
        stage = end.winner === side ? 'won' : end.reason === 'stalemate' ? 'stale' : 'over';
        if (stage !== 'won') isClean = false; else if (ending && wasPlaying) gradeEnding(store, ending, isClean);
        if (end.reason !== 'checkmate') sound.play('lose');
        say(explainEnd(pos, side).title);
        return draw(me);
      }
      draw(me);
      if (pos.turn === side) {
        const at = moves.length;
        if (hasMethod(pos, side)) return ask('method', [...moves]); // ready for a hint
        const seen = await analyze(startFen, [...moves], true);
        if (isOpen(me) && at === moves.length) { me.seen = seen; draw(me); }
        return;
      }
      stage = 'thinking'; boxBefore = 0; draw(me);
      const now = [...moves], isMethod = hasMethod(pos, side);
      if (moves.length > from.length && skipCheck !== true) {
        const found = await findSlip(now);
        if (!isOpen(me) || stage !== 'thinking') return;
        if (found?.verdict) { isClean = false; slip = found; stage = 'slip'; sound.play('wrong'); return slip.isExact ? draw(me) : show(slip.proofs[0]); } // the way to a queen is long, so the reason comes first
        boxBefore = found?.from ?? 0;
      }
      const reply = isMethod ? analyze(startFen, now, true).then(({ pv }) => pv[0]) : brain.run({ kind: 'play', startFen, moves: now, skill }, true);
      const [m] = await Promise.all([reply, new Promise((done) => setTimeout(done, BOT_PAUSE_MS)), taken.landed]);
      if (!isOpen(me) || stage !== 'thinking') return;
      stage = 'play';
      const box = boxBefore;
      apply(m);
      if (box && hasBox(pos, side) && roomOf(pos, side).length > box) boxBefore = box; // he used the way out
      next();
    }
    // What went wrong with the last move: a judgement when the win is in danger, { from } when only the box was opened, or null.
    async function findSlip(now) {
      const base = replay(startFen, now.slice(0, -1)), slipped = hasMethod(base, side) ? await ask('slip', now) : null;
      if (slipped?.kind === 'draw') return judgePawnSlip(base, base.findUci(now.at(-1)), slipped.line);
      if (isPawnEnding(base, side)) return null; // known exactly, so the engine's guess isn't needed
      const judged = await judge(startFen, now);
      return isBad(judged) && judged.loss >= 10 && !(judged.verdict === 'missed' && judged.scoreAfter >= 300) ? judged : slipped;
    }
    function show(proof) { const isShown = line?.label === proof.title; line?.stop(); line = isShown ? null : playProof(proof, { start: slip.base, history: replay(startFen, moves.slice(0, -1)), side, onChange: () => draw(me) }); draw(me); }
    function apply(m) { me.seen = null; boxBefore = 0; moves.push(moveToUci(m)); pos.make(m); last = m; hint = -1; hints = null; }
    function play(m) { apply(m); next(); }
    function goBackTo(list) { line?.stop(); line = null; moves = list; pos = replay(startFen, moves); last = 0; hint = -1; hints = null; boxBefore = 0; stage = 'play'; next(); }
    function undo(count = 1) { goBackTo(moves.slice(0, -count)); }
    function restart() { if (stage === 'thinking') return; tries++; isClean = false; goBackTo([...from]); }
    async function showHint() {
      if (!hints) {
        const at = moves.length, isMethod = hasMethod(pos, side), pv = isMethod ? [await ask('method', [...moves])] : (await analyze(startFen, [...moves], true)).pv;
        if (!isOpen(me) || stage !== 'play' || at !== moves.length || !pv.length) return;
        hints = hintsFor(pos, pv);
        if (isMethod) hints[0] = { text: stepOf(pos, pv[0]), squares: [] };
      }
      if (hint < 2) hint++;
      draw(me); toTop();
    }
    return me;
  }

  const playEnding = (ending) => open(finishScreen({ startFen: ending.fen, moves: [], side: ending.side, back: endings.openList, leaveTo: 'Endings', ending }));
  const endings = endingScreens({ store, open, draw, isOpen, say, actions, play: playEnding, leave: () => open(mistakesScreen()) });
  function endingFact() {
    const won = countWon(store);
    return ownEnding(store) ? 'From your own game' : won ? `${won} of ${ENDINGS.length} won` : 'Pick your pieces';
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
    const cards = store.openCards, due = store.dueCards(), tag = commonTag(store.ownCards.filter(({ place }) => place !== 'small'));
    const practice = (list) => () => open(trainScreen(list.slice(0, PRACTICE_SIZE).map(toItem), { back: () => open(mistakesScreen()), backLabel: 'Done', leaveTo: 'Practice' }));
    return {
      tab: 'fix', plain: true, idle: () => true,
      view: () => ({ pos: new Position() }),
      panel: () => [
        h('h2', {}, 'Practice'),
        tag ? h('p', { class: 'advice' }, HABITS[tag][2]) : null,
        tiles(
          tile({ picture: 'daily', name: `Daily ${DAILY_SIZE}`, fact: isDailyDone(store) ? `Done for today. ${DAILY_SIZE} more?` : `Puzzle level ${puzzleLevel(store)}`, onOpen: startDaily, isWide: true }),
          tile({ picture: 'endings', name: 'Endings', fact: endingFact(), onOpen: endings.openList }),
          tile({ picture: 'mistakes', name: 'Your mistakes', fact: due.length ? `${due.length} left` : cards.length ? 'All caught up' : 'None waiting', onOpen: practice(due.length ? due : cards), isOff: !cards.length }),
          tile({ picture: 'lesson', name: 'How the pieces move', fact: lessons.isStarted() ? 'Carry on' : 'The lesson', onOpen: () => lessons.openList(() => open(mistakesScreen())), isWide: true })),
      ],
    };
  }

  // ---------- bring in a game ----------
  function importScreen() {
    let error = '', side = 0;
    const text = h('textarea', { id: 'pgn', rows: 7, spellcheck: 'false', placeholder: '1. e4 e5 2. Nf3 Nc6 ...' });
    return {
      tab: 'progress', plain: true, view: () => ({ pos: new Position(), flip: side === 1 }),
      panel: () => [h('h2', {}, 'Bring in a game'), h('label', { for: 'pgn' }, 'Paste the moves (PGN) from chess.com or Lichess.'), text,
        choice('Which side were you?', [[0, 'White'], [1, 'Black']], side, (v) => { side = v; draw(); }, { kind: 'your-side', picture: sidePicture }),
        error ? h('p', { class: 'notice', role: 'alert' }, error) : null,
        h('div', { class: 'row pair' }, button('Review this game', () => {
          try {
            const { startFen, moves, tags } = parsePgn(text.value);
            const mine = tags.PlayerSide === 'Black' ? 1 : tags.PlayerSide === 'White' ? 0 : side; // a copied game log says so itself
            const title = tags.PlayerSide ? 'Copied game' : tags.White && tags.Black ? `${tags.White} against ${tags.Black}`.slice(0, 80) : 'Imported game';
            const result = { '1-0': 1 - mine, '0-1': mine, '1/2-1/2': 0.5 }[tags.Result] ?? null;
            const game = freshGame({ kind: 'import', startFen, moves, side: mine, title, result });
            store.data.games.unshift(game); store.save();
            openSummary(game, 'progress');
          } catch (e) { error = e.message; draw(); }
        }, 'main'), button('Cancel', () => open(settingsScreen())))],
    };
  }

  // ---------- progress ----------
  // Whoever won is on the picture, so the list can be read by the faces alone. After a draw both are.
  function winnerPicture({ kind, result, feel }) {
    if (kind === 'import' || result === null) return null;
    pickFriend(store.me.face);
    const rival = (mood) => drawRival(RIVAL_FORMS.includes(feel) ? feel : 'challenging', mood);
    const picture = h('span', { class: `winner ${result === 0.5 ? 'both' : ''}`, 'aria-hidden': 'true' });
    picture.innerHTML = result === 1 ? drawYou('win') : result === 0 ? rival('smug') : drawYou('side') + rival('side');
    return picture;
  }
  function gameRow(game) {
    const { kind, title, result, date, moves, feel, isGuided } = game, count = Math.ceil(moves.length / 2);
    const details = [feel ? FEELS[feel].name : '', `${count} ${count === 1 ? 'move' : 'moves'}`, isGuided ? 'helped' : ''].filter(Boolean).join(', ');
    return h('li', {}, h('button', { type: 'button', class: result === null || kind === 'import' ? '' : ['lost', 'drawn', 'won'][result * 2], onclick: () => openSummary(game, 'progress') }, winnerPicture(game),
      h('strong', {}, kind === 'import' ? title || 'Imported game' : result === null ? 'Game' : resultTag(result)),
      h('span', { class: 'date' }, shortDate(date)),
      h('span', { class: 'details' }, details)));
  }
  function progressScreen() {
    let isShowingAll = false;
    const { player, games } = store.data;
    const chart = player?.history.length > 1 ? levelChart({ history: player.history, games, openGame: (game) => openSummary(game, 'progress') }) : null, note = levelNote(player?.history ?? [], games);
    return {
      tab: 'progress', plain: true, isYours: true, view: () => (games[0] ? { pos: replay(games[0].startFen, games[0].moves), flip: games[0].side === 1 } : { pos: new Position() }),
      panel: () => [
        h('h2', {}, 'Your progress'),
        h('section', { class: 'box' }, chart ?? h('p', {}, player ? h('strong', {}, `Your level: ${player.rating}`) : 'Play a game to see your level.'),
          note ? h('p', { class: 'quiet' }, note) : null),
        h('div', { class: 'row pair doors' }, button('Settings', () => open(settingsScreen())), whatsNew.openButton(() => open(progressScreen()))),
        games.length ? h('ul', { class: 'games played' }, (isShowingAll ? games : games.slice(0, FIRST_GAMES)).map(gameRow)) : null,
        games.length > FIRST_GAMES && !isShowingAll ? button(`Show all ${games.length} games`, () => { isShowingAll = true; draw(); }, 'wide') : null,
        install.progressPart(() => open(progressScreen())),
        games.length ? h('div', { class: 'today' }, h('span', {}, 'Your games are only on this device.'), button('Save a backup', downloadBackup, 'small')) : null,
      ],
    };
  }
  function downloadBackup() {
    const link = h('a', { href: URL.createObjectURL(new Blob([store.backup()], { type: 'application/json' })), download: `pon-chess-backup-${new Date().toLocaleDateString('sv')}.json` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }

  // Progress is about the player and their games. What changes how the app behaves, and what is rarely needed, is here.
  function settingsScreen() {
    let message = '';
    const file = h('input', { type: 'file', id: 'restore', accept: '.json,application/json', class: 'sr', onchange: async () => {
      try {
        const [picked] = file.files;
        if (!picked) return;
        if (picked.size > 12e6) throw new Error('That file is too big to be a backup.');
        const text = await picked.text();
        file.value = ''; // so the same file can be picked again
        const problem = restoreText(text, true);
        if (problem) throw new Error(problem);
      } catch (e) { message = e.message; draw(); }
    } });
    return {
      tab: 'progress', plain: true, view: () => ({ pos: new Position() }),
      panel: () => [
        h('h2', {}, 'Settings'),
        playChoices((value) => { store.data.coach = value; store.save(); draw(); }),
        choice('Look', Object.entries(LOOKS).map(([key, { name, swatch }]) => [key, name, undefined, swatch]), store.data.look, (key) => { store.data.look = key; store.save(); wearLook(key); draw(); }),
        speedChoice(),
        h('section', { class: 'box' }, h('h3', {}, 'Is your level off?'), button('Take the placement test', () => open(placementScreen('Settings')), 'wide')),
        install.settingsPart(() => open(settingsScreen())),
        h('section', { class: 'box' }, h('h3', {}, 'Your games'), h('p', {}, 'They are only on this device. Clearing browser data erases them.'),
          h('div', { class: 'row pair' }, button('Save a backup', downloadBackup), button('Restore a backup', () => { message = store.isShared ? 'Nothing changes yet.' : 'This replaces what is on this device.'; draw(); })),
          message ? h('p', { class: 'notice' }, message, ' ', h('label', { for: 'restore', class: 'btn small' }, 'Choose file')) : null, file,
          button('Bring in a game', () => open(importScreen()), 'wide')),
        h('p', { class: 'offline' }, offline.text(), offline.version ? ` Version ${offline.version.slice(0, 6)}.` : null),
        actions(button('Back to progress', () => open(progressScreen()), 'main wide')),
      ],
    };
  }

  offline.isIdle = () => screen?.idle?.() === true;
  installer.onChange(() => { if (screen?.plain && !sheet.open) draw(); });
  offline.onChange(() => { if (['play', 'progress'].includes(screen?.tab)) draw(); });
  const wasHere = () => { saveNow(); if (!screen.isAsking) store.touch(); };
  addEventListener('pagehide', wasHere);
  // After a break, ask who is playing before anything can count for the wrong person.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') wasHere();
    else if (!screen.isAsking && store.shouldAsk() && screen.idle?.()) open(people.who({ isAsking: true }));
  });
  countLeftovers();
  open(store.shouldAsk() ? people.who({ isAsking: true }) : home());
}
