(() => {
  const dock = document.createElement('aside');
  dock.className = 'class-tools';
  dock.setAttribute('aria-label', 'Class tools');
  dock.innerHTML = `
    <div class="tool-bar">
      <button aria-controls="countdown" aria-expanded="false" aria-label="Timer">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="14" r="8"/><path d="M12 10v4l3 2M10 2h4m-2 0v4m6 2 2-2"/></svg>
        <span id="timer-mini">Timer</span>
      </button>
      <button aria-controls="teams" aria-expanded="false">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="4"/><path d="M2 20v-2a7 5 0 0 1 14 0v2M16 5a3 3 0 0 1 0 6m2 3q4 1 4 6"/></svg>
        Groups
      </button>
    </div>
    <section id="countdown" aria-labelledby="timer-title" hidden>
      <div class="tool-row"><h2 id="timer-title">Timer</h2><button class="collapse" aria-label="Collapse timer">−</button></div>
      <div class="timer-face">
        <div class="digits">
          <input id="minutes" type="text" inputmode="numeric" maxlength="3" autocomplete="off" aria-label="Minutes" aria-describedby="time-help">
          <span aria-hidden="true">:</span>
          <input id="seconds" type="text" inputmode="numeric" maxlength="2" autocomplete="off" aria-label="Seconds" aria-describedby="time-help">
        </div>
        <div id="time-help">Click minutes or seconds to edit</div>
      </div>
      <div class="tool-row actions">
        <button id="run" class="primary">Start</button>
        <button id="add-minute">+1 min</button>
        <button id="reset">Reset</button>
      </div>
    </section>
    <section id="teams" aria-labelledby="teams-title" hidden>
      <div class="tool-row group-controls">
        <h2 id="teams-title">Group maker</h2>
        <label>Groups <select id="count"></select></label>
        <button class="primary" id="shuffle">Shuffle</button>
        <button class="collapse" aria-label="Collapse group maker">−</button>
      </div>
      <div class="assignments" aria-live="polite"></div>
      <a class="avatar-credit" href="https://boringavatars.com/" target="_blank" rel="noopener noreferrer">Boring Avatars ↗</a>
    </section>
    <span class="tool-status" role="status"></span>`;
  document.body.append(dock);
  const get = selector => dock.querySelector(selector);
  const buttons = [...dock.querySelectorAll('.tool-bar button')];

  // The script lives in the course root, including when loaded from a lab.
  const courseRoot = new URL('.', document.currentScript.src);
  const path = courseRoot.pathname;
  const hosted = location.protocol === 'http:' || location.protocol === 'https:';
  const updates = hosted && 'BroadcastChannel' in window
    ? new BroadcastChannel('experience2027:' + path) : null;
  function save(name, value) {
    const data = JSON.stringify(value);
    try {
      document.cookie = name + '=' + encodeURIComponent(data) +
        '; Path=' + path + '; Max-Age=604800; SameSite=Lax';
    } catch {}
    updates?.postMessage(name);
  }

  function read(name) {
    try {
      const entry = document.cookie.split('; ').find(item => item.startsWith(name + '='));
      if (entry) return JSON.parse(decodeURIComponent(entry.slice(name.length + 1)));
    } catch {}
    return null;
  }

  let active;
  function showPanel(button) {
    active = button;
    for (const tab of buttons) {
      tab.setAttribute('aria-expanded', tab === active);
      get('#' + tab.getAttribute('aria-controls')).hidden = tab !== active;
    }
    if (active === buttons[1] && !groups) shuffle();
  }

  function toggle(button) {
    const previous = active;
    showPanel(button === active ? null : button);
    save('studio_panel', active?.getAttribute('aria-controls') || '');
    if (active) {
      get('section:not([hidden]) .collapse').focus({ preventScroll: true });
    } else previous?.focus({ preventScroll: true });
  }
  buttons.forEach(button => button.onclick = () => toggle(button));
  dock.querySelectorAll('.collapse').forEach(button => button.onclick = () => toggle());
  document.addEventListener('keydown', e => {
    if (active && e.key === 'Escape' && !document.querySelector('dialog[open]')) toggle();
  });

  const digits = get('.digits');
  const minutes = get('#minutes');
  const seconds = get('#seconds');
  const hint = get('#time-help');
  const addMinute = get('#add-minute');
  const limit = 999 * 60000 + 59000;
  const run = get('#run');
  const mini = get('#timer-mini');
  const initial = { duration: 300000, remaining: 300000, deadline: 0 };
  let timer = read('studio_timer') || initial;
  let tick;
  function renderTimer() {
    clearTimeout(tick);
    // Recompute from wall time after sleep, a background tab or a reload.
    const left = timer.deadline ? Math.max(0, timer.deadline - Date.now()) : timer.remaining;
    const total = Math.ceil(left / 1000);
    const time = [Math.floor(total / 60), total % 60].map(n => String(n).padStart(2, '0')).join(':');
    const done = left === 0 && timer.duration > 0;
    const running = timer.deadline > 0 && !done;
    const paused = !running && !done && (timer.paused || left < timer.duration);
    if (!digits.contains(document.activeElement)) {
      [minutes.value, seconds.value] = time.split(':');
      digits.classList.toggle('wide', minutes.value.length === 3);
      hint.textContent = done ? 'Time’s up' : 'Click minutes or seconds to edit';
    }
    mini.textContent = done ? 'Time’s up' : paused ? 'Ⅱ ' + time : running ? time : 'Timer';
    buttons[0].setAttribute('aria-label', 'Timer, ' + mini.textContent);
    dock.classList.toggle('finished', done);
    const message = get('.tool-status');
    if (done !== Boolean(message.textContent)) message.textContent = done ? 'Time’s up' : '';
    run.textContent = running ? 'Pause' : paused ? 'Resume' : done ? 'Restart' : 'Start';
    run.disabled = !timer.duration;
    addMinute.disabled = left + 60000 > limit;
    if (running) tick = setTimeout(renderTimer, left % 1000 || 1000);
  }

  function updateTimer(next) {
    timer = next;
    save('studio_timer', timer);
    renderTimer();
  }
  for (const field of [minutes, seconds]) {
    const max = field === minutes ? 999 : 59;
    const valid = () => /^\d+$/.test(field.value) && Number(field.value) <= max;
    let edited = false;
    field.onfocus = () => {
      edited = false;
      field.select();
      hint.textContent = field.getAttribute('aria-label') + ' · 0–' + max;
    };
    field.onclick = () => { if (!edited) field.select(); };
    field.oninput = () => {
      edited = true;
      digits.classList.toggle('wide', minutes.value.length === 3);
      field.setAttribute('aria-invalid', !valid());
      hint.textContent = valid() ? 'Enter to save · Esc to cancel' : 'Enter a number from 0 to ' + max;
      run.disabled = !valid() || !(+minutes.value || +seconds.value);
    };
    field.onkeydown = event => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        edited = false;
        field.blur();
      } else if (event.key === 'Enter' && valid()) {
        field.blur();
      }
    };
    field.onblur = () => {
      field.removeAttribute('aria-invalid');
      if (edited && valid()) {
        const duration = (+minutes.value * 60 + +seconds.value) * 1000;
        const now = Date.now();
        updateTimer({ duration, remaining: duration, deadline: duration && timer.deadline > now ? now + duration : 0 });
      } else renderTimer();
    };
  }
  addMinute.onclick = () => {
    const now = Date.now();
    if (timer.deadline > now) {
      updateTimer({ ...timer, deadline: timer.deadline + 60000 });
    } else {
      const remaining = (timer.deadline ? 0 : timer.remaining) + 60000;
      const paused = !timer.deadline && (timer.paused || timer.remaining < timer.duration);
      updateTimer({ duration: paused ? timer.duration : remaining, remaining, deadline: 0, paused });
    }
  };
  run.onclick = () => {
    const now = Date.now();
    if (timer.deadline > now) {
      updateTimer({ ...timer, paused: true, deadline: 0, remaining: timer.deadline - now });
    } else {
      const interval = timer.deadline ? timer.duration : timer.remaining;
      updateTimer({ ...timer, paused: false, deadline: now + interval });
    }
  };
  get('#reset').onclick = () => {
    updateTimer({ ...timer, paused: false, remaining: timer.duration, deadline: 0 });
  };

  const count = get('#count');
  const roster = Array.from({ length: 19 }, (_, i) => i + 1);
  for (let n = 1; n <= 10; n++) count.add(new Option(n, n));
  let groups;
  function showGroups() {
    const list = get('.assignments');
    list.replaceChildren();
    const columns = groups.length <= 5 ? groups.length : Math.ceil(groups.length / 2);
    list.style.setProperty('--columns', columns);
    list.classList.toggle("double-row", groups.length > 5);
    list.classList.toggle("five-columns", groups.length === 5);
    groups.forEach((members, i) => {
      const row = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = 'Group ' + (i + 1);
      const numbers = document.createElement('ul');
      numbers.setAttribute('aria-label', title.textContent);
      for (const member of members) {
        const circle = document.createElement('li');
        const icon = document.createElement('img');
        icon.src = new URL('avatars/' + member + '.svg', courseRoot);
        icon.alt = '';
        const number = document.createElement('span');
        number.textContent = member;
        circle.append(icon, number);
        numbers.append(circle);
      }
      row.append(title, numbers);
      list.append(row);
    });
  }
  function shuffle() {
    const order = roster.slice();
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    groups = Array.from({ length: +count.value }, () => []);
    order.forEach((n, i) => groups[i % groups.length].push(n));
    groups.forEach(group => group.sort((a, b) => a - b));
    save('studio_groups', groups);
    showGroups();
  }
  count.onchange = get('#shuffle').onclick = shuffle;

  function restore(name) {
    if (!name || name === 'studio_timer') {
      timer = read('studio_timer') || timer;
      renderTimer();
    }
    if (!name || name === 'studio_groups') {
      groups = read('studio_groups') || groups;
      // Retire number 20 from saved assignments without reshuffling the class.
      if (groups && groups.flat().includes(20)) {
        groups = groups.map(group => group.filter(n => n !== 20)).filter(group => group.length);
        if (groups.length <= 10) save('studio_groups', groups);
      }
      if (groups?.length > 10) {
        count.value = 5;
        shuffle();
      }
      count.value = groups ? groups.length : 5;
      if (groups) showGroups();
    }
    if (!name || name === 'studio_panel') {
      const panel = read('studio_panel');
      if (panel !== null) showPanel(buttons.find(tab => tab.getAttribute('aria-controls') === panel));
    }
  }
  restore();
  if (updates) updates.onmessage = event => restore(event.data);
  window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) restore(); });
})();
