import { calcPoints, scaleNutrition, isZeroPoint, parseZeroList, activityPoints, dayTotals, weekSummary,
  kidneyNotes, foodFromOFF, weightSummary, num, round1 } from './points.js';
import { createStore, exportBackup, parseBackup } from './storage.js';
import { todayKey, addDays, formatLong, formatShort } from './dates.js';
import { STARTER_RECIPES, MEAL_IDEAS } from './recipes.js';
import { SCALES, SCALE_KEYS, NOTES_MAX, setEntry, trend, summaryLines } from './menopause.js';
import { SOURCES, TIPS, KIDNEY_NOTE, CHECKED_ON } from './menopause-content.js';
import * as fitbit from './fitbit.js';

const store = createStore(window.localStorage);
let state = store.load();
const ui = { date: todayKey(), meal: guessMeal(), scan: { status: 'idle' }, logFilter: '', recipeMeal: 'all', recipeQuery: '', menoMetric: 'sleep', flash: '' };

const app = document.getElementById('app');
const live = document.getElementById('live');
const MEALS = [['breakfast', 'Breakfast'], ['lunch', 'Lunch'], ['dinner', 'Dinner'], ['snacks', 'Snacks']];
const MEAL_LABEL = Object.fromEntries(MEALS);
const KIDNEY = [['sodiumMg', 'Sodium', 'mg'], ['potassiumMg', 'Potassium', 'mg'], ['phosphorusMg', 'Phosphorus', 'mg'], ['proteinG', 'Protein', 'g']];
const LABEL_FIELDS = [['calories', 'Calories', ''], ['satFatG', 'Saturated fat', 'g'], ['sugarG', 'Sugars', 'g'], ['proteinG', 'Protein', 'g'],
  ['fiberG', 'Fiber', 'g'], ['sodiumMg', 'Sodium', 'mg'], ['potassiumMg', 'Potassium', 'mg'], ['phosphorusMg', 'Phosphorus', 'mg']];

const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => (n == null ? '—' : (Math.round(n * 10) / 10).toLocaleString('en-US'));
const plural = (n, one, many) => fmt(n) + ' ' + (n === 1 ? one : (many || one + 's'));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

function guessMeal(d = new Date()) {
  const hr = d.getHours();
  return hr < 11 ? 'breakfast' : hr < 14 ? 'lunch' : hr < 17 ? 'snacks' : hr < 21 ? 'dinner' : 'snacks';
}
function save() {
  try { store.save(state); } catch { say('Could not save. The phone may be out of storage.'); }
}
let liveTimer;
function say(msg) {
  live.textContent = '';
  clearTimeout(liveTimer);
  setTimeout(() => { live.textContent = msg; live.hidden = false; }, 60);
  liveTimer = setTimeout(() => { live.hidden = true; live.textContent = ''; }, 7000);
}
function dayData(k = ui.date) {
  return state.days[k] || (state.days[k] = { entries: [], water: 0, steps: null, activeMinutes: null, stepsSource: null });
}

