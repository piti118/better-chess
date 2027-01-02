// Everything the app remembers lives on this device. A backup file can carry it elsewhere.
// Each player's progress has a key of its own. The first player keeps the key from before there were several, so nobody's
// progress ever had to move, and the list of players is only written once there is something to say in it.
import { Position, START_FEN } from './chess.js';
import { replay } from './engine.js';
import { cleanPlayers, nextFace, newId, FIRST, MAX_PLAYERS } from './players.js';
import { FEELS, MAX_RATING, START_SPREAD } from './player.js';
import { DEFAULT_SPEED, SPEEDS } from './pace.js';

// How high a puzzle level can go, and how many solved puzzles are remembered.
export const MAX_PUZZLE_LEVEL = 3000, MAX_DONE = 2000;
const KEY = 'better-chess', LIST_KEY = 'better-chess/players', VERSION = 1, BACKUP_VERSION = 2, MAX_GAMES = 60, MAX_CARDS = 200;
const DAY = 24 * 60 * 60 * 1000, BREAK_MS = 5 * 60 * 1000;
// Days until a solved mistake comes back. It is learned after the last step.
export const INTERVALS = [1, 3, 7, 21];

export const DEFAULT_LOOK = 'sky', LOOK_NAMES = ['sky', 'festival', 'forest', 'ink', 'classic'];
// Which captures are played as a battle.
export const BATTLES = ['all', 'important', 'off'];
export const emptyData = () => ({ version: VERSION, look: DEFAULT_LOOK, battles: 'all', speed: DEFAULT_SPEED, player: null, helped: null, feel: 'challenging', side: 'random', sound: true, coach: 'full', checks: 0, endings: 0, endingsWon: [], hasCastled: false, knowsSigns: false, lesson: { at: '', isDone: false }, daily: { day: '', days: 0, free: 0, mate: 0, level: null, answers: 0, done: [] }, games: [], cards: [], current: null });

const isObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNumber = (x, low, high) => typeof x === 'number' && Number.isFinite(x) && x >= low && x <= high;
const isText = (x, max) => typeof x === 'string' && x.length <= max;
const isUciList = (x) => Array.isArray(x) && x.length <= 600 && x.every((m) => /^[a-h][1-8][a-h][1-8][nbrq]?$/.test(m));

// The help the player asked for in a game: what, and after how many half-moves.
const HELP_KINDS = ['hint', 'check', 'takeback', 'plan'];
const cleanHelp = (list) => (Array.isArray(list) ? list.slice(0, 1000) : []).filter((x) => isObject(x) && HELP_KINDS.includes(x.kind) && isNumber(x.ply, 0, 600)).map(({ kind, ply }) => ({ kind, ply }));

function cleanGame(game) {
  if (!isObject(game) || !isUciList(game.moves) || !isText(game.startFen, 100)) return null;
  try { replay(game.startFen, game.moves); } catch { return null; }
  const text = (x, max = 80) => (isText(x, max) ? x : '');
  // Engine results are recomputed rather than trusted when they do not fit the game.
  const scores = Array.isArray(game.scores) && game.scores.length === game.moves.length + 1 && game.scores.every(isAnalysis) ? game.scores : null;
  // Reviews used to call every position that came up before a draw, a plain 0. Those games are gone over again when opened.
  const knowsRepeats = game.knowsRepeats === true, isStale = scores !== null && !knowsRepeats && game.isChecked === true && scores.slice(1, -1).some(({ score }) => score === 0);
  return {
    id: text(game.id, 40) || crypto.randomUUID(), date: isNumber(game.date, 0, 1e14) ? game.date : Date.now(),
    startFen: game.startFen, moves: game.moves, side: game.side === 1 ? 1 : 0,
    kind: game.kind === 'import' ? 'import' : 'play', feel: FEELS[game.feel] ? game.feel : null,
    opponent: isNumber(game.opponent, 0, MAX_RATING) ? game.opponent : null, title: text(game.title),
    result: [0, 0.5, 1].includes(game.result) ? game.result : null, reason: text(game.reason),
    takebacks: isNumber(game.takebacks, 0, 1000) ? game.takebacks : 0, help: cleanHelp(game.help), isGuided: game.isGuided === true, counted: game.counted === true, isChecked: game.isChecked === true && !isStale, knowsRepeats,
    // The player's level before and after, where this game changed it.
    level: Array.isArray(game.level) && game.level.length === 2 && game.level.every((x) => isNumber(x, 0, MAX_RATING)) ? game.level : null,
    scores: isStale ? null : scores,
    looks: cleanLooks(game.looks, game.moves.length),
  };
}

