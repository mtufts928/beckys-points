// Local-date helpers. Dates are stored as 'YYYY-MM-DD' strings in the phone's own time zone.
const pad = (n) => String(n).padStart(2, '0');
export function todayKey(d = new Date()) {
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
export function keyToDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
}
export function addDays(key, n) {
  const d = keyToDate(key);
  d.setDate(d.getDate() + n);
  return todayKey(d);
}
/** First day of the points week containing key. weekStartDay: 0=Sunday … 6=Saturday. */
export function weekStartKey(key, weekStartDay = 1) {
  const d = keyToDate(key);
  const back = (d.getDay() - weekStartDay + 7) % 7;
  return addDays(key, -back);
}
export function formatLong(key) {
  return keyToDate(key).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}
export function formatShort(key) {
  return keyToDate(key).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
