export const sites = [
  { id: 'north', name: 'Склад «Север»', short: 'Север' },
  { id: 'vector', name: 'Завод «Вектор»', short: 'Вектор' },
  { id: 'port', name: 'Терминал «Порт»', short: 'Порт' }
];

const staff = [
  ['Анна Белова', 'Комплектовщик', 'north'], ['Денис Волков', 'Оператор линии', 'vector'],
  ['Елена Громова', 'Кладовщик', 'port'], ['Илья Давыдов', 'Водитель погрузчика', 'north'],
  ['Мария Ершова', 'Упаковщик', 'vector'], ['Никита Зотов', 'Грузчик', 'port'],
  ['Ольга Ильина', 'Кладовщик', 'north'], ['Павел Козлов', 'Сборщик', 'vector'],
  ['Софья Левина', 'Диспетчер', 'port'], ['Тимур Орлов', 'Грузчик', 'north'],
  ['Юлия Соколова', 'Контролёр', 'vector'], ['Ярослав Фомин', 'Водитель погрузчика', 'port']
];

export const people = staff.map(([name, role, site], id) => ({ id, name, role, site }));
export const types = {
  day: { label: 'Дневная смена', short: 'День', icon: 'sun' },
  night: { label: 'Ночная смена', short: 'Ночь', icon: 'moon' },
  sick: { label: 'Больничный', short: 'Б', icon: 'medical' },
  leave: { label: 'Отгул', short: 'О', icon: 'coffee' },
  absent: { label: 'Прогул', short: 'П', icon: 'alert' },
  off: { label: 'Выходной', short: 'В', icon: 'minus' }
};
export const working = type => type === 'day' || type === 'night';
export const pad = number => String(number).padStart(2, '0');
export const iso = date => [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
export const parse = key => new Date(key + 'T12:00:00');
export const at = (date, day) => new Date(date.getFullYear(), date.getMonth(), day, 12);
export const lastDay = date => new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
export function weekOf(date) {
  const first = date.getDate() - (date.getDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => at(date, first + i))
    .filter(day => day.getMonth() === date.getMonth());
}
export function baseEntry(id, date) {
  const serial = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
  const phase = (serial + id * 3) % 8;
  let type = ['day', 'day', 'off', 'off', 'night', 'night', 'off', 'off'][phase];
  if (working(type)) {
    const exception = (serial + id * 17) % 59;
    if (exception <= 1) type = 'sick';
    else if (exception === 16) type = 'leave';
    else if (exception === 37) type = 'absent';
  }
  return { type, hours: working(type) ? (id % 4 === 0 ? 8 : 12) : 0 };
}
const prefix = 'smena-timesheet.v1.';
const memory = new Map();
export function entry(id, date) {
  const key = prefix + id + '.' + iso(date);
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved && Object.hasOwn(types, saved.type) && Number.isFinite(saved.hours)) return saved;
  } catch { /* Storage can be disabled. */ }
  return memory.get(key) || baseEntry(id, date);
}
export function saveEntry(id, date, value) {
  const key = prefix + id + '.' + iso(date);
  try {
    localStorage.setItem(key, JSON.stringify(value));
    memory.delete(key);
    return true;
  } catch {
    memory.set(key, value);
    return false;
  }
}