const isAnalysis = (a) => isObject(a) && isNumber(a.score, -30000, 30000) && Array.isArray(a.pv) && a.pv.length <= 12 && a.pv.every(Number.isInteger);

// What the engine has seen so far of a game whose review was cut short, by ply: { quick, long }.
function cleanLooks(looks, last) {
  if (!isObject(looks)) return null;
  const clean = (seen) => Object.fromEntries(Object.entries(isObject(seen) ? seen : {}).filter(([ply, view]) => /^\d{1,3}$/.test(ply) && Number(ply) <= last && isAnalysis(view)));
  return { quick: clean(looks.quick), long: clean(looks.long) };
}

// Where a mistake of the player's own stands: to practice, or out of the way because it was small, was gone over in a
// review, or is from long ago. Cards from before there were places have none until src/mistakes.js gives them one.
const PLACES = ['open', 'small', 'seen', 'old'];

function cleanCard(card) {
  if (!isObject(card) || !isText(card.fen, 100) || !isUciList([card.move])) return null;
  const kind = ['puzzle', 'mate', 'free'].includes(card.kind) ? card.kind : 'own';
  try {
    const pos = new Position(card.fen), m = pos.findUci(card.move);
    if (m === null) return null;
    pos.make(m);
    // Early releases could save a checkmate as a mistake.
    if (kind === 'own' && pos.outcome()?.reason === 'checkmate') return null;
  } catch { return null; }
  return { fen: card.fen, move: card.move, tag: isText(card.tag, 20) ? card.tag : 'line', kind, step: isNumber(card.step, 0, INTERVALS.length) ? card.step : 0, due: isNumber(card.due, 0, 1e14) ? card.due : 0, ...(kind === 'own' && { place: PLACES.includes(card.place) ? card.place : '' }) };
}

// Accepts saved data or a backup file. Keeps what is valid and drops the rest.
export function cleanData(raw) {
  if (!isObject(raw) || raw.version !== VERSION) throw new Error('This is not a Pon Chess backup.');
  const data = emptyData(), { player } = raw;
  if (isObject(player) && isNumber(player.rating, 0, MAX_RATING) && isNumber(player.games, 0, 1e6)) {
    data.player = { rating: player.rating, spread: isNumber(player.spread, 1, 1000) ? player.spread : START_SPREAD, games: player.games, history: Array.isArray(player.history) ? player.history.filter((r) => isNumber(r, 0, MAX_RATING)).slice(-200) : [] };
  }
  const { helped } = raw;
  if (data.player && isObject(helped) && isNumber(helped.rating, 0, MAX_RATING) && isNumber(helped.spread, 1, 1000) && isNumber(helped.games, 0, 1e6)) data.helped = { rating: helped.rating, spread: helped.spread, games: helped.games };
  if (FEELS[raw.feel]) data.feel = raw.feel;
  if ([0, 1, 'random'].includes(raw.side)) data.side = raw.side;
  if (['full', 'marks', 'off'].includes(raw.coach)) data.coach = raw.coach;
  if (Number.isInteger(raw.checks) && isNumber(raw.checks, 0, 1e6)) data.checks = raw.checks;
  if (Number.isInteger(raw.endings) && isNumber(raw.endings, 0, 1e6)) data.endings = raw.endings;
  if (Array.isArray(raw.endingsWon)) data.endingsWon = [...new Set(raw.endingsWon.filter((id) => isText(id, 20)))].slice(0, 30);
  if (isObject(raw.daily)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw.daily.day)) data.daily.day = raw.daily.day;
    for (const key of ['days', 'free', 'mate', 'answers']) if (Number.isInteger(raw.daily[key]) && isNumber(raw.daily[key], 0, 1e6)) data.daily[key] = raw.daily[key];
    if (isNumber(raw.daily.level, 0, MAX_PUZZLE_LEVEL)) data.daily.level = raw.daily.level;
    if (Array.isArray(raw.daily.done)) data.daily.done = raw.daily.done.filter((id) => isText(id, 20)).slice(0, MAX_DONE);
  }
  if (LOOK_NAMES.includes(raw.look)) data.look = raw.look;
  if (BATTLES.includes(raw.battles)) data.battles = raw.battles;
  if (Object.hasOwn(SPEEDS, raw.speed)) data.speed = raw.speed;
  if (raw.sound === false) data.sound = false;
  // `at` is the step to carry on with, by name, so steps can be added later.
  if (isObject(raw.lesson)) data.lesson = { at: isText(raw.lesson.at, 40) ? raw.lesson.at : '', isDone: raw.lesson.isDone === true };
  if (raw.hasCastled === true) data.hasCastled = true;
  if (raw.knowsSigns === true) data.knowsSigns = true;
  if (Array.isArray(raw.games)) data.games = raw.games.slice(0, MAX_GAMES).map(cleanGame).filter(Boolean);
  if (Array.isArray(raw.cards)) data.cards = raw.cards.slice(0, MAX_CARDS).map(cleanCard).filter(Boolean);
  data.current = cleanGame(raw.current);
  return data;
}

