/*
 * Points math for Becky's Points.
 *
 * IMPORTANT: this is an APPROXIMATION, not the official formula of any commercial
 * diet program. Commercial point formulas are proprietary. Publicly discussed
 * versions weigh calories, saturated fat and sugar up, and protein (and, in newer
 * versions, fiber) down. We use:
 *
 *   points = round( 0.0305 * calories
 *                 + 0.275  * saturated fat (g)
 *                 + 0.12   * sugar (g)
 *                 - 0.098  * protein (g)
 *                 - 0.1    * fiber (g) )      never below 0
 *
 * The first four coefficients are the widely published "SmartPoints"-era
 * approximation; the fiber term is our own small adjustment to mimic the newer
 * approach. Expect results within about 1 point of the commercial app for most
 * foods. Foods on Becky's own ZeroPoint list are always 0.
 *
 * Nutrition values are per serving. Keys:
 *   calories, satFatG, sugarG, proteinG, fiberG, sodiumMg, potassiumMg, phosphorusMg
 */
import { weekStartKey, addDays } from './dates.js';

export const POINTS_COEFFICIENTS = Object.freeze({
  calories: 0.0305, satFatG: 0.275, sugarG: 0.12, proteinG: -0.098, fiberG: -0.1,
});
export const NUTRIENT_KEYS = ['calories', 'satFatG', 'sugarG', 'proteinG', 'fiberG', 'sodiumMg', 'potassiumMg', 'phosphorusMg'];

export function num(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
const pos = (v) => Math.max(0, num(v) ?? 0);
export const round1 = (n) => (n == null ? null : Math.round(n * 10) / 10);

/** Points for one serving, or null when calories are unknown. */
export function calcPoints(n) {
  if (!n) return null;
  const cal = num(n.calories);
  if (cal === null) return null;
  const c = POINTS_COEFFICIENTS;
  const raw = Math.max(0, cal) * c.calories + pos(n.satFatG) * c.satFatG + pos(n.sugarG) * c.sugarG
    + pos(n.proteinG) * c.proteinG + pos(n.fiberG) * c.fiberG;
  return Math.max(0, Math.round(raw));
}

export function scaleNutrition(n, servings) {
  const out = {};
  for (const k of NUTRIENT_KEYS) {
    const v = num(n?.[k]);
    out[k] = v == null ? null : round1(v * servings);
  }
  return out;
}

const normWord = (w) => (w.length > 3 && w.endsWith('es') && !w.endsWith('ses') ? w.slice(0, -2)
  : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
export function normalizeFoodName(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean).map(normWord).join(' ');
}
/** Exact (plural-tolerant) match against Becky's ZeroPoint list. Partial matches ("banana bread") do NOT count. */
export function isZeroPoint(name, list) {
  const n = normalizeFoodName(name);
  if (!n) return false;
  return (list || []).some((item) => normalizeFoodName(item) === n);
}
/** Parse a pasted ZeroPoint list: lines, commas, semicolons, bullets, numbering all OK. */
export function parseZeroList(text) {
  const seen = new Set();
  const out = [];
  for (let part of String(text || '').split(/[\n,;]+/)) {
    part = part.replace(/^\s*(?:[-*•·▪]+|\d+[.)])\s*/, '').trim();
    if (!part) continue;
    const key = normalizeFoodName(part);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(part);
  }
  return out;
}

/**
 * Optional activity points (APPROXIMATION, off by default): 1 point per 2,500 steps
 * or per 15 active minutes, whichever is larger. Not counted twice.
 */
export function activityPoints(day) {
  const steps = Math.max(0, num(day?.steps) ?? 0);
  const mins = Math.max(0, num(day?.activeMinutes) ?? 0);
  return Math.max(Math.floor(steps / 2500), Math.floor(mins / 15));
}

export function dayTotals(entries) {
  const t = { points: 0, unknown: {} };
  for (const k of NUTRIENT_KEYS) { t[k] = 0; t.unknown[k] = 0; }
  for (const e of entries || []) {
    t.points += num(e.points) ?? 0;
    for (const k of NUTRIENT_KEYS) {
      const v = num(e.nutrition?.[k]);
      if (v == null) t.unknown[k] += 1; else t[k] += v;
    }
  }
  for (const k of NUTRIENT_KEYS) t[k] = round1(t[k]);
  t.points = round1(t.points);
  return t;
}

