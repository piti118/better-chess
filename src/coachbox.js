// The only place that puts the coach's reasons on the screen, so that every reason comes with the buttons that
// play it out on the board. It refuses to draw a criticism that has nothing to show.
import { h, button, icon } from './dom.js';
import { LinePlayer } from './line.js';
import { VERDICTS } from './coach.js';
import { isBad } from './judge.js';

export const badge = (verdict) => h('span', { class: `badge ${verdict}` }, VERDICTS[verdict]);
// Titles are set with their piece or their big word marked, so a look can make it stand out.
const KEYWORDS = /\b(pawns?|knights?|bishops?|rooks?|queens?|kings?|checkmate|check|fork|pin|skewer|blunder|mistake|brilliant|great)\b/i;
export function lettered(text) {
  const [before, word, ...after] = text.split(KEYWORDS);
  return word ? [before, h('em', {}, word), after.join('')] : [text];
}

// The buttons for `proofs`. `onShow(proof)` must play that proof out. `shown` is the title of the one on the board.
// The first proof is the one the words are about. Its button comes first and has the same name on every card.
// Two keep their own name: a small better move beside words about nothing much, and a checkmate in a game that is still on (`isLive`).
function proofButtons({ verdict, proofs, why }, { onShow, shown, isLive, extra = [] }) {
  if (isBad({ verdict }) && !proofs.length || proofs.length && !onShow) throw new Error('The coach has to be able to show this');
  const isMain = (i) => i === 0 && verdict !== 'okay' && !(isLive && why.mate);
  const all = [...proofs.map((proof, i) => button(isMain(i) ? [icon('play'), 'Play it out'] : proof.label, () => onShow(proof), `${isMain(i) ? 'play' : ''} ${shown === proof.title ? 'on' : ''}`)), ...extra.map((el) => { el.classList.add('extra'); return el; })];
  return all.length ? h('div', { class: 'row looks' }, all) : null;
}

// `did` says which move this is about. The buttons come before the text, so a long reason can't push them out of view.
// Where the room is short (fitWords in app.js), the text and the extra buttons wait behind "Why?".
export function coachBox(judgement, { did, ...options }) {
  const { verdict, why } = judgement;
  return h('section', { class: 'why' }, h('p', {}, verdict ? [badge(verdict), ' '] : null, did), h('div', { class: 'claim' }, h('h2', {}, lettered(why.title)), whyButton()), proofButtons(judgement, options), h('p', { class: 'reason' }, why.text));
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
