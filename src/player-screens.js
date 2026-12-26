// The screens for people who share a device: who is playing, and adding, changing or deleting a player.
import { h, button } from './dom.js';
import { Position } from './chess.js';
import { drawPlayer, faceName, faceStory } from './player-faces.js';
import { freeFaces, nextFace, nameFor, MAX_NAME, MAX_PLAYERS } from './players.js';

const NO_ROOM = "This device won't let the app save, so nothing was changed.";

export function facePicture(face) {
  const el = h('span', { class: 'player-face' });
  el.innerHTML = drawPlayer(face);
  return el;
}

// `app` lends what the screens share: { store, open, draw, playAs, welcome, ask, closeSheet, say }.
export function playerScreens({ store, open, draw, playAs, welcome, ask, closeSheet, say }) {
  const board = () => ({ pos: new Position() });
  const nameOf = ({ name }) => name || 'You';

  // With `isAsking` there is no way around it: the app was opened after a break, and someone else may be holding it.
  function whoScreen({ isAsking = false, isEditing = false, note = '' } = {}) {
    const again = (options) => open(whoScreen(options));
    return {
      tab: 'play', plain: true, idle: () => !isEditing, isAsking, view: board,
      panel: () => [
        h('h2', {}, isEditing ? 'Change a player' : store.isShared ? 'Who is playing?' : 'Players'),
        note ? h('p', { class: 'notice', role: 'status' }, note) : null,
        h('p', {}, isEditing ? 'Tap the player you want to change.' : store.isShared ? 'Everyone has their own level, games and lessons.' : 'Does someone else play here too? Give everyone their own level, games and lessons.'),
        h('div', { class: 'people' }, store.players.map((player) => h('button', { type: 'button', 'aria-current': !isAsking && !isEditing && player.id === store.id ? 'true' : null,
          onclick: () => (isEditing ? open(editScreen(player)) : playAs(player.id)) }, facePicture(player.face), h('strong', {}, nameOf(player))))),
        isEditing ? button('Done', () => again(), 'main wide') : [
          store.isFull ? h('p', { class: 'quiet' }, `There is room for ${MAX_PLAYERS} players on this device.`) : button('Add a player', addPlayer, store.isShared ? 'wide' : 'main wide'),
          button('Change a player', () => again({ isEditing: true }), 'wide')],
      ],
    };
  }

  // Whoever was here first has to be told apart from the new one, so they pick a face and a name before anyone is added.
  function addPlayer() {
    if (store.me.name) return open(formScreen(newcomer()));
    open(formScreen({ title: 'First, who are you?', text: 'All the games so far stay with you. The next player starts fresh.', player: store.me, label: 'Next', back: () => open(whoScreen()),
      onDone: (who) => { if (!store.editPlayer(store.id, who)) return false; open(formScreen(newcomer())); return true; } }));
  }
  const newcomer = () => ({ title: 'Who else plays?', text: 'Pick a face. They start fresh, with their own level.', player: { id: '', name: '', face: nextFace(store.players) }, label: 'Add player', back: () => open(whoScreen()),
    onDone: (who) => { const added = store.addPlayer(who); if (added) playAs(added.id); return Boolean(added); } });
  const editScreen = (player) => formScreen({ title: 'Change a player', player, label: 'Save', back: () => open(whoScreen({ isEditing: true })), canDelete: store.isShared,
    onDone: (who) => { if (!store.editPlayer(player.id, who)) return false; open(whoScreen({ isEditing: true })); return true; } });

  function formScreen({ title, text, player, label, back, onDone, canDelete = false }) {
    const others = store.players.filter(({ id }) => id !== player.id);
    let { face } = player, error = '';
    const save = () => { if (onDone({ name: nameFor(input.value, face, others), face })) return; error = NO_ROOM; draw(); };
    const input = h('input', { type: 'text', id: 'player-name', maxlength: MAX_NAME, autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'done', onkeydown: (e) => { if (e.key === 'Enter') input.blur(); } });
    input.value = player.name;
    return {
      tab: 'play', plain: true, view: board,
      panel: () => {
        input.placeholder = faceName(face);
        return [
          h('h2', {}, title), text ? h('p', {}, text) : null, error ? h('p', { class: 'notice', role: 'alert' }, error) : null,
          h('div', { class: 'people faces', role: 'group', 'aria-label': 'Face' }, freeFaces(others).map((key) => h('button', { type: 'button', 'aria-pressed': String(key === face), 'aria-label': faceName(key), onclick: () => { face = key; draw(); } }, facePicture(key)))),
          h('p', { class: 'story', 'aria-live': 'polite' }, faceStory(face)),
          h('label', { for: 'player-name' }, 'Name'), input,
          h('div', { class: 'row' }, button(label, save, 'main'), button('Cancel', back)),
          canDelete ? button(`Delete ${player.name}`, () => askDelete(player), 'wide') : null,
        ];
      },
    };
  }

  function askDelete({ id, name }) {
    const { player, games } = store.dataOf(id), count = games.length;
    const has = [player ? `a level of ${player.rating}` : '', count ? `${count} ${count === 1 ? 'game' : 'games'}` : ''].filter(Boolean).join(' and ');
    ask(`Delete ${name}?`, [
      h('p', {}, `${has ? `${name} has ${has}. ` : ''}Everything ${name} did here will be gone, and it can't be brought back without a backup. The other players keep theirs.`),
      button(`Keep ${name}`, closeSheet, 'main wide'),
      button(`Delete ${name} for good`, () => remove(id, name), 'wide'),
    ]);
  }
  function remove(id, name) {
    const wasPlaying = id === store.id, isGone = store.removePlayer(id);
    if (isGone && wasPlaying) welcome();
    const note = isGone ? `${name} is deleted.` : NO_ROOM;
    // The phone may be in the hands of any of the others now, so ask who goes on.
    open(whoScreen({ isAsking: isGone && wasPlaying && store.isShared, note }));
    say(note);
  }

  // Before a backup changes more than the one who is playing, it says what is in it. Nothing happens until a choice is made.
  function askRestore(backup, onRestored) {
    const { players } = backup, [first] = players, me = nameOf(store.me), listed = ({ name }) => name || 'One player without a name';
    const finish = (isDone) => { if (isDone) { onRestored(); return; } ask('It does not fit', [h('p', {}, NO_ROOM), button('Close', closeSheet, 'main wide')]); };
    const cancel = button('Cancel', closeSheet, 'wide');
    if (players.length > 1) {
      return ask('Bring everyone back?', [
        h('p', {}, `In this backup: ${players.map(listed).join(', ')}.`),
        h('p', {}, `They take the place of everyone on this device now: ${store.players.map(nameOf).join(', ')}.`),
        button('Replace everyone', () => finish(store.restoreAll(backup)), 'main wide'), cancel]);
    }
    const add = () => {
      const face = freeFaces(store.players).includes(first.face) ? first.face : nextFace(store.players), added = store.addPlayer({ name: nameFor(first.name, face, store.players), face }, first.data);
      if (added) store.switchTo(added.id);
      finish(Boolean(added));
    };
    return ask('Whose backup is this?', [
      h('p', {}, `It holds one player${first.name ? `, ${first.name}` : ''}, with ${first.data.games.length} ${first.data.games.length === 1 ? 'game' : 'games'}. The other players stay as they are.`),
      store.isFull ? null : button('Add as a new player', add, 'main wide'),
      button(`Replace what ${me} has here`, () => finish(store.replaceMine(first.data)), 'wide'), cancel]);
  }

  return { who: whoScreen, askRestore };
}
