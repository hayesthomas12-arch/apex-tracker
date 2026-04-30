import { calcTDEE, heightDisplay, weightDisplay, waterDisplay } from './tdee.js';
import { getTodayKey, getWeekKeys, createEmptyDay, sumNutrition, getStreak, getBestStreak, shouldShowHabit, loadData, saveData } from './store.js';

// ─── State ────────────────────────────────────────────────────────────────────
let data = loadData();

function today() {
  const k = getTodayKey();
  if (!data.days[k]) data.days[k] = createEmptyDay();
  return data.days[k];
}

function save() { saveData(data); }

const units = () => data.settings.units;
const imperial = () => units() === 'imperial';

// ─── Toast ────────────────────────────────────────────────────────────────────
let _toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// ─── AI Proxy Call ────────────────────────────────────────────────────────────
async function aiCall(userPrompt, systemPrompt = '') {
  const res = await fetch('/.netlify/functions/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }]
    })
  });
  if (!res.ok) throw new Error('AI call failed: ' + res.status);
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.content?.[0]?.text || '';
}

// ─── Parse food via AI ────────────────────────────────────────────────────────
async function parseFood(description) {
  const system = `You are a nutrition expert. Parse food descriptions into exact nutritional data. Always return ONLY valid JSON with no markdown, no explanation, no code fences.`;
  const prompt = `Parse this food into nutrition data: "${description}"

Return ONLY this JSON:
{"name":"short meal name","calories":number,"protein":number,"fat":number,"carbs":number,"fiber":number,"sugar":number,"sodium":number,"confidence":"high"|"medium"|"low"}

All numbers are per total serving described. Be realistic.`;

  const text = await aiCall(prompt, system);
  const clean = text.replace(/```json|```/g, '').trim();
  return JSON.parse(clean);
}

// ─── Navigation ───────────────────────────────────────────────────────────────
function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('page-' + id)?.classList.add('active');
  document.querySelector(`.nav-btn[data-page="${id}"]`)?.classList.add('active');
  const renders = { home: renderHome, diary: renderDiary, habits: renderHabits, progress: renderProgress, settings: renderSettings };
  renders[id]?.();
}

