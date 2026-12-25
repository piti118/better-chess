// Small helpers for drawing the characters. A face is a square of 240 by 240.
export const at = (d, kind) => `<path class="${kind}" d="${d}"/>`;
// The same on the other side of the face.
export const both = (svg) => `${svg}<g class="mirrored" transform="matrix(-1 0 0 1 240 0)">${svg}</g>`;
// The part of an eye that looks around.
export const pupil = (svg) => `<g class="pupil">${svg}</g>`;
