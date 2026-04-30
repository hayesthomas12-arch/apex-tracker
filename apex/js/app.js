// Apex — Main App
import { parseFoodEntry, getWeeklySummary } from './ai.js';
import { saveToGist, loadFromGist, listGists } from './github.js';
import {
  DEFAULT_GOALS, DEFAULT_HABITS, getTodayKey, getWeekKeys,
  createEmptyDay, sumNutrition, getStreak, loadLocalData, saveLocalData
} from './store.js';

// ─── State ───────────────────────────────────────────────────────────────────
let data = loadLocalData();
let syncing = false;

function today() {
  const k = getTodayKey();
  if (!data.days[k]) data.days[k] = createEmptyDay();
  return data.days[k];
}

function save() {
  saveLocalData(data);
  syncDebounced();
}

let syncTimer;
function syncDebounced() {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(syncToGist, 3000);
}

async function syncToGist() {
  const { githubToken, gistId } = data.settings;
  if (!githubToken || syncing) return;
  syncing = true;
  updateSyncIcon('⏳');
  try {
    const newId = await saveToGist(githubToken, gistId, data);
    if (!gistId) { data.settings.gistId = newId; saveLocalData(data); }
    updateSyncIcon('✓');
    setTimeout(() => updateSyncIcon('☁'), 1500);
  } catch {
    updateSyncIcon('⚠');
  } finally { syncing = false; }
}

function updateSyncIcon(icon) {
  const el = document.getElementById('sync-btn');
  if (el) el.textContent = icon;
}

// ─── Toast ────────────────────────────────────────────────────────────────────
let toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
}

// ─── Navigation ──────────────────────────────────────────────────────────────
function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('page-' + id)?.classList.add('active');
  document.querySelector(`.nav-btn[data-page="${id}"]`)?.classList.add('active');
  if (id === 'home') renderHome();
  if (id === 'diary') renderDiary();
  if (id === 'habits') renderHabits();
  if (id === 'progress') renderProgress();
  if (id === 'settings') renderSettings();
}

// ─── Home Page ────────────────────────────────────────────────────────────────
function renderHome() {
  const day = today();
  const goals = data.settings.goals;
  const nutrition = sumNutrition(day.meals);
  const units = data.settings.units === 'imperial';

  // Greeting
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  document.getElementById('h-greeting').textContent = greeting;
  document.getElementById('h-date').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  // Score (simple completeness calc)
  let scoreItems = 0, scoreDone = 0;
  if (goals.calories) { scoreItems++; if (nutrition.calories >= goals.calories * 0.8) scoreDone++; }
  if (goals.water) { scoreItems++; if (day.water >= goals.water) scoreDone++; }
  if (goals.sleep) { scoreItems++; if (day.sleep >= goals.sleep * 0.9) scoreDone++; }
  const habits = data.settings.habits;
  habits.forEach(h => { scoreItems++; if (day.habits[h.id]) scoreDone++; });
  const score = scoreItems ? Math.round((scoreDone / scoreItems) * 100) : 0;
  document.getElementById('h-score').textContent = score;

  // Calories ring
  renderRing('cal-ring', nutrition.calories, goals.calories, '#7c6ff7');

  // Macro pills
  renderMacroPills(nutrition, goals);

  // Water
  renderWaterCups(day.water, goals.water);

  // Sleep / Weight / Steps
  const wUnit = units ? 'lbs' : 'kg';
  document.getElementById('h-sleep-val').textContent = day.sleep ? day.sleep + 'h' : '--';
  document.getElementById('h-weight-val').textContent = day.weight ? day.weight + ' ' + wUnit : '--';
  document.getElementById('h-steps-val').textContent = day.steps ? day.steps.toLocaleString() : '--';
  document.getElementById('h-sleep-goal').textContent = 'goal ' + goals.sleep + 'h';
  document.getElementById('h-steps-goal').textContent = 'goal ' + goals.steps.toLocaleString();

  // Recent meals preview
  renderMealPreview(day.meals);

  // Habits preview
  renderHabitPreview();
}

function renderRing(id, val, goal, color) {
  const canvas = document.getElementById(id);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const cx = size / 2, cy = size / 2, r = size / 2 - 8;
  const pct = Math.min(val / goal, 1);
  ctx.clearRect(0, 0, size, size);
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 7; ctx.stroke();
  if (pct > 0) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
    ctx.strokeStyle = color; ctx.lineWidth = 7;
    ctx.lineCap = 'round'; ctx.stroke();
  }
}

