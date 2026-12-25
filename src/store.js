// Everything the app remembers lives on this device, under one key. A backup file can carry it elsewhere.
import { Position, START_FEN } from './chess.js';
import { replay } from './engine.js';
import { FEELS, MAX_RATING, START_SPREAD } from './player.js';

const KEY = 'better-chess', VERSION = 1, MAX_GAMES = 60, MAX_CARDS = 200;
const DAY = 24 * 60 * 60 * 1000;
// Days until a solved mistake comes back. It is learned after the last step.
export const INTERVALS = [1, 3, 7, 21];

export const DEFAULT_LOOK = 'sky', LOOK_NAMES = ['sky', 'festival', 'forest', 'ink', 'classic'];
export const emptyData = () => ({ version: VERSION, look: DEFAULT_LOOK, player: null, feel: 'challenging', side: 'random', sound: true, coach: 'full', checks: 0, endings: 0, hasCastled: false, lesson: { at: '', isDone: false }, daily: { day: '', days: 0, free: 0, mate: 0 }, games: [], cards: [], current: null });

const isObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNumber = (x, low, high) => typeof x === 'number' && Number.isFinite(x) && x >= low && x <= high;
const isText = (x, max) => typeof x === 'string' && x.length <= max;
const isUciList = (x) => Array.isArray(x) && x.length <= 600 && x.every((m) => /^[a-h][1-8][a-h][1-8][nbrq]?$/.test(m));

function cleanGame(game) {
  if (!isObject(game) || !isUciList(game.moves) || !isText(game.startFen, 100)) return null;
  try { replay(game.startFen, game.moves); } catch { return null; }
  const text = (x, max = 80) => (isText(x, max) ? x : '');
  return {
    id: text(game.id, 40) || crypto.randomUUID(), date: isNumber(game.date, 0, 1e14) ? game.date : Date.now(),
    startFen: game.startFen, moves: game.moves, side: game.side === 1 ? 1 : 0,
    kind: game.kind === 'import' ? 'import' : 'play', feel: FEELS[game.feel] ? game.feel : null,
    opponent: isNumber(game.opponent, 0, MAX_RATING) ? game.opponent : null, title: text(game.title),
    result: [0, 0.5, 1].includes(game.result) ? game.result : null, reason: text(game.reason),
    takebacks: isNumber(game.takebacks, 0, 1000) ? game.takebacks : 0, counted: game.counted === true, isChecked: game.isChecked === true,
    // Engine results are recomputed rather than trusted when they do not fit the game.
    scores: Array.isArray(game.scores) && game.scores.length === game.moves.length + 1 && game.scores.every(isAnalysis) ? game.scores : null,
  };
}

const isAnalysis = (a) => isObject(a) && isNumber(a.score, -30000, 30000) && Array.isArray(a.pv) && a.pv.length <= 12 && a.pv.every(Number.isInteger);

function cleanCard(card) {
  if (!isObject(card) || !isText(card.fen, 100) || !isUciList([card.move])) return null;
  const kind = ['mate', 'free'].includes(card.kind) ? card.kind : 'own';
  try {
    const pos = new Position(card.fen), m = pos.findUci(card.move);
    if (m === null) return null;
    pos.make(m);
    // Early releases could save a checkmate as a mistake.
    if (kind === 'own' && pos.outcome()?.reason === 'checkmate') return null;
  } catch { return null; }
  return { fen: card.fen, move: card.move, tag: isText(card.tag, 20) ? card.tag : 'line', kind, step: isNumber(card.step, 0, INTERVALS.length) ? card.step : 0, due: isNumber(card.due, 0, 1e14) ? card.due : 0 };
}

