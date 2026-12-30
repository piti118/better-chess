// Pieces for drawing the friends: shapes with their own colors, and the bits of a face that a friend does in its own way.
import { at, pupil } from './draw.js';

export const INK = '#14213d', PAPER = '#fff', CREAM = '#fff3df';
export const shape = (d, fill) => `<path fill="${fill}" d="${d}"/>`;
export const round = (x, y, rx, ry, fill) => `<ellipse fill="${fill}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
export const line = (d) => `<path class="stroke-only" d="${d}"/>`;
export const fine = (svg) => `<g class="fine">${svg}</g>`;
export const flat = (svg) => `<g class="flat">${svg}</g>`;
export const tilted = (turn, x, y, svg) => `<g transform="rotate(${turn} ${x} ${y})">${svg}</g>`;
export const moved = (x, y, svg) => `<g transform="translate(${x} ${y})">${svg}</g>`;
// Larger, but with lines as thick as on everything else.
export const scaled = (size, svg) => `<g transform="scale(${size})" style="--size:${Math.max(1, size)}">${svg}</g>`;
export const stitched = (d, color = INK, width = 4) => `<path style="fill:none;stroke:${color};stroke-width:${width}" d="${d}"/>`;
// Parts of a face, drawn with the classes of the shared feelings.
export const dot = (x, y, r = 8.5) => `<ellipse class="fill" cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.35}"/><circle class="shine" cx="${x - r * 0.35}" cy="${y - r * 0.6}" r="${r * 0.42}"/>`;
export const gaze = (x, y, r) => pupil(dot(x, y, r));
export const blush = (x, y, r = 11) => [x, 240 - x].map((cx) => `<ellipse class="cheek" cx="${cx}" cy="${y}" rx="${r}" ry="${r * 0.65}"/>`).join('');
export const stroke = (d) => at(d, 'thick');
export const wideEye = (x, y, r, inner = 4) => `<circle class="paper" cx="${x}" cy="${y}" r="${r}"/>${pupil(`<circle class="fill" cx="${x}" cy="${y + 1}" r="${inner}"/>`)}`;
export const stream = (x, y, length, width = 15) => at(`M${x - width / 2} ${y}h${width}v${length}q${-width / 2} 9 ${-width} 0z`, 'drop');
// A thing that slides into its place, from `far` below it, or above it with a minus. The way it moves is in style.css.
export const slides = (svg, far) => `<g class="slides" style="--far:${far}px">${svg}</g>`;
