import { sites, people, types, working, iso, parse, at, lastDay, weekOf, entry, saveEntry } from './model.js';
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
  let hours = 0, dayHours = 0, nightHours = 0;
  for (const person of objectPeople()) {
    for (let day = 1; day <= lastDay(selected); day++) {
      const value = entry(person.id, at(selected, day));
      if (value.type !== 'off') sums[value.type]++;
      hours += value.hours;
      if (value.type === 'day') dayHours += value.hours;
      if (value.type === 'night') nightHours += value.hours;
    }
  }
  $('stats').innerHTML = [
    stat('Часы за месяц', number(hours) + ' <em>ч</em>', 'По табелю · ' + fmt(selected, { month: 'long' }), 'clock', 'hero'),
    stat('Сотрудники', objectPeople().length, site === 'all' ? 'На трёх объектах' : 'На объекте', 'people', ''),
    stat('Дневные смены', sums.day, number(dayHours) + ' ч в табеле', 'sun', 'day-stat'),
    stat('Ночные смены', sums.night, number(nightHours) + ' ч в табеле', 'moon', 'night-stat'),
    stat('Неявки', sums.sick + sums.leave + sums.absent, 'Больничные, отгулы, прогулы', 'medical', '')
  ].join('');
}

function mark(person, date, compact) {
  const value = entry(person.id, date);
  const type = types[value.type];
  const hours = number(value.hours) + ' ч';
  const label = working(value.type) ? (compact ? hours : type.label + ' · ' + hours) : (compact ? type.short : type.label);
  return `<button class="stamp ${value.type}" data-person="${person.id}" data-date="${iso(date)}" title="${type.label}" aria-label="${person.name}, ${shortDate(date)}, ${type.label}${working(value.type) ? ', ' + hours : ''}">${icon(type.icon)}<span>${label}</span></button>`;
}

function renderSheet() {
  const days = weekOf(selected), first = days[0], last = days.at(-1);
  const query = $('query').value.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е');
  const rows = objectPeople().filter(person => (person.name + ' ' + person.role).toLocaleLowerCase('ru').replaceAll('ё', 'е').includes(query));
  const monthTitle = upper(fmt(selected, { month: 'long', year: 'numeric' }).replace(/\s*г\.$/, ''));
  $('month').textContent = monthTitle;
  $('subtitle').textContent = (site === 'all' ? 'Все объекты' : sites.find(s => s.id === site).name) + ' · ' + monthTitle;
  $('range').textContent = days.length === 1 ? shortDate(first) : first.getDate() + ' – ' + shortDate(last);
  $('daystrip').innerHTML = days.map(date => `<button class="${iso(date) === iso(selected) ? 'active' : ''}" aria-pressed="${iso(date) === iso(selected)}" data-day="${iso(date)}"><small>${weekday(date)}</small>${date.getDate()}</button>`).join('');
  const head = days.map(date => `<th scope="col" class="${iso(date) === iso(today()) ? 'current' : ''}">${weekday(date)} <b>${date.getDate()}</b></th>`).join('');
  const body = rows.map(person => {
    const total = days.reduce((sum, date) => sum + entry(person.id, date).hours, 0);
    return `<tr><th scope="row">${personLabel(person)}</th>${days.map(date => '<td>' + mark(person, date, true) + '</td>').join('')}<td class="total">${number(total)} <small>ч</small></td></tr>`;
  }).join('');
  const empty = '<div class="empty">Сотрудники не найдены <button class="pill" data-clear>Сбросить поиск</button></div>';
  $('desktop').innerHTML = rows.length ? `<table><thead><tr><th scope="col">Сотрудник</th>${head}<th scope="col">За неделю</th></tr></thead><tbody>${body}</tbody></table>` : empty;
  $('mobile').innerHTML = rows.length ? rows.map(person => '<div class="mobile-row">' + personLabel(person) + mark(person, selected, false) + '</div>').join('') : empty;
  $('foot-count').textContent = 'Сотрудников в списке · ' + rows.length;
}

function render() {
  $('sites').innerHTML = [{ id: 'all', name: 'Все объекты' }, ...sites].map(item => {
    const count = people.filter(p => item.id === 'all' || p.site === item.id).length;
    return `<button aria-pressed="${site === item.id}" data-site="${item.id}">${site === item.id ? '<i></i>' : ''}${item.name}<small>${count}</small></button>`;
  }).join('');
  $('mobile-site').value = site;
  $('today').setAttribute('aria-pressed', String(iso(selected) === iso(today())));
  renderStats();
  renderSheet();
}

