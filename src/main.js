import { startApp } from './app.js';

// Says plainly whether the app will open without internet, based on what is really stored.
const offline = {
  state: 'checking', update: null, listeners: [],
  text() {
    return {
      file: 'Works without internet. This whole app is one file on your device.',
      ready: 'Ready for offline. You can turn off the internet now.',
      saving: 'Saving the app for offline use. Keep the internet on for a moment.',
      failed: 'Not saved for offline yet. Reload this page once while you are online.',
      checking: 'Checking whether the app is saved for offline use.',
    }[this.state];
  },
  onChange(f) { this.listeners.push(f); },
  set(state) { this.state = state; this.listeners.forEach((f) => f()); },
};

// A new version waits until the player agrees, so it never replaces the app in the middle of a game.
function watchForUpdate(registration) {
  const offer = () => {
    const { waiting } = registration;
    if (!waiting || !navigator.serviceWorker.controller) return;
    offline.update = () => {
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
      waiting.postMessage('use-new-version');
    };
    offline.set(offline.state);
  };
  offer();
  registration.addEventListener('updatefound', () => registration.installing.addEventListener('statechange', offer));
}

async function prepareOffline() {
  if (location.protocol === 'file:' || location.protocol === 'content:') return offline.set('file');
  if (!('serviceWorker' in navigator)) return offline.set('failed');
  offline.set('saving');
  try {
    watchForUpdate(await navigator.serviceWorker.register('sw.js'));
    await navigator.serviceWorker.ready; // resolves only after every file was stored
    offline.set('ready');
  } catch { offline.set('failed'); }
}

startApp({ root: document.getElementById('app'), workerSource: document.getElementById('worker').textContent, offline });
prepareOffline();
