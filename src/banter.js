// What the rival says. He speaks from his mood (src/feelings.js), so he gives away no more than his face does.
import { NAMES } from './coach.js';

const THINKING = ['Let me think...', 'Hmm...', 'My turn. Watch this.', 'One moment...'];
const REACTIONS = {
  stunned: ['What?! Impossible!', 'No! My best one!'], teary: ['Not that one! I liked it.', 'Ouch. That was mine!'],
  wince: ['Hey! My pawn!', 'My poor little pawn!'], sweat: ['Check? How rude!', 'Hands off my king!'],
};
const TAKING = [(name) => `Your ${name}? Mine now!`, (name) => `Thank you for the ${name}!`], SWAPPING = ['A fair swap.', 'You take, I take.'];

export const isUpset = (mood) => mood in REACTIONS;
// `taken` is the kind of piece his last move took, or 0. Returns null when he has nothing to say.
export function rivalWords({ mood, ply, isThinking, taken }) {
  const pick = (lines) => lines[(ply >> 1) % lines.length];
  if (isThinking) return pick(REACTIONS[mood] ?? THINKING);
  if (!taken) return null;
  return ['greedy', 'gloat'].includes(mood) ? pick(TAKING)(NAMES[taken]) : pick(SWAPPING);
}
