// The screens around installing: the guide, and carrying saved games into the installed app.
import { h, button } from './dom.js';
import { Position } from './chess.js';
import { installSteps } from './install.js';
import { drawStep } from './install-pictures.js';

const LATER_KEY = 'better-chess/install';
const COPY_FAILED = "The games could not be copied. Use Save a backup under Progress instead, and restore that file in the app.";

// `app` lends what the screens share: { store, installer, open, draw, say, restoreText, isOpen }.
export function installScreens({ store, installer, open, draw, say, restoreText, isOpen }) {
  const { place } = installer, board = () => ({ pos: new Position() });
  const where = place.system === 'computer' ? 'computer' : 'Home Screen';
  const isLater = () => { try { return store.storage.getItem(LATER_KEY) !== null; } catch { return false; } };
  const later = () => { try { store.storage.setItem(LATER_KEY, 'later'); } catch { /* it only comes back next time */ } draw(); };
  const picture = (name) => { const el = h('div', {}); el.innerHTML = drawStep(name); return el; };

  // Neither screen is ever `idle`: people leave them to do a step, and have to find them as they were.
  function guideScreen({ back, backLabel, tab }) {
    let copied = '';
    const copyGames = async () => {
      try { await navigator.clipboard.writeText(store.backup()); copied = 'Copied. Paste it in the app before you copy anything else.'; } catch { copied = COPY_FAILED; }
      say(copied); if (isOpen(me)) draw();
    };
    const step = ({ text, note, picture: name }, extra) => h('li', {}, h('p', {}, text), extra, name ? picture(name) : null, note ? h('p', { class: 'quiet' }, note) : null);
    // The installed app can't see what is saved here, so it is carried over by copy and paste. Nothing is taken away here.
    const takeAlong = () => step({ text: 'Copy your games, so you can take them with you. They also stay here.' }, [button('Copy my games', copyGames, 'wide'), copied ? h('p', { class: 'notice', role: 'status' }, copied) : null]);
    const bringIn = () => step({ text: `In the app ${place.system === 'computer' ? 'in your Dock' : 'on your Home Screen'}, tap Bring my games, then Paste my games.` });
    const steps = () => {
      const isCarrying = place.isApart && !store.isEmpty;
      return [isCarrying ? takeAlong() : null, installSteps(place).map((x) => step(x)), isCarrying ? bringIn() : null];
    };
    const inOtherApp = () => {
      const browser = place.system === 'ios' ? 'Safari' : 'your browser', isCarrying = !store.isEmpty;
      return [
        h('h2', {}, `Open it in ${browser} first`),
        h('p', {}, `This page is open inside ${place.app || 'another app'}, which can't put it on your Home Screen.`),
        h('ol', { class: 'guide' }, isCarrying ? takeAlong() : null,
          // LINE has a documented way out of its own browser. Others only have their menu.
          place.app === 'LINE' ? step({ text: `Open this page in ${browser}.` }, h('a', { class: 'btn main wide', href: '?openExternalBrowser=1' }, `Open in ${browser}`))
            : step({ text: `Look in this app's menu for Open in ${place.system === 'ios' ? 'Safari' : 'browser'}. It is often behind three dots or a compass.` }),
          step({ text: 'There, tap Show me how again.' }), isCarrying ? bringIn() : null),
        // Copying the address would push the copied games off the clipboard.
        isCarrying ? null : h('p', { class: 'quiet' }, `Or type this address in ${browser}: ${location.host}${location.pathname}`),
      ];
    };
    const byButton = () => [
      h('h2', {}, `Put it on your ${where}`),
      h('p', {}, 'Then it opens like any other app, also without internet. Your games come along.'),
      button('Install Better Chess', () => installer.ask(), 'main wide'),
    ];
    const byHand = () => [
      h('h2', {}, place.kind === 'mac' ? 'Put it in your Dock' : 'Put it on your Home Screen'),
      h('p', {}, 'Then it opens like any other app, also without internet.'),
      navigator.language.startsWith('en') ? null : h('p', { class: 'quiet' }, 'Your device shows these words in its own language. Go by the pictures.'),
      h('ol', { class: 'guide' }, steps()),
    ];
    const done = () => [h('h2', {}, 'Installed!'), h('p', {}, `Open Better Chess from your ${where} from now on. Your games are there too.`)];
    const me = { tab, plain: true, view: board, panel: () => [
      installer.isDone ? done() : installer.offer ? byButton() : place.kind === 'other-app' ? inOtherApp() : byHand(),
      button(backLabel, back, 'wide')] };
    return me;
  }

  // In the installed app: puts in what was copied in the browser.
  function bringScreen({ back, backLabel, tab }) {
    let message = '';
    const paste = async () => {
      let text = '';
      try { text = await navigator.clipboard.readText(); } catch { /* not allowed, or nothing there */ }
      if (!isOpen(me)) return;
      message = text ? restoreText(text) : 'Nothing was pasted. Tap Paste my games again, and then the small Paste button that appears.';
      if (message) { say(message); if (isOpen(me)) draw(); }
    };
    const me = { tab, plain: true, view: board, panel: () => [
      h('h2', {}, 'Bring your games here'),
      h('p', {}, "This app can't see what you did in the browser. Copy it there and paste it here."),
      h('ol', { class: 'guide' },
        h('li', {}, h('p', {}, 'Open Better Chess in the browser, where your games are.')),
        h('li', {}, h('p', {}, 'Tap Progress, then Show me how, then Copy my games.')),
        h('li', {}, h('p', {}, 'Come back here and paste.'), button('Paste my games', paste, 'main wide'), message ? h('p', { class: 'notice', role: 'alert' }, message) : null)),
      h('p', { class: 'quiet' }, 'Do you have a backup file? Restore it under Progress.'),
      button(backLabel, back, 'wide')] };
    return me;
  }

  // A short question has room for its button beside it. Anything more is stacked.
  const row = (text, label, go, extra) => h('div', { class: `today ${extra || text.length > 40 ? 'install' : ''}` }, h('span', {}, text), h('div', { class: 'row' }, button(label, go, 'small'), extra));
  // Before the first game: the best moment, because there is nothing to carry over yet.
  function welcomeRow(back) {
    const way = { back, backLabel: 'Back to the start', tab: 'play' };
    if (installer.isInstalled) return store.isEmpty ? row('Played in the browser before?', 'Bring my games', () => open(bringScreen(way))) : null;
    if (!installer.canInstall || !installer.isPhone || isLater()) return null;
    return row('Put Better Chess on your Home Screen first. Then it works without internet.', 'Show me how', () => open(guideScreen(way)));
  }
  // After the first game, until someone says not now. It stays under Progress.
  function playRow(back) {
    if (!installer.canInstall || !installer.isPhone || !store.data.games.length || isLater()) return null;
    return row('Put Better Chess on your Home Screen.', 'Show me how', () => open(guideScreen({ back, backLabel: 'Back to play', tab: 'play' })), button('Not now', later, 'small'));
  }
  function progressPart(back) {
    const way = { back, backLabel: 'Back to progress', tab: 'progress' };
    if (installer.isInstalled) return !place.isApart ? null : h('section', { class: 'habit' }, h('h3', {}, 'Games in your browser?'), h('p', {}, 'The browser and this app each keep their own games. You can bring them here.'), button('Bring my games', () => open(bringScreen(way))));
    if (!installer.canInstall) return null;
    const isAtRisk = ['safari', 'ipad'].includes(place.kind);
    return h('section', { class: 'habit' }, h('h3', {}, place.system === 'computer' ? 'Install it as an app' : 'On your Home Screen'),
      h('p', {}, `Better Chess can open like any other app.${isAtRisk ? " Safari may erase your games if you don't open them for a week. The app on your Home Screen keeps them." : ''}`),
      button('Show me how', () => open(guideScreen(way))));
  }
  return { welcomeRow, playRow, progressPart };
}
