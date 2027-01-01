// Shared by the tests that come past the daily puzzles. They look at the built app, because `node tools/build.js --puzzles`
// switches the puzzles on before they are released.
import { readFileSync } from 'node:fs';

export const HAS_DAILY = readFileSync(new URL('../../dist/better-chess.html', import.meta.url), 'utf8').includes('HAS_DAILY = true');

// Goes through a set without solving anything. `onEach(i, step)` is called with 'question' and 'answer'.
export async function giveUpOnSet(page, onEach = async () => {}) {
  const press = (name) => page.locator('.panel').getByRole('button', { name }).first();
  for (let i = 1; i <= 5; i++) {
    const ask = press(/^(Show me|Take it)$/);
    await page.locator('.sq.mine').or(press('Take it')).first().waitFor();
    await onEach(i, 'question');
    await ask.click();
    await press(/^(Next|Finish)$/).waitFor();
    await page.locator('.panel .level').waitFor(); // the words come back when the answer was played
    await onEach(i, 'answer');
    await press(/^(Next|Finish)$/).click();
  }
  await page.getByRole('heading', { name: 'Done for today' }).waitFor();
}
