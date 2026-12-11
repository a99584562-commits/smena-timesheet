import { sites, people, types, working, iso, parse, at, lastDay, weekOf, shifts, codes, marks, saveMark, normalizeMark } from './model.js';
import { icon } from './icons.js';

const $ = id => document.getElementById(id);
const fmt = (date, options) => date.toLocaleDateString('ru-RU', options);
const number = value => value.toLocaleString('ru-RU');
const upper = text => text[0].toUpperCase() + text.slice(1);
const today = () => parse(iso(new Date()));
let selected = today();
let site = 'all';
let toastTimer;
const objectPeople = () => people.filter(person => site === 'all' || site === person.site);
const weekday = date => fmt(date, { weekday: 'short' });
const shortDate = date => fmt(date, { day: 'numeric', month: 'long' });
const siteName = id => sites.find(item => item.id === id).short;
const initials = name => name.split(' ').map(part => part[0]).join('');
const personLabel = person => `<div class="person"><span class="avatar tone-${person.id % 5}">${initials(person.name)}</span><div><strong>${person.name}</strong><small>${person.role}${site === 'all' ? ' · ' + siteName(person.site) : ''}</small></div></div>`;
const stat = (title, value, note, glyph, kind) => `<article class="glass stat ${kind}"><div class="stat-title">${title}<span>${icon(glyph)}</span></div><strong>${value}</strong><small>${note}</small></article>`;

function renderStats() {
  const sums = { day: 0, night: 0, sick: 0, leave: 0, absent: 0 };
  const hours = { day: 0, night: 0 };
  for (const person of objectPeople()) {
    for (let day = 1; day <= lastDay(selected); day++) {
      const values = marks(person.id, at(selected, day));
      for (const shift of shifts) {
        const value = values[shift];
        if (typeof value === 'number') {
          sums[shift]++;
          hours[shift] += value;
        } else if (value && value !== 'В') {
          sums[codes[value]]++;
        }
      }
    }
  }
  const previous = [...$('stats').querySelectorAll('strong')].map(node => node.textContent);
  $('stats').innerHTML = [
    stat('Часы за месяц', number(hours.day + hours.night) + ' <em>ч</em>', 'По табелю · ' + fmt(selected, { month: 'long' }), 'clock', 'hero'),
    stat('Сотрудники', objectPeople().length, site === 'all' ? 'На трёх объектах' : 'На объекте', 'people', ''),
    stat('Дневные смены', sums.day, number(hours.day) + ' ч в табеле', 'sun', 'day-stat'),
    stat('Ночные смены', sums.night, number(hours.night) + ' ч в табеле', 'moon', 'night-stat'),
    stat('Неявки', sums.sick + sums.leave + sums.absent, 'Больничные, отгулы, прогулы', 'medical', '')
  ].join('');
  $('stats').querySelectorAll('strong').forEach((node, index) => {
    if (previous.length && previous[index] !== node.textContent) node.classList.add('value-changed');
  });
}

const displayMark = value => typeof value === 'number' ? number(value) : value;
const markClass = (shift, value) => typeof value === 'number' ? shift : (codes[value] || 'blank');
const shiftLabel = shift => `<span class="shift-label ${shift}">${icon(types[shift].icon)}${types[shift].short}</span>`;

function field(person, date, shift, value) {
  return `<input class="mark-input ${markClass(shift, value)}" type="text"
    data-person="${person.id}" data-date="${iso(date)}" data-shift="${shift}"
    aria-label="${person.name}, ${shortDate(date)}, ${types[shift].short}"
    aria-describedby="entry-guide legend" value="${displayMark(value)}" placeholder="·"
    autocomplete="off" autocapitalize="characters" spellcheck="false">`;
}

function weeklyHours(values) {
  let total = 0;
  for (const pair of values) {
    for (const shift of shifts) if (typeof pair[shift] === 'number') total += pair[shift];
  }
  return total;
}

function personRows(person, days) {
  const values = days.map(date => marks(person.id, date));
  const rows = shifts.map(shift => {
    const cells = days.map((date, index) => '<td>' + field(person, date, shift, values[index][shift]) + '</td>').join('');
    const name = shift === 'day' ? `<th rowspan="2" scope="rowgroup" class="employee">${personLabel(person)}</th>` : '';
    const total = shift === 'day' ? `<td rowspan="2" class="total"><b data-total="${person.id}">${number(weeklyHours(values))}</b> <small>ч</small></td>` : '';
    return `<tr>${name}<th scope="row" class="shift-heading">${shiftLabel(shift)}</th>${cells}${total}</tr>`;
  }).join('');
  return '<tbody>' + rows + '</tbody>';
}