/** Weekly extra points: anything over the daily budget comes out of the weekly allowance. */
export function weekSummary(state, dateKey) {
  const s = state.settings;
  const start = weekStartKey(dateKey, s.weekStartDay ?? 1);
  let overflow = 0, earned = 0;
  for (let k = start; k <= dateKey; k = addDays(k, 1)) {
    const d = state.days[k];
    const t = dayTotals(d?.entries);
    if (s.dailyBudget != null) overflow += Math.max(0, t.points - s.dailyBudget);
    if (s.activityEarnsPoints && d) earned += activityPoints(d);
  }
  const allowance = s.weeklyPoints == null ? null : s.weeklyPoints + earned;
  return { start, overflow: round1(overflow), earned, allowance, left: allowance == null ? null : round1(allowance - overflow) };
}

/*
 * Gentle notes for scanned foods. Thresholds are the general U.S. FDA
 * "high" label guide (20% of the Daily Value per serving), NOT medical targets:
 * sodium 460 mg (DV 2,300), potassium 940 mg (DV 4,700), phosphorus 250 mg (DV 1,250).
 */
export const HIGH_PER_SERVING = Object.freeze({ sodiumMg: 460, potassiumMg: 940, phosphorusMg: 250 });
export function kidneyNotes(n, limits = {}) {
  const notes = [];
  const label = { sodiumMg: 'sodium', potassiumMg: 'potassium', phosphorusMg: 'phosphorus' };
  for (const k of Object.keys(HIGH_PER_SERVING)) {
    const v = num(n?.[k]);
    if (v == null) continue;
    const lim = num(limits[k]);
    const pct = lim ? Math.round((v / lim) * 100) : null;
    if (v >= HIGH_PER_SERVING[k]) {
      notes.push({ key: k, text: 'Higher in ' + label[k] + ': ' + Math.round(v) + ' mg per serving' + (pct != null ? ' (' + pct + '% of your daily limit).' : '.') });
    } else if (pct != null && pct >= 25) {
      notes.push({ key: k, text: 'This serving is ' + pct + '% of your daily ' + label[k] + ' limit.' });
    }
  }
  return notes;
}

/** Build a food from an Open Food Facts product. Prefers per-serving values, else per 100 g. */
export function foodFromOFF(product, barcode) {
  const nm = product?.nutriments || {};
  const hasServing = nm['energy-kcal_serving'] != null || nm['energy_serving'] != null;
  const sfx = hasServing ? '_serving' : '_100g';
  const g = (k) => num(nm[k + sfx]);
  let kcal = g('energy-kcal');
  if (kcal == null && g('energy') != null) kcal = g('energy') / 4.184; // energy is kJ
  let sodiumG = g('sodium');
  if (sodiumG == null && g('salt') != null) sodiumG = g('salt') / 2.5;
  const mg = (v) => (v == null ? null : round1(v * 1000));
  const name = [product?.product_name_en || product?.product_name, product?.brands?.split(',')[0]].filter(Boolean).join(' – ') || 'Scanned food';
  return {
    name,
    barcode: barcode || null,
    servingDesc: hasServing ? (product?.serving_size || '1 serving') : '100 g',
    source: 'openfoodfacts',
    nutrition: {
      calories: kcal == null ? null : Math.round(kcal),
      satFatG: round1(g('saturated-fat')), sugarG: round1(g('sugars')), proteinG: round1(g('proteins')),
      fiberG: round1(g('fiber')), sodiumMg: mg(sodiumG), potassiumMg: mg(g('potassium')), phosphorusMg: mg(g('phosphorus')),
    },
  };
}

export function weightSummary(weights) {
  const ws = [...(weights || [])].filter((w) => num(w.lb) != null).sort((a, b) => a.date.localeCompare(b.date));
  if (!ws.length) return null;
  const first = ws[0], latest = ws[ws.length - 1];
  const lowest = ws.reduce((m, w) => (w.lb < m.lb ? w : m), ws[0]);
  return { count: ws.length, first, latest, lowest, change: round1(latest.lb - first.lb) };
}