function renderMacroPills(nutrition, goals) {
  const el = document.getElementById('macro-pills');
  if (!el) return;
  const macros = [
    { label: 'Protein', val: nutrition.protein, goal: goals.protein, color: '#7c6ff7' },
    { label: 'Fat', val: nutrition.fat, goal: goals.fat, color: '#f5a623' },
    { label: 'Carbs', val: nutrition.carbs, goal: goals.carbs, color: '#4fa3e0' }
  ];
  el.innerHTML = macros.map(m => `
    <div class="macro-pill">
      <div class="mp-val" style="color:${m.color}">${Math.round(m.val)}g</div>
      <div class="mp-label">${m.label}</div>
      <div style="margin-top:5px">
        <div class="pbar"><div class="pbar-fill" style="width:${Math.min(m.val/m.goal*100,100).toFixed(0)}%;background:${m.color}"></div></div>
      </div>
      <div style="font-size:10px;color:var(--text3);margin-top:2px">/ ${m.goal}g</div>
    </div>
  `).join('');
}

function renderWaterCups(current, goal) {
  const el = document.getElementById('water-cups');
  if (!el) return;
  const units = data.settings.units === 'imperial';
  const cups = units ? Math.round(goal / 8) : Math.round(goal / 250);
  const filled = units ? Math.round(current / 8) : Math.round(current / 250);
  el.innerHTML = '';
  for (let i = 0; i < cups; i++) {
    const btn = document.createElement('button');
    btn.className = 'cup-btn' + (i < filled ? ' filled' : '');
    btn.innerHTML = '💧';
    btn.title = i < filled ? 'Click to unlog' : 'Log water';
    btn.onclick = () => {
      const day = today();
      const newFilled = i < filled ? i : i + 1;
      day.water = units ? newFilled * 8 : newFilled * 250;
      save();
      renderHome();
    };
    el.appendChild(btn);
  }
  const label = document.getElementById('water-label');
  if (label) {
    if (units) label.textContent = `${current} / ${goal} oz`;
    else label.textContent = `${current} / ${goal} ml`;
  }
}

function renderMealPreview(meals) {
  const el = document.getElementById('meal-preview');
  if (!el) return;
  if (!meals.length) {
    el.innerHTML = `<div class="empty-state"><div class="empty-icon">🍽</div><div class="empty-text">No meals logged yet</div></div>`;
    return;
  }
  const icons = ['🥣','🥗','🍽','🍎','☕','🍌'];
  el.innerHTML = meals.slice(-3).map((m, i) => `
    <div class="meal-item fade-in">
      <div class="meal-icon">${icons[i % icons.length]}</div>
      <div class="meal-info">
        <div class="meal-name">${m.name}</div>
        <div class="meal-macros">${Math.round(m.protein)}g protein · ${Math.round(m.fat)}g fat</div>
      </div>
      <div class="meal-cal">${Math.round(m.calories)} cal</div>
    </div>
  `).join('');
}

function renderHabitPreview() {
  const el = document.getElementById('habit-preview');
  if (!el) return;
  const day = today();
  const habits = data.settings.habits;
  const dateKeys = Object.keys(data.days);
  el.innerHTML = habits.map(h => {
    const done = !!day.habits[h.id];
    const streak = getStreak(data.days, dateKeys, h.id);
    return `
      <div class="habit-item">
        <button class="habit-check ${done ? 'done' : ''}" onclick="toggleHabit('${h.id}')"></button>
        <span class="habit-name">${h.icon} ${h.name}</span>
        <span class="habit-streak">${streak > 0 ? '🔥 ' + streak : ''}</span>
      </div>
    `;
  }).join('');
}

window.toggleHabit = function(id) {
  const day = today();
  day.habits[id] = !day.habits[id];
  save();
  renderHome();
  renderHabits();
};

// ─── AI Food Logging ──────────────────────────────────────────────────────────
async function logFood(description) {
  if (!description.trim()) return;
  const input = document.getElementById('food-input');
  const btn = document.getElementById('food-btn');
  input.disabled = true;
  btn.innerHTML = '<span class="spinner"></span>';

  try {
    const entry = await parseFoodEntry(description);
    const day = today();
    day.meals.push({ ...entry, time: new Date().toISOString(), id: Date.now() });
    save();
    input.value = '';
    renderHome();
    renderDiary();
    toast(`✓ Logged: ${entry.name} (${Math.round(entry.calories)} cal)`);
  } catch (e) {
    toast('⚠ Could not parse food. Try again.');
    console.error(e);
  } finally {
    input.disabled = false;
    btn.textContent = 'Log';
    input.focus();
  }
}

