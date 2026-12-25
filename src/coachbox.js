// The only place that puts the coach's reasons on the screen, so that every reason comes with the buttons that
// play it out on the board. It refuses to draw a criticism that has nothing to show.
import { h, button } from './dom.js';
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
const lower = (text) => text.charAt(0).toLowerCase() + text.slice(1);

// The buttons for `proofs`. `onShow(proof)` must play that proof out. `shown` is the title of the one on the board.
function proofButtons({ verdict, proofs }, { onShow, shown, extra = [] }) {
  if (isBad({ verdict }) && !proofs.length || proofs.length && !onShow) throw new Error('The coach has to be able to show this');
  const all = [...proofs.map((proof) => button(proofs.length === 1 && !extra.length ? `Show ${lower(proof.title)}` : proof.label, () => onShow(proof), shown === proof.title ? 'on' : '')), ...extra];
  return all.length ? h('div', { class: 'row looks' }, all) : null;
}

// `did` says which move this is about. The buttons come before the text, so a long reason can't push them out of view.
export function coachBox(judgement, { did, ...options }) {
  const { verdict, why } = judgement;
  return h('section', { class: 'why' }, h('p', {}, verdict ? [badge(verdict), ' '] : null, did), h('h2', {}, lettered(why.title)), proofButtons(judgement, options), h('p', {}, why.text));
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