// ─── Onboarding ───────────────────────────────────────────────────────────────
function initOnboarding() {
  const el = document.getElementById('onboarding');
  if (!el) return;

  // Tab switching
  document.querySelectorAll('.ob-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.ob-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      document.querySelectorAll('.ob-panel').forEach(p => p.classList.add('hidden'));
      document.getElementById('ob-' + tab.dataset.tab)?.classList.remove('hidden');
    });
  });

  // Gender selection
  document.querySelectorAll('.ob-seg-btn[data-gender]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.ob-seg-btn[data-gender]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // Activity selection
  document.querySelectorAll('.ob-act-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.ob-act-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  // Sign up
  document.getElementById('ob-signup-btn')?.addEventListener('click', () => {
    const name = document.getElementById('ob-name')?.value.trim();
    const weight = parseFloat(document.getElementById('ob-weight')?.value);
    const height = parseFloat(document.getElementById('ob-height')?.value);
    const age = parseInt(document.getElementById('ob-age')?.value);
    const gender = document.querySelector('.ob-seg-btn[data-gender].active')?.dataset.gender;
    const activity = document.querySelector('.ob-act-btn.active')?.dataset.activity;
    const pin = document.getElementById('ob-pin')?.value.trim();

    const err = document.getElementById('ob-signup-err');

    if (!name || !weight || !height || !age || !gender || !activity) {
      err.textContent = 'Please fill in all fields.'; return;
    }
    if (pin && pin.length < 4) { err.textContent = 'PIN must be at least 4 digits.'; return; }

    const profile = { name, weight, height, age, gender, activity, pin: pin || null, units: 'imperial' };
    data.profile = profile;
    data.settings.units = 'imperial';
    data.goals = calcTDEE(profile);
    save();
    el.classList.add('hidden');
    showPage('home');
    toast(`Welcome, ${name}! Goals calculated ✓`);
  });

  // Login
  document.getElementById('ob-login-btn')?.addEventListener('click', () => {
    const pin = document.getElementById('ob-login-pin')?.value.trim();
    const err = document.getElementById('ob-login-err');
    if (!data.profile) { err.textContent = 'No account found. Please sign up first.'; return; }
    if (data.profile.pin && data.profile.pin !== pin) { err.textContent = 'Incorrect PIN.'; return; }
    el.classList.add('hidden');
    showPage('home');
  });
}

// ─── Home Page ────────────────────────────────────────────────────────────────
function renderHome() {
  const day = today();
  const goals = data.goals;
  const nutrition = sumNutrition(day.meals);
  const profile = data.profile;

  // Greeting
  const h = new Date().getHours();
  const greeting = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = profile?.name?.split(' ')[0] || '';
  document.getElementById('h-greeting').textContent = greeting + (firstName ? ', ' + firstName : '');
  document.getElementById('h-date').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  // Score
  let done = 0, total = 3;
  if (nutrition.calories >= goals.calories * 0.7 && nutrition.calories <= goals.calories * 1.15) done++;
  if (day.water >= goals.water * 0.9) done++;
  const habits = data.habits.filter(h => shouldShowHabit(h, getTodayKey()));
  total += habits.length;
  done += habits.filter(h => day.habits[h.id]?.done).length;
  document.getElementById('h-score').textContent = total ? Math.round(done / total * 100) : 0;

  // Donut chart
  drawDonut(nutrition, goals);

  // Water
  renderWater(day, goals);

  // Stats
  const wLabel = imperial() ? 'lbs' : 'kg';
  const sleepGoal = 8;
  document.getElementById('h-sleep-val').textContent = day.sleep != null ? day.sleep + 'h' : '--';
  document.getElementById('h-weight-val').textContent = day.weight != null ? day.weight + ' ' + wLabel : '--';
  document.getElementById('h-steps-val').textContent = day.steps ? day.steps.toLocaleString() : '--';
  document.getElementById('h-sleep-goal').textContent = 'goal ' + sleepGoal + 'h';
  document.getElementById('h-steps-goal').textContent = 'goal ' + (goals.steps || 8000).toLocaleString();

  // Quick log unit labels
  document.getElementById('weight-unit-label').textContent = wLabel;

  // Meals preview
  const mealEl = document.getElementById('meal-preview');
  const recent = day.meals.slice(-3);
  mealEl.innerHTML = recent.length ? recent.map(m => mealRow(m)).join('') :
    `<div class="empty"><div class="empty-icon">🍽</div><div class="empty-text">Log your first meal above</div></div>`;

  // Habit preview
  const habitEl = document.getElementById('habit-preview');
  const todayHabits = data.habits.filter(h => shouldShowHabit(h, getTodayKey()));
  habitEl.innerHTML = todayHabits.length ? todayHabits.map(h => {
    const done = !!day.habits[h.id]?.done;
    const streak = getStreak(data.days, h.id);
    return `<div class="habit-item">
      <button class="habit-check ${done ? 'done' : ''}" onclick="toggleHabit('${h.id}')"></button>
      <span style="font-size:14px">${h.icon} ${h.name}</span>
      <span class="habit-streak" style="margin-left:auto">${streak > 0 ? '🔥 ' + streak : ''}</span>
    </div>`;
  }).join('') : `<div class="empty"><div class="empty-text">No habits scheduled today</div></div>`;
}

function mealRow(m) {
  const icons = ['🥣','🥗','🍽','🍎','☕','🍌','🥩','🍜'];
  const icon = icons[Math.abs(m.id % icons.length)] || '🍽';
  return `<div class="meal-item fade-in">
    <div class="meal-icon">${icon}</div>
    <div class="meal-info">
      <div class="meal-name">${m.name}</div>
      <div class="meal-macros">${Math.round(m.protein)}g P · ${Math.round(m.fat)}g F · ${Math.round(m.carbs)}g C</div>
    </div>
    <div class="meal-cal">${Math.round(m.calories)} kcal</div>
  </div>`;
}

// ─── Donut Chart ──────────────────────────────────────────────────────────────
function drawDonut(nutrition, goals) {
  const canvas = document.getElementById('donut-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const size = canvas.width;
  const cx = size / 2, cy = size / 2, r = size / 2 - 10;
  ctx.clearRect(0, 0, size, size);

  const kcal = Math.round(nutrition.calories);
  const protein = Math.round(nutrition.protein);
  const fat = Math.round(nutrition.fat);
  const total = kcal + protein * 4 + fat * 9; // rough energy weighting for display

  const segments = [
    { val: kcal, color: '#7c6ff7', label: 'Calories', unit: 'kcal', goal: goals.calories },
    { val: protein, color: '#3ecf8e', label: 'Protein', unit: 'g', goal: goals.protein },
    { val: fat, color: '#f5a623', label: 'Fat', unit: 'g', goal: goals.fat }
  ];

  // Draw background ring
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 12;
  ctx.stroke();

  if (total > 0) {
    let angle = -Math.PI / 2;
    // Use proportional calories for arc size
    const arcVals = [
      nutrition.calories / Math.max(goals.calories, 1),
      (nutrition.protein * 4) / Math.max(goals.calories, 1),
      (nutrition.fat * 9) / Math.max(goals.calories, 1)
    ];
    const arcTotal = arcVals.reduce((a, b) => a + b, 0) || 1;

    segments.forEach((seg, i) => {
      const sweep = (arcVals[i] / arcTotal) * Math.PI * 2;
      if (sweep > 0.01) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, angle, angle + sweep);
        ctx.strokeStyle = seg.color;
        ctx.lineWidth = 12;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
      angle += sweep;
    });
  }

  // Center text
  ctx.fillStyle = '#f0f0f8';
  ctx.font = `600 18px 'DM Sans', sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(Math.round(nutrition.calories), cx, cy - 8);
  ctx.fillStyle = '#55556a';
  ctx.font = `400 11px 'DM Sans', sans-serif`;
  ctx.fillText('kcal today', cx, cy + 10);

  // Legend
  const legendEl = document.getElementById('donut-legend');
  if (legendEl) {
    legendEl.innerHTML = segments.map(s => `
      <div class="legend-item">
        <div class="legend-dot" style="background:${s.color}"></div>
        <span class="legend-label">${s.label}</span>
        <span class="legend-val">${s.val}${s.unit === 'kcal' ? '' : 'g'}</span>
        <span class="legend-goal">/ ${s.goal}${s.unit}</span>
      </div>
    `).join('');
  }
}

// ─── Water ────────────────────────────────────────────────────────────────────
function renderWater(day, goals) {
  const unit = imperial() ? 'oz' : 'ml';
  const pct = Math.min(day.water / (goals.water || 1) * 100, 100);
  const el = document.getElementById('water-section');
  if (!el) return;
  el.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
      <span style="font-size:14px;font-weight:500">Water intake</span>
      <span style="font-size:13px;color:var(--text3)">${day.water} / ${goals.water} ${unit}</span>
    </div>
    <div class="pbar"><div class="pbar-fill" style="width:${pct.toFixed(0)}%;background:var(--blue)"></div></div>
    <div class="water-input-row">
      <input class="water-num-input" id="water-add-input" type="number" min="0" step="${imperial() ? 8 : 250}" placeholder="${imperial() ? '8' : '250'}">
      <span class="water-unit-label">${unit}</span>
      <button class="btn btn-sm" onclick="addWater()">+ Add</button>
      <button class="btn btn-sm btn-ghost" onclick="resetWater()">Reset</button>
    </div>
    <div style="font-size:11px;color:var(--text3);margin-top:6px">Goal auto-calculated from your weight (${weightDisplay(data.profile?.weight || 0, units())} ÷ 2)</div>
  `;
}

window.addWater = function() {
  const val = parseFloat(document.getElementById('water-add-input')?.value);
  if (!val || val <= 0) { toast('Enter an amount'); return; }
  today().water = Math.round((today().water || 0) + val);
  save(); renderHome(); renderDiary();
  toast(`+ ${val} ${imperial() ? 'oz' : 'ml'} water logged`);
};
window.resetWater = function() { today().water = 0; save(); renderHome(); };

// ─── Food Logging ─────────────────────────────────────────────────────────────
async function logFood(description, inputEl, btnEl) {
  if (!description.trim()) return;
  inputEl.disabled = true;
  btnEl.innerHTML = '<span class="spinner"></span>';
  try {
    const entry = await parseFood(description);
    const day = today();
    day.meals.push({ ...entry, time: new Date().toISOString(), id: Date.now() });
    save();
    inputEl.value = '';
    renderHome(); renderDiary();
    toast(`✓ ${entry.name} — ${Math.round(entry.calories)} kcal`);
  } catch(e) {
    console.error('Food parse error:', e);
    toast('⚠ Could not parse. Try again or be more specific.');
  } finally {
    inputEl.disabled = false;
    btnEl.textContent = 'Log';
    inputEl.focus();
  }
}

function wireFoodInput(inputId, btnId) {
  const input = document.getElementById(inputId);
  const btn = document.getElementById(btnId);
  if (!input || !btn) return;
  btn.addEventListener('click', () => logFood(input.value, input, btn));
  input.addEventListener('keydown', e => { if (e.key === 'Enter') logFood(input.value, input, btn); });
}

// ─── Habits ───────────────────────────────────────────────────────────────────
window.toggleHabit = function(id) {
  const day = today();
  if (!day.habits[id]) day.habits[id] = { done: false };
  day.habits[id].done = !day.habits[id].done;
  save(); renderHabits(); renderHome();
};

function renderHabits() {
  const el = document.getElementById('habits-content');
  if (!el) return;
  const day = today();
  const todayKey = getTodayKey();

  el.innerHTML = data.habits.map(h => {
    const show = shouldShowHabit(h, todayKey);
    const done = !!day.habits[h.id]?.done;
    const streak = getStreak(data.days, h.id);
    const best = getBestStreak(data.days, h.id);
    const repeatLabel = h.repeat === 'weekly'
      ? 'Weekly · ' + (h.days?.map(d => ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][d]).join(', ') || 'every day')
      : 'Daily';
    return `
      <div class="habit-card">
        <button class="habit-check ${done && show ? 'done' : ''}" ${!show ? 'disabled style="opacity:.4"' : ''} onclick="toggleHabit('${h.id}')"></button>
        <div class="habit-info">
          <div class="habit-name-text">${h.icon} ${h.name}</div>
          <div class="habit-meta">${repeatLabel} · Best: ${best}d</div>
        </div>
        <div style="display:flex;align-items:center;gap:10px">
          <div style="text-align:center">
            <div class="habit-streak">${streak > 0 ? '🔥 ' + streak : '—'}</div>
            <div style="font-size:9px;color:var(--text3)">streak</div>
          </div>
          <button class="btn-icon" onclick="deleteHabit('${h.id}')" title="Delete">🗑</button>
        </div>
      </div>
    `;
  }).join('') + `
    <div style="margin:4px 16px 12px">
      <button class="btn" style="width:100%" onclick="openAddHabit()">+ Add habit</button>
    </div>
  `;
}

