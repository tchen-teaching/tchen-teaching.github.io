const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const dialog = document.querySelector('dialog');
dialog.addEventListener('click', e => {
  if (e.target === dialog) dialog.close();
});

function minutes(time) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

function clock(time, suffix = true) {
  const [h, m] = time.split(':');
  return (h % 12 || 12) + (m === '00' ? '' : ':' + m) +
    (suffix ? (+h < 12 ? ' am' : ' pm') : '');
}

function eventButton([date, start, end, title, description, lab, topic, direct], weekday, assignment = false) {
  const hasDetails = description || lab;
  const button = document.createElement(direct ? 'a' : hasDetails ? 'button' : 'div');
  const duration = start ? minutes(end) - minutes(start) : 0;
  const range = start ? clock(start, minutes(start) < 720 && minutes(end) >= 720) + ' – ' + clock(end) : '';
  button.className = 'event';
  if (assignment) {
    button.classList.add('assignment');
  } else {
    button.style.setProperty('--start', (minutes(start) - 540) / 60);
    button.style.setProperty('--length', (Math.min(minutes(end), 735) - minutes(start)) / 60);
    if (duration <= 30) button.classList.add('short');
    if (minutes(end) > 735) button.classList.add('continues');
  }
  const topicLabel = topic ? ' · ' + topic : '';
  const day = weekday + ', January ' + date;
  button.setAttribute('aria-label', (assignment ? 'Assignment, ' : '') + title + topicLabel + ', ' + day + (range ? ', ' + range : ''));
  const label = document.createElement('b');
  title.split('/').forEach((part, i) => {
    if (i) label.append('/', document.createElement('wbr'));
    label.append(part);
  });
  const time = document.createElement('span');
  time.textContent = range;
  button.append(label);
  if (range) button.append(time);
  if (topic) {
    const part = document.createElement('span');
    part.className = 'topic';
    part.textContent = topic;
    button.append(part);
  }
  if (direct) {
    button.href = lab;
    return button;
  }
  if (!hasDetails) return button;
  button.setAttribute('aria-haspopup', 'dialog');
  button.onclick = () => {
    dialog.querySelector('#activity').textContent = title;
    dialog.querySelector('#when').textContent = day + (range ? ' · ' + range + ' (Shanghai)' : '');
    const details = dialog.querySelector('#details');
    details.textContent = [topic, description].filter(Boolean).join(' — ');
    details.hidden = !details.textContent;
    const link = dialog.querySelector('#lab-link');
    link.hidden = !lab;
    if (lab) link.href = lab;
    else link.removeAttribute('href');
    dialog.showModal();
  };
  return button;
}

for (const monday of [4, 11]) {
  const week = document.createElement('section');
  week.setAttribute('aria-label', `January ${monday}–${monday + 4}`);
  week.innerHTML = `
    <div class="grid">
      <div class="axis"><div class="hours" aria-hidden="true"><span>9 am</span><span>10 am</span><span>11 am</span><span>12 pm</span></div><div class="assignment-label">Assignments</div></div>
    </div>`;
  const weekEvents = activities.filter(([date]) => date >= monday && date < monday + 5);
  const lastEnd = Math.max(720, ...weekEvents.map(item => minutes(item[2])));
  week.style.setProperty('--grid-hours', (Math.min(lastEnd, 735) - 540) / 60);
  weekdays.forEach((name, i) => {
    const date = monday + i;
    const day = document.createElement('div');
    day.className = 'day';
    day.innerHTML = `<h3>${name} <span>${date}</span></h3><div class="slots"></div>`;
    const events = weekEvents.filter(item => item[0] === date);
    for (const item of events) day.lastChild.append(eventButton(item, name));
    const tasks = document.createElement('div');
    tasks.className = 'day-assignments';
    for (const item of assignments.filter(item => item[0] === date)) {
      tasks.append(eventButton(item, name, true));
    }
    if (!events.length && !tasks.childElementCount) day.lastChild.innerHTML = '<small>No scheduled activities</small>';
    day.append(tasks);
    week.querySelector('.grid').append(day);
  });
  document.querySelector('#weeks').append(week);
}

const views = document.querySelectorAll('.views button');
views.forEach((view, i) => {
  view.onclick = () => {
    document.querySelector('#weeks').classList.toggle('list', i === 1);
    views.forEach(button => button.setAttribute('aria-pressed', button === view));
  };
});

const narrow = matchMedia('(max-width: 950px)');
function updateLayout() {
  document.querySelector('#weeks').classList.toggle('list',
    narrow.matches || views[1].getAttribute('aria-pressed') === 'true');
}
narrow.addEventListener('change', updateLayout);
updateLayout();
