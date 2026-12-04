import test from "node:test";
import assert from "node:assert/strict";
import { clearDemoData, deleteMeal, deleteWorkout, getSession, loadUserState, saveMeal, saveProfile, saveWorkout, signInDemo, signOutDemo, __storageKeyForTests } from "../src/data-service.js";

class MemoryStorage {
  values = new Map();
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, value); }
  removeItem(key) { this.values.delete(key); }
}

test.beforeEach(() => {
  globalThis.localStorage = new MemoryStorage();
  clearDemoData();
});

test("demo authentication persists a session and sign-out clears it", () => {
  const session = signInDemo();
  assert.equal(session.uid, "demo-user");
  assert.equal(getSession().email, "demo@example.test");
  signOutDemo();
  assert.equal(getSession(), null);
});

test("profile, meals and workouts persist under their own user key", () => {
  signInDemo();
  saveProfile("demo-user", { displayName: "小日", timezone: "Asia/Taipei", dailyTargets: { calories: 1800, protein: 90, carbs: 200, fat: 60 } });
  saveMeal("demo-user", { id: "meal-1", localDate: "2026-12-04", items: [], confirmed: true });
  saveWorkout("demo-user", { id: "workout-1", localDate: "2026-12-04", durationMinutes: 20 });
  assert.equal(loadUserState("demo-user").profile.displayName, "小日");
  assert.equal(loadUserState("demo-user").meals.length, 1);
  assert.equal(loadUserState("demo-user").workouts.length, 1);
  assert.deepEqual(loadUserState("another-user"), { profile: null, meals: [], workouts: [] });
  assert.ok(localStorage.getItem(__storageKeyForTests()));
});

test("update and delete operations only change the selected user's records", () => {
  saveMeal("user-a", { id: "same-id", localDate: "2026-12-04", note: "A", items: [], confirmed: true });
  saveMeal("user-b", { id: "same-id", localDate: "2026-12-04", note: "B", items: [], confirmed: true });
  saveMeal("user-a", { id: "same-id", localDate: "2026-12-04", note: "A updated", items: [], confirmed: true });
  deleteMeal("user-a", "same-id");
  assert.equal(loadUserState("user-a").meals.length, 0);
  assert.equal(loadUserState("user-b").meals[0].note, "B");

  saveWorkout("user-a", { id: "workout", durationMinutes: 10 });
  saveWorkout("user-b", { id: "workout", durationMinutes: 20 });
  deleteWorkout("user-a", "workout");
  assert.equal(loadUserState("user-a").workouts.length, 0);
  assert.equal(loadUserState("user-b").workouts[0].durationMinutes, 20);
});

test.after(() => { delete globalThis.localStorage; clearDemoData(); });


