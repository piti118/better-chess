import { startApp } from './app.js';
import { findPlace, Installer } from './install.js';

const myVersion = document.querySelector('meta[name=version]')?.content;

// Says plainly whether the app will open without internet, based on what is really stored.
const offline = {
  version: myVersion, state: 'checking', update: null, isIdle: null, listeners: [],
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

let untouched = true; // nothing tapped since the app was opened or brought back to the front

// A newer version is saved on the device. Reopen straight away if nobody would notice, otherwise offer a button.
function onVersion(version) {
  if (!version || version === myVersion) return;
  offline.update = () => location.reload();
  if (untouched && offline.isIdle?.() && sessionStorage.getItem('reopened-for') !== version) {
    sessionStorage.setItem('reopened-for', version); // at most once per version, so this can never loop
    return location.reload();
  }
  offline.set(offline.state);
}

// A home-screen app has no refresh button and can stay open for days, so it looks when it comes back to the front.
function watchForUpdate(registration) {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    untouched = true;
    registration.update().catch(() => {}); // fails without internet, which is fine
  });
}

async function prepareOffline() {
  if (location.protocol === 'file:' || location.protocol === 'content:') return offline.set('file');
  if (!('serviceWorker' in navigator)) return offline.set('failed');
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => { untouched = false; }, true);
  navigator.serviceWorker.addEventListener('message', ({ data }) => onVersion(data?.version));
  offline.set('saving');
  try {
    watchForUpdate(await navigator.serviceWorker.register('sw.js'));
    await navigator.serviceWorker.ready; // resolves only after every file was stored
    offline.set('ready');
  } catch { offline.set('failed'); }
}

const installer = new Installer(findPlace({
  userAgent: navigator.userAgent, touchPoints: navigator.maxTouchPoints, protocol: location.protocol,
  isStandalone: navigator.standalone === true || matchMedia('(display-mode: standalone)').matches,
}));
startApp({ root: document.getElementById('app'), workerSource: document.getElementById('worker').textContent, news: JSON.parse(document.getElementById('news').textContent), offline, installer });
prepareOffline();