const keyOf = (id) => (id === FIRST ? KEY : `${KEY}/player/${id}`);

// Reads a backup file: { players: [{ id, name, face, data }], playing }. Files from before there were players hold one, without a name.
export function readBackup(text) {
  const raw = JSON.parse(text);
  if (!isObject(raw) || raw.version !== BACKUP_VERSION) return { players: [{ id: FIRST, name: '', face: nextFace([]), data: cleanData(raw) }], playing: FIRST };
  const { players, playing } = cleanPlayers(raw), found = Array.isArray(raw.players) ? raw.players : [];
  if (!found.length || found.length !== players.length) throw new Error('This is not a Pon Chess backup.');
  return { players: players.map((player) => ({ ...player, data: cleanData(found.find((x) => x.id === player.id)?.data) })), playing };
}

export class Store {
  constructor(storage) {
    this.storage = storage; this.saves = true;
    const { players, playing, seenAt } = this.readList();
    this.players = players; this.id = playing; this.seenAt = seenAt;
    this.data = this.dataOf(playing);
  }

  readList() {
    try { return cleanPlayers(JSON.parse(this.storage.getItem(LIST_KEY))); } catch { return cleanPlayers(null); }
  }
  // What someone has saved, or a fresh start.
  dataOf(id) {
    if (id === this.id && this.data) return this.data;
    try {
      const text = this.storage.getItem(keyOf(id));
      if (text) return cleanData(JSON.parse(text));
    } catch { /* what can't be read counts as nothing */ }
    return emptyData();
  }

  // Returns false when the device refuses to save, so the screen can say so.
  save() {
    const { data } = this;
    data.games = data.games.slice(0, MAX_GAMES);
    data.cards = data.cards.slice(0, MAX_CARDS);
    for (let keep = data.games.length; ; keep = Math.floor(keep / 2)) {
      try { this.storage.setItem(keyOf(this.id), JSON.stringify({ ...data, games: data.games.slice(0, keep) })); return (this.saves = true); }
      catch { if (keep === 0) return (this.saves = false); }
    }
  }

  // ---------- players ----------
  get me() { return this.players.find(({ id }) => id === this.id); }
  // Nothing here that anyone could miss.
  get isEmpty() { const { player, games, cards, current, lesson } = this.data; return !this.isShared && !player && !games.length && !cards.length && !current && !lesson.at && !lesson.isDone; }
  get isShared() { return this.players.length > 1; }
  get isFull() { return this.players.length >= MAX_PLAYERS; }

  // Writes the list, or changes nothing at all when the device refuses.
  setPlayers(players, playing = this.id) {
    try { this.storage.setItem(LIST_KEY, JSON.stringify({ players, playing, seenAt: this.seenAt })); } catch { return false; }
    this.players = players;
    return true;
  }
  // The sound belongs to the room the phone is in, so it stays as it is when somebody else plays.
  switchTo(id) {
    if (id === this.id || !this.players.some((player) => player.id === id)) return;
    const { sound } = this.data, data = this.dataOf(id), isNews = data.sound !== sound;
    this.id = id; this.data = data; data.sound = sound;
    if (isNews) this.save();
    this.setPlayers(this.players);
  }
  // Returns the new player, or null when there is no room. The one who is playing stays the same.
  addPlayer({ name, face }, data = { ...emptyData(), look: this.data.look }) {
    if (this.isFull) return null;
    const player = { id: newId(this.players), name, face };
    try { this.storage.setItem(keyOf(player.id), JSON.stringify(data)); } catch { return null; }
    if (this.setPlayers([...this.players, player])) return player;
    this.storage.removeItem(keyOf(player.id));
    return null;
  }
  editPlayer(id, { name, face }) { return this.setPlayers(this.players.map((player) => (player.id === id ? { ...player, name, face } : player))); }
  // Takes the player out of the list first, so nothing half deleted can ever be opened.
  removePlayer(id) {
    const rest = this.players.filter((player) => player.id !== id);
    if (!rest.length || rest.length === this.players.length) return false;
    if (id === this.id) this.switchTo(rest[0].id);
    if (!this.setPlayers(rest)) return false;
    this.storage.removeItem(keyOf(id));
    return true;
  }

