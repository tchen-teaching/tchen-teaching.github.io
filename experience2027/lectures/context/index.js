const userView = document.querySelector('#user-view');
const composer = makeComposer();
const transcript = userView.closest('.transcript');
const slide = transcript.closest('section');

// Only the model transcript owns Reveal fragments. Mirror their visibility in chat.
const messages = Array.from(transcript.querySelectorAll('[data-speaker]'), line => {
  const bubble = document.createElement('div');
  if (line.dataset.speaker === 'user') bubble.className = 'questioner';
  bubble.textContent = line.textContent;
  userView.append(bubble);
  return { bubble, fragment: line.closest('.fragment') };
});
userView.append(composer);

function syncTranscript() {
  for (const { bubble, fragment } of messages) {
    bubble.hidden = !fragment.classList.contains('visible');
  }
}

slide.addEventListener('click', () => {
  if (!Reveal.isOverview() && messages.at(-1).bubble.hidden) {
    Reveal.nextFragment();
  }
});
for (const event of ['ready', 'slidechanged', 'fragmentshown', 'fragmenthidden']) {
  Reveal.on(event, () => {
    if (Reveal.getCurrentSlide() === slide) syncTranscript();
  });
}
syncTranscript();

// Draw one dot per thousand tokens using the counts in the slide legend.
const dots = document.querySelector('.token-dots');
for (const row of document.querySelectorAll('.token-key > div')) {
  const count = Number(row.querySelector('span').textContent.replaceAll(',', '')) / 1000;
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('i');
    dot.style.setProperty('--dot', row.style.getPropertyValue('--dot'));
    dots.append(dot);
  }
}

function makeComposer() {
  const composer = document.createElement('div');
  composer.className = 'composer';
  composer.setAttribute('aria-hidden', 'true');
  composer.innerHTML = `
    <svg viewBox="0 0 24 24"><path d="M12 4v16M4 12h16"/></svg>
    <span class="draft"></span>
    <svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/></svg>
    <span class="send"><svg viewBox="0 0 24 24"><path d="M12 19V5m-6 6 6-6 6 6"/></svg></span>`;
  return composer;
}

// The transcript stays in Markdown. Only the current slide runs the simulation.
function chatPlayback(chat) {
  const messages = Array.from(chat.children);
  const lines = messages.map(message => message.textContent);
  const composer = makeComposer();
  const draft = composer.querySelector('.draft');
  const control = document.createElement('button');
  control.className = 'chat-playback';
  chat.append(composer, control);

  const frames = [];
  let duration = 0;
  function at(delay, show) {
    duration += delay;
    frames.push({ time: duration, show });
  }
  messages.forEach((message, i) => {
    const user = message.classList.contains('questioner');
    const target = user ? draft : message;
    if (!user) {
      at(240, () => {
        message.hidden = false;
        message.classList.add('thinking');
        message.innerHTML = '<i></i><i></i><i></i>';
      });
    }
    at(user ? 600 : 880, () => {
      target.classList.remove('thinking');
      target.classList.add('typing');
      target.textContent = '';
    });
    const pieces = user ? Array.from(lines[i]) : lines[i].match(/\S+\s*/g);
    for (const piece of pieces) at(user ? 32 : 118, () => target.append(piece));
    at(user ? 400 : 180, () => {
      target.classList.remove('typing');
      draft.textContent = '';
      message.hidden = false;
      message.textContent = lines[i];
    });
  });

  let frame, started, elapsed, next;
  function tick() {
    elapsed = performance.now() - started;
    while (next < frames.length && frames[next].time <= elapsed) frames[next++].show();
    if (next < frames.length) frame = requestAnimationFrame(tick);
    else stop();
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = null;
    chat.classList.add('paused');
    control.textContent = next === frames.length ? '↻ Replay' : 'Resume';
  }
  function play() {
    started = performance.now() - elapsed;
    chat.classList.remove('paused');
    control.textContent = 'Pause';
    tick();
  }
  function reset(autoplay) {
    stop();
    elapsed = next = 0;
    draft.textContent = '';
    draft.classList.remove('typing');
    messages.forEach((message, i) => {
      message.classList.remove('thinking', 'typing');
      message.textContent = lines[i];
      message.hidden = autoplay;
    });
    if (autoplay) play();
    else {
      next = frames.length;
      control.textContent = '↻ Replay';
    }
  }
  control.onclick = () => {
    if (frame) stop();
    else if (next === frames.length) reset(true);
    else play();
  };
  function enter() {
    reset(Reveal.getCurrentSlide()?.contains(chat) && !Reveal.isOverview() &&
      !matchMedia('(prefers-reduced-motion: reduce), print').matches && !Reveal.isPrintView());
  }
  Reveal.on('slidechanged', enter);
  Reveal.on('overviewshown', () => reset(false));
  Reveal.on('overviewhidden', enter);
  Reveal.on('paused', stop);
  if (Reveal.isReady()) enter();
  else Reveal.on('ready', enter);
}
chatPlayback(document.querySelector('.split .lesson-chat'));
