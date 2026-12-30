// The people who share this device. The list says who they are; what each of them has done is in store.js.
import { FACE_NAMES, faceName } from './player-faces.js';

export const FIRST = 'first', MAX_PLAYERS = 6, MAX_NAME = 16;

const cleanName = (name) => (typeof name === 'string' ? [...name.replace(/\s+/g, ' ').trim()].slice(0, MAX_NAME).join('').trim() : '');
// The faces nobody has yet. There are more faces than places, so there is always one left.
export const freeFaces = (players) => FACE_NAMES.filter((face) => !players.some((player) => player.face === face));
export const nextFace = (players) => freeFaces(players)[0];
// Someone who types no name is called after their face. A second Zuzu becomes "Zuzu 2".
export function nameFor(typed, face, others) {
  const name = cleanName(typed) || faceName(face), isTaken = (x) => others.some((other) => other.name.toLowerCase() === x.toLowerCase());
  for (let n = 1; ; n++) {
    const end = n > 1 ? ` ${n}` : '', option = `${[...name].slice(0, MAX_NAME - end.length).join('')}${end}`;
    if (!isTaken(option)) return option;
  }
}
export function newId(players) {
  for (;;) {
    const id = Math.random().toString(36).slice(2, 10);
    if (id && !players.some((player) => player.id === id)) return id;
  }
}

// Reads a saved list. Whoever plays alone and has no name never picked a face either, so they get the first one. Without one there is a single player who hasn't picked a name.
export function cleanPlayers(raw) {
  const players = [];
  for (const entry of Array.isArray(raw?.players) ? raw.players : []) {
    if (typeof entry?.id !== 'string' || !/^[a-z0-9]{1,12}$/.test(entry.id) || players.some(({ id }) => id === entry.id) || players.length === MAX_PLAYERS) continue;
    const free = freeFaces(players), isNameless = raw.players.length === 1 && !cleanName(entry.name), face = !isNameless && free.includes(entry.face) ? entry.face : free[0];
    players.push({ id: entry.id, name: isNameless ? '' : nameFor(entry.name, face, players), face });
  }
  if (!players.length) players.push({ id: FIRST, name: '', face: nextFace([]) });
  const playing = players.some(({ id }) => id === raw?.playing) ? raw.playing : players[0].id;
  return { players, playing, seenAt: Number.isFinite(raw?.seenAt) ? raw.seenAt : 0 };
}
