// TDEE & Nutrition Goal Calculator

export function calcTDEE(profile) {
  const { weight, height, age, gender, units, activity } = profile;

  // Convert to metric for Mifflin-St Jeor
  const weightKg = units === 'imperial' ? weight * 0.453592 : weight;
  const heightCm = units === 'imperial' ? height * 2.54 : height;

  // Mifflin-St Jeor BMR
  let bmr;
  if (gender === 'male') {
    bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + 5;
  } else if (gender === 'female') {
    bmr = 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
  } else {
    // Other: average of both
    const male = 10 * weightKg + 6.25 * heightCm - 5 * age + 5;
    const female = 10 * weightKg + 6.25 * heightCm - 5 * age - 161;
    bmr = (male + female) / 2;
  }

  const activityMultipliers = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    veryActive: 1.9
  };
  const tdee = Math.round(bmr * (activityMultipliers[activity] || 1.55));

  // Macro split: 30% protein, 25% fat, 45% carbs
  const protein = Math.round((tdee * 0.30) / 4); // 4 kcal/g
  const fat = Math.round((tdee * 0.25) / 9);     // 9 kcal/g
  const carbs = Math.round((tdee * 0.45) / 4);   // 4 kcal/g

  // Water: bodyweight in lbs / 2 = oz; or weight in kg * 35 = ml
  let water;
  if (units === 'imperial') {
    water = Math.round(weight / 2); // oz
  } else {
    water = Math.round(weightKg * 35); // ml
  }

  return { calories: tdee, protein, fat, carbs, water };
}

export function calcBMI(profile) {
  const { weight, height, units } = profile;
  const weightKg = units === 'imperial' ? weight * 0.453592 : weight;
  const heightM = units === 'imperial' ? height * 0.0254 : height / 100;
  return (weightKg / (heightM * heightM)).toFixed(1);
}

export function heightDisplay(height, units) {
  if (units === 'imperial') {
    const ft = Math.floor(height / 12);
    const inch = height % 12;
    return `${ft}'${inch}"`;
  }
  return `${height} cm`;
}

export function weightDisplay(weight, units) {
  return units === 'imperial' ? `${weight} lbs` : `${weight} kg`;
}

export function waterDisplay(water, units) {
  return units === 'imperial' ? `${water} oz` : `${water} ml`;
}
