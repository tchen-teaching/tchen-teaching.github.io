function setupSampler(demo) {
  // Each row lists all possible next tokens in this classroom example.
  const choices = {
    'This lamp is': { ' in': 50, ' a': 30, ' un': 20 },
    ' in': { ' working': 60, ' good': 40 },
    ' working': { ' order': 100 },
    ' good': { ' condition': 100 },
    ' a': { ' desk': 70, ' reading': 30 },
    ' desk': { ' lamp': 100 },
    ' reading': { ' lamp': 100 },
    ' un': { 'tested': 80, 'plugged': 20 }
  };
  const start = 'This lamp is';
  demo.innerHTML = `
    <p class="sentence" aria-live="polite"></p>
    <div class="options"></div>
    <div class="actions"><button>Sample next token</button><button>Reset</button>
    <small>Illustrative probabilities</small></div>`;
  const [sample, reset] = demo.querySelectorAll('button');
  const sentence = demo.querySelector('.sentence');
  const options = demo.querySelector('.options');
  let tokens = [];
  function update() {
    const last = tokens.at(-1);
    const highlight = document.createElement('strong');
    highlight.textContent = last || '';
    sentence.replaceChildren(start + tokens.slice(0, -1).join(''), highlight);
    options.replaceChildren();
    sample.disabled = last === '.';
    if (sample.disabled) {
      options.textContent = 'Which claims could you check?';
      return;
    }
    const weights = choices[last || start] || { '.': 100 };
    for (const [token, weight] of Object.entries(weights)) {
      const row = document.createElement('div');
      const bar = document.createElement('span');
      bar.style.width = weight + '%';
      row.append(token.replace(/^ /, '␣'), bar, weight + '%');
      options.append(row);
    }
    sample.onclick = () => {
      let draw = Math.random() * 100;
      for (const [token, weight] of Object.entries(weights)) {
        draw -= weight;
        if (draw < 0) {
          tokens.push(token);
          update();
          break;
        }
      }
    };
  }
  reset.onclick = () => { tokens = []; update(); };
  update();
}
document.querySelectorAll('#sampler').forEach(setupSampler);

// Each activity keeps its history when the presenter moves between slides.
function activity(root, render) {
  const history = [];
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.innerHTML = '<strong aria-live="polite"></strong><button>Undo</button><button>Reset</button>';
  root.append(actions);
  const [undo, clear] = actions.querySelectorAll('button');
  function refresh() {
    undo.disabled = clear.disabled = history.length === 0;
    render(history, actions.querySelector('strong'));
  }
  undo.onclick = () => { history.pop(); refresh(); };
  clear.onclick = () => { history.length = 0; refresh(); };
  refresh();
  return value => {
    if (value === 'Backspace') history.pop();
    else history.push(value);
    refresh();
  };
}

const favorites = document.querySelector('#favorites');
const histogram = document.createElement('div');
histogram.className = 'histogram';
favorites.append(histogram);
const bins = Array.from({ length: 10 }, (_, digit) => {
  const bin = document.createElement('button');
  bin.innerHTML = `<span class="bin"><span></span><span class="bar"></span></span><span class="digit">${digit}</span>`;
  bin.onclick = () => vote(digit);
  histogram.append(bin);
  return bin;
});
const vote = activity(favorites, (history, total) => {
  const counts = Array(10).fill(0);
  for (const digit of history) counts[digit]++;
  const max = Math.max(1, ...counts);
  bins.forEach((bin, digit) => {
    const count = counts[digit];
    bin.setAttribute('aria-label', `Add ${digit}, current count ${count}`);
    bin.querySelector('.bin span').textContent = count || '';
    bin.querySelector('.bar').style.height = (170 * count / max) + 'px';
  });
  total.textContent = history.length + (history.length === 1 ? ' response' : ' responses');
});

const letters = document.querySelector('#letters');
const prefix = letters.dataset.start.toUpperCase();
const answer = letters.dataset.answer.toUpperCase();
const displayChar = key => key === ' ' ? '␣' : key;
const debrief = letters.querySelector('.debrief');
const phrase = document.createElement('p');
phrase.className = 'sequence';
phrase.setAttribute('aria-live', 'polite');
const feedback = document.createElement('p');
feedback.className = 'feedback';
letters.prepend(phrase, feedback);
const revealLetter = document.createElement('button');
revealLetter.textContent = 'Reveal letter';
revealLetter.onclick = () => guess('Enter');
const guess = activity(letters, (history, score) => {
  let position = 0;
  const counts = Array(answer.length).fill(0);
  const misses = new Set();
  for (const key of history) {
    if (key === 'Enter' || key === answer[position]) {
      position++;
      misses.clear();
    } else {
      counts[position]++;
      misses.add(displayChar(key));
    }
  }
  const finished = position === answer.length;
  const visible = prefix + answer.slice(0, position) + (finished ? '' : '_');
  phrase.replaceChildren(...Array.from(visible, (char, i) => {
    const cell = document.createElement('span');
    cell.textContent = displayChar(char);
    const index = i - prefix.length;
    if (index >= 0) {
      const count = document.createElement('span');
      count.className = 'mistakes';
      count.textContent = counts[index];
      cell.append(count);
      if (index === position) cell.className = 'current';
    }
    return cell;
  }));
  const mistakes = counts.reduce((sum, n) => sum + n, 0);
  score.textContent = mistakes + (mistakes === 1 ? ' mistake' : ' mistakes');
  feedback.textContent = [...misses].join('  ');
  debrief.hidden = !finished;
  revealLetter.disabled = finished;
});
letters.append(debrief);
letters.querySelector('.actions strong').after(revealLetter);
// Capture guesses before Reveal handles its letter shortcuts and Space.
window.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing ||
      Reveal.isOverview() || Reveal.isPaused() || document.querySelector('.reveal .overlay')) return;
  const slide = Reveal.getCurrentSlide();
  const key = event.key;
  if (key === ' ' && !event.shiftKey) {
    const step = slide?.querySelector('[data-step]');
    if (step) {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) {
        if (step.disabled) Reveal.next();
        else step.click();
      }
      return;
    }
  }
  let record, value;
  if (slide?.contains(favorites) && (/^[0-9]$/.test(key) || key === 'Backspace')) {
    record = vote;
    value = key;
  } else if (slide?.contains(letters) && (/^[a-zA-Z _]$/.test(key) || key === 'Enter' || key === 'Backspace')) {
    record = guess;
    value = key.length === 1 ? (key === '_' ? ' ' : key.toUpperCase()) : key;
  } else return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (event.repeat || (record === guess && !debrief.hidden && key !== 'Backspace')) return;
  record(value);
}, true);

