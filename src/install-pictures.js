// The pictures of the install guide: a piece of the phone's screen, with a red ring around what to tap.
// Drawn from descriptions of each version, so they show where a button is and what it looks like, not every detail around it.
const box = (x, y, w, h, r = 12, kind = 'bar') => `<rect class="${kind}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const words = (x, y, text, kind = '') => `<text class="${kind}" x="${x}" y="${y}">${text}</text>`;
const line = (d) => `<path class="sign" d="${d}"/>`;
const dot = (x, y) => `<circle class="dot" cx="${x}" cy="${y}" r="2.8"/>`;
const ring = (x, y, rx, ry = rx) => `<ellipse class="look-here" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
const share = (x, y) => line(`M${x - 4} ${y - 3}h-4v13h16v-13h-4M${x} ${y + 4}v-15M${x - 5} ${y - 7}l5-5 5 5`);
const plus = (x, y) => line(`M${x - 6} ${y - 9}h12q3 0 3 3v12q0 3-3 3h-12q-3 0-3-3v-12q0-3 3-3zM${x} ${y - 5}v10M${x - 5} ${y}h10`);
const dots = (x, y, isUpright) => [-7, 0, 7].map((d) => (isUpright ? dot(x, y + d) : dot(x + d, y))).join('');
const back = (x, y) => line(`M${x + 4} ${y - 8}l-8 8 8 8`);
const app = (x, y, size) => `<image href="icon-192.png" x="${x}" y="${y}" width="${size}" height="${size}"/>${box(x, y, size, size, 9, 'frame')}`;
const address = 'better-chess';

// Each is [height, what it shows, drawing], 320 wide.
const PICTURES = {
  'page-menu': [84, 'The left end of the address bar, at the bottom of the screen', () => `${box(12, 22, 40, 40, 20)}${back(32, 42)}${box(62, 22, 196, 40, 20)}${line('M78 35h16M78 42h16M78 49h10')}${words(170, 47, address, 'mid')}${box(268, 22, 40, 40, 20)}${line('M281 38h11v11h-11zM285 34h11v11')}${ring(86, 42, 21)}`],
  dots: [84, 'Three dots to the right of the address bar, at the bottom of the screen', () => `${box(12, 22, 40, 40, 20)}${back(32, 42)}${box(62, 22, 196, 40, 20)}${words(160, 47, address, 'mid')}${box(268, 22, 40, 40, 20)}${dots(288, 42)}${ring(288, 42, 25)}`],
  menu: [104, 'A menu with Share in it', () => `${box(50, 10, 220, 84, 16)}${share(82, 34)}${words(108, 39, 'Share', 'strong')}${line('M62 56h196')}<path class="faint" d="M74 75h16M108 75h96"/>${ring(110, 33, 50, 20)}`],
  'share-below': [84, 'The Share button in the row at the bottom of the screen', () => `${box(-6, 14, 332, 80, 0)}${back(36, 44)}${line('M94 36l8 8-8 8')}${share(160, 45)}${line('M212 35q8-3 13 2 5-5 13-2v17q-8-3-13 2-5-5-13-2zM225 37v17')}${line('M278 39h13v13h-13zM283 34h13v13')}${ring(160, 43, 24)}`],
  'share-above': [84, 'The Share button to the right of the address bar, at the top of the screen', () => `${box(-6, -10, 332, 80, 0)}${box(16, 18, 224, 36, 18)}${words(128, 41, address, 'mid')}${share(272, 38)}${ring(272, 36, 24)}`],
  sheet: [132, 'A list with Add to Home Screen in it, beside a square with a plus', () => `${box(12, 12, 296, 140, 16)}<path class="faint" d="M30 34h120M270 34h18M30 114h84M270 114h18"/>${line('M12 54h296M12 96h296')}${words(30, 81, 'Add to Home Screen', 'strong')}${plus(279, 75)}${ring(160, 75, 152, 23)}`],
  add: [132, 'A small window with the name of the app, a switch and the Add button', () => `${box(12, 12, 296, 140, 16)}${words(160, 37, 'Add to Home Screen', 'mid small')}${words(284, 37, 'Add', 'mid strong')}${line('M12 52h296')}${app(28, 60, 34)}${words(76, 82, 'Better Chess')}${words(28, 119, 'Open as Web App')}<rect class="on" x="252" y="103" width="42" height="24" rx="12"/><circle class="knob" cx="282" cy="115" r="9"/>${ring(284, 32, 26, 18)}`],
  home: [112, 'The app among the others on the Home Screen', () => `${box(26, 16, 52, 52, 13)}${box(98, 16, 52, 52, 13)}${app(170, 16, 52)}${box(242, 16, 52, 52, 13)}${words(196, 97, 'Better Chess', 'mid small')}${ring(196, 42, 38)}`],
  'android-dots': [84, 'Three dots, one above the other, to the right of the address bar', () => `${box(-6, -10, 332, 80, 0)}${box(16, 18, 224, 36, 18)}${words(128, 41, address, 'mid')}${dots(280, 36, true)}${ring(280, 36, 22)}`],
  'android-menu': [118, 'A menu with a line for installing in it', () => `${box(70, 8, 238, 130, 8)}<path class="faint" d="M90 28h110M90 100h84"/>${words(90, 69, 'Install app', 'strong')}${ring(140, 64, 66, 22)}`],
  dock: [118, 'The File menu with Add to Dock in it', () => `${box(-6, -10, 332, 40, 0)}${words(20, 20, 'Safari', 'strong')}${words(82, 20, 'File')}${words(126, 20, 'Edit')}${box(72, 34, 190, 100, 6)}<path class="faint" d="M88 54h90"/>${words(88, 87, 'Add to Dock', 'strong')}${ring(97, 15, 24, 14)}${ring(136, 82, 60, 18)}`],
};

export const PICTURE_NAMES = Object.keys(PICTURES);
export function drawStep(name) {
  const [height, what, draw] = PICTURES[name];
  return `<svg class="step-picture" viewBox="0 0 320 ${height}" role="img" aria-label="${what}">${draw()}</svg>`;
}
