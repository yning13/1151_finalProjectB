export const NUTRIENT_KEYS = ["calories", "protein", "carbs", "fat"];

export function getDateInTimezone(date = new Date(), timezone = "Asia/Taipei") {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function shiftLocalDate(localDate, days) {
  const [year, month, day] = localDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days, 12));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

export function calculateItem(item) {
  const base = Number(item.baseAmount) || 0;
  const amount = Number(item.amount) || 0;
  const unitConversionFactor = Number(item.unitConversionFactor) || 1;
  const scale = base > 0 ? (amount * unitConversionFactor) / base : 0;
  const nutrients = item.nutrientsPerBase || {};
  return Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, (Number(nutrients[key]) || 0) * scale]));
}

export function calculateMeal(meal) {
  return (meal.items || []).reduce((sum, item) => {
    const totals = calculateItem(item);
    for (const key of NUTRIENT_KEYS) sum[key] += totals[key];
    return sum;
  }, Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, 0])));
}

export function getDailySummary(state, localDate) {
  const meals = (state.meals || []).filter((meal) => meal.localDate === localDate && meal.confirmed === true);
  const workouts = (state.workouts || []).filter((workout) => workout.localDate === localDate);
  const nutrients = meals.reduce((sum, meal) => {
    const total = calculateMeal(meal);
    for (const key of NUTRIENT_KEYS) sum[key] += total[key];
    return sum;
  }, Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, 0])));
  return {
    nutrients,
    meals,
    workouts,
    workoutMinutes: workouts.reduce((sum, workout) => sum + Number(workout.durationMinutes || 0), 0),
  };
}

export function getRemaining(target, consumed) {
  const delta = (Number(target) || 0) - (Number(consumed) || 0);
  return { value: Math.abs(delta), isOver: delta < 0 };
}

export function formatDateLabel(localDate, options = { weekday: "short", month: "long", day: "numeric" }) {
  const [year, month, day] = localDate.split("-").map(Number);
  return new Intl.DateTimeFormat("zh-TW", options).format(new Date(year, month - 1, day, 12));
}

export function makeId(prefix = "item") {
  return `${prefix}_${globalThis.crypto?.randomUUID?.() || `${Date.now()}_${Math.random().toString(36).slice(2, 9)}`}`;
}

export function makeCatalogItem(food, amount = food.baseAmount, source = "catalog", unitOption = null) {
  const selectedUnit = unitOption || { label: food.unit, baseUnitsPerUnit: 1 };
  return {
    id: makeId("food"),
    foodId: food.id,
    name: food.name,
    amount: Number(amount),
    unit: selectedUnit.label,
    unitConversionFactor: Number(selectedUnit.baseUnitsPerUnit) || 1,
    baseAmount: food.baseAmount,
    nutrientsPerBase: {
      calories: food.calories,
      protein: food.protein,
      carbs: food.carbs,
      fat: food.fat,
    },
    nutritionSource: food.nutritionSource || "來源未核實",
    nutritionDatasetVersion: food.nutritionDatasetVersion || null,
    source,
    aiEstimate: source === "ai" ? { estimatedAmount: Number(amount), estimatedUnit: selectedUnit.label, note: "模擬影像辨識候選" } : null,
  };
}