  // Remembers that the app was in use just now. With one player there is nobody to mix up, so nothing is written.
  touch(now = Date.now()) { if (this.isShared) { this.seenAt = now; this.setPlayers(this.players); } }
  // After a break, whoever picks up the phone may be someone else.
  shouldAsk(now = Date.now()) { return this.isShared && Math.abs(now - this.seenAt) > BREAK_MS; }

  // ---------- backups ----------
  backup() { return JSON.stringify({ version: BACKUP_VERSION, playing: this.id, players: this.players.map((player) => ({ ...player, data: this.dataOf(player.id) })) }); }
  // Puts someone's progress in the place of what the current player has here.
  replaceMine(data) { this.data = data; return this.save(); }
  // Puts back everyone from a backup, in place of everyone here. If they don't all fit, everything stays as it was.
  restoreAll({ players, playing }) {
    const keys = [LIST_KEY, ...new Set([...this.players, ...players].map(({ id }) => keyOf(id)))], before = keys.map((key) => [key, this.storage.getItem(key)]);
    const clear = () => { for (const key of keys) this.storage.removeItem(key); };
    try {
      clear();
      for (const { id, data } of players) this.storage.setItem(keyOf(id), JSON.stringify(data));
      this.storage.setItem(LIST_KEY, JSON.stringify({ players: players.map(({ id, name, face }) => ({ id, name, face })), playing, seenAt: Date.now() }));
    } catch {
      clear();
      for (const [key, text] of before) if (text !== null) this.storage.setItem(key, text);
      return false;
    }
    this.seenAt = Date.now(); this.data = null;
    this.players = players.map(({ id, name, face }) => ({ id, name, face })); this.id = playing;
    this.data = this.dataOf(playing);
    return true;
  }

  // `kind` is 'own' for the player's own mistakes, which are due at once. A missed puzzle waits a day: 'puzzle', with its
  // id as the tag, or 'mate' and 'free' with the right move, from the first version.
  addCard(fen, move, tag, kind = 'own', now = Date.now()) {
    const same = this.data.cards.find((c) => c.fen === fen);
    if (same && (kind !== 'own' || same.kind !== 'own' || same.place === 'open')) return;
    if (same) this.data.cards = this.data.cards.filter((c) => c !== same); // it happened again, so it is worth another look
    this.data.cards.unshift({ fen, move, tag, kind, step: 0, due: kind === 'own' ? now : now + DAY, ...(kind === 'own' && { place: 'open' }) });
  }
  // The player has gone over this mistake with the coach, so it doesn't have to wait for them any more.
  markSeen(fen, move) {
    const card = this.openCards.find((c) => c.fen === fen && c.move === move);
    if (card) { card.place = 'seen'; this.save(); }
  }

  removeCard(card) { this.data.cards = this.data.cards.filter((c) => c !== card); this.save(); }

  get ownCards() { return this.data.cards.filter((c) => c.kind === 'own'); }
  isDue(card, now) { return card.step < INTERVALS.length && card.due <= now; }
  get openCards() { return this.ownCards.filter((c) => c.place === 'open'); }
  dueCards(now = Date.now()) { return this.openCards.filter((c) => this.isDue(c, now)); }
  duePuzzles(now = Date.now()) { return this.data.cards.filter((c) => c.kind !== 'own' && this.isDue(c, now)); }

  // Solving a card on the first try moves it on; anything else brings it back tomorrow.
  gradeCard(card, firstTry, now = Date.now()) {
    card.due = now + INTERVALS[firstTry ? card.step : 0] * DAY;
    card.step = firstTry ? card.step + 1 : 0;
    this.save();
  }
}

export const freshGame = (fields) => ({ id: crypto.randomUUID(), date: Date.now(), startFen: START_FEN, moves: [], side: 0, kind: 'play', feel: null, opponent: null, title: '', result: null, reason: '', takebacks: 0, help: [], isGuided: false, knowsRepeats: false, counted: false, isChecked: false, level: null, scores: null, looks: null, ...fields });
