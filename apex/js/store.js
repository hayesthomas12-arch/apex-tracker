// Apex - Core App State & Data Management

export const DEFAULT_GOALS = {
  calories: 2000,
  protein: 150,
  fat: 65,
  carbs: 250,
  water: 64, // oz
  sleep: 8,  // hours
  weight: null,
  steps: 8000
};

export const DEFAULT_HABITS = [
  { id: 'water', name: 'Drink water goal', icon: '💧' },
  { id: 'exercise', name: '30 min exercise', icon: '🏃' },
  { id: 'vitamins', name: 'Take vitamins', icon: '💊' },
  { id: 'sleep', name: 'Sleep on time', icon: '🌙' }
];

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
  return {
    meals: [],
    water: 0,
    sleep: null,
    weight: null,
    steps: 0,
    habits: {},
    notes: ''
  };
}

export function sumNutrition(meals) {
  return meals.reduce((acc, m) => ({
    calories: acc.calories + (m.calories || 0),
    protein: acc.protein + (m.protein || 0),
    fat: acc.fat + (m.fat || 0),
    carbs: acc.carbs + (m.carbs || 0),
    fiber: acc.fiber + (m.fiber || 0),
    sugar: acc.sugar + (m.sugar || 0),
    sodium: acc.sodium + (m.sodium || 0)
  }), { calories: 0, protein: 0, fat: 0, carbs: 0, fiber: 0, sugar: 0, sodium: 0 });
}

export function getStreak(days, dateKeys, habitId) {
  let streak = 0;
  const sorted = [...dateKeys].sort().reverse();
  for (const k of sorted) {
    if (days[k]?.habits?.[habitId]) streak++;
    else break;
  }
  return streak;
}

export function loadLocalData() {
  try {
    const raw = localStorage.getItem('apex_data');
    return raw ? JSON.parse(raw) : initData();
  } catch { return initData(); }
}

export function saveLocalData(data) {
  localStorage.setItem('apex_data', JSON.stringify(data));
}

function initData() {
  return {
    settings: {
      units: 'imperial',
      gistId: null,
      githubToken: null,
      notificationsEnabled: false,
      reminderTime: '20:00',
      habits: DEFAULT_HABITS,
      goals: { ...DEFAULT_GOALS }
    },
    days: {}
  };
}
