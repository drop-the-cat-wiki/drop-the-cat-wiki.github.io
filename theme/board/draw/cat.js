import {hooks} from '../pieces/index.js';
import {picture} from './sprites.js';

export const held = q =>
  hooks('held')
    .map(held => held(q))
    .join('');
export const drawCat = q =>
  `<g class="cat">${picture(q.k[0])}${held(q)}${hooks('onCat')
    .map(onCat => onCat(q))
    .join('')}</g>`;
