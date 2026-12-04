// Repository boundary for the UI. Replace this module with Firebase repositories later.
const STORAGE_KEY = "daily-wellness-demo:v1";
let memoryFallback = {};

function readRoot() {
  try {
    const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // Continue with the in-memory adapter when storage is blocked or malformed.
  }
  return structuredClone(memoryFallback);
}

function writeRoot(root) {
  memoryFallback = structuredClone(root);
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(root));
  } catch {
    // The running session remains usable even if browser storage is unavailable.
  }
}

function newUserState() {
  return { profile: null, meals: [], workouts: [] };
}

export function getSession() {
  return readRoot().session || null;
}

export function signInDemo() {
  const root = readRoot();
  const session = { uid: "demo-user", displayName: "日常使用者", email: "demo@example.test" };
  root.users ||= {};
  root.users[session.uid] ||= newUserState();
  root.session = session;
  writeRoot(root);
  return session;
}

export function signOutDemo() {
  const root = readRoot();
  delete root.session;
  writeRoot(root);
}

export function loadUserState(uid) {
  const root = readRoot();
  root.users ||= {};
  root.users[uid] ||= newUserState();
  writeRoot(root);
  return structuredClone(root.users[uid]);
}

function updateUserState(uid, updater) {
  if (!uid) throw new Error("請先登入才能儲存資料。");
  const root = readRoot();
  root.users ||= {};
  const state = structuredClone(root.users[uid] || newUserState());
  const updated = updater(state) || state;
  root.users[uid] = updated;
  writeRoot(root);
  return structuredClone(updated);
}

export function saveProfile(uid, profile) {
  return updateUserState(uid, (state) => { state.profile = { ...profile, updatedAt: new Date().toISOString() }; });
}

export function saveMeal(uid, meal) {
  return updateUserState(uid, (state) => {
    const existing = state.meals.findIndex((item) => item.id === meal.id);
    const saved = { ...meal, confirmed: true, updatedAt: new Date().toISOString() };
    if (existing >= 0) state.meals[existing] = saved;
    else state.meals.unshift({ ...saved, createdAt: new Date().toISOString() });
  });
}

export function deleteMeal(uid, mealId) {
  return updateUserState(uid, (state) => { state.meals = state.meals.filter((meal) => meal.id !== mealId); });
}

export function saveWorkout(uid, workout) {
  return updateUserState(uid, (state) => {
    const existing = state.workouts.findIndex((item) => item.id === workout.id);
    const saved = { ...workout, updatedAt: new Date().toISOString() };
    if (existing >= 0) state.workouts[existing] = saved;
    else state.workouts.unshift({ ...saved, createdAt: new Date().toISOString() });
  });
}

export function deleteWorkout(uid, workoutId) {
  return updateUserState(uid, (state) => { state.workouts = state.workouts.filter((workout) => workout.id !== workoutId); });
}

export function clearDemoData() {
  memoryFallback = {};
  try { globalThis.localStorage?.removeItem(STORAGE_KEY); } catch { /* no-op */ }
}

export function __storageKeyForTests() { return STORAGE_KEY; }