// ---------- shared pieces ----------
function dayNav() {
  const isToday = ui.date === todayKey();
  return `<div class="daynav">
    <p class="dayname" aria-live="polite">${isToday ? '<strong>Today</strong>, ' : ''}${h(formatLong(ui.date))}</p>
    <button type="button" class="btn secondary" id="prevDay" data-act="day" data-delta="-1"><span aria-hidden="true">‹ </span>Previous day</button>
    <button type="button" class="btn secondary" id="nextDay" data-act="day" data-delta="1" ${isToday ? 'disabled' : ''}>Next day<span aria-hidden="true"> ›</span></button>
  </div>`;
}
function mealPicker(idp) {
  return `<fieldset class="meals"><legend>Which meal?</legend><div class="radios">${MEALS.map(([k, l]) =>
    `<label class="radio"><input type="radio" name="meal-${idp}" value="${k}" data-meal-radio ${ui.meal === k ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></fieldset>`;
}
function numField(id, name, label, unit, value = '', hint = '') {
  return `<div class="field"><label for="${id}">${h(label)}${unit ? ' <span class="unit">(' + unit + ')</span>' : ''}</label>
    ${hint ? '<p class="hint" id="' + id + '-hint">' + hint + '</p>' : ''}
    <input id="${id}" name="${name}" type="text" inputmode="decimal" autocomplete="off" value="${h(value ?? '')}" ${hint ? 'aria-describedby="' + id + '-hint"' : ''}></div>`;
}
function labelFields(idp, n = {}) {
  return LABEL_FIELDS.map(([k, l, u]) => numField(idp + '-' + k, k, l, u, n[k])).join('');
}
function readNutrition(fd) {
  const n = {};
  for (const [k] of LABEL_FIELDS) n[k] = num(fd.get(k));
  return n;
}
function pointsText(p) { return p == null ? 'points unknown' : plural(p, 'point'); }
function foodPoints(food) {
  if (isZeroPoint(food.name, state.settings.zeroPointFoods) || food.zeroPoint) return 0;
  return food.pointsOverride != null ? food.pointsOverride : calcPoints(food.nutrition);
}

// ---------- data actions ----------
function saveFood(food) {
  const existing = Object.values(state.foods).find((f) => (food.barcode && f.barcode === food.barcode) || (!food.barcode && !f.barcode && f.name.toLowerCase() === food.name.toLowerCase()));
  const id = existing ? existing.id : uid();
  state.foods[id] = { ...existing, ...food, id };
  return state.foods[id];
}
function addEntry(food, servings, meal) {
  servings = num(servings) || 1;
  const zero = Boolean(food.zeroPoint) || isZeroPoint(food.name, state.settings.zeroPointFoods);
  const per = zero ? 0 : foodPoints(food);
  const e = { id: uid(), foodId: food.id || null, name: food.name, meal, servings, zeroPoint: zero,
    points: per == null ? 0 : round1(per * servings), nutrition: scaleNutrition(food.nutrition || {}, servings), time: new Date().toISOString() };
  dayData().entries.push(e);
  if (food.id) state.recentFoodIds = [food.id, ...state.recentFoodIds.filter((x) => x !== food.id)].slice(0, 25);
  save();
  say('Added ' + food.name + ' to ' + MEAL_LABEL[meal] + ': ' + (zero ? 'ZeroPoint food, 0 points.' : pointsText(e.points) + '.'));
  return e;
}

// ---------- views ----------
function viewToday() {
  const s = state.settings, d = dayData(), t = dayTotals(d.entries), w = weekSummary(state, ui.date);
  let pts;
  if (s.dailyBudget == null) {
    pts = `<section class="card setup" aria-labelledby="ptsH"><h2 id="ptsH">Set up your points</h2>
      <p>Enter your daily points and weekly extra points, and paste your ZeroPoint foods. It takes about two minutes.</p>
      <a class="btn" href="#settings">Go to setup</a><p>Points used today: <strong>${fmt(t.points)}</strong></p></section>`;
  } else {
    const left = s.dailyBudget - t.points;
    pts = `<section class="card" aria-labelledby="ptsH"><h2 id="ptsH">Points</h2>
      <p class="big"><span class="num">${fmt(Math.max(0, left))}</span> <span class="unit">daily points left</span></p>
      <p>Used ${fmt(t.points)} of ${fmt(s.dailyBudget)} today.${left < 0 ? ' <strong>' + fmt(-left) + ' came from weekly points.</strong>' : ''}</p>
      ${w.allowance != null ? `<p>Weekly extra points left: <strong>${fmt(Math.max(0, w.left))}</strong> of ${fmt(w.allowance)}${w.earned ? ' (includes ' + w.earned + ' earned from activity)' : ''}.${w.left < 0 ? ' <strong>Weekly points are used up.</strong>' : ''}</p>` : '<p><a href="#settings">Add your weekly extra points</a></p>'}
    </section>`;
  }
  const meals = MEALS.map(([k, label]) => {
    const es = d.entries.filter((e) => e.meal === k);
    const p = round1(es.reduce((a, e) => a + (e.points || 0), 0));
    return `<section class="card" aria-labelledby="m-${k}"><h2 id="m-${k}" tabindex="-1">${label} <span class="sub">${pointsText(p)}</span></h2>
      ${es.length ? `<ul class="entries">${es.map((e) => `<li><div><span class="ename">${h(e.name)}</span><br><span class="epts">${e.zeroPoint ? '0 points (ZeroPoint)' : pointsText(e.points)}${e.servings !== 1 ? ', ' + fmt(e.servings) + ' servings' : ''}</span></div>
        <button type="button" class="btn small secondary" data-act="removeEntry" data-id="${e.id}" data-meal="${k}" aria-label="Remove ${h(e.name)} from ${label}">Remove</button></li>`).join('')}</ul>` : '<p class="muted">Nothing logged yet.</p>'}
      <a class="btn secondary" href="#log" data-act="setMeal" data-meal="${k}">Add to ${label}</a></section>`;
  }).join('');
  return `<h1 tabindex="-1">Today</h1>${dayNav()}${pts}
    <div class="row2"><a class="btn huge" href="#log">Add food</a><a class="btn huge" href="#scan">Scan barcode</a></div>
    ${meals}
    <section class="card" aria-labelledby="wH"><h2 id="wH">Water</h2>
      <p class="big"><span class="num">${d.water}</span> <span class="unit">${d.water === 1 ? 'glass' : 'glasses'}${s.waterGoal ? ' of ' + s.waterGoal : ''}</span></p>
      <button type="button" class="btn huge" id="waterPlusToday" data-act="water" data-delta="1">+1 glass of water</button></section>
    <section class="card" aria-labelledby="aH"><h2 id="aH">Activity</h2>
      <p>${d.steps != null ? '<strong>' + fmt(d.steps) + '</strong> steps' : 'No steps entered yet'}${d.activeMinutes != null ? ', ' + fmt(d.activeMinutes) + ' active minutes' : ''}${d.stepsSource === 'fitbit' ? ' (from Fitbit)' : ''}</p>
      <a class="btn secondary" href="#activity">Enter activity</a></section>
    ${kidneyCard(t)}`;
}

function kidneyCard(t) {
  const L = state.settings.limits;
  const rows = KIDNEY.map(([k, label, unit]) => {
    const v = t[k], lim = L[k], unk = t.unknown[k];
    let status;
    if (lim == null) status = 'No limit set';
    else if (v > lim) status = '⚠ Over your limit by ' + fmt(round1(v - lim)) + ' ' + unit;
    else status = fmt(round1(lim - v)) + ' ' + unit + ' left of your ' + fmt(lim) + ' ' + unit + ' limit';
    return `<li><strong>${label}:</strong> ${fmt(v)} ${unit} today. ${status}.${unk ? '<br><span class="muted">' + unk + ' ' + (unk === 1 ? 'food' : 'foods') + ' had no ' + label.toLowerCase() + ' information.</span>' : ''}</li>`;
  }).join('');
  const anyUnset = KIDNEY.some(([k]) => L[k] == null);
  return `<section class="card" aria-labelledby="kH"><h2 id="kH">Kidney numbers</h2><ul class="plain">${rows}</ul>
    ${anyUnset ? '<p class="muted">Limits stay empty until you enter them in <a href="#settings">Settings</a>. Set them from your doctor\'s numbers.</p>' : ''}</section>`;
}

function allFoodsFor(filter) {
  const f = filter.trim().toLowerCase();
  const ids = [...new Set([...state.favoriteIds, ...state.recentFoodIds, ...(f ? Object.keys(state.foods) : [])])];
  return ids.map((id) => state.foods[id]).filter(Boolean).filter((x) => !f || x.name.toLowerCase().includes(f)).slice(0, 30);
}
function foodRows(filter) {
  const foods = allFoodsFor(filter);
  if (!foods.length) return '<li class="muted">' + (filter ? 'No saved foods match.' : 'Foods you add or scan show up here.') + '</li>';
  return foods.map((f) => {
    const fav = state.favoriteIds.includes(f.id);
    return `<li><div><span class="ename">${fav ? '★ ' : ''}${h(f.name)}</span><br><span class="epts">${pointsText(foodPoints(f))} per ${h(f.servingDesc || 'serving')}</span></div>
      <div class="btns"><button type="button" class="btn small" id="add-${f.id}" data-act="addFood" data-id="${f.id}">Add<span class="sr-only"> ${h(f.name)}</span> to ${MEAL_LABEL[ui.meal]}</button>
      <button type="button" class="btn small secondary" id="fav-${f.id}" data-act="fav" data-id="${f.id}" aria-pressed="${fav}"><span aria-hidden="true">${fav ? '★' : '☆'} </span>Favorite<span class="sr-only">: ${h(f.name)}</span></button></div></li>`;
  }).join('');
}
function viewLog() {
  return `<h1 tabindex="-1">Add food</h1>${dayNav()}${mealPicker('log')}
    <section class="card" aria-labelledby="fH"><h2 id="fH">Favorites and recent</h2>
      <label for="foodSearch">Search my foods</label><input id="foodSearch" type="search" autocomplete="off" value="${h(ui.logFilter)}">
      <ul class="foodlist" id="foodList">${foodRows(ui.logFilter)}</ul></section>
    <section class="card" aria-labelledby="qH"><h2 id="qH">Quick add</h2>
      <form data-form="quick" id="quickForm" novalidate>
        <div class="field"><label for="q-name">Food name</label><input id="q-name" name="name" type="text" autocomplete="off" required></div>
        <label class="check"><input type="checkbox" name="zero" id="q-zero"><span>This is one of my ZeroPoint foods</span></label>
        ${numField('q-points', 'points', 'Points per serving', '', '', 'If you know it. Or fill in the label numbers below.')}
        ${numField('q-serv', 'servings', 'Servings', '', '1')}
        <details><summary>Use the nutrition label instead</summary>${labelFields('q')}</details>
        <p id="q-preview" class="preview" aria-live="polite"></p>
        <label class="check"><input type="checkbox" name="fav" id="q-fav"><span>Save to favorites</span></label>
        <p id="q-err" class="error" role="alert"></p>
        <button class="btn huge" id="q-submit">Add to ${MEAL_LABEL[ui.meal]}</button>
      </form></section>
    <p><a class="btn secondary" href="#scan">Scan a barcode instead</a></p>`;
}

function viewScan() {
  const sc = ui.scan, camOn = sc.status === 'camera';
  return `<h1 tabindex="-1">Scan a barcode</h1>
    <p>Point the back camera at the barcode. Hold the phone steady, about 6 inches away.</p>
    <div class="camera" ${camOn ? '' : 'hidden'}><video id="cam" playsinline muted aria-label="Camera view for scanning"></video><div class="aim" aria-hidden="true"></div></div>
    ${camOn ? '<button type="button" class="btn huge secondary" id="stopCam" data-act="stopCam">Stop camera</button>'
      : '<button type="button" class="btn huge" id="startCam" data-act="startCam">Start camera</button>'}
    <form data-form="barcode" class="card" novalidate><div class="field"><label for="bc">Or type the barcode numbers</label>
      <input id="bc" name="code" type="text" inputmode="numeric" autocomplete="off" value="${h(sc.code || '')}"></div>
      <button class="btn" id="bcGo">Look up</button></form>
    <div id="scanResult">${scanResult()}</div>`;
}
function scanResult() {
  const sc = ui.scan;
  if (sc.status === 'looking') return `<p class="card" role="status">Looking up ${h(sc.code)}…</p>`;
  if (sc.status === 'error') return `<section class="card" aria-labelledby="srH"><h2 id="srH" tabindex="-1">Camera problem</h2><p>${h(sc.message)}</p></section>`;
  if (sc.status === 'found') {
    const f = sc.food, p = foodPoints(f), notes = kidneyNotes(f.nutrition, state.settings.limits);
    return `<section class="card result" aria-labelledby="srH"><h2 id="srH" tabindex="-1">${h(f.name)}</h2>
      <p>Serving: ${h(f.servingDesc)}</p>
      <p class="big"><span class="num">${p == null ? '?' : p}</span> <span class="unit">${p === 0 && isZeroPoint(f.name, state.settings.zeroPointFoods) ? 'points (ZeroPoint)' : 'points per serving'}</span></p>
      ${notes.map((n) => '<p class="note" role="note"><span aria-hidden="true">ⓘ </span>' + h(n.text) + '</p>').join('')}
      ${nutritionList(f.nutrition)}
      ${f.source === 'openfoodfacts' ? '<p class="muted">Nutrition from Open Food Facts, a free shared database. Check the label if something looks off.</p>' : '<p class="muted">From the label you typed in.</p>'}
      ${mealPicker('scan')}
      ${numField('s-serv', 'servings', 'Servings', '', '1')}
      <button type="button" class="btn huge" id="addScanned" data-act="addScanned">Add to ${MEAL_LABEL[ui.meal]}</button>
      <button type="button" class="btn secondary" id="scanAgain" data-act="startCam">Scan another</button></section>`;
  }
  if (sc.status === 'notfound') {
    return `<section class="card" aria-labelledby="srH"><h2 id="srH" tabindex="-1">${sc.offline ? 'No internet right now' : 'Not found'}</h2>
      <p>${sc.offline ? 'The food database needs a connection.' : 'This barcode isn\'t in the free food database yet.'} Type the label once and it's saved for next time.</p>
      <form data-form="label" novalidate><input type="hidden" name="barcode" value="${h(sc.code)}">
        <div class="field"><label for="l-name">Food name</label><input id="l-name" name="name" type="text" autocomplete="off" value="${h(sc.prefillName || '')}"></div>
        <div class="field"><label for="l-serv">Serving size on the label</label><input id="l-serv" name="servingDesc" type="text" autocomplete="off" placeholder="for example 1 cup (240 g)"></div>
        ${labelFields('l')}
        <p id="l-err" class="error" role="alert"></p>
        <button class="btn huge" id="l-submit">Save and add to ${MEAL_LABEL[ui.meal]}</button></form></section>`;
  }
  return '';
}
function nutritionList(n) {
  const rows = LABEL_FIELDS.filter(([k]) => n?.[k] != null).map(([k, l, u]) => '<li>' + l + ': ' + fmt(n[k]) + (u ? ' ' + u : '') + '</li>');
  return rows.length ? '<details><summary>Nutrition per serving</summary><ul class="plain">' + rows.join('') + '</ul></details>' : '';
}

function weightChart(ws) {
  if (ws.length < 2) return '<p class="muted">The chart appears after two weigh-ins.</p>';
  const W = 400, H = 260, L = 58, Rr = 14, T = 16, B = 40;
  const ys = ws.map((w) => w.lb), min = Math.floor(Math.min(...ys) - 1), max = Math.ceil(Math.max(...ys) + 1);
  const t0 = +new Date(ws[0].date), t1 = +new Date(ws[ws.length - 1].date) || t0 + 1;
  const x = (d) => L + ((+new Date(d) - t0) / Math.max(1, t1 - t0)) * (W - L - Rr);
  const y = (v) => T + (1 - (v - min) / Math.max(1, max - min)) * (H - T - B);
  const pts = ws.map((w) => x(w.date).toFixed(1) + ',' + y(w.lb).toFixed(1)).join(' ');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="chartSum" focusable="false">
    <line x1="${L}" y1="${T}" x2="${L}" y2="${H - B}" class="axis"/><line x1="${L}" y1="${H - B}" x2="${W - Rr}" y2="${H - B}" class="axis"/>
    <text x="${L - 6}" y="${T + 6}" text-anchor="end">${max}</text><text x="${L - 6}" y="${H - B}" text-anchor="end">${min}</text>
    <text x="${L}" y="${H - 12}">${formatShort(ws[0].date)}</text><text x="${W - Rr}" y="${H - 12}" text-anchor="end">${formatShort(ws[ws.length - 1].date)}</text>
    <polyline points="${pts}" class="line"/>${ws.map((w) => `<rect x="${x(w.date) - 5}" y="${y(w.lb) - 5}" width="10" height="10" class="dot"/>`).join('')}</svg>`;
}
function viewWeight() {
  const ws = state.weights, sum = weightSummary(ws);
  let text = 'No weigh-ins yet.';
  if (sum) {
    text = 'Latest: ' + fmt(sum.latest.lb) + ' lb on ' + formatLong(sum.latest.date) + '. ';
    if (sum.count > 1) text += (sum.change < 0 ? 'Down ' + fmt(-sum.change) + ' lb' : sum.change > 0 ? 'Up ' + fmt(sum.change) + ' lb' : 'No change') + ' since your first weigh-in on ' + formatShort(sum.first.date) + '. Lowest: ' + fmt(sum.lowest.lb) + ' lb. ' + sum.count + ' weigh-ins.';
  }
  return `<h1 tabindex="-1">Weight</h1>
    <form data-form="weight" class="card" novalidate><h2>New weigh-in</h2>
      <div class="field"><label for="w-date">Date</label><input id="w-date" name="date" type="date" value="${todayKey()}" max="${todayKey()}"></div>
      ${numField('w-lb', 'lb', 'Weight', 'pounds')}
      <p id="w-err" class="error" role="alert"></p><button class="btn huge" id="w-submit">Save weigh-in</button></form>
    <section class="card" aria-labelledby="pH"><h2 id="pH">Progress</h2><p id="chartSum" class="summary">${h(text)}</p>${weightChart(ws)}
      ${ws.length ? `<details><summary>All weigh-ins (${ws.length})</summary><ul class="entries">${[...ws].reverse().map((w) => `<li><span>${h(formatShort(w.date))}: <strong>${fmt(w.lb)} lb</strong></span>
        <button type="button" class="btn small secondary" data-act="rmWeight" data-date="${w.date}" aria-label="Remove weigh-in from ${h(formatShort(w.date))}">Remove</button></li>`).join('')}</ul></details>` : ''}</section>`;
}

function recipeCard(r, own) {
  const p = foodPoints({ name: r.name, nutrition: r.nutrition, pointsOverride: r.pointsOverride });
  return `<article class="card" aria-labelledby="rc-${r.id}"><h2 id="rc-${r.id}">${h(r.name)}</h2>
    <p class="big small-big"><span class="num">${p == null ? '?' : p}</span> <span class="unit">points per serving</span></p>
    <p>Serves ${r.serves || 1}. One serving is ${h(r.servingDesc || '1 serving')}.${own ? ' Your recipe.' : ''}</p>
    <details><summary>Ingredients and steps</summary><h3>Ingredients</h3><ul>${(r.ingredients || []).map((i) => '<li>' + h(i) + '</li>').join('')}</ul>
      <h3>Steps</h3><ol>${(r.steps || []).map((i) => '<li>' + h(i) + '</li>').join('')}</ol>${r.tip ? '<p class="note">' + h(r.tip) + '</p>' : ''}${nutritionList(r.nutrition)}${own ? '' : '<p class="muted">Estimated from USDA FoodData Central ingredient values. Brands differ, so check labels.</p>'}</details>
    <button type="button" class="btn" id="logr-${r.id}" data-act="logRecipe" data-id="${r.id}">Log 1 serving<span class="sr-only"> of ${h(r.name)}</span> to ${MEAL_LABEL[ui.meal]}</button>
    ${own ? '<button type="button" class="btn secondary" data-act="rmRecipe" data-id="' + r.id + '" aria-label="Delete ' + h(r.name) + '">Delete</button>' : ''}</article>`;
}
function recipeMatches(r, q) {
  if (ui.recipeMeal !== 'all' && r.meal !== ui.recipeMeal) return false;
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = (r.name + ' ' + (r.ingredients || []).join(' ') + ' ' + (MEAL_LABEL[r.meal] || '')).toLowerCase();
  return words.every((w) => hay.includes(w));
}
function recipeResults() {
  const q = ui.recipeQuery;
  const own = state.recipes.filter((r) => recipeMatches(r, q)), starter = STARTER_RECIPES.filter((r) => recipeMatches(r, q));
  const total = state.recipes.length + STARTER_RECIPES.length, shown = own.length + starter.length;
  const status = shown ? `Showing ${shown} of ${total} recipes.` : `No recipes match "${q.trim()}". Try a shorter word, like chicken or apple.`;
  return { status, html: own.map((r) => recipeCard(r, true)).join('') + starter.map((r) => recipeCard(r, false)).join('') };
}
function viewRecipes() {
  const filt = (r) => ui.recipeMeal === 'all' || r.meal === ui.recipeMeal;
  const res = recipeResults();
  const tabs = [['all', 'All'], ...MEALS].map(([k, l]) => `<button type="button" class="btn small ${ui.recipeMeal === k ? '' : 'secondary'}" id="rf-${k}" data-act="recipeMeal" data-meal="${k}" aria-pressed="${ui.recipeMeal === k}">${l}</button>`).join('');
  const ideas = MEAL_IDEAS.filter(filt);
  return `<h1 tabindex="-1">Recipes and meal ideas</h1>
    <p class="muted">Lower-sodium, lighter, kidney-gentler picks. Nutrition is estimated; check with your doctor or dietitian.</p>
    <div class="field"><label for="recipeSearch">Search recipes</label><p class="hint" id="recipeSearch-hint">Type a food, like chicken, apple or soup.</p>
      <input id="recipeSearch" type="search" autocomplete="off" autocapitalize="none" spellcheck="false" enterkeyhint="search" value="${h(ui.recipeQuery)}" aria-describedby="recipeSearch-hint recipeCount"></div>
    <div class="tabs" role="group" aria-label="Show recipes for">${tabs}</div>
    <p class="preview" id="recipeCount" role="status">${h(res.status)}</p>
    ${ideas.length && !ui.recipeQuery.trim() ? '<section class="card" aria-labelledby="miH"><h2 id="miH">Meal ideas</h2><ul>' + ideas.map((i) => '<li><strong>' + MEAL_LABEL[i.meal] + ':</strong> ' + h(i.text) + '</li>').join('') + '</ul></section>' : ''}
    <div id="recipeResults">${res.html}</div>
    <section class="card" aria-labelledby="arH"><h2 id="arH">Add your own recipe</h2><form data-form="recipe" novalidate>
      <div class="field"><label for="r-name">Recipe name</label><input id="r-name" name="name" type="text" autocomplete="off"></div>
      <div class="field"><label for="r-meal">Meal</label><select id="r-meal" name="meal">${MEALS.map(([k, l]) => '<option value="' + k + '">' + l + '</option>').join('')}</select></div>
      ${numField('r-serves', 'serves', 'Number of servings', '', '1')}
      <div class="field"><label for="r-sd">One serving is</label><input id="r-sd" name="servingDesc" type="text" autocomplete="off" placeholder="for example 1 cup"></div>
      <div class="field"><label for="r-ing">Ingredients (one per line)</label><textarea id="r-ing" name="ingredients" rows="4"></textarea></div>
      <div class="field"><label for="r-steps">Steps (one per line)</label><textarea id="r-steps" name="steps" rows="4"></textarea></div>
      ${numField('r-points', 'points', 'Points per serving', '', '', 'If you know it. Or fill in nutrition per serving below.')}
      <details><summary>Nutrition per serving</summary>${labelFields('r')}</details>
      <p id="r-err" class="error" role="alert"></p><button class="btn huge" id="r-submit">Save recipe</button></form></section>`;
}

function viewWater() {
  const d = dayData(), g = state.settings.waterGoal;
  const week = Array.from({ length: 7 }, (_, i) => addDays(ui.date, -6 + i)).map((k) => '<li>' + formatShort(k) + ': ' + plural(state.days[k]?.water || 0, 'glass', 'glasses') + '</li>').join('');
  return `<h1 tabindex="-1">Water</h1>${dayNav()}
    <section class="card center" aria-labelledby="wcH"><h2 id="wcH" class="sr-only">Glasses today</h2>
      <p class="huge-num" aria-live="polite"><span class="num">${d.water}</span> <span class="unit">${d.water === 1 ? 'glass' : 'glasses'}${g ? ' of ' + g : ''}</span></p>
      <button type="button" class="btn giant" id="waterPlus" data-act="water" data-delta="1">+1 glass</button>
      <button type="button" class="btn secondary" id="waterMinus" data-act="water" data-delta="-1" ${d.water ? '' : 'disabled'}>Undo one glass</button></section>
    <p class="muted">${g ? 'Goal: ' + g + ' glasses a day.' : 'No daily goal set. If your doctor gave you a fluid limit, enter it in Settings.'}</p>
    <section class="card" aria-labelledby="w7H"><h2 id="w7H">Last 7 days</h2><ul class="plain">${week}</ul></section>`;
}

function viewActivity() {
  const d = dayData(), s = state.settings;
  const fb = fitbit.isConfigured() && fitbit.isConnected()
    ? '<button type="button" class="btn huge" id="fbSync" data-act="fbSync">Get steps from Fitbit</button>'
    : '<p class="muted">Steps are entered by hand. You can connect a Fitbit later in <a href="#settings">Settings</a>.</p>';
  return `<h1 tabindex="-1">Activity</h1>${dayNav()}
    <section class="card" aria-labelledby="acH"><h2 id="acH">${d.steps != null ? fmt(d.steps) + ' steps' : 'No steps yet'}</h2>
      ${d.activeMinutes != null ? '<p>' + fmt(d.activeMinutes) + ' active minutes</p>' : ''}
      ${d.stepsSource ? '<p class="muted">Source: ' + (d.stepsSource === 'fitbit' ? 'Fitbit' : 'entered by hand') + '</p>' : ''}
      ${s.activityEarnsPoints ? '<p>Earned today: <strong>' + plural(activityPoints(d), 'point') + '</strong> (added to your weekly points)</p>' : ''}</section>
    ${fb}
    <form data-form="activity" class="card" novalidate><h2>Enter by hand</h2>
      ${numField('a-steps', 'steps', 'Steps', '', d.steps ?? '')}${numField('a-min', 'activeMinutes', 'Active minutes', '', d.activeMinutes ?? '')}
      <button class="btn huge" id="a-submit">Save activity</button></form>`;
}

function viewSettings() {
  const s = state.settings, L = s.limits;
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const fb = !fitbit.isConfigured()
    ? '<p>Not set up yet. Connecting a Fitbit needs a free Fitbit developer registration first. Steps can always be entered by hand.</p>'
    : fitbit.isConnected()
      ? '<p><strong>Connected.</strong> Steps and active minutes can be pulled on the Activity screen.</p><button type="button" class="btn secondary" id="fbOff" data-act="fbDisconnect">Disconnect Fitbit</button>'
      : '<p>Optional. Pulls your daily steps and active minutes. You sign in on Fitbit\'s own page.</p><button type="button" class="btn" id="fbOn" data-act="fbConnect">Connect Fitbit</button>';
  return `<h1 tabindex="-1">Settings</h1>
    <form data-form="settings" novalidate>
    <section class="card" aria-labelledby="sbH"><h2 id="sbH">Your points</h2>
      ${numField('s-daily', 'dailyBudget', 'Daily points', '', s.dailyBudget, 'Copy the number from your old account.')}
      ${numField('s-weekly', 'weeklyPoints', 'Weekly extra points', '', s.weeklyPoints)}
      <div class="field"><label for="s-wsd">My week starts on</label><select id="s-wsd" name="weekStartDay">${days.map((d, i) => '<option value="' + i + '"' + (s.weekStartDay === i ? ' selected' : '') + '>' + d + '</option>').join('')}</select></div>
      <label class="check"><input type="checkbox" name="activityEarnsPoints" ${s.activityEarnsPoints ? 'checked' : ''}><span>Activity earns extra weekly points</span></label></section>
    <section class="card" aria-labelledby="szH"><h2 id="szH">My ZeroPoint foods</h2>
      <p class="hint" id="s-zero-hint">Paste your list. One food per line, or separated by commas. Bullets and numbers are fine. You have ${s.zeroPointFoods.length} now.</p>
      <label for="s-zero">ZeroPoint foods</label><textarea id="s-zero" name="zero" rows="8" aria-describedby="s-zero-hint">${h(s.zeroPointFoods.join('\n'))}</textarea></section>
    <section class="card" aria-labelledby="skH"><h2 id="skH">Daily kidney limits</h2>
      <p class="hint">Set from your doctor's numbers. Leave a box empty if you don't have a number for it.</p>
      ${numField('s-na', 'sodiumMg', 'Sodium', 'mg', L.sodiumMg)}${numField('s-k', 'potassiumMg', 'Potassium', 'mg', L.potassiumMg)}
      ${numField('s-p', 'phosphorusMg', 'Phosphorus', 'mg', L.phosphorusMg)}${numField('s-pro', 'proteinG', 'Protein', 'g', L.proteinG)}
      ${numField('s-water', 'waterGoal', 'Water goal', 'glasses a day', s.waterGoal, 'If your doctor gave you a fluid limit, use that.')}</section>
    <button class="btn huge" id="s-save">Save settings</button></form>
    <section class="card" aria-labelledby="sfH"><h2 id="sfH">Fitbit (optional)</h2>${fb}</section>
    <section class="card" aria-labelledby="sxH"><h2 id="sxH">Backup</h2>
      <p>Your information stays on this phone. Save a backup file now and then, and keep it in Files or iCloud Drive.</p>
      <button type="button" class="btn" id="exp" data-act="export">Save a backup</button>
      <label class="btn secondary filebtn" for="imp">Restore from a backup</label><input id="imp" type="file" accept="application/json,.json" class="sr-only"></section>
    <section class="card" aria-labelledby="abH"><h2 id="abH">About points</h2>
      <p>Points here are an estimate made from calories, saturated fat, sugar, protein and fiber. They are close to what you're used to, usually within a point, but they are not any company's official formula.</p></section>`;
}

function viewMore() {
  const links = [['recipes', 'Recipes and meal ideas'], ['water', 'Water'], ['activity', 'Activity and steps'], ['settings', 'Settings and backup'], ['menopause', 'Menopause']];
  return `<h1 tabindex="-1">More</h1><ul class="biglinks">${links.map(([k, l]) => '<li><a class="btn huge secondary" href="#' + k + '">' + l + '</a></li>').join('')}</ul>`;
}
// ---------- menopause ----------
const menoLog = () => state.menopause.log;
const menoLabel = (k) => formatShort(k);
function scaleRadios(key, entry) {
  const sc = SCALES[key], cur = entry ? entry[key] : null, name = 'm-' + key;
  const opts = [];
  for (let v = sc.min; v <= sc.max; v++) {
    const text = sc.min === 0 ? sc.words[v] : v + ' – ' + sc.words[v];
    opts.push(`<label class="radio"><input type="radio" name="${key}" value="${v}" ${cur === v ? 'checked' : ''}><span>${h(text)}</span></label>`);
  }
  opts.push(`<label class="radio"><input type="radio" name="${key}" value="" ${cur == null ? 'checked' : ''}><span>Skip</span></label>`);
  return `<fieldset class="scale"><legend id="${name}-l">${h(sc.label)}${sc.min === 1 ? ' <span class="unit">(1 is lowest, 5 is best)</span>' : ''}</legend><div class="radios" role="radiogroup" aria-labelledby="${name}-l">${opts.join('')}</div></fieldset>`;
}
function countField(id, name, label, hint, value) {
  return `<div class="field"><label for="${id}">${h(label)}</label><p class="hint" id="${id}-hint">${h(hint)}</p>
    <input id="${id}" name="${name}" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="2" value="${value == null ? '' : value}" aria-describedby="${id}-hint"></div>`;
}
function menoLogCard() {
  const e = menoLog()[ui.date] || null;
  return `<section class="card" aria-labelledby="mlH"><h2 id="mlH" tabindex="-1">Daily log</h2>
    ${dayNav()}
    <p class="preview" id="meno-status" role="status">${e ? 'Saved for this day.' : 'Nothing saved for this day yet.'}</p>
    <form data-form="meno" novalidate>
      ${countField('mn-hot', 'hotFlashes', 'Hot flashes today', 'How many? Leave empty to skip, type 0 if none.', e?.hotFlashes)}
      ${countField('mn-night', 'nightSweats', 'Night sweats last night', 'How many times did you wake up sweating? Type 0 if none.', e?.nightSweats)}
      ${SCALE_KEYS.map((k) => scaleRadios(k, e)).join('')}
      <div class="field"><label for="mn-notes">Notes (optional)</label><p class="hint" id="mn-notes-hint">For example: coffee after lunch, a hot room, a stressful day.</p>
        <textarea id="mn-notes" name="notes" rows="3" maxlength="${NOTES_MAX}" aria-describedby="mn-notes-hint">${h(e?.notes || '')}</textarea></div>
      <p id="mn-err" class="error" role="alert"></p>
      <button class="btn huge" id="mn-save">Save this day</button>
      ${e ? `<button type="button" class="btn secondary" id="mn-clear" data-act="menoClear">Clear this day<span class="sr-only"> (${h(menoLabel(ui.date))})</span></button>` : ''}
    </form></section>`;
}
function barRow(label, value, max, cls, unit) {
  const pct = value == null ? 0 : Math.max(value > 0 ? 4 : 0, Math.round((value / max) * 100));
  return `<div class="barrow"><span class="bk">${label}</span><span class="track" aria-hidden="true"><span class="bar ${cls}" style="width:${pct}%"></span></span><span class="bv">${value == null ? 'not logged' : h(unit)}</span></div>`;
}
function menoLevelsHtml(t) {
  const sc = SCALES[ui.menoMetric];
  const span = sc.max - sc.min;
  return t.days.map(({ date, entry }) => {
    const v = entry ? entry[ui.menoMetric] : null;
    const pct = v == null || (sc.min === 0 && v === 0) ? 0 : Math.max(6, Math.round(((v - sc.min) / span) * 100));
    const word = v == null ? 'not logged' : sc.words[v] + (sc.min === 1 ? ' (' + v + ' of 5)' : '');
    return `<li><strong class="dl">${h(formatShort(date))}</strong><div class="barrow"><span class="track" aria-hidden="true"><span class="bar solid" style="width:${pct}%"></span></span><span class="bv">${h(word)}</span></div></li>`;
  }).join('');
}
function menoWeekCard() {
  const t = trend(menoLog(), ui.date);
  const lines = summaryLines(t, (k) => formatShort(k));
  const max = Math.max(5, ...t.days.map((d) => Math.max(d.entry?.hotFlashes ?? 0, d.entry?.nightSweats ?? 0)));
  const flashes = t.days.map(({ date, entry }) => `<li><strong class="dl">${h(formatShort(date))}</strong>
      ${entry ? barRow('Hot flashes', entry.hotFlashes, max, 'solid', plural(entry.hotFlashes ?? 0, 'hot flash', 'hot flashes')) + barRow('Night sweats', entry.nightSweats, max, 'striped', plural(entry.nightSweats ?? 0, 'night sweat')) : '<p class="muted">Not logged</p>'}</li>`).join('');
  const level = menoLevelsHtml(t);
  const tabs = SCALE_KEYS.map((k) => `<button type="button" class="btn small ${ui.menoMetric === k ? '' : 'secondary'}" id="mm-${k}" data-act="menoMetric" data-metric="${k}" aria-pressed="${ui.menoMetric === k}">${h(SCALES[k].label.replace(' last night', '').replace(' today', ''))}</button>`).join('');
  return `<section class="card" aria-labelledby="mwH"><h2 id="mwH" tabindex="-1">Your week</h2>
    <p class="muted">The 7 days ending ${h(formatLong(ui.date))}. Use Previous day and Next day above to move the week.</p>
    <h3>In words</h3><ul class="summary-list">${lines.map((l) => '<li>' + h(l) + '</li>').join('')}</ul>
    <h3>Hot flashes and night sweats each day</h3>
    <p class="muted">Solid bar: hot flashes. Striped bar: night sweats. The number is written next to every bar.</p>
    <ul class="plain daylist">${flashes}</ul>
    <h3>How you felt each day</h3>
    <div class="tabs" role="group" aria-label="Show">${tabs}</div>
    <ul class="plain daylist" id="meno-levels">${level}</ul></section>`;
}
function menoTipsCard() {
  const link = (id) => { const s = SOURCES[id]; return `<a href="${h(s.url)}" target="_blank" rel="noopener noreferrer">${h(s.title)}<span class="sr-only"> (opens in your browser)</span></a>`; };
  return `<section class="card" aria-labelledby="mtH"><h2 id="mtH" tabindex="-1">General tips</h2>
    <p class="muted">Plain-language ideas from trusted health sources. They are not medical advice.</p>
    ${TIPS.map((t) => `<article class="tip" aria-labelledby="tip-${t.id}"><h3 id="tip-${t.id}">${h(t.title)}</h3><p>${h(t.text)}</p><p class="muted">${h(t.evidence)}</p>
      <p class="src">Sources: ${t.src.map(link).join('; ')}</p></article>`).join('')}</section>
    <section class="card" aria-labelledby="msH"><h2 id="msH">Where this comes from</h2>
      <ul class="plain">${Object.keys(SOURCES).map((id) => `<li>${link(id)} <span class="muted">— ${h(SOURCES[id].org)}</span></li>`).join('')}</ul>
      <p class="muted">Checked ${h(CHECKED_ON)}. Links need an internet connection; the rest of this page works offline.</p></section>`;
}
function viewMenopause() {
  const jump = [['mlH', 'Daily log'], ['mwH', 'Your week'], ['mtH', 'Tips']].map(([id, l]) => `<button type="button" class="btn small secondary" data-act="jump" data-to="${id}">${l}</button>`).join('');
  return `<h1 tabindex="-1">Menopause</h1>
    <p>A private notebook for hot flashes, sleep, mood and energy. It stays on this phone. It is saved in your backup file too.</p>
    <div class="tabs" role="group" aria-label="Jump to">${jump}</div>
    <p class="note" id="meno-kidney">${h(KIDNEY_NOTE)}</p>
    ${menoLogCard()}${menoWeekCard()}${menoTipsCard()}
    <p class="muted">This is a tracker, not medical care. If something worries you, or symptoms get in the way of sleep or daily life, call your doctor.</p>`;
}

const ROUTES = { today: ['Today', viewToday], log: ['Add food', viewLog], scan: ['Scan', viewScan], weight: ['Weight', viewWeight], more: ['More', viewMore],
  recipes: ['Recipes', viewRecipes], water: ['Water', viewWater], activity: ['Activity', viewActivity], settings: ['Settings', viewSettings], menopause: ['Menopause', viewMenopause] };
const NAV_FOR = { recipes: 'more', water: 'more', activity: 'more', settings: 'more', menopause: 'more' };
let lastRoute = null;
const currentRoute = () => { const r = location.hash.slice(1); return ROUTES[r] ? r : 'today'; };

function render(opts = {}) {
  const r = currentRoute();
  if (r !== 'scan' && cam.active) stopCamera();
  const activeId = document.activeElement?.id;
  app.innerHTML = ROUTES[r][1]();
  document.title = ROUTES[r][0] + " – Becky's Points";
  for (const a of document.querySelectorAll('#nav a')) {
    if (a.getAttribute('href') === '#' + (NAV_FOR[r] || r)) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  const changed = r !== lastRoute;
  lastRoute = r;
  const focusEl = (id) => { const el = id && document.getElementById(id); if (el) el.focus(); return Boolean(el); };
  if (changed) { window.scrollTo(0, 0); app.querySelector('h1')?.focus(); }
  else if (!focusEl(opts.focus)) focusEl(activeId);
  if (r === 'log') wireLog();
}

// ---------- events ----------
function wireLog() {
  const s = document.getElementById('foodSearch');
  s.addEventListener('input', () => { ui.logFilter = s.value; document.getElementById('foodList').innerHTML = foodRows(ui.logFilter); });
  const form = document.getElementById('quickForm');
  const name = form.elements.name, zero = form.elements.zero;
  name.addEventListener('input', () => { zero.checked = isZeroPoint(name.value, state.settings.zeroPointFoods); preview(); });
  form.addEventListener('input', preview);
  function preview() {
    const fd = new FormData(form), out = document.getElementById('q-preview');
    if (zero.checked) { out.textContent = 'ZeroPoint food: 0 points.'; return; }
    const p = num(fd.get('points')) ?? calcPoints(readNutrition(fd));
    out.textContent = num(fd.get('points')) == null && p != null ? 'Estimated: ' + pointsText(p) + ' per serving.' : '';
  }
}

const ACT = {
  day(b) { const k = addDays(ui.date, Number(b.dataset.delta)); if (k <= todayKey()) { ui.date = k; render({ focus: b.id }); } },
  setMeal(b) { ui.meal = b.dataset.meal; },
  removeEntry(b) { const d = dayData(); const e = d.entries.find((x) => x.id === b.dataset.id); d.entries = d.entries.filter((x) => x !== e); save(); render({ focus: 'm-' + b.dataset.meal }); if (e) say('Removed ' + e.name + '.'); },
  water(b) { const d = dayData(); d.water = Math.max(0, d.water + Number(b.dataset.delta)); save(); render({ focus: b.id }); say(plural(d.water, 'glass', 'glasses') + ' of water.'); },
  addFood(b) { const f = state.foods[b.dataset.id]; if (f) { addEntry(f, 1, ui.meal); render({ focus: b.id }); } },
  fav(b) { const id = b.dataset.id; const on = state.favoriteIds.includes(id); state.favoriteIds = on ? state.favoriteIds.filter((x) => x !== id) : [id, ...state.favoriteIds]; save(); document.getElementById('foodList').innerHTML = foodRows(ui.logFilter); document.getElementById(b.id)?.focus(); say(on ? 'Removed from favorites.' : 'Added to favorites.'); },
  startCam() { ui.scan = { status: 'camera' }; render({ focus: 'stopCam' }); startScanner(document.getElementById('cam')); },
  stopCam() { stopCamera(); ui.scan = { status: 'idle' }; render({ focus: 'startCam' }); },
  addScanned() { const f = saveFood(ui.scan.food); addEntry(f, document.getElementById('s-serv').value, ui.meal); ui.scan = { status: 'idle' }; location.hash = '#today'; },
  jump(b) { const el = document.getElementById(b.dataset.to); if (el) { el.scrollIntoView({ block: 'start' }); el.focus(); } },
  menoMetric(b) {
    ui.menoMetric = b.dataset.metric;
    for (const x of document.querySelectorAll('[data-act="menoMetric"]')) { const on = x.dataset.metric === ui.menoMetric; x.classList.toggle('secondary', !on); x.setAttribute('aria-pressed', String(on)); }
    document.getElementById('meno-levels').innerHTML = menoLevelsHtml(trend(menoLog(), ui.date));
    say(SCALES[ui.menoMetric].label + ' shown.');
  },
  menoClear() { if (!confirm('Clear the log for this day?')) return; delete menoLog()[ui.date]; save(); render({ focus: 'mlH' }); say('Cleared.'); },
  recipeMeal(b) { ui.recipeMeal = b.dataset.meal; render({ focus: b.id }); },
  logRecipe(b) { const r = [...state.recipes, ...STARTER_RECIPES].find((x) => x.id === b.dataset.id); if (!r) return;
    const f = saveFood({ name: r.name, servingDesc: r.servingDesc, nutrition: r.nutrition, pointsOverride: r.pointsOverride ?? null, source: 'recipe' }); addEntry(f, 1, ui.meal); render({ focus: b.id }); },
  rmRecipe(b) { if (confirm('Delete this recipe?')) { state.recipes = state.recipes.filter((r) => r.id !== b.dataset.id); save(); render({ focus: 'arH' }); } },
  rmWeight(b) { state.weights = state.weights.filter((w) => w.date !== b.dataset.date); save(); render({ focus: 'pH' }); say('Weigh-in removed.'); },
  export() { doExport(); },
  async fbConnect() { try { await fitbit.startAuth(); } catch (e) { say(e.message); } },
  async fbDisconnect() { await fitbit.disconnect(); render({ focus: 'sfH' }); say('Fitbit disconnected.'); },
  async fbSync(b) { try { const r = await fitbit.fetchDay(ui.date); Object.assign(dayData(), { steps: r.steps, activeMinutes: r.activeMinutes, stepsSource: 'fitbit' }); save(); render({ focus: b.id }); say('Got ' + fmt(r.steps) + ' steps from Fitbit.'); }
    catch (e) { say('Fitbit: ' + e.message + ' You can enter steps by hand.'); } },
};
app.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && ACT[b.dataset.act]) ACT[b.dataset.act](b, e); });
app.addEventListener('change', (e) => {
  if (e.target.matches('[data-meal-radio]')) { ui.meal = e.target.value; render({ focus: e.target.id }); e.target.closest('fieldset')?.querySelector('input:checked')?.focus(); }
  if (e.target.id === 'imp') doImport(e.target.files[0]);
});

