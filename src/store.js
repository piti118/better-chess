// Everything the app remembers lives on this device, under one key. A backup file can carry it elsewhere.
import { Position, START_FEN } from './chess.js';
import { replay } from './engine.js';
import { FEELS, MAX_RATING, START_SPREAD } from './player.js';

const KEY = 'better-chess', VERSION = 1, MAX_GAMES = 60, MAX_CARDS = 200;
const DAY = 24 * 60 * 60 * 1000;
// Days until a solved mistake comes back. It is learned after the last step.
export const INTERVALS = [1, 3, 7, 21];

export const emptyData = () => ({ version: VERSION, player: null, feel: 'challenging', side: 'random', sound: true, coach: 'full', games: [], cards: [], current: null });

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
    takebacks: isNumber(game.takebacks, 0, 1000) ? game.takebacks : 0, counted: game.counted === true,
    // Engine results are recomputed rather than trusted when they do not fit the game.
    scores: Array.isArray(game.scores) && game.scores.length === game.moves.length + 1 && game.scores.every(isAnalysis) ? game.scores : null,
  };
}

const isAnalysis = (a) => isObject(a) && isNumber(a.score, -30000, 30000) && Array.isArray(a.pv) && a.pv.length <= 12 && a.pv.every(Number.isInteger);

function cleanCard(card) {
  if (!isObject(card) || !isText(card.fen, 100) || !isUciList([card.move])) return null;
  try { if (new Position(card.fen).findUci(card.move) === null) return null; } catch { return null; }
  return { fen: card.fen, move: card.move, tag: isText(card.tag, 20) ? card.tag : 'line', step: isNumber(card.step, 0, INTERVALS.length) ? card.step : 0, due: isNumber(card.due, 0, 1e14) ? card.due : 0 };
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
  if (raw.sound === false) data.sound = false;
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

  addCard(fen, move, tag) {
    if (this.data.cards.some((c) => c.fen === fen)) return;
    this.data.cards.unshift({ fen, move, tag, step: 0, due: Date.now() });
  }

  dueCards(now = Date.now()) { return this.data.cards.filter((c) => c.step < INTERVALS.length && c.due <= now); }

  // Solving a card on the first try moves it on; anything else brings it back tomorrow.
  gradeCard(card, firstTry, now = Date.now()) {
    card.due = now + INTERVALS[firstTry ? card.step : 0] * DAY;
    card.step = firstTry ? card.step + 1 : 0;
    this.save();
  }
}

export const freshGame = (fields) => ({ id: crypto.randomUUID(), date: Date.now(), startFen: START_FEN, moves: [], side: 0, kind: 'play', feel: null, opponent: null, title: '', result: null, reason: '', takebacks: 0, counted: false, scores: null, ...fields });
