// The boards to play with on the pages of the entries.
import {$, $$} from './dom.js';
import {BOOSTERS, Player} from '../board/index.js';

// A demo that is over (won or lost) starts again by itself after this many milliseconds, for the next reader.
const AGAIN_AFTER = 4000;

export function initDemos() {
  $$('.demo').forEach(demo);
}

function demo(el) {
  const hint = $('.hint', el),
    text = hint.innerHTML,
    use = $('.use', el),
    {booster} = el.dataset;
  let timer = 0;
  const player = new Player($('.stage', el), JSON.parse(el.dataset.board), {
    done(state) {
      el.classList.toggle('won', state === 'won');
      if (state === 'won') hint.textContent = 'Great! Every cat is home.';
      if (state === 'lost')
        hint.textContent = player.game.lost
          ? 'Boom! Too many other holes were full. Start again and fill the one with dynamite sooner.'
          : 'Out of time! An angry cat waited too long. Start again and take it first.';
      if (state === 'won' || state === 'lost') timer = setTimeout(restart, AGAIN_AFTER);
    },
  });
  const aiming = on => {
    el.classList.toggle('aim', on);
  };
  use?.addEventListener('click', () => {
    player.aim(booster, () => {
      aiming(false);
      if (!player.over) hint.textContent = 'Good. Now clear the board.';
    });
    aiming(true);
    use.disabled = true;
    hint.textContent = BOOSTERS[booster].aim;
  });
  const restart = () => {
    clearTimeout(timer);
    player.aim(null);
    player.reset();
    aiming(false);
    if (use) use.disabled = false;
    el.classList.remove('won');
    hint.innerHTML = text;
  };
  $('.again', el).addEventListener('click', restart);
}