// Replay one illustrative draw at each step so a class can revisit the same example.
function predictionDemo(root) {
  const rounds = [
    ['a',     { Paris: 78, a: 15, the: 7 }],
    ['city',  { city: 62, major: 25, place: 13 }],
    ['on',    { of: 45, on: 35, with: 20 }],
    ['the',   { the: 85, both: 10, a: 5 }],
    ['Seine', { Seine: 70, banks: 22, river: 8 }],
    ['.',     { '.': 65, ',': 25, and: 10 }]
  ];
  root.innerHTML = `
    <div class="prediction-flow">
      <div class="input"><small>Text</small><div class="prompt" aria-live="polite"></div><div class="moving-text" aria-hidden="true"></div></div>
      <div class="model">LLM</div>
      <div class="output"><small>Next-token probabilities</small><div class="distribution"></div></div>
    </div>
    <div class="actions"><button data-step>Step</button><button>Restart</button>
    </div>`;
  const prompt = root.querySelector('.prompt');
  const bars = root.querySelector('.distribution');
  const [step, restart] = root.querySelectorAll('button');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const input = root.querySelector('.input');
  const model = root.querySelector('.model');
  const output = root.querySelector('.output');
  let round, chosen;
  const phases = [predict, sampleToken, appendSelection];
  let phase = 0;

  function animate(element, frames, duration, delay = 0) {
    if (!reduced.matches) {
      element.animate(frames, { duration, delay, easing: 'ease-in-out', fill: 'backwards' });
    }
  }

  function clearMotion() {
    root.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
  }

  function showOptions() {
    const [selection, weights] = rounds[round];
    bars.replaceChildren();
    for (const [word, probability] of Object.entries(weights)) {
      const row = document.createElement('div');
      const label = document.createElement('span');
      label.textContent = word;
      const bar = document.createElement('i');
      bar.style.width = probability + '%';
      row.append(label, bar, probability + '%');
      bars.append(row);
      if (word === selection) chosen = row;
    }
  }

  function predict() {
    const moving = input.querySelector('.moving-text');
    moving.textContent = prompt.textContent;
    prompt.textContent = moving.textContent;
    const dx = model.offsetLeft + model.offsetWidth / 2 - input.offsetLeft - input.offsetWidth / 2;
    animate(moving, [
      { transform: 'none', opacity: 1 },
      { transform: `translateX(${dx}px) scale(.48)`, opacity: 1 }
    ], 950);
    showOptions();
    input.classList.add('submitted');
    output.style.opacity = 1;
    animate(model, [
      { backgroundColor: 'var(--ink)' },
      { backgroundColor: 'var(--blue)' },
      { backgroundColor: 'var(--ink)' }
    ], 650, 550);
    animate(output, [{ opacity: 0, transform: 'translateX(-32px)' }, { opacity: 1, transform: 'none' }], 450, 1000);
  }

  function sampleToken() {
    chosen.classList.add('picked');
  }

  function appendSelection() {
    chosen.firstChild.style.visibility = 'hidden';
    const word = rounds[round][0];
    const previous = document.createElement('span');
    previous.textContent = prompt.textContent + (word === '.' ? '' : ' ');
    const added = document.createElement('strong');
    added.textContent = word;
    prompt.replaceChildren(previous, added);
    input.classList.remove('submitted');
    output.style.opacity = 0;

    const from = chosen.firstChild.getBoundingClientRect();
    const to = added.getBoundingClientRect();
    const scale = Reveal.getScale();
    const lane = (bars.getBoundingClientRect().bottom - to.top) / scale + 4;
    const x = (from.left - to.left) / scale;
    const y = (from.top - to.top) / scale;
    animate(output, [{ opacity: 1 }, { opacity: 0 }], 250);
    animate(added, [
      { transform: `translate(${x}px,${y}px)` },
      { transform: `translate(${x}px,${lane}px)`, offset: .25 },
      { transform: `translate(0,${lane}px)`, offset: .75 },
      { transform: 'none' }
    ], 1050);
    animate(previous, [{ color: 'var(--previous-text)' }, { color: 'var(--ink)' }], 350, 670);
    round++;
    step.disabled = round === rounds.length;
  }

  function advance() {
    clearMotion();
    phases[phase]();
    phase = (phase + 1) % phases.length;
  }

  function reset() {
    clearMotion();
    round = 0;
    phase = 0;
    input.classList.remove('submitted');
    output.style.opacity = 0;
    bars.replaceChildren();
    step.disabled = false;
    prompt.textContent = root.dataset.prompt;
  }

  step.onclick = advance;
  restart.onclick = reset;
  reset();
  Reveal.on('slidechanged', reset);
}
predictionDemo(document.querySelector('#prediction'));
