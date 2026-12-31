// The page of one level: steps through the solution, or lets the visitor play the board.
import {$, $$} from './dom.js';
import {Game, NAMES, Player, isMouse} from '../board/index.js';

const PAUSE = 1100; // ms between two steps of "Play"
// After the last step, the replay goes back to the start by itself after this many milliseconds.
const AGAIN_AFTER = 4000;

export function initLevel() {
  const data = $('#level-data');
  if (!data) return;
  const {board, kind, solution} = JSON.parse(data.textContent);
  const stage = $('#solve .stage'),
    viewer = new Player(stage, board, {kind, interactive: false, label: 'The board of this level'});
  const steps = solution ? stepper(viewer, board, solution) : null,
    panel = $('.steps'),
    button = $('#mine');
  panel.hidden = !steps;

  const toSolution = steps ? 'Back to the solution' : 'Put it away';
  let own = null;
  button.addEventListener('click', () => {
    if (own) {
      own.stopClock();
      own = null;
      stage.replaceChildren(viewer.svg);
    } else {
      steps?.settle();
      const say = {won: `Great! ${toSolution}`, lost: `Out of time! ${toSolution}`, moved: toSolution};
      own = new Player(stage, board, {
        kind,
        done: state => {
          button.textContent = own.game.lost ? `Boom! ${toSolution}` : say[state];
        },
      });
    }
    panel.hidden = !steps || !!own;
    button.textContent = own ? toSolution : 'Try it yourself';
  });
  addEventListener('keydown', e => {
    if (own || !steps || document.activeElement.tagName === 'INPUT') return;
    if (e.key === 'ArrowRight') steps.next();
    if (e.key === 'ArrowLeft') steps.back();
  });
}

function stepper(viewer, board, solution) {
  const {states, texts} = replay(board, solution),
    now = $('#now'),
    slider = $('#at'),
    list = $('#list'),
    run = $('#run'),
    back = $('#back'),
    next = $('#next');
  const last = solution.length;
  let step = 0,
    timer = null,
    again = 0;

  const arrow = () => viewer.arrow(solution[step]?.p);
  const label = () => {
    now.innerHTML =
      step < last
        ? `<small>Step ${step + 1} of ${last}</small><br>${texts[step].icon}${texts[step].what}`
        : 'Great! Every cat is home.';
    slider.value = step;
    back.disabled = step === 0;
    next.disabled = step === last;
    $$('li', list).forEach((li, i) => li.classList.toggle('on', i === step));
  };
  const jump = n => {
    step = Math.max(0, Math.min(n, last));
    viewer.show(states[step]);
    arrow();
    label();
  };
  const forward = () => {
    if (step === last) return;
    viewer.arrow();
    viewer.run(states[step], solution[step], arrow);
    step++;
    label();
  };
  const pause = () => {
    clearInterval(timer);
    clearTimeout(again);
    timer = null;
    run.textContent = 'Play';
  };

  list.innerHTML = texts.map(t => `<li>${t.icon}${t.what}${t.result}</li>`).join('');
  list.insertAdjacentHTML(
    'beforebegin',
    '<h2 id="steps">Every step</h2><p>The number is how many cells to drag. One line is one drag, round the corners without letting go.</p>',
  );
  list.addEventListener('click', e => {
    const i = $$('li', list).indexOf(e.target.closest('li'));
    if (i >= 0) {
      pause();
      jump(i);
      $('#solve').scrollIntoView({block: 'start'});
    }
  });
  slider.max = last;
  slider.addEventListener('input', () => {
    pause();
    jump(+slider.value);
  });
  run.addEventListener('click', () => {
    clearTimeout(again);
    if (timer) return pause();
    if (step === last) jump(0);
    run.textContent = 'Pause';
    timer = setInterval(() => {
      forward();
      if (step === last) {
        pause();
        again = setTimeout(() => jump(0), AGAIN_AFTER);
      }
    }, PAUSE);
  });

  const steps = {
    next() {
      pause();
      forward();
    },
    back() {
      pause();
      jump(step - 1);
    },
    settle() {
      pause();
      jump(step);
    },
  };
  next.addEventListener('click', steps.next);
  back.addEventListener('click', steps.back);
  jump(0);
  return steps;
}

// The board before every step and after the last one, and what to say about each step.
function replay(board, solution) {
  const states = [new Game(board)],
    texts = [];
  for (const {h, d} of solution) {
    const game = new Game(states.at(-1).b),
      hole = game.b.holes[h],
      {k, sand} = hole,
      plate = isMouse(k), // a cheese-covered hole
      mice = () => game.b.cats.filter(q => isMouse(q.k) && !q.gone).length,
      before = game.left,
      miceBefore = mice();
    game.drag(h, d);
    const mouse = miceBefore - mice(),
      cats = before - game.left - mouse,
      name = NAMES[k[0]],
      got = [mouse ? 'the mouse' : '', cats ? `${cats} cat${cats > 1 ? 's' : ''}` : ''].filter(Boolean);
    states.push(game);
    texts.push({
      icon: sand || plate ? '' : `<img src="img/cat-${k[0]}.svg" alt="">`,
      what: `${sand ? 'Sand' : plate ? (k === 'M' ? 'Cheese plate of the black mouse' : 'Cheese plate') : k[1] ? `Starry ${name}` : name[0].toUpperCase() + name.slice(1)}: ${wayInWords(d)}`,
      result: got.length ? ` (${got.join(', ')}${hole.gone ? ', done' : ''})` : '',
    });
  }
  return {states, texts};
}

// [[-1, 0], [-1, 0], [0, 1]] becomes "up 2, right 1".
function wayInWords(steps) {
  const out = [];
  for (const [r, c] of steps) {
    const word = r < 0 ? 'up' : r > 0 ? 'down' : c < 0 ? 'left' : 'right',
      last = out.at(-1);
    if (last?.word === word) last.cells++;
    else out.push({word, cells: 1});
  }
  return out.map(({word, cells}) => `${word} ${cells}`).join(', ');
}
