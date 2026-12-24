import {$, $$} from './dom.js';
import {play, sound} from '../sound.js';

export function initSound() {
  const button = $('#sound');
  const show = () => {
    button.setAttribute('aria-pressed', sound.on);
    button.title = sound.on ? 'Sound is on' : 'Sound is off';
  };
  const toggle = () => {
    sound.on = !sound.on;
    show();
  };
  button.addEventListener('click', () => {
    toggle();
    play('tap');
  });
  // The list of sounds. Who asks for a sound wants to hear it, so this also turns the sound on.
  for (const b of $$('[data-sound]'))
    b.addEventListener('click', () => {
      if (!sound.on) toggle();
      play(b.dataset.sound);
    });
  show();
}