const FORMS = {
  quick(fd, form) {
    const name = String(fd.get('name') || '').trim(), err = document.getElementById('q-err');
    if (!name) { err.textContent = 'Please type the food name.'; form.elements.name.focus(); return; }
    const zero = fd.get('zero') === 'on', n = readNutrition(fd), pts = num(fd.get('points'));
    if (!zero && pts == null && calcPoints(n) == null) { err.textContent = 'Enter the points, or the calories from the label.'; form.elements.points.focus(); return; }
    const f = saveFood({ name, servingDesc: '1 serving', nutrition: n, pointsOverride: zero ? 0 : pts, zeroPoint: zero, source: 'quick' });
    if (fd.get('fav') === 'on' && !state.favoriteIds.includes(f.id)) state.favoriteIds.unshift(f.id);
    addEntry(f, fd.get('servings'), ui.meal);
    location.hash = '#today';
  },
  barcode(fd) { const c = String(fd.get('code') || '').replace(/\D/g, ''); if (c) lookup(c); else say('Type the numbers under the barcode.'); },
  label(fd, form) {
    const name = String(fd.get('name') || '').trim(), n = readNutrition(fd), err = document.getElementById('l-err');
    if (!name) { err.textContent = 'Please type the food name.'; form.elements.name.focus(); return; }
    if (n.calories == null) { err.textContent = 'Please type the calories from the label.'; form.elements.calories.focus(); return; }
    const f = saveFood({ name, barcode: String(fd.get('barcode') || '') || null, servingDesc: String(fd.get('servingDesc') || '').trim() || '1 serving', nutrition: n, source: 'label' });
    addEntry(f, 1, ui.meal); ui.scan = { status: 'idle' }; location.hash = '#today';
  },
  weight(fd, form) {
    const lb = num(fd.get('lb')), date = String(fd.get('date') || todayKey()), err = document.getElementById('w-err');
    if (lb == null || lb < 50 || lb > 700) { err.textContent = 'Please type your weight in pounds, like 182.4'; form.elements.lb.focus(); return; }
    state.weights = [...state.weights.filter((w) => w.date !== date), { date, lb }].sort((a, b) => a.date.localeCompare(b.date));
    save(); render({ focus: 'pH' }); say('Saved ' + fmt(lb) + ' pounds.');
  },
  activity(fd) {
    const d = dayData(); d.steps = num(fd.get('steps')); d.activeMinutes = num(fd.get('activeMinutes')); d.stepsSource = 'manual';
    save(); render({ focus: 'acH' }); say('Activity saved.');
  },
  meno(fd, form) {
    const err = document.getElementById('mn-err'); err.textContent = '';
    const raw = { hotFlashes: String(fd.get('hotFlashes') || '').trim(), nightSweats: String(fd.get('nightSweats') || '').trim(), notes: String(fd.get('notes') || '') };
    for (const k of SCALE_KEYS) raw[k] = fd.get(k);
    for (const k of ['hotFlashes', 'nightSweats']) if (raw[k] !== '' && !/^\d{1,2}$/.test(raw[k])) { err.textContent = 'Please type a whole number from 0 to 99, or leave it empty.'; form.elements[k].focus(); return; }
    const e = setEntry(menoLog(), ui.date, raw);
    if (!e) { err.textContent = 'Nothing to save yet. Fill in at least one answer, or type a note.'; return; }
    save(); render({ focus: 'mn-save' }); say('Saved for ' + formatLong(ui.date) + '.');
  },
  recipe(fd, form) {
    const name = String(fd.get('name') || '').trim(), err = document.getElementById('r-err');
    if (!name) { err.textContent = 'Please type the recipe name.'; form.elements.name.focus(); return; }
    const lines = (k) => String(fd.get(k) || '').split('\n').map((x) => x.trim()).filter(Boolean);
    const r = { id: 'u-' + uid(), name, meal: fd.get('meal'), serves: num(fd.get('serves')) || 1, servingDesc: String(fd.get('servingDesc') || '').trim() || '1 serving',
      ingredients: lines('ingredients'), steps: lines('steps'), nutrition: readNutrition(fd), pointsOverride: num(fd.get('points')) };
    state.recipes.unshift(r); save(); ui.recipeMeal = 'all'; render({ focus: 'rc-' + r.id }); say('Recipe saved.');
  },
  settings(fd) {
    const s = state.settings;
    s.dailyBudget = num(fd.get('dailyBudget')); s.weeklyPoints = num(fd.get('weeklyPoints'));
    s.weekStartDay = Number(fd.get('weekStartDay')); s.activityEarnsPoints = fd.get('activityEarnsPoints') === 'on';
    s.zeroPointFoods = parseZeroList(fd.get('zero'));
    for (const k of ['sodiumMg', 'potassiumMg', 'phosphorusMg', 'proteinG']) s.limits[k] = num(fd.get(k));
    s.waterGoal = num(fd.get('waterGoal'));
    save(); render({ focus: 's-save' }); say('Settings saved. ' + s.zeroPointFoods.length + ' ZeroPoint foods.');
  },
};
app.addEventListener('input', (e) => {
  if (e.target.id !== 'recipeSearch') return;
  ui.recipeQuery = e.target.value;
  const res = recipeResults();
  document.getElementById('recipeResults').innerHTML = res.html;
  document.getElementById('recipeCount').textContent = res.status;
  const ideas = document.getElementById('miH'); if (ideas) ideas.closest('section').hidden = !!ui.recipeQuery.trim();
});
app.addEventListener('submit', (e) => { const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault(); FORMS[f.dataset.form]?.(new FormData(f), f); });