window.deleteHabit = function(id) {
  if (!confirm('Delete this habit?')) return;
  data.habits = data.habits.filter(h => h.id !== id);
  save(); renderHabits(); renderHome();
};

window.openAddHabit = function() {
  document.getElementById('habit-modal').classList.add('open');
  document.getElementById('hm-name').value = '';
  document.getElementById('hm-icon').value = '⭐';
  document.querySelectorAll('.hm-repeat-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('.hm-repeat-btn[data-repeat="daily"]').classList.add('active');
  document.getElementById('hm-days-wrap').style.display = 'none';
  document.querySelectorAll('.day-pill').forEach(p => p.classList.remove('active'));
};

window.closeHabitModal = function() {
  document.getElementById('habit-modal').classList.remove('open');
};

window.saveHabit = function() {
  const name = document.getElementById('hm-name')?.value.trim();
  const icon = document.getElementById('hm-icon')?.value.trim() || '⭐';
  const repeat = document.querySelector('.hm-repeat-btn.active')?.dataset.repeat || 'daily';
  const days = [...document.querySelectorAll('.day-pill.active')].map(p => parseInt(p.dataset.day));
  if (!name) { toast('Enter a habit name'); return; }
  data.habits.push({ id: 'h' + Date.now(), name, icon, repeat, days });
  save(); closeHabitModal(); renderHabits(); renderHome();
  toast('✓ Habit added');
};

// ─── Diary ────────────────────────────────────────────────────────────────────
function renderDiary() {
  const el = document.getElementById('diary-content');
  if (!el) return;
  const day = today();
  const nutrition = sumNutrition(day.meals);
  const goals = data.goals;

  const macros = [
    { key:'calories', label:'Calories', unit:'kcal', color:'#7c6ff7', goal:goals.calories },
    { key:'protein',  label:'Protein',  unit:'g',    color:'#3ecf8e', goal:goals.protein },
    { key:'fat',      label:'Fat',      unit:'g',    color:'#f5a623', goal:goals.fat },
    { key:'carbs',    label:'Carbs',    unit:'g',    color:'#4fa3e0', goal:goals.carbs },
    { key:'fiber',    label:'Fiber',    unit:'g',    color:'#3ecf8e', goal:30 },
    { key:'sugar',    label:'Sugar',    unit:'g',    color:'#f25c5c', goal:50 },
    { key:'sodium',   label:'Sodium',   unit:'mg',   color:'#9090a8', goal:2300 }
  ];

  const groups = [
    { label:'Breakfast', minH:0,  maxH:10 },
    { label:'Lunch',     minH:10, maxH:15 },
    { label:'Dinner',    minH:15, maxH:20 },
    { label:'Snacks',    minH:20, maxH:24 }
  ];
  groups.forEach(g => { g.items = day.meals.filter(m => { const h = new Date(m.time).getHours(); return h >= g.minH && h < g.maxH; }); });

  el.innerHTML = `
    <div class="card">
      ${macros.map(m => {
        const val = nutrition[m.key] || 0;
        const pct = m.goal ? Math.min(val / m.goal * 100, 100) : 0;
        return `<div class="pbar-wrap">
          <div class="pbar-label"><span>${m.label}</span><span>${Math.round(val)} / ${m.goal} ${m.unit}</span></div>
          <div class="pbar"><div class="pbar-fill" style="width:${pct.toFixed(0)}%;background:${m.color}"></div></div>
        </div>`;
      }).join('')}
    </div>
    ${groups.filter(g => g.items.length).map(g => `
      <div class="diary-group">
        <div class="diary-group-header">
          <span class="diary-group-title">${g.label}</span>
          <span style="font-size:12px;color:var(--text3)">${Math.round(g.items.reduce((s,m) => s+m.calories,0))} kcal</span>
        </div>
        ${g.items.map(m => `
          <div class="diary-food-row">
            <div>
              <div class="diary-food-name">${m.name} <span class="badge badge-${m.confidence||'medium'}">${m.confidence||''}</span></div>
              <div class="diary-food-macros">${Math.round(m.protein)}g P · ${Math.round(m.fat)}g F · ${Math.round(m.carbs)}g C · ${Math.round(m.fiber||0)}g fiber · ${Math.round(m.sodium||0)}mg sodium</div>
            </div>
            <div style="display:flex;align-items:center;gap:6px">
              <span style="font-size:13px;font-weight:500;color:var(--text2)">${Math.round(m.calories)}</span>
              <button class="btn-icon" onclick="deleteMeal(${m.id})">×</button>
            </div>
          </div>
        `).join('')}
      </div>
    `).join('') || `<div class="empty"><div class="empty-icon">📓</div><div class="empty-text">Log food above to see it here</div></div>`}
    <div style="height:16px"></div>
  `;
}

window.deleteMeal = function(id) {
  today().meals = today().meals.filter(m => m.id !== id);
  save(); renderDiary(); renderHome();
  toast('Meal removed');
};

// ─── Progress ─────────────────────────────────────────────────────────────────
function renderProgress() {
  const el = document.getElementById('progress-content');
  if (!el) return;
  const keys = getWeekKeys();
  const goals = data.goals;
  const cals = keys.map(k => sumNutrition((data.days[k] || createEmptyDay()).meals).calories);
  const labels = keys.map(k => new Date(k + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 1));
  const maxCal = Math.max(...cals, goals.calories, 1);
  const weekTotal = cals.reduce((a, b) => a + b, 0);
  const weekProtein = keys.reduce((s, k) => s + sumNutrition((data.days[k] || createEmptyDay()).meals).protein, 0);

  el.innerHTML = `
    <div class="slabel" style="padding-top:20px">This week</div>
    <div class="card">
      <div class="week-bars">
        ${cals.map((c, i) => {
          const h = Math.max(c / maxCal * 60, c > 0 ? 4 : 0);
          const isToday = i === 6;
          return `<div class="week-bar-col">
            <div class="week-bar-outer">
              <div class="week-bar-fill" style="height:${h.toFixed(0)}px;background:${isToday ? 'var(--accent)' : 'var(--bg4)'}"></div>
            </div>
            <div class="week-bar-day" style="color:${isToday ? 'var(--accent)' : 'var(--text3)'}">${labels[i]}</div>
          </div>`;
        }).join('')}
      </div>
      <div style="font-size:11px;color:var(--text3);margin-top:8px">Goal: ${goals.calories} kcal/day</div>
    </div>
    <div class="stat-grid">
      <div class="stat-box"><div class="stat-name">Week calories</div><div class="stat-value">${Math.round(weekTotal).toLocaleString()}</div><div class="stat-meta">kcal total</div></div>
      <div class="stat-box"><div class="stat-name">Week protein</div><div class="stat-value">${Math.round(weekProtein)}g</div><div class="stat-meta">total</div></div>
      <div class="stat-box"><div class="stat-name">Daily avg</div><div class="stat-value">${Math.round(weekTotal / 7)}</div><div class="stat-meta">kcal / day</div></div>
      <div class="stat-box"><div class="stat-name">Calorie goal</div><div class="stat-value">${goals.calories}</div><div class="stat-meta">kcal target</div></div>
    </div>
    <div style="height:16px"></div>
  `;
}

// ─── Settings ─────────────────────────────────────────────────────────────────
function renderSettings() {
  const s = data.settings;
  const p = data.profile;
  const g = data.goals;
  if (!p) return;

  document.getElementById('s-name').textContent = p.name;
  document.getElementById('s-bmi').textContent = 'BMI info';
  document.getElementById('s-height-val').textContent = heightDisplay(p.height, units());
  document.getElementById('s-weight-val').textContent = weightDisplay(p.weight, units());
  document.getElementById('s-age-val').textContent = p.age + ' yrs';
  document.getElementById('s-gender-val').textContent = p.gender;
  document.getElementById('s-activity-val').textContent = p.activity;
  document.getElementById('s-cal-goal').textContent = g.calories + ' kcal';
  document.getElementById('s-protein-goal').textContent = g.protein + 'g';
  document.getElementById('s-fat-goal').textContent = g.fat + 'g';
  document.getElementById('s-water-goal').textContent = waterDisplay(g.water, units());
  document.getElementById('s-units-btn').textContent = imperial() ? 'Imperial (lbs, oz)' : 'Metric (kg, ml)';
  const notifToggle = document.getElementById('notif-toggle');
  if (notifToggle) notifToggle.className = 'toggle' + (s.notificationsEnabled ? ' on' : '');
}

window.toggleUnits = function() {
  const was = data.settings.units;
  data.settings.units = was === 'imperial' ? 'metric' : 'imperial';
  // Convert profile values
  if (data.profile) {
    if (was === 'imperial') {
      data.profile.weight = +(data.profile.weight * 0.453592).toFixed(1);
      data.profile.height = Math.round(data.profile.height * 2.54);
    } else {
      data.profile.weight = +(data.profile.weight / 0.453592).toFixed(1);
      data.profile.height = Math.round(data.profile.height / 2.54);
    }
    data.profile.units = data.settings.units;
    data.goals = calcTDEE(data.profile);
  }
  save(); renderSettings(); renderHome();
  toast('Switched to ' + (imperial() ? 'Imperial' : 'Metric'));
};

window.editProfile = function() {
  const p = data.profile;
  const newWeight = parseFloat(prompt(`Update weight (${imperial() ? 'lbs' : 'kg'}):`, p.weight));
  if (!isNaN(newWeight) && newWeight > 0) {
    p.weight = newWeight;
    data.goals = calcTDEE(p);
    save(); renderSettings(); renderHome();
    toast('✓ Profile updated, goals recalculated');
  }
};

window.toggleNotifications = async function() {
  if (!data.settings.notificationsEnabled) {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { toast('Notifications blocked in browser settings'); return; }
    data.settings.notificationsEnabled = true;
  } else {
    data.settings.notificationsEnabled = false;
  }
  save(); renderSettings();
};

// ─── Quick logs ───────────────────────────────────────────────────────────────
window.logSleep = function() {
  const val = parseFloat(document.getElementById('sleep-input')?.value);
  if (!val || val < 0 || val > 24) { toast('Enter valid hours'); return; }
  today().sleep = val; save(); renderHome(); toast('✓ Sleep logged');
};
window.logWeight = function() {
  const val = parseFloat(document.getElementById('weight-quick-input')?.value);
  if (!val || val <= 0) { toast('Enter a valid weight'); return; }
  today().weight = val; save(); renderHome(); toast('✓ Weight logged');
};
window.logSteps = function() {
  const val = parseInt(document.getElementById('steps-input')?.value);
  if (!val || val < 0) { toast('Enter valid steps'); return; }
  today().steps = val; save(); renderHome(); toast('✓ Steps logged');
};

// ─── Boot ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => showPage(btn.dataset.page));
  });

  wireFoodInput('food-input', 'food-btn');
  wireFoodInput('food-input-diary', 'food-btn-diary');

  document.getElementById('header-date').textContent =
    new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  // Habit modal repeat toggle
  document.querySelectorAll('.hm-repeat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.hm-repeat-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('hm-days-wrap').style.display = btn.dataset.repeat === 'weekly' ? 'block' : 'none';
    });
  });
  document.querySelectorAll('.day-pill').forEach(p => {
    p.addEventListener('click', () => p.classList.toggle('active'));
  });

  // SW
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

  // Check onboarding
  if (!data.profile) {
    document.getElementById('onboarding').classList.remove('hidden');
    initOnboarding();
  } else {
    document.getElementById('onboarding').classList.add('hidden');
    showPage('home');
  }
});
