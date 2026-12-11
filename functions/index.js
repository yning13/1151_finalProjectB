import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { onDocumentWritten } from "firebase-functions/v2/firestore";

const REGION = "asia-east1";
const DATABASE_ID = "wellness";
const app = initializeApp();
const db = getFirestore(app, DATABASE_ID);
const NUTRIENTS = ["calories", "protein", "carbs", "fat"];

function mealNutrients(meal) {
  const total = Object.fromEntries(NUTRIENTS.map((key) => [key, 0]));
  for (const item of meal.items || []) {
    const baseAmount = Number(item.baseAmount) || 0;
    const amount = Number(item.amount) || 0;
    const factor = Number(item.unitConversionFactor) || 1;
    if (baseAmount <= 0 || amount <= 0 || !item.nutrientsPerBase) continue;
    const multiplier = (amount * factor) / baseAmount;
    for (const key of NUTRIENTS) {
      total[key] += (Number(item.nutrientsPerBase[key]) || 0) * multiplier;
    }
  }
  return total;
}

async function refreshDailySummary(uid, localDate) {
  const userRef = db.collection("users").doc(uid);
  const mealsQuery = userRef.collection("meals").where("localDate", "==", localDate);
  const workoutsQuery = userRef.collection("workouts").where("localDate", "==", localDate);
  const summaryRef = userRef.collection("dailySummaries").doc(localDate);

  await db.runTransaction(async (transaction) => {
    const [mealSnapshot, workoutSnapshot, existingSummary] = await Promise.all([
      transaction.get(mealsQuery),
      transaction.get(workoutsQuery),
      transaction.get(summaryRef),
    ]);
    const meals = mealSnapshot.docs.map((snapshot) => snapshot.data()).filter((meal) => meal.confirmed === true);
    const workouts = workoutSnapshot.docs.map((snapshot) => snapshot.data());
    if (meals.length === 0 && workouts.length === 0) {
      if (existingSummary.exists) transaction.delete(summaryRef);
      return;
    }

    const nutrients = Object.fromEntries(NUTRIENTS.map((key) => [key, 0]));
    for (const meal of meals) {
      const mealTotal = mealNutrients(meal);
      for (const key of NUTRIENTS) nutrients[key] += mealTotal[key];
    }
    transaction.set(summaryRef, {
      localDate,
      mealCount: meals.length,
      calories: nutrients.calories,
      protein: nutrients.protein,
      carbs: nutrients.carbs,
      fat: nutrients.fat,
      workoutCount: workouts.length,
      workoutMinutes: workouts.reduce((sum, workout) => sum + (Number(workout.durationMinutes) || 0), 0),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });
}

export const refreshMealDaySummary = onDocumentWritten(
  { document: "users/{uid}/meals/{recordId}", database: DATABASE_ID, region: REGION },
  async (event) => {
    const uid = event.params.uid;
    const dates = new Set([
      event.data?.before.exists ? event.data.before.data().localDate : null,
      event.data?.after.exists ? event.data.after.data().localDate : null,
    ].filter(Boolean));
    await Promise.all([...dates].map((localDate) => refreshDailySummary(uid, localDate)));
  },
);

export const refreshWorkoutDaySummary = onDocumentWritten(
  { document: "users/{uid}/workouts/{recordId}", database: DATABASE_ID, region: REGION },
  async (event) => {
    const uid = event.params.uid;
    const dates = new Set([
      event.data?.before.exists ? event.data.before.data().localDate : null,
      event.data?.after.exists ? event.data.after.data().localDate : null,
    ].filter(Boolean));
    await Promise.all([...dates].map((localDate) => refreshDailySummary(uid, localDate)));
  },
);