// ---------- scanning ----------
const cam = { active: false, stream: null, timer: null, reader: null };
function loadScript(src) {
  return new Promise((res, rej) => { if (window.ZXing) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Scanner failed to load.')); document.head.appendChild(s); });
}
function camErrorText(err) {
  if (!window.isSecureContext) return 'The camera only works when the app is opened from a secure (https) address. You can type the barcode numbers below.';
  if (err?.name === 'NotAllowedError') return 'The camera is not allowed. In iPhone Settings, open Safari, then Camera, and choose Allow. Or type the barcode numbers below.';
  if (err?.name === 'NotFoundError') return 'No camera was found. Type the barcode numbers below.';
  return 'The camera could not start. Type the barcode numbers below.';
}
async function startScanner(video) {
  cam.active = true;
  const constraints = { video: { facingMode: { ideal: 'environment' } }, audio: false };
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera api'), { name: 'NotFoundError' });
    if ('BarcodeDetector' in window) {
      let det;
      try { det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] }); } catch { det = new window.BarcodeDetector(); }
      cam.stream = await navigator.mediaDevices.getUserMedia(constraints);
      video.srcObject = cam.stream; await video.play();
      const tick = async () => {
        if (!cam.active) return;
        try { const r = await det.detect(video); if (r && r[0]?.rawValue) { onCode(r[0].rawValue); return; } } catch { /* keep trying */ }
        cam.timer = setTimeout(tick, 250);
      };
      tick();
    } else {
      await loadScript('vendor/zxing.min.js');
      cam.reader = new window.ZXing.BrowserMultiFormatReader();
      await cam.reader.decodeFromConstraints(constraints, video, (res) => { if (res && cam.active) onCode(res.getText()); });
    }
    say('Camera is on. Point it at the barcode.');
  } catch (err) {
    stopCamera(); ui.scan = { status: 'error', message: camErrorText(err) }; render({ focus: 'srH' });
  }
}
function stopCamera() {
  cam.active = false; clearTimeout(cam.timer);
  if (cam.stream) { cam.stream.getTracks().forEach((t) => t.stop()); cam.stream = null; }
  if (cam.reader) { try { cam.reader.reset(); } catch { /* ignore */ } cam.reader = null; }
}
function onCode(code) { stopCamera(); navigator.vibrate?.(80); lookup(code); }
async function lookup(code) {
  code = String(code).replace(/\D/g, '');
  ui.scan = { status: 'looking', code }; render();
  const saved = Object.values(state.foods).find((f) => f.barcode === code);
  const found = (food) => { ui.scan = { status: 'found', code, food }; render({ focus: 'srH' }); say('Found ' + food.name + '. ' + pointsText(foodPoints(food)) + ' per serving.'); };
  const notFound = (extra = {}) => { ui.scan = { status: 'notfound', code, ...extra }; render({ focus: 'srH' }); say(extra.offline ? 'No internet. Type the label once.' : 'Not found. Type the label once.'); };
  if (saved) return found(saved);
  if (!navigator.onLine) return notFound({ offline: true });
  try {
    const res = await fetch('https://world.openfoodfacts.org/api/v2/product/' + code + '.json?fields=product_name,product_name_en,brands,serving_size,nutriments');
    const j = await res.json().catch(() => ({}));
    if (j.status === 1 && j.product) {
      const food = foodFromOFF(j.product, code);
      if (food.nutrition.calories == null) return notFound({ prefillName: food.name });
      return found(food);
    }
    notFound();
  } catch { notFound({ offline: true }); }
}

