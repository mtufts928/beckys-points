// On-phone storage plus JSON backup export/import. No server, no account.
import { cleanLog } from './menopause.js';
export const STORAGE_KEY = 'beckyPoints.v1';
export const SCHEMA_VERSION = 1;
export const APP_ID = 'becky-points';

export function defaultState() {
  return {
    settings: {
      dailyBudget: null, weeklyPoints: null, weekStartDay: 1,
      zeroPointFoods: [],
      // Empty by default on purpose: set from her doctor's numbers.
      limits: { sodiumMg: null, potassiumMg: null, phosphorusMg: null, proteinG: null },
      waterGoal: null, activityEarnsPoints: false,
    },
    days: {},      // 'YYYY-MM-DD' -> { entries: [], water: 0, steps, activeMinutes, stepsSource }
    weights: [],   // { date, lb }
    foods: {},     // id -> saved food (scanned, label-typed, quick-added)
    recentFoodIds: [], favoriteIds: [],
    recipes: [],   // her own recipes
    menopause: { log: {} }, // 'YYYY-MM-DD' -> { hotFlashes, nightSweats, sleep, mood, energy, joints, notes }
  };
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const numOrNull = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const strArr = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []);

export function normalizeState(raw) {
  const d = defaultState();
  if (!isObj(raw)) return d;
  const s = isObj(raw.settings) ? raw.settings : {};
  const lim = isObj(s.limits) ? s.limits : {};
  d.settings = {
    dailyBudget: numOrNull(s.dailyBudget), weeklyPoints: numOrNull(s.weeklyPoints),
    weekStartDay: Number.isInteger(s.weekStartDay) && s.weekStartDay >= 0 && s.weekStartDay <= 6 ? s.weekStartDay : 1,
    zeroPointFoods: strArr(s.zeroPointFoods),
    limits: { sodiumMg: numOrNull(lim.sodiumMg), potassiumMg: numOrNull(lim.potassiumMg), phosphorusMg: numOrNull(lim.phosphorusMg), proteinG: numOrNull(lim.proteinG) },
    waterGoal: numOrNull(s.waterGoal), activityEarnsPoints: s.activityEarnsPoints === true,
  };
  if (isObj(raw.days)) {
    for (const [k, v] of Object.entries(raw.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !isObj(v)) continue;
      d.days[k] = {
        entries: Array.isArray(v.entries) ? v.entries.filter(isObj) : [],
        water: Math.max(0, numOrNull(v.water) ?? 0),
        steps: numOrNull(v.steps), activeMinutes: numOrNull(v.activeMinutes),
        stepsSource: typeof v.stepsSource === 'string' ? v.stepsSource : null,
      };
    }
  }
  d.weights = (Array.isArray(raw.weights) ? raw.weights : [])
    .filter((w) => isObj(w) && /^\d{4}-\d{2}-\d{2}$/.test(w.date) && numOrNull(w.lb) != null)
    .map((w) => ({ date: w.date, lb: Number(w.lb) }))
    .sort((a, b) => a.date.localeCompare(b.date));
  if (isObj(raw.foods)) for (const [k, v] of Object.entries(raw.foods)) if (isObj(v)) d.foods[k] = v;
  d.recentFoodIds = strArr(raw.recentFoodIds).filter((id) => d.foods[id]);
  d.favoriteIds = strArr(raw.favoriteIds).filter((id) => d.foods[id]);
  d.recipes = Array.isArray(raw.recipes) ? raw.recipes.filter(isObj) : [];
  d.menopause = { log: cleanLog(isObj(raw.menopause) ? raw.menopause.log : null) };
  return d;
}

/** backend: anything with getItem/setItem (window.localStorage, or a Map-backed fake in tests). */
export function createStore(backend) {
  return {
    load() {
      try {
        const t = backend.getItem(STORAGE_KEY);
        return t ? normalizeState(JSON.parse(t)) : defaultState();
      } catch {
        return defaultState();
      }
    },
    save(state) { backend.setItem(STORAGE_KEY, JSON.stringify(state)); },
  };
}

export function exportBackup(state, now = new Date()) {
  return JSON.stringify({ app: APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: now.toISOString(), data: state }, null, 2);
}

export function parseBackup(text) {
  let o;
  try { o = JSON.parse(text); } catch { throw new Error("That file isn't a Becky's Points backup (it can't be read)."); }
  if (!isObj(o) || o.app !== APP_ID || !isObj(o.data)) throw new Error("That file isn't a Becky's Points backup.");
  if (Number(o.schemaVersion) > SCHEMA_VERSION) throw new Error('That backup is from a newer version of the app. Update the app first.');
  return normalizeState(o.data);
}
