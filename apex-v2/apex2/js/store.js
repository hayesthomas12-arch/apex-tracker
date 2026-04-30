// Apex v2 — Data Store

export function getTodayKey() {
  return new Date().toISOString().split('T')[0];
}

export function getWeekKeys() {
  const keys = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    keys.push(d.toISOString().split('T')[0]);
  }
  return keys;
}

export function createEmptyDay() {
  return { meals: [], water: 0, sleep: null, weight: null, steps: 0, habits: {}, notes: '' };
}

export function sumNutrition(meals) {
  return meals.reduce((a, m) => ({
    calories: a.calories + (m.calories || 0),
    protein: a.protein + (m.protein || 0),
    fat: a.fat + (m.fat || 0),
    carbs: a.carbs + (m.carbs || 0),
    fiber: a.fiber + (m.fiber || 0),
    sugar: a.sugar + (m.sugar || 0),
    sodium: a.sodium + (m.sodium || 0)
  }), { calories: 0, protein: 0, fat: 0, carbs: 0, fiber: 0, sugar: 0, sodium: 0 });
}

export function getStreak(days, habitId) {
  const sorted = Object.keys(days).sort().reverse();
  let streak = 0;
  for (const k of sorted) {
    if (days[k]?.habits?.[habitId]?.done) streak++;
    else break;
  }
  return streak;
}

export function getBestStreak(days, habitId) {
  const sorted = Object.keys(days).sort();
  let best = 0, cur = 0;
  for (const k of sorted) {
    if (days[k]?.habits?.[habitId]?.done) { cur++; best = Math.max(best, cur); }
    else cur = 0;
  }
  return best;
}

export function shouldShowHabit(habit, dateKey) {
  if (habit.repeat === 'daily') return true;
  if (habit.repeat === 'weekly') {
    const day = new Date(dateKey + 'T12:00:00').getDay(); // 0=Sun
    return (habit.days || [0,1,2,3,4,5,6]).includes(day);
  }
  return true;
}

export function loadData() {
  try {
    const raw = localStorage.getItem('apex_v2');
    return raw ? JSON.parse(raw) : defaultData();
  } catch { return defaultData(); }
}

export function saveData(data) {
  localStorage.setItem('apex_v2', JSON.stringify(data));
}

function defaultData() {
  return {
    profile: null, // null = not onboarded
    settings: {
      units: 'imperial',
      githubToken: null,
      gistId: null,
      notificationsEnabled: false,
      reminderTime: '20:00'
    },
    goals: { calories: 2000, protein: 150, fat: 65, carbs: 250, water: 64 },
    habits: [
      { id: 'h1', name: 'Exercise', icon: '🏃', repeat: 'daily', days: [] },
      { id: 'h2', name: 'Take vitamins', icon: '💊', repeat: 'daily', days: [] },
      { id: 'h3', name: 'Read', icon: '📖', repeat: 'daily', days: [] }
    ],
    days: {}
  };
}
