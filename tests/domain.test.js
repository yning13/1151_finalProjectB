import test from "node:test";
import assert from "node:assert/strict";
import { calculateItem, calculateMeal, getDailySummary, getDateInTimezone, getRemaining, shiftLocalDate } from "../src/domain.js";

test("scales catalog nutrition by entered portion", () => {
  const item = { amount: 150, baseAmount: 100, nutrientsPerBase: { calories: 200, protein: 20, carbs: 10, fat: 5 } };
  assert.deepEqual(calculateItem(item), { calories: 300, protein: 30, carbs: 15, fat: 7.5 });
});

test("calculates meal totals and daily summary from confirmed records only", () => {
  const state = {
    meals: [
      { id: "a", localDate: "2026-12-04", time: "08:00", confirmed: true, items: [{ amount: 100, baseAmount: 100, nutrientsPerBase: { calories: 120, protein: 5, carbs: 20, fat: 2 } }] },
      { id: "b", localDate: "2026-12-04", time: "09:00", confirmed: false, items: [{ amount: 100, baseAmount: 100, nutrientsPerBase: { calories: 999, protein: 9, carbs: 9, fat: 9 } }] },
      { id: "c", localDate: "2026-12-03", time: "12:00", confirmed: true, items: [{ amount: 100, baseAmount: 100, nutrientsPerBase: { calories: 500, protein: 2, carbs: 3, fat: 4 } }] },
    ],
    workouts: [
      { id: "w1", localDate: "2026-12-04", time: "18:00", durationMinutes: 30 },
      { id: "w2", localDate: "2026-12-03", time: "18:00", durationMinutes: 10 },
    ],
  };
  const summary = getDailySummary(state, "2026-12-04");
  assert.equal(summary.meals.length, 1);
  assert.equal(summary.nutrients.calories, 120);
  assert.equal(summary.workouts.length, 1);
  assert.equal(summary.workoutMinutes, 30);
  assert.equal(calculateMeal(summary.meals[0]).protein, 5);
});

test("getDailySummary handles mixed legacy and timestamp records and sorts by occurredAt", () => {
  const state = {
    profile: { timezone: "Asia/Taipei" },
    meals: [
      // 新資料：台北 12:00 (UTC 04:00)
      {
        id: "new-lunch",
        localDate: "2026-12-04",
        time: "12:00",
        occurredAt: new Date("2026-12-04T04:00:00.000Z"),
        timezone: "Asia/Taipei",
        confirmed: true,
        items: [{ amount: 100, baseAmount: 100, nutrientsPerBase: { calories: 400, protein: 20, carbs: 40, fat: 10 } }],
      },
      // 舊資料：無 occurredAt，台北 08:30 (UTC 00:30)
      {
        id: "legacy-breakfast",
        localDate: "2026-12-04",
        time: "08:30",
        confirmed: true,
        items: [{ amount: 100, baseAmount: 100, nutrientsPerBase: { calories: 250, protein: 10, carbs: 30, fat: 8 } }],
      },
    ],
    workouts: [
      { id: "w-new", localDate: "2026-12-04", time: "19:00", occurredAt: new Date("2026-12-04T11:00:00.000Z"), timezone: "Asia/Taipei", durationMinutes: 40 },
      { id: "w-legacy", localDate: "2026-12-04", time: "07:00", durationMinutes: 20 },
    ],
  };

  const summary = getDailySummary(state, "2026-12-04");
  assert.deepEqual(summary.meals.map((m) => m.id), ["legacy-breakfast", "new-lunch"]);
  assert.deepEqual(summary.workouts.map((w) => w.id), ["w-legacy", "w-new"]);
  assert.equal(summary.nutrients.calories, 650);
  assert.equal(summary.workoutMinutes, 60);
});

test("shows goal difference as remaining or overage", () => {
  assert.deepEqual(getRemaining(2000, 1250), { value: 750, isOver: false });
  assert.deepEqual(getRemaining(2000, 2150), { value: 150, isOver: true });
});

test("uses the requested timezone for calendar day and shifts dates without host-timezone drift", () => {
  assert.equal(getDateInTimezone(new Date("2026-12-03T17:30:00Z"), "Asia/Taipei"), "2026-12-04");
  assert.equal(getDateInTimezone(new Date("2026-12-04T07:30:00Z"), "America/Los_Angeles"), "2026-12-03");
  assert.equal(shiftLocalDate("2026-12-04", -1), "2026-12-03");
  assert.equal(shiftLocalDate("2026-12-31", 1), "2027-01-01");
});

