/*
 * Menopause symptom log: pure functions (no DOM), so they can be tested.
 * Everything stays on the phone. Nothing here gives medical advice.
 */
import { addDays } from './dates.js';

export const SCALES = {
  sleep: { label: 'Sleep last night', words: [null, 'Very poor', 'Poor', 'Okay', 'Good', 'Great'], min: 1, max: 5, goodIsHigh: true },
  mood: { label: 'Mood today', words: [null, 'Very low', 'Low', 'Okay', 'Good', 'Great'], min: 1, max: 5, goodIsHigh: true },
  energy: { label: 'Energy today', words: [null, 'Very low', 'Low', 'Okay', 'Good', 'Great'], min: 1, max: 5, goodIsHigh: true },
  joints: { label: 'Joint aches', words: ['None', 'Mild', 'Moderate', 'Strong'], min: 0, max: 3, goodIsHigh: false },
};
export const SCALE_KEYS = Object.keys(SCALES);
export const COUNT_MAX = 99;
export const NOTES_MAX = 500;

export const wordFor = (key, v) => (v == null ? null : SCALES[key].words[Math.round(v)] ?? null);

const toInt = (v, min, max) => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return Math.min(max, Math.max(min, Math.round(n)));
};

/** Returns a clean entry, or null when nothing was filled in. */
export function cleanEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const e = {
    hotFlashes: toInt(raw.hotFlashes, 0, COUNT_MAX),
    nightSweats: toInt(raw.nightSweats, 0, COUNT_MAX),
    notes: typeof raw.notes === 'string' ? raw.notes.trim().slice(0, NOTES_MAX) : '',
  };
  for (const k of SCALE_KEYS) e[k] = toInt(raw[k], SCALES[k].min, SCALES[k].max);
  const empty = e.hotFlashes == null && e.nightSweats == null && !e.notes && SCALE_KEYS.every((k) => e[k] == null);
  return empty ? null : e;
}

export function cleanLog(rawLog) {
  const out = {};
  if (!rawLog || typeof rawLog !== 'object' || Array.isArray(rawLog)) return out;
  for (const [date, v] of Object.entries(rawLog)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const e = cleanEntry(v);
    if (e) out[date] = e;
  }
  return out;
}

/** Saves (or, if empty, removes) one day. Returns the new entry or null. */
export function setEntry(log, date, raw) {
  const e = cleanEntry(raw);
  if (e) log[date] = e; else delete log[date];
  return e;
}

export const weekKeys = (endKey, n = 7) => Array.from({ length: n }, (_, i) => addDays(endKey, i - (n - 1)));

const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const avg = (xs) => (xs.length ? sum(xs) / xs.length : null);
const r1 = (v) => (v == null ? null : Math.round(v * 10) / 10);

function periodStats(log, endKey) {
  const dates = weekKeys(endKey);
  const days = dates.map((date) => ({ date, entry: log[date] || null }));
  const logged = days.filter((d) => d.entry);
  const counts = (k) => logged.map((d) => d.entry[k]).filter((v) => v != null);
  const hot = counts('hotFlashes'), night = counts('nightSweats');
  const stats = {
    days, loggedDays: logged.length,
    hotTotal: sum(hot), hotDays: hot.length, hotAvg: r1(avg(hot)),
    nightTotal: sum(night), nightDays: night.length, nightAvg: r1(avg(night)),
    avg: {},
  };
  for (const k of SCALE_KEYS) stats.avg[k] = r1(avg(counts(k)));
  stats.joints = { moderateDays: logged.filter((d) => (d.entry.joints ?? 0) >= 2).length, strongDays: logged.filter((d) => (d.entry.joints ?? 0) >= 3).length };
  let worst = null;
  for (const d of logged) {
    const load = (d.entry.hotFlashes ?? 0) + (d.entry.nightSweats ?? 0);
    if (load > 0 && (!worst || load > worst.load)) worst = { date: d.date, load, hot: d.entry.hotFlashes ?? 0, night: d.entry.nightSweats ?? 0 };
  }
  stats.worst = worst;
  return stats;
}

/** Seven days ending on endKey, plus the seven days before for comparison. */
export function trend(log, endKey) {
  const now = periodStats(log, endKey);
  const before = periodStats(log, addDays(endKey, -7));
  const comparable = (a, b) => a >= 3 && b >= 3;
  const delta = {};
  for (const [k, a, b] of [['hot', now.hotAvg, before.hotAvg], ['night', now.nightAvg, before.nightAvg]]) {
    delta[k] = comparable(now.loggedDays, before.loggedDays) && a != null && b != null ? r1(a - b) : null;
  }
  return { ...now, before, delta, comparable: comparable(now.loggedDays, before.loggedDays) };
}

const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');
const num1 = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));

/** Plain-English sentences for the weekly view. */
export function summaryLines(t, dayLabel = (k) => k) {
  const out = [];
  if (!t.loggedDays) return ['Nothing logged in these 7 days yet.'];
  out.push('You logged ' + t.loggedDays + ' of 7 days.');
  if (t.hotDays) out.push('Hot flashes: ' + t.hotTotal + ' in total, about ' + num1(t.hotAvg) + ' on a day you logged.');
  if (t.nightDays) out.push('Night sweats: ' + t.nightTotal + ' in total, about ' + num1(t.nightAvg) + ' on a day you logged.');
  for (const k of ['sleep', 'mood', 'energy']) {
    if (t.avg[k] != null) out.push(SCALES[k].label.replace(' last night', '').replace(' today', '') + ' averaged ' + num1(t.avg[k]) + ' out of 5 (' + wordFor(k, t.avg[k]).toLowerCase() + ').');
  }
  if (t.joints.moderateDays) out.push('Joint aches were moderate or stronger on ' + plural(t.joints.moderateDays, 'day') + '.');
  else if (t.avg.joints != null) out.push('Joint aches stayed mild or none on the days you logged.');
  if (t.worst) out.push('Most hot flashes and night sweats: ' + dayLabel(t.worst.date) + ' (' + t.worst.hot + ' hot flashes, ' + t.worst.night + ' night sweats).');
  if (!t.comparable) {
    out.push('Log at least 3 days in each of two weeks in a row to see a comparison.');
  } else {
    for (const [k, name] of [['hot', 'hot flashes'], ['night', 'night sweats']]) {
      const d = t.delta[k];
      if (d == null) continue;
      out.push(d === 0 ? 'Daily ' + name + ' were about the same as the 7 days before.'
        : 'Daily ' + name + ' were ' + (d < 0 ? 'down ' : 'up ') + num1(Math.abs(d)) + ' per day compared with the 7 days before.');
    }
  }
  return out;
}