// ─── Diary Page ───────────────────────────────────────────────────────────────
function renderDiary() {
  const day = today();
  const nutrition = sumNutrition(day.meals);
  const goals = data.settings.goals;
  const el = document.getElementById('diary-content');
  if (!el) return;

  const macros = [
    { key: 'calories', label: 'Calories', unit: 'kcal', color: '#7c6ff7', goal: goals.calories },
    { key: 'protein', label: 'Protein', unit: 'g', color: '#3ecf8e', goal: goals.protein },
    { key: 'fat', label: 'Fat', unit: 'g', color: '#f5a623', goal: goals.fat },
    { key: 'carbs', label: 'Carbs', unit: 'g', color: '#4fa3e0', goal: goals.carbs },
    { key: 'fiber', label: 'Fiber', unit: 'g', color: '#3ecf8e', goal: 30 },
    { key: 'sugar', label: 'Sugar', unit: 'g', color: '#f25c5c', goal: 50 },
    { key: 'sodium', label: 'Sodium', unit: 'mg', color: '#9090a8', goal: 2300 }
  ];

  const macroHTML = macros.map(m => {
    const val = nutrition[m.key] || 0;
    const pct = m.goal ? Math.min(val / m.goal * 100, 100) : 0;
    return `
      <div class="pbar-wrap">
        <div class="pbar-label">
          <span>${m.label}</span>
          <span style="font-variant-numeric:tabular-nums">${Math.round(val)} / ${m.goal} ${m.unit}</span>
        </div>
        <div class="pbar"><div class="pbar-fill" style="width:${pct.toFixed(0)}%;background:${m.color}"></div></div>
      </div>
    `;
  }).join('');

  // Group meals by rough time
  const mealGroups = [
    { label: 'Breakfast', items: [] },
    { label: 'Lunch', items: [] },
    { label: 'Dinner', items: [] },
    { label: 'Snacks', items: [] }
  ];
  day.meals.forEach(m => {
    const h = new Date(m.time).getHours();
    if (h < 10) mealGroups[0].items.push(m);
    else if (h < 15) mealGroups[1].items.push(m);
    else if (h < 20) mealGroups[2].items.push(m);
    else mealGroups[3].items.push(m);
  });

  const mealsHTML = mealGroups.filter(g => g.items.length).map(g => {
    const groupCals = g.items.reduce((s, m) => s + m.calories, 0);
    const rows = g.items.map(m => `
      <div class="diary-food-row">
        <div>
          <div class="diary-food-name">${m.name} <span class="badge badge-${m.confidence || 'medium'}">${m.confidence || ''}</span></div>
          <div class="diary-food-macros">${Math.round(m.protein)}g P · ${Math.round(m.fat)}g F · ${Math.round(m.carbs)}g C · ${Math.round(m.fiber || 0)}g fiber · ${Math.round(m.sodium || 0)}mg sodium</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <div class="diary-food-cal">${Math.round(m.calories)}</div>
          <button class="meal-del" onclick="deleteMeal(${m.id})">×</button>
        </div>
      </div>
    `).join('');
    return `
      <div class="diary-meal-group">
        <div class="diary-meal-header">
          <span class="diary-meal-title">${g.label}</span>
          <span class="diary-meal-cals">${Math.round(groupCals)} cal</span>
        </div>
        ${rows}
      </div>
    `;
  }).join('') || `<div class="empty-state" style="margin:16px"><div class="empty-icon">📓</div><div class="empty-text">Log your first meal above</div></div>`;

  el.innerHTML = `
    <div class="card">${macroHTML}</div>
    <div class="section-label">Meals</div>
    ${mealsHTML}
    <div style="height:16px"></div>
  `;
}

window.deleteMeal = function(id) {
  const day = today();
  day.meals = day.meals.filter(m => m.id !== id);
  save();
  renderDiary();
  renderHome();
  toast('Meal removed');
};