// ---------- backup ----------
async function doExport() {
  const text = exportBackup(state), name = 'beckys-points-backup-' + todayKey() + '.json';
  const file = new File([text], name, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: "Becky's Points backup" }); say('Backup ready.'); return; }
  } catch (e) { if (e?.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  say('Backup saved as ' + name + '.');
}
async function doImport(file) {
  if (!file) return;
  try {
    const next = parseBackup(await file.text());
    if (!confirm('Replace everything in the app with this backup?')) return;
    state = next; save(); render({ focus: 'sxH' }); say('Backup restored.');
  } catch (e) { say(e.message); }
}

// ---------- start ----------
function checkBigText() {
  const fs = parseFloat(getComputedStyle(document.documentElement).fontSize);
  document.body.classList.toggle('big-text', fs >= 24);
}
window.addEventListener('hashchange', () => { live.hidden = true; live.textContent = ''; render(); });
window.addEventListener('resize', checkBigText);
(async () => {
  if (fitbit.isConfigured() && fitbit.hasRedirect()) {
    try { await fitbit.handleRedirect(); ui.flash = 'Fitbit is connected.'; } catch (e) { ui.flash = 'Fitbit did not connect: ' + e.message; }
    location.hash = '#settings';
  }
  checkBigText(); render();
  if (ui.flash) say(ui.flash);
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.storage?.persist?.().catch(() => {});
})();