// Accepts saved data or a backup file. Keeps what is valid and drops the rest.
export function cleanData(raw) {
  if (!isObject(raw) || raw.version !== VERSION) throw new Error('This is not a Better Chess backup.');
  const data = emptyData(), { player } = raw;
  if (isObject(player) && isNumber(player.rating, 0, MAX_RATING) && isNumber(player.games, 0, 1e6)) {
    data.player = { rating: player.rating, spread: isNumber(player.spread, 1, 1000) ? player.spread : START_SPREAD, games: player.games, history: Array.isArray(player.history) ? player.history.filter((r) => isNumber(r, 0, MAX_RATING)).slice(-200) : [] };
  }
  if (FEELS[raw.feel]) data.feel = raw.feel;
  if ([0, 1, 'random'].includes(raw.side)) data.side = raw.side;
  if (['full', 'marks', 'off'].includes(raw.coach)) data.coach = raw.coach;
  if (Number.isInteger(raw.checks) && isNumber(raw.checks, 0, 1e6)) data.checks = raw.checks;
  if (Number.isInteger(raw.endings) && isNumber(raw.endings, 0, 1e6)) data.endings = raw.endings;
  if (isObject(raw.daily)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw.daily.day)) data.daily.day = raw.daily.day;
    for (const key of ['days', 'free', 'mate']) if (Number.isInteger(raw.daily[key]) && isNumber(raw.daily[key], 0, 1e6)) data.daily[key] = raw.daily[key];
  }
  if (LOOK_NAMES.includes(raw.look)) data.look = raw.look;
  if (raw.sound === false) data.sound = false;
  // `at` is the step to carry on with, by name, so steps can be added later.
  if (isObject(raw.lesson)) data.lesson = { at: isText(raw.lesson.at, 40) ? raw.lesson.at : '', isDone: raw.lesson.isDone === true };
  if (raw.hasCastled === true) data.hasCastled = true;
  if (Array.isArray(raw.games)) data.games = raw.games.slice(0, MAX_GAMES).map(cleanGame).filter(Boolean);
  if (Array.isArray(raw.cards)) data.cards = raw.cards.slice(0, MAX_CARDS).map(cleanCard).filter(Boolean);
  data.current = cleanGame(raw.current);
  return data;
}

export class Store {
  constructor(storage) {
    this.storage = storage; this.data = emptyData(); this.saves = true;
    try {
      const text = storage.getItem(KEY);
      if (text) this.data = cleanData(JSON.parse(text));
    } catch { this.broken = true; }
  }

  // Returns false when the device refuses to save, so the screen can say so.
  save() {
    const { data } = this;
    data.games = data.games.slice(0, MAX_GAMES);
    data.cards = data.cards.slice(0, MAX_CARDS);
    for (let keep = data.games.length; ; keep = Math.floor(keep / 2)) {
      try { this.storage.setItem(KEY, JSON.stringify({ ...data, games: data.games.slice(0, keep) })); return (this.saves = true); }
      catch { if (keep === 0) return (this.saves = false); }
    }
  }

  backup() { return JSON.stringify(this.data); }
  restore(text) { this.data = cleanData(JSON.parse(text)); return this.save(); }

  // `kind` is 'own' for the player's own mistakes, which are due at once. A missed puzzle ('mate' or 'free',
  // with the right move) waits a day.
  addCard(fen, move, tag, kind = 'own', now = Date.now()) {
    if (this.data.cards.some((c) => c.fen === fen)) return;
    this.data.cards.unshift({ fen, move, tag, kind, step: 0, due: kind === 'own' ? now : now + DAY });
  }

  removeCard(card) { this.data.cards = this.data.cards.filter((c) => c !== card); this.save(); }

  get ownCards() { return this.data.cards.filter((c) => c.kind === 'own'); }
  isDue(card, now) { return card.step < INTERVALS.length && card.due <= now; }
  dueCards(now = Date.now()) { return this.ownCards.filter((c) => this.isDue(c, now)); }
  duePuzzles(now = Date.now()) { return this.data.cards.filter((c) => c.kind !== 'own' && this.isDue(c, now)); }

  // Solving a card on the first try moves it on; anything else brings it back tomorrow.
  gradeCard(card, firstTry, now = Date.now()) {
    card.due = now + INTERVALS[firstTry ? card.step : 0] * DAY;
    card.step = firstTry ? card.step + 1 : 0;
    this.save();
  }
}

export const freshGame = (fields) => ({ id: crypto.randomUUID(), date: Date.now(), startFen: START_FEN, moves: [], side: 0, kind: 'play', feel: null, opponent: null, title: '', result: null, reason: '', takebacks: 0, counted: false, isChecked: false, scores: null, ...fields });
