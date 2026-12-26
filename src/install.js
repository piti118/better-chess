// Where the app is running, and how someone there can install it. No browser says this directly, so it is read from the
// user agent. A wrong guess only shows a guide that fits less well: every guide says what to do when a button isn't there.

// Browsers inside other apps. They can't install anything, and what is saved there stays there.
const OTHER_APPS = [[/\bLine\//i, 'LINE'], [/Messenger|Orca-Android/i, 'Messenger'], [/Instagram/, 'Instagram'], [/FBAN|FBAV|FB_IAB/, 'Facebook'], [/WhatsApp/, 'WhatsApp'], [/Twitter/, 'X'], [/TikTok|musical_ly|BytedanceWebview/i, 'TikTok'], [/\bGSA\//, 'Google'], [/MicroMessenger/, 'WeChat']];

// kind: 'installed', 'other-app', 'safari' (iPhone), 'ipad', 'ios-browser', 'android', 'mac', 'computer', or 'none' when there is
// nothing to install. `isApart` says that an installed app would start empty, because it can't see what is saved here.
export function findPlace({ userAgent, touchPoints = 0, isStandalone = false, protocol = 'https:' }) {
  if (!/^https?:$/.test(protocol)) return { kind: 'none' };
  // An iPad calls itself a Mac, but no Mac has a touch screen.
  const isIpad = /iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1), isApple = isIpad || /iPhone|iPod/.test(userAgent), isAndroid = /Android/.test(userAgent);
  const system = isApple ? 'ios' : isAndroid ? 'android' : 'computer';
  const isMac = /Macintosh/.test(userAgent) && !isIpad, isMacSafari = isMac && !/Chrome|Firefox|Edg/.test(userAgent);
  if (isStandalone) return { kind: 'installed', system, isApart: isApple || isMacSafari };
  const app = OTHER_APPS.find(([pattern]) => pattern.test(userAgent))?.[1];
  if ((isApple || isAndroid) && (app || (isApple ? !/Safari\//.test(userAgent) : /; wv\)/.test(userAgent)))) return { kind: 'other-app', system, app: app ?? '', isApart: true };
  const version = Number(userAgent.match(/Version\/(\d+)/)?.[1] ?? 0);
  if (isApple) {
    const isSafari = version > 0 && !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|DuckDuckGo|Ddg\//.test(userAgent);
    return { kind: !isSafari ? 'ios-browser' : isIpad ? 'ipad' : 'safari', system, version, isApart: true };
  }
  if (isAndroid) return { kind: 'android', system, isApart: false };
  if (isMacSafari && version >= 17) return { kind: 'mac', system, version, isApart: true };
  return { kind: 'computer', system, isApart: false };
}

const TO_HOME = [
  { picture: 'sheet', text: 'Scroll down to Add to Home Screen and tap it. If it isn\'t there, tap View More first.' },
  { picture: 'add', text: 'If you see Open as Web App, leave it on. Then tap Add.' },
];
const OPEN = { picture: 'home', text: 'Close this page and open Better Chess from your Home Screen.' };
const SHARE = 'the Share button, a square with an arrow pointing up';
const OR_SHARE = `Do you see ${SHARE}? Tap that instead and skip the next step.`;

// The steps to follow by hand, each with the name of its picture in install-pictures.js.
export function installSteps({ kind, version }) {
  if (kind === 'safari' && version >= 27) return [{ picture: 'page-menu', text: 'Tap the small button at the left end of the address bar.', note: OR_SHARE }, { picture: 'menu', text: 'Tap Share.' }, ...TO_HOME, OPEN];
  if (kind === 'safari' && version === 26) return [{ picture: 'dots', text: 'Tap the three dots beside the address bar.', note: OR_SHARE }, { picture: 'menu', text: 'Tap Share.' }, ...TO_HOME, OPEN];
  if (kind === 'safari') return [{ picture: 'share-below', text: `Tap ${SHARE}. It is at the bottom of the screen.` }, ...TO_HOME, OPEN];
  if (kind === 'ipad') return [{ picture: 'share-above', text: `Tap ${SHARE}. It is at the top of the screen.` }, ...TO_HOME, OPEN];
  if (kind === 'ios-browser') return [{ picture: 'share-above', text: `Tap ${SHARE}. It is beside the address bar.`, note: 'Can\'t find it? Open this page in Safari and look for the guide there.' }, ...TO_HOME, OPEN];
  if (kind === 'android') return [{ picture: 'android-dots', text: 'Open the menu of your browser. It is often three dots beside the address bar.' }, { picture: 'android-menu', text: 'Tap the line that says Install or Add to Home screen, then confirm.' }, OPEN];
  if (kind === 'mac') return [{ picture: 'dock', text: 'In the menu bar at the top, click File, then Add to Dock.' }, { text: 'Click Add. Then open Better Chess from your Dock.' }];
  return [];
}

// Listens for the browser's own offer to install, which only some browsers make, and keeps it for when someone asks.
export class Installer {
  constructor(place) {
    this.place = place; this.offer = null; this.isDone = false; this.listeners = [];
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.offer = e; this.tell(); });
    addEventListener('appinstalled', () => { this.offer = null; this.isDone = true; this.tell(); });
  }
  onChange(f) { this.listeners.push(f); }
  tell() { this.listeners.forEach((f) => f()); }
  get isInstalled() { return this.place.kind === 'installed'; }
  get isPhone() { return this.place.system === 'ios' || this.place.system === 'android'; }
  // On a computer there is only something to show when the browser offers it, or in Safari.
  get canInstall() { return !this.isDone && !this.isInstalled && (Boolean(this.offer) || !['none', 'computer'].includes(this.place.kind)); }
  // Opens the browser's own question. An offer works only once; after a no, the browser may make another.
  async ask() {
    const { offer } = this;
    this.offer = null;
    try { await offer?.prompt(); } catch { /* it was used already: the steps are still there */ }
    this.tell();
  }
}
