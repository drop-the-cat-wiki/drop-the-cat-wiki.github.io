// A white plate with cheese over a hole, and the mouse it has to be brought to (level 1000). For the rules the mouse is
// a cat of colour 'm', and the plate is a hole of that colour that takes one and has the real hole as its next layer.
import {ring} from '../draw/shapes.js';

const MOUSE =
  '<g stroke="#4d515a" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">' +
  '<path d="M82 72q20 2 10-22" fill="none"/>' +
  '<circle cx="27" cy="40" r="15" fill="#fff"/><circle cx="66" cy="36" r="15" fill="#fff"/>' +
  '<ellipse cx="50" cy="65" rx="36" ry="27" fill="#fff"/></g>' +
  '<circle cx="27" cy="40" r="7" fill="#ffc3cf"/><circle cx="66" cy="36" r="7" fill="#ffc3cf"/>' +
  '<circle cx="34" cy="60" r="4" fill="#3b4a8c"/><circle cx="58" cy="60" r="4" fill="#3b4a8c"/>' +
  '<ellipse cx="25" cy="71" rx="7" ry="4" fill="#ffc3cf"/><ellipse cx="68" cy="71" rx="7" ry="4" fill="#ffc3cf"/>' +
  '<path d="M41 68l5 4 5-4" fill="none" stroke="#4d515a" stroke-width="3" stroke-linecap="round"/>';

const CHEESE =
  '<g stroke="#c9730f" stroke-width="3.500" stroke-linejoin="round"><path d="M-30-2L12-26Q30-18 30-2V22L-30 26Z" fill="#ffb627"/>' +
  '<path d="M-30-2L12-26Q30-18 30-2Z" fill="#ffd54a"/></g><circle cx="-14" cy="11" r="6" fill="#e8920f"/>' +
  '<circle cx="12" cy="13" r="4" fill="#e8920f"/><circle cx="17" cy="3" r="3" fill="#e8920f"/>';

export default {
  name: 'cheese-and-mouse',
  applies: h => h.k === 'm',
  cover: (h, id, {centre: [x, y]}) =>
    h.k === 'm'
      ? ring(h.cells, 0, '#7d848b') +
        ring(h.cells, 3.4, '#ffffff') +
        ring(h.cells, 11, '#dfe3e6') +
        ring(h.cells, 14, '#fbfcfd') +
        `<g transform="translate(${x} ${y})">${CHEESE}</g>`
      : '',
  face: q => (q.k === 'm' ? MOUSE : ''),
};
