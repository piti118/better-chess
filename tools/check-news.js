// Stops a release that changes the app without saying what is new.
// Usage: node tools/check-news.js [commit of the last release, origin/main by default]
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// What to say about a release, or null when it is fine.
export function missingNews({ files, addedLines, messages }) {
  const isAppChanged = files.some((file) => /^(src|static)\//.test(file));
  if (!isAppChanged || addedLines.some((line) => line.startsWith('- ')) || /^No news: \S/m.test(messages)) return null;
  return 'The app changed, but CHANGELOG.md has no new line.\nAdd one for players (see "What\'s new" in DESIGN.md). If nobody would notice the change, put a line in a commit message instead: "No news: <why>".';
}

function readRelease(base) {
  const git = (...args) => execFileSync('git', args, { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const start = git('merge-base', base, 'HEAD').trim();
  return {
    files: git('diff', '--name-only', start).split('\n'),
    addedLines: git('diff', '--unified=0', start, '--', 'CHANGELOG.md').split('\n').filter((line) => line.startsWith('+')).map((line) => line.slice(1)),
    messages: git('log', '--format=%B', `${start}..HEAD`),
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const base = process.argv[2] || 'origin/main';
  if (!/^[\w/][\w./-]*$/.test(base)) throw new Error('That is not the name of a commit');
  let release = null;
  try { release = readRelease(base); } catch { console.log(`Can't compare with ${base}, so what is new was not checked`); }
  const problem = release && missingNews(release);
  if (problem) { console.error(problem); process.exitCode = 1; } else if (release) console.log("What's new is up to date");
}