// ─── Habits Page ──────────────────────────────────────────────────────────────
function renderHabits() {
  const el = document.getElementById('habits-content');
  if (!el) return;
  const day = today();
  const habits = data.settings.habits;
  const dateKeys = Object.keys(data.days);

  el.innerHTML = habits.map(h => {
    const done = !!day.habits[h.id];
    const streak = getStreak(data.days, dateKeys, h.id);
    const best = getBestStreak(data.days, dateKeys, h.id);
    return `
      <div class="card" style="display:flex;align-items:center;gap:14px;padding:14px 16px">
        <button class="habit-check ${done ? 'done' : ''}" style="width:32px;height:32px" onclick="toggleHabit('${h.id}')"></button>
        <div style="flex:1">
          <div style="font-size:15px;font-weight:500">${h.icon} ${h.name}</div>
          <div style="font-size:12px;color:var(--text3);margin-top:3px">
            Best streak: ${best} days
          </div>
        </div>
        <div style="text-align:center">
          <div style="font-size:22px;font-weight:700;color:${streak > 0 ? 'var(--amber)' : 'var(--text3)'}">${streak}</div>
          <div style="font-size:10px;color:var(--text3)">day streak</div>
        </div>
      </div>
    `;
  }).join('');
}

function getBestStreak(days, dateKeys, habitId) {
  const sorted = [...dateKeys].sort();
  let best = 0, cur = 0;
  sorted.forEach(k => {
    if (days[k]?.habits?.[habitId]) { cur++; best = Math.max(best, cur); }
    else cur = 0;
  });
  return best;
}

