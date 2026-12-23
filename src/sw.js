// Keeps the whole app on the device and, when there is a connection, opens the newest version.
// The app is one self-contained page, so a page is always one whole version: old and new files never mix.
const CACHE = 'better-chess/__VERSION__', OLD_STYLE = 'better-chess-', VERSION = '__VERSION__';
const FILES = __FILES__;
const PATIENCE_MS = 1500; // how long opening may wait for the network before the saved copy is shown

const versionOf = (text) => text.match(/<meta name="version" content="([0-9a-f]{12})">/)?.[1];
const page = (text) => new Response(text, { headers: { 'content-type': 'text/html; charset=utf-8' } });
const GIVE_UP_MS = 20000; // a request that hangs on bad wifi must not block the next one
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function announce(version) {
  for (const client of await self.clients.matchAll({ type: 'window' })) client.postMessage({ version });
}

self.addEventListener('install', (event) => {
  // addAll fails as a whole if one file is missing, so a half-saved app is never used.
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys(), isUpgrade = keys.some((key) => key.startsWith(OLD_STYLE));
    await Promise.all(keys.filter((key) => key !== CACHE && (key.startsWith(OLD_STYLE) || key.startsWith('better-chess/'))).map((key) => caches.delete(key)));
    await self.clients.claim();
    // The first releases showed the saved copy even after a refresh and cannot react to a message, so reopen them once.
    // Not awaited: the reopened page waits for this very event to finish.
    if (isUpgrade) for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url).catch(() => {});
    else await announce(VERSION);
  })());
});

// Fetches the newest page. Anything that is not this app, like a hotel or plane wifi login page, is an error.
async function newestPage() {
  const response = await fetch('./', { cache: 'no-cache', signal: AbortSignal.timeout(GIVE_UP_MS) }), text = await response.text(), version = versionOf(text);
  if (!response.ok || !version || !text.trimEnd().endsWith('</html>')) throw new Error('not the app');
  return { text, version };
}

async function openApp(event) {
  const cache = await caches.open(CACHE), saved = await cache.match('./');
  if (!saved) return fetch(event.request);
  const savedVersion = versionOf(await saved.clone().text());
  const newest = newestPage().then(async (found) => {
    if (found.version !== savedVersion) await cache.put('./', page(found.text));
    return found;
  });
  const quick = await Promise.race([newest.catch(() => null), wait(PATIENCE_MS).then(() => null)]);
  if (quick) return page(quick.text);
  // Too slow: show the saved copy now, and tell the page if a newer one does arrive.
  event.waitUntil(newest.then(({ version }) => version !== savedVersion && announce(version)).catch(() => {}));
  return saved;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  if (request.mode === 'navigate') return event.respondWith(openApp(event));
  event.respondWith(caches.open(CACHE).then((cache) => cache.match(request, { ignoreSearch: true })).then((hit) => hit ?? fetch(request)));
});