function mobileRow(person) {
  const values = marks(person.id, selected);
  const fields = shifts.map(shift =>
    `<label class="mobile-shift">${shiftLabel(shift)}${field(person, selected, shift, values[shift])}</label>`
  ).join('');
  return `<div class="mobile-row">${personLabel(person)}<div class="mobile-fields">${fields}</div></div>`;
}

function renderSheet(motion = '') {
  const days = weekOf(selected), first = days[0], last = days.at(-1);
  const query = $('query').value.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е');
  const rows = objectPeople().filter(person => (person.name + ' ' + person.role).toLocaleLowerCase('ru').replaceAll('ё', 'е').includes(query));
  const monthTitle = upper(fmt(selected, { month: 'long', year: 'numeric' }).replace(/\s*г\.$/, ''));
  $('month').textContent = monthTitle;
  $('subtitle').textContent = (site === 'all' ? 'Все объекты' : sites.find(s => s.id === site).name) + ' · ' + monthTitle;
  $('range').textContent = days.length === 1 ? shortDate(first) : first.getDate() + ' – ' + shortDate(last);
  $('daystrip').innerHTML = days.map(date => `<button class="${iso(date) === iso(selected) ? 'active' : ''}" aria-pressed="${iso(date) === iso(selected)}" data-day="${iso(date)}"><small>${weekday(date)}</small>${date.getDate()}</button>`).join('');
  const head = days.map(date => `<th scope="col" class="${iso(date) === iso(today()) ? 'current' : ''}">${weekday(date)} <b>${date.getDate()}</b></th>`).join('');
  const body = rows.map(person => personRows(person, days)).join('');
  const empty = '<div class="empty">Сотрудники не найдены <button class="pill" data-clear>Сбросить поиск</button></div>';
  $('desktop').dataset.motion = motion;
  $('mobile').dataset.motion = motion;
  $('desktop').innerHTML = rows.length ? `<table><thead><tr><th scope="col">Сотрудник</th><th scope="col">Смена</th>${head}<th scope="col">За неделю</th></tr></thead>${body}</table>` : empty;
  $('mobile').innerHTML = rows.length ? '<div>' + rows.map(mobileRow).join('') + '</div>' : empty;
  $('foot-count').textContent = 'Сотрудников в списке · ' + rows.length;
}

const siteOptions = [{ id: 'all', name: 'Все объекты' }, ...sites];
$('sites').innerHTML = siteOptions.map(item => {
  const count = people.filter(p => item.id === 'all' || p.site === item.id).length;
  return `<button data-site="${item.id}"><i></i>${item.name}<small>${count}</small></button>`;
}).join('');

let summaryPeriod;
function render(motion = '') {
  for (const button of $('sites').children) {
    button.setAttribute('aria-pressed', String(site === button.dataset.site));
  }
  $('mobile-site').value = site;
  $('today').setAttribute('aria-pressed', String(iso(selected) === iso(today())));
  const period = site + '.' + iso(selected).slice(0, 7);
  if (summaryPeriod !== period) {
    renderStats();
    summaryPeriod = period;
  }
  renderSheet(motion);
}

function changeSite(next) {
  if (next === site) return;
  site = next;
  render('switch');
}

function goMonth(delta) {
  selected = new Date(selected.getFullYear(), selected.getMonth() + delta, 1, 12);
  render(delta > 0 ? 'forward' : 'back');
}
function goWeek(delta) {
  const days = weekOf(selected);
  const boundary = delta < 0 ? days[0] : days.at(-1);
  selected = at(boundary, boundary.getDate() + delta);
  render(delta > 0 ? 'forward' : 'back');
}
function tell(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').classList.add('visible');
  toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 3200);
}
document.querySelectorAll('[data-icon]').forEach(node => node.innerHTML = icon(node.dataset.icon));
$('legend').innerHTML = Object.entries(codes).map(([code, type]) =>
  `<span class="legend-item ${type}"><b>${code}</b>${types[type].label}</span>`
).join('');
$('mobile-site').innerHTML = siteOptions
  .map(item => `<option value="${item.id}">${item.name}</option>`).join('');