function goMonth(delta) {
  selected = new Date(selected.getFullYear(), selected.getMonth() + delta, 1, 12);
  render();
}
function goWeek(delta) {
  const days = weekOf(selected);
  const boundary = delta < 0 ? days[0] : days.at(-1);
  selected = at(boundary, boundary.getDate() + delta);
  render();
}
function syncHours() {
  const chosen = $('form').elements.shift.value;
  $('hours-field').hidden = !working(chosen);
  $('hours').disabled = !working(chosen);
}
function loadEditorValue() {
  if (!$('date').value || !$('date').validity.valid) return;
  const value = entry(Number($('employee').value), parse($('date').value));
  $('form').elements.shift.value = value.type;
  $('hours').value = value.hours || 12;
  syncHours();
}
function edit(id, key) {
  const roster = objectPeople();
  $('employee').innerHTML = roster.map(p => `<option value="${p.id}">${p.name} · ${siteName(p.site)}</option>`).join('');
  $('employee').value = String(id ?? roster[0].id);
  $('date').value = key || iso(selected);
  loadEditorValue();
  $('editor').showModal();
}
function tell(message) {
  clearTimeout(toastTimer);
  $('toast').textContent = message;
  $('toast').classList.add('visible');
  toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 3200);
}
document.querySelectorAll('[data-icon]').forEach(node => node.innerHTML = icon(node.dataset.icon));
$('choices').innerHTML = Object.entries(types).map(([key, type]) =>
  `<label class="choice ${key}"><input type="radio" name="shift" value="${key}" required><span>${icon(type.icon)}${type.label}</span></label>`
).join('');
$('legend').innerHTML = Object.entries(types).map(([key, type]) =>
  `<span class="legend-item ${key}">${icon(type.icon)}${working(key) ? type.short : type.label}</span>`
).join('');
$('mobile-site').innerHTML = [{ id: 'all', name: 'Все объекты' }, ...sites]
  .map(item => `<option value="${item.id}">${item.name}</option>`).join('');
$('mobile-site').onchange = () => { site = $('mobile-site').value; render(); };
$('sites').onclick = event => {
  const button = event.target.closest('[data-site]');
  if (button) { site = button.dataset.site; render(); $('sites').querySelector('[aria-pressed="true"]').focus({ preventScroll: true }); }
};
$('query').oninput = renderSheet;
$('prev-month').onclick = () => goMonth(-1);
$('next-month').onclick = () => goMonth(1);
$('prev-week').onclick = () => goWeek(-1);
$('next-week').onclick = () => goWeek(1);
$('today').onclick = () => { selected = today(); render(); };
$('add').onclick = () => edit();
document.querySelector('.sheet').onclick = event => {
  const button = event.target.closest('button');
  if (!button) return;
  if (button.hasAttribute('data-person')) edit(Number(button.dataset.person), button.dataset.date);
  if (button.dataset.day) { selected = parse(button.dataset.day); renderSheet(); $('daystrip').querySelector('.active').focus({ preventScroll: true }); }
  if (button.hasAttribute('data-clear')) { $('query').value = ''; renderSheet(); $('query').focus(); }
};
$('close').onclick = $('cancel').onclick = () => $('editor').close();
$('employee').onchange = $('date').onchange = loadEditorValue;
$('choices').onchange = syncHours;
$('form').onsubmit = event => {
  event.preventDefault();
  const id = Number($('employee').value);
  const type = $('form').elements.shift.value;
  selected = parse($('date').value);
  const persisted = saveEntry(id, selected, { type, hours: working(type) ? $('hours').valueAsNumber : 0 });
  $('editor').close();
  render();
  const focusTarget = [...document.querySelectorAll(`[data-person="${id}"][data-date="${iso(selected)}"]`)].find(node => node.offsetWidth);
  (focusTarget || $('add')).focus({ preventScroll: true });
  tell(persisted ? 'Отметка сохранена' : 'Хранилище недоступно. Отметка сохранена до закрытия страницы.');
};
window.addEventListener('storage', () => { renderStats(); renderSheet(); });
render();
