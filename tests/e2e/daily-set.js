// Shared by the tests that come past the daily puzzles.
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
