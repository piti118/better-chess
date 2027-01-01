// Builds dist/better-chess.html (one file, opens by double click) and dist/pwa/ (the installable web app).
// The modules are joined in dependency order, so there is no bundler to install.
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadNews } from './news.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), src = join(root, 'src'), dist = join(root, 'dist');
// With --puzzles the daily puzzles are switched on, to try them before they are released.
const hasPuzzles = process.argv.includes('--puzzles');
const read = (name) => { const text = readFileSync(join(src, name), 'utf8'); return hasPuzzles && name === 'daily.js' ? text.replace('HAS_DAILY = false', 'HAS_DAILY = true') : text; };

function bundle(entry) {
  const done = new Set(), parts = [], names = new Map();
  const add = (file) => {
    if (done.has(file)) return;
    done.add(file);
    const code = read(file);
    for (const [, path] of code.matchAll(/^import [^;]*?from '\.\/([\w.-]+)';$/gm)) add(path);
    const body = code.replace(/^import [^;]*?from '\.\/[\w.-]+';\n/gm, '').replace(/^export /gm, '');
    if (/^\s*(import|export) /m.test(body)) throw new Error(`${file}: unsupported import or export`);
    // Files are wrapped so private names cannot clash; only exported names are shared.
    const exported = [...code.matchAll(/^export (?:const|let|(?:async )?function|class) (\w+)/gm)].map((m) => m[1]);
    const extra = [...code.matchAll(/^export const (.*);$/gm)].flatMap(([, line]) => [...line.matchAll(/(?:^|, )([A-Z][A-Z_]*) = /g)].map((m) => m[1]));
    for (const [, list, from] of code.matchAll(/^import \{([^}]*)\} from '\.\/([\w.-]+)';$/gm)) {
      for (const name of list.split(',').map((x) => x.trim()).filter(Boolean)) if (names.get(name) !== from) throw new Error(`${file} imports ${name}, but ${from} does not export it`);
    }
    const all = [...new Set([...exported, ...extra])];
    for (const name of all) { if (names.has(name)) throw new Error(`${name} is exported by ${file} and ${names.get(name)}`); names.set(name, file); }
    parts.push(all.length ? `const { ${all.join(', ')} } = (() => {\n${body}\nreturn { ${all.join(', ')} };\n})();` : `(() => {\n${body}\n})();`);
  };
  add(entry);
  const code = `'use strict';\n${parts.join('\n')}`;
  if (/<\/script|<!--/i.test(code)) throw new Error('Code would break out of its script tag');
  return code;
}

const FONTS = { 'Shantell Sans': ['shantell-sans', '300 800'], 'Dela Gothic One': ['dela-gothic-one', '400'] };
// Fonts travel inside the page, so they are there without internet too. The licenses are in static/font-licenses.txt.
const fonts = () => Object.entries(FONTS).map(([name, [file, weight]]) => `@font-face{font-family:"${name}";font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(join(src, 'fonts', `${file}.woff2`)).toString('base64')}) format("woff2")}`).join('\n');
const styles = () => [fonts(), read('style.css'), read('comic.css'), read('comic-colors.css'), read('battle.css')].join('\n');

const page = (head) => read('index.html').replace('<!--PWA-->', () => head).replace('/*STYLE*/', styles).replace('/*WORKER*/', () => bundle('worker.js')).replace('/*SOUNDS*/', () => readFileSync(join(src, 'sounds.mp3')).toString('base64')).replace('/*NEWS*/', () => JSON.stringify(loadNews()).replaceAll('<', '\\u003c')).replace('/*APP*/', () => bundle('main.js'));

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'pwa'), { recursive: true });
writeFileSync(join(dist, 'better-chess.html'), page(''));
writeFileSync(join(dist, 'pwa', 'index.html'), page('<meta name="version" content="__VERSION__">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icon-192.png">\n<link rel="apple-touch-icon" href="icon-180.png">'));
cpSync(join(root, 'static'), join(dist, 'pwa'), { recursive: true });

const files = readdirSync(join(dist, 'pwa')).sort(), hash = createHash('sha256');
for (const file of files) hash.update(file).update(readFileSync(join(dist, 'pwa', file)));
const version = hash.update(read('sw.js')).digest('hex').slice(0, 12), index = join(dist, 'pwa', 'index.html');
writeFileSync(index, readFileSync(index, 'utf8').replace('content="__VERSION__"', `content="${version}"`));
const worker = read('sw.js').replaceAll('__VERSION__', version).replace('__FILES__', JSON.stringify(['./', ...files.filter((f) => f !== 'index.html')]));
writeFileSync(join(dist, 'pwa', 'sw.js'), worker);
console.log(`Built ${basename(dist)}/better-chess.html and ${basename(dist)}/pwa/ (${files.length + 1} files)`);