$('mobile-site').onchange = () => changeSite($('mobile-site').value);
$('sites').onclick = event => {
  const button = event.target.closest('[data-site]');
  if (button) changeSite(button.dataset.site);
};
$('query').oninput = () => renderSheet();
$('prev-month').onclick = () => goMonth(-1);
$('next-month').onclick = () => goMonth(1);
$('prev-week').onclick = () => goWeek(-1);
$('next-week').onclick = () => goWeek(1);
$('today').onclick = () => {
  const next = today();
  if (iso(selected) === iso(next)) return;
  const motion = next > selected ? 'forward' : 'back';
  selected = next;
  render(motion);
};
$('add').onclick = () => {
  const view = $('desktop').offsetWidth ? $('desktop') : $('mobile');
  const first = view.querySelector(`input[data-date="${iso(selected)}"]`);
  (first || $('query')).focus();
};
document.querySelector('.sheet').onclick = event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.dataset.day && button.dataset.day !== iso(selected)) {
    const motion = button.dataset.day > iso(selected) ? 'forward' : 'back';
    selected = parse(button.dataset.day);
    render(motion);
    $('daystrip').querySelector('.active').focus({ preventScroll: true });
  }
  if (button.hasAttribute('data-clear')) { $('query').value = ''; renderSheet(); $('query').focus(); }
};
const sheet = document.querySelector('.sheet');

function syncField(input, value) {
  input.value = displayMark(value);
  input.defaultValue = input.value;
  input.className = 'mark-input ' + markClass(input.dataset.shift, value);
  input.removeAttribute('aria-invalid');
}

function commit(input, keepInvalid = false) {
  if (input.value === input.defaultValue) return true;
  const { person, date, shift } = input.dataset;
  const day = parse(date);
  const pair = marks(person, day);
  const value = normalizeMark(input.value);
  const other = pair[shift === 'day' ? 'night' : 'day'];
  let error;
  if (value === null) error = 'Введите часы от 0,5 до 24 с шагом 0,5 или букву Б, О, П, В.';
  else if (typeof value === 'number' && typeof other === 'number' && value + other > 24) {
    error = 'Сумма дневных и ночных часов за дату превышает 24.';
  }
  if (error) {
    tell(error);
    if (keepInvalid) {
      input.setAttribute('aria-invalid', 'true');
      input.select();
    } else {
      syncField(input, pair[shift]);
    }
    return false;
  }
  const persisted = saveMark(person, day, shift, value);
  const selector = `input[data-person="${person}"][data-date="${date}"][data-shift="${shift}"]`;
  sheet.querySelectorAll(selector).forEach(node => syncField(node, value));
  const total = sheet.querySelector(`[data-total="${person}"]`);
  if (total) total.textContent = number(weeklyHours(weekOf(selected).map(d => marks(person, d))));
  renderStats();
  if (persisted) input.classList.add('just-saved');
  else tell('Отметка сохранена до закрытия страницы. Хранилище браузера недоступно.');
  return true;
}

sheet.addEventListener('animationend', event => {
  if (event.animationName === 'mark-saved') event.target.classList.remove('just-saved');
});
sheet.addEventListener('focusin', event => {
  if (event.target.matches('.mark-input')) event.target.select();
});
sheet.addEventListener('focusout', event => {
  if (event.target.matches('.mark-input')) commit(event.target);
});
sheet.addEventListener('keydown', event => {
  const input = event.target;
  if (!input.matches('.mark-input') || event.isComposing) return;
  if (event.key === 'Escape') {
    syncField(input, marks(input.dataset.person, parse(input.dataset.date))[input.dataset.shift]);
    input.blur();
  } else if (event.key === 'Enter' || event.key === 'Tab') {
    if (!commit(input, true)) event.preventDefault();
    else if (event.key === 'Enter') { event.preventDefault(); input.blur(); }
  }
});
window.addEventListener('pagehide', () => {
  if (document.activeElement?.matches('.mark-input')) commit(document.activeElement);
});
window.addEventListener('storage', () => {
  for (const input of sheet.querySelectorAll('.mark-input')) {
    if (input === document.activeElement && input.value !== input.defaultValue) continue;
    const { person, date, shift } = input.dataset;
    syncField(input, marks(person, parse(date))[shift]);
  }
  const days = weekOf(selected);
  for (const total of sheet.querySelectorAll('[data-total]')) {
    total.textContent = number(weeklyHours(days.map(date => marks(total.dataset.total, date))));
  }
  renderStats();
});
render();
