// The only place that puts the coach's reasons on the screen, so that every reason comes with the buttons that
// play it out on the board. It refuses to draw a criticism that has nothing to show.
import { h, button, icon } from './dom.js';
import { LinePlayer } from './line.js';
import { VERDICTS } from './coach.js';
import { isBad } from './judge.js';

export const badge = (verdict, words = null) => h('span', { class: `badge ${verdict}` }, words ?? VERDICTS[verdict]);
// Titles are set with their piece or their big word marked, so a look can make it stand out.
const KEYWORDS = /\b(pawns?|knights?|bishops?|rooks?|queens?|kings?|checkmate|check|fork|pin|skewer|blunder|mistake|brilliant|great)\b/i;
export function lettered(text) {
  const [before, word, ...after] = text.split(KEYWORDS);
  return word ? [before, h('em', {}, word), after.join('')] : [text];
}

// The buttons for `proofs`. `onShow(proof)` must play that proof out. `shown` is the title of the one on the board.
// The first proof is the one the words are about. Its button comes first and looks the same on every card. A button that
// plays moves to watch is called "Show ..." and says what it shows. Where it's the player's turn the name starts with "Let me".
function proofButtons({ verdict, proofs }, { onShow, shown, extra = [] }) {
  if (isBad({ verdict }) && !proofs.length || proofs.length && !onShow) throw new Error('The coach has to be able to show this');
  const all = proofs.map((proof, i) => button([i ? null : icon('play'), proof.label], () => onShow(proof), `${i ? '' : 'play'} ${shown === proof.title ? 'on' : ''}`));
  // "Let me find it" is about the better move, so it stands right behind the button that shows that move.
  const better = proofs.findIndex(({ title }) => title === 'The better move');
  all.splice(better < 0 ? all.length : better + 1, 0, ...extra.map((el) => { el.classList.add('extra'); return el; }));
  return all.length ? h('div', { class: 'row looks' }, all) : null;
}

// `did` says which move this is about. The buttons come before the text, so a long reason can't push them out of view.
// Where the room is short (fitWords in app.js), the text and the extra buttons wait behind "Why?".
export function coachBox(judgement, { did, ...options }) {
  const { verdict, why } = judgement;
  return h('section', { class: 'why' }, h('p', {}, verdict ? [badge(verdict, judgement.badge), ' '] : null, did), h('div', { class: 'claim' }, h('h2', {}, lettered(why.title)), whyButton()), proofButtons(judgement, options), h('p', { class: 'reason' }, why.text));
}
function whyButton() {
  const el = button('Why?', () => {
    const isOpen = el.closest('.why').classList.toggle('open');
    el.textContent = isOpen ? 'Hide' : 'Why?'; el.setAttribute('aria-expanded', isOpen);
    el.dispatchEvent(new Event('refit', { bubbles: true }));
  }, 'small ask');
  el.setAttribute('aria-expanded', false);
  return el;
}

// The one-line version during a game. The reason opens with a tap.
export function coachLine(judgement, { did, title = judgement.why.title, isOpen, onToggle, ...options }) {
  const { verdict, why } = judgement;
  return h('section', { class: 'note' },
    h('div', { class: 'row' }, h('p', {}, badge(verdict), ' ', h('strong', {}, title)), button(isOpen ? 'Hide' : 'Why?', onToggle, 'small')),
    isOpen ? [proofButtons(judgement, options), h('p', {}, `${did} `, title === why.title ? '' : `${why.title}. `, why.text)] : null);
}

export const playProof = ({ title, kind, moves, note }, { start, side, history = start, onChange }) => {
  const line = new LinePlayer({ start: start.clone(), moves, side, label: title, kind, note, history, onChange });
  line.play();
  return line;
};