// ─── Progress Page ────────────────────────────────────────────────────────────
function renderProgress() {
  const el = document.getElementById('progress-content');
  if (!el) return;
  const keys = getWeekKeys();
  const days = keys.map(k => data.days[k] || createEmptyDay());
  const labels = keys.map(k => {
    const d = new Date(k + 'T12:00:00');
    return d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 1);
  });

  // Calorie chart
  const cals = days.map(d => sumNutrition(d.meals).calories);
  const maxCal = Math.max(...cals, data.settings.goals.calories, 1);

  const calBars = cals.map((c, i) => {
    const h = Math.max(c / maxCal * 64, c > 0 ? 4 : 0);
    const isToday = i === 6;
    return `
      <div class="chart-bar-col">
        <div class="chart-bar-outer" style="height:64px">
          <div class="chart-bar-fill" style="height:${h.toFixed(0)}px;background:${isToday ? 'var(--accent)' : 'var(--bg4)'};margin-top:auto;position:absolute;bottom:0;width:100%"></div>
        </div>
        <div class="chart-bar-day" style="color:${isToday ? 'var(--accent)' : 'var(--text3)'}">${labels[i]}</div>
      </div>
    `;
  }).join('');

  // Weekly totals
  const weekCals = cals.reduce((a, b) => a + b, 0);
  const weekProtein = days.reduce((s, d) => s + sumNutrition(d.meals).protein, 0);
  const avgSleep = days.filter(d => d.sleep).reduce((s, d, _, a) => s + d.sleep / a.length, 0);
  const avgWater = days.filter(d => d.water).reduce((s, d, _, a) => s + d.water / a.length, 0);
  const units = data.settings.units === 'imperial';

  // Weight trend
  const weights = keys.map((k, i) => ({ day: labels[i], w: data.days[k]?.weight })).filter(x => x.w);

  el.innerHTML = `
    <div class="section-label">Calories this week</div>
    <div class="card">
      <div style="display:flex;align-items:flex-end;gap:4px;height:80px">
        ${cals.map((c, i) => {
          const h = Math.max(c / maxCal * 64, c > 0 ? 4 : 0);
          const isToday = i === 6;
          return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px">
            <div style="width:100%;height:64px;background:var(--bg3);border-radius:4px;position:relative;overflow:hidden">
              <div style="position:absolute;bottom:0;width:100%;height:${h.toFixed(0)}px;background:${isToday ? 'var(--accent)' : 'var(--bg4)'};border-radius:4px;transition:height 0.5s"></div>
            </div>
            <div style="font-size:9px;color:${isToday ? 'var(--accent)' : 'var(--text3)'}">${labels[i]}</div>
          </div>`;
        }).join('')}
      </div>
      <div style="font-size:11px;color:var(--text3);margin-top:10px">Goal line: ${data.settings.goals.calories} cal/day</div>
    </div>

    <div class="section-label">Weekly summary</div>
    <div class="stat-grid" style="padding:0 16px;gap:10px;margin-bottom:12px">
      <div class="stat-box">
        <div class="stat-name">Total calories</div>
        <div class="stat-value">${Math.round(weekCals).toLocaleString()}</div>
        <div class="stat-meta">this week</div>
      </div>
      <div class="stat-box">
        <div class="stat-name">Total protein</div>
        <div class="stat-value">${Math.round(weekProtein)}g</div>
        <div class="stat-meta">this week</div>
      </div>
      <div class="stat-box">
        <div class="stat-name">Avg sleep</div>
        <div class="stat-value">${avgSleep ? avgSleep.toFixed(1) + 'h' : '--'}</div>
        <div class="stat-meta">per night</div>
      </div>
      <div class="stat-box">
        <div class="stat-name">Avg water</div>
        <div class="stat-value">${avgWater ? Math.round(avgWater) + (units ? 'oz' : 'ml') : '--'}</div>
        <div class="stat-meta">per day</div>
      </div>
    </div>

    ${weights.length >= 2 ? `
    <div class="section-label">Weight trend</div>
    <div class="card">
      ${weights.map(w => `
        <div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border);font-size:13px">
          <span style="color:var(--text3)">${w.day}</span>
          <span style="color:var(--text);font-variant-numeric:tabular-nums">${w.w} ${units ? 'lbs' : 'kg'}</span>
        </div>
      `).join('')}
    </div>` : ''}

    <div style="margin:0 16px 12px">
      <button class="btn" style="width:100%" onclick="generateWeeklySummary()">✦ AI Weekly Report</button>
    </div>
    <div id="weekly-report"></div>
    <div style="height:16px"></div>
  `;
}

window.generateWeeklySummary = async function() {
  const btn = document.querySelector('[onclick="generateWeeklySummary()"]');
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spinner"></span> Analyzing...'; }
  const keys = getWeekKeys();
  const days = keys.map(k => data.days[k] || createEmptyDay());
  const entries = days.map((d, i) => ({ date: keys[i], ...sumNutrition(d.meals), water: d.water, sleep: d.sleep }));
  try {
    const report = await getWeeklySummary(entries, data.settings.goals);
    document.getElementById('weekly-report').innerHTML = `
      <div class="card fade-in" style="margin-bottom:12px">
        <div style="font-size:16px;font-weight:600;margin-bottom:10px">Weekly Report ✦</div>
        <div style="font-size:14px;color:var(--text2);margin-bottom:12px">${report.headline}</div>
        ${report.wins?.length ? `
          <div style="font-size:12px;color:var(--text3);margin-bottom:6px;text-transform:uppercase;letter-spacing:0.08em">Wins</div>
          ${report.wins.map(w => `<div style="font-size:13px;color:var(--green);padding:3px 0">✓ ${w}</div>`).join('')}
        ` : ''}
        ${report.tips?.length ? `
          <div style="font-size:12px;color:var(--text3);margin:10px 0 6px;text-transform:uppercase;letter-spacing:0.08em">Tips for next week</div>
          ${report.tips.map(t => `<div style="font-size:13px;color:var(--text2);padding:3px 0">→ ${t}</div>`).join('')}
        ` : ''}
        <div style="display:flex;align-items:center;gap:8px;margin-top:14px">
          <div style="font-size:11px;color:var(--text3)">Week score</div>
          <div style="flex:1;height:6px;background:var(--bg3);border-radius:3px;overflow:hidden">
            <div style="height:100%;width:${report.score}%;background:var(--accent);border-radius:3px"></div>
          </div>
          <div style="font-size:14px;font-weight:600;color:var(--accent)">${report.score}</div>
        </div>
      </div>
    `;
  } catch { toast('⚠ Report failed. Check connection.'); }
  if (btn) { btn.disabled = false; btn.innerHTML = '✦ AI Weekly Report'; }
};

// ─── Settings Page ────────────────────────────────────────────────────────────
function renderSettings() {
  const s = data.settings;
  const g = s.goals;
  const units = s.units === 'imperial';

  document.getElementById('s-token').value = s.githubToken || '';
  document.getElementById('s-gist').value = s.gistId || '';
  document.getElementById('s-cal').value = g.calories;
  document.getElementById('s-protein').value = g.protein;
  document.getElementById('s-fat').value = g.fat;
  document.getElementById('s-carbs').value = g.carbs;
  document.getElementById('s-water').value = g.water;
  document.getElementById('s-sleep').value = g.sleep;
  document.getElementById('s-steps').value = g.steps;
  document.getElementById('s-units').textContent = units ? 'Imperial' : 'Metric';
  document.getElementById('s-reminder').value = s.reminderTime || '20:00';

  const notifToggle = document.getElementById('notif-toggle');
  if (notifToggle) notifToggle.className = 'toggle' + (s.notificationsEnabled ? ' on' : '');
}

function saveSettings() {
  const s = data.settings;
  s.githubToken = document.getElementById('s-token').value.trim();
  s.gistId = document.getElementById('s-gist').value.trim() || null;
  s.goals.calories = +document.getElementById('s-cal').value || 2000;
  s.goals.protein = +document.getElementById('s-protein').value || 150;
  s.goals.fat = +document.getElementById('s-fat').value || 65;
  s.goals.carbs = +document.getElementById('s-carbs').value || 250;
  s.goals.water = +document.getElementById('s-water').value || 64;
  s.goals.sleep = +document.getElementById('s-sleep').value || 8;
  s.goals.steps = +document.getElementById('s-steps').value || 8000;
  s.reminderTime = document.getElementById('s-reminder').value;
  save();
  toast('✓ Settings saved');
}

window.toggleUnits = function() {
  data.settings.units = data.settings.units === 'imperial' ? 'metric' : 'imperial';
  save();
  renderSettings();
  toast('Units switched to ' + (data.settings.units === 'imperial' ? 'Imperial' : 'Metric'));
};

window.toggleNotifications = async function() {
  if (!data.settings.notificationsEnabled) {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Notifications blocked'); return; }
    data.settings.notificationsEnabled = true;
  } else {
    data.settings.notificationsEnabled = false;
  }
  save();
  renderSettings();
};

window.syncNow = async function() {
  const token = document.getElementById('s-token')?.value.trim();
  if (!token) { toast('Enter a GitHub token first'); return; }
  data.settings.githubToken = token;
  saveLocalData(data);
  // If no gist ID, search for existing
  if (!data.settings.gistId) {
    try {
      const existing = await listGists(token);
      if (existing) {
        data.settings.gistId = existing.id;
        document.getElementById('s-gist').value = existing.id;
        toast('Found existing Apex gist!');
      }
    } catch {}
  }
  await syncToGist();
  toast('✓ Synced to GitHub');
};

window.loadFromCloud = async function() {
  const token = data.settings.githubToken;
  const gistId = data.settings.gistId;
  if (!token || !gistId) { toast('Set GitHub token & Gist ID first'); return; }
  try {
    const cloud = await loadFromGist(token, gistId);
    if (cloud) {
      data = cloud;
      saveLocalData(data);
      renderHome();
      toast('✓ Loaded from GitHub');
    }
  } catch { toast('⚠ Load failed'); }
};

// Sleep / Weight quick entry
window.logSleep = function() {
  const val = parseFloat(document.getElementById('sleep-input')?.value);
  if (!val || val < 0 || val > 24) { toast('Enter valid hours (0–24)'); return; }
  today().sleep = val;
  save();
  renderHome();
  toast('✓ Sleep logged');
};

window.logWeight = function() {
  const val = parseFloat(document.getElementById('weight-input')?.value);
  if (!val || val <= 0) { toast('Enter a valid weight'); return; }
  today().weight = val;
  save();
  renderHome();
  toast('✓ Weight logged');
};

window.logSteps = function() {
  const val = parseInt(document.getElementById('steps-input')?.value);
  if (!val || val < 0) { toast('Enter valid steps'); return; }
  today().steps = val;
  save();
  renderHome();
  toast('✓ Steps logged');
};

// ─── Boot ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Nav buttons
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => showPage(btn.dataset.page));
  });

  // Food logging
  const foodInput = document.getElementById('food-input');
  const foodBtn = document.getElementById('food-btn');
  if (foodBtn) foodBtn.addEventListener('click', () => logFood(foodInput.value));
  if (foodInput) foodInput.addEventListener('keydown', e => { if (e.key === 'Enter') logFood(foodInput.value); });

  // Settings save
  document.getElementById('save-settings-btn')?.addEventListener('click', saveSettings);

  // Register SW
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(console.error);
  }

  // Initial render
  showPage('home');
});
