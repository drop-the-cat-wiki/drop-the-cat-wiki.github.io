import {hooks} from '../pieces/index.js';
import {picture} from './sprites.js';

const face = q => hooks('face').map(f => f(q)).find(Boolean) ?? picture(q.k[0]);

export const held = q =>
  hooks('held')
    .map(held => held(q))
    .join('');
export const drawCat = q =>
  `<g class="cat">${face(q)}${held(q)}${hooks('onCat')
    .map(onCat => onCat(q))
    .join('')}</g>`;
