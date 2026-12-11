import { initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { firebaseConfig, firestoreDatabaseId, isFirebaseConfigured } from "./firebase-config.js";
import { toUtcDate } from "./time.js";

let auth = null;
let db = null;

if (isFirebaseConfigured) {
  const app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  db = getFirestore(app, firestoreDatabaseId);
}

function requireFirebase() {
  if (!auth || !db) {
    throw new Error("Firebase 尚未設定。請先依 README 的步驟建立專案並填入 Web App 設定。");
  }
}

function toFirestoreTimestamp(value) {
  if (value instanceof Timestamp) return value;
  const date = toUtcDate(value);
  if (!date) throw new Error("occurredAt 必須為有效的時間。");
  return Timestamp.fromDate(date);
}

// 編輯紀錄時資料會被複製，Firestore Timestamp 可能變成只有 seconds/nanoseconds 的普通物件，
// 必須還原，否則 Firestore 規則（createdAt is timestamp）會拒絕寫入。
function restoreTimestamp(value) {
  if (value instanceof Timestamp) return value;
  if (value && typeof value.seconds === "number" && typeof value.nanoseconds === "number") {
    return new Timestamp(value.seconds, value.nanoseconds);
  }
  return value;
}

function normalizeRecordOnRead(snapshot) {
  const data = snapshot.data();
  const occurredAt = toUtcDate(data.occurredAt);
  return {
    ...data,
    id: snapshot.id,
    ...(occurredAt ? { occurredAt } : {}),
  };
}

export function observeAuthState(callback) {
  if (!isFirebaseConfigured) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle() {
  requireFirebase();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(auth, provider);
}

export async function signOutUser() {
  requireFirebase();
  await signOut(auth);
}

export async function loadUserState(uid) {
  requireFirebase();
  const userRef = doc(db, "users", uid);
  const [userSnapshot, mealSnapshots, workoutSnapshots] = await Promise.all([
    getDoc(userRef),
    getDocs(collection(userRef, "meals")),
    getDocs(collection(userRef, "workouts")),
  ]);

  return {
    profile: userSnapshot.exists() ? userSnapshot.data().profile || null : null,
    meals: mealSnapshots.docs.map(normalizeRecordOnRead),
    workouts: workoutSnapshots.docs.map(normalizeRecordOnRead),
  };
}

export async function saveProfile(uid, profile) {
  requireFirebase();
  await setDoc(doc(db, "users", uid), {
    profile,
    displayName: profile.displayName,
    email: auth.currentUser?.email || "",
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function saveMeal(uid, meal) {
  requireFirebase();
  const mealRef = doc(db, "users", uid, "meals", meal.id);
  const previous = { createdAt: meal.createdAt ? restoreTimestamp(meal.createdAt) : serverTimestamp() };
  await setDoc(mealRef, {
    ...meal,
    occurredAt: toFirestoreTimestamp(meal.occurredAt),
    ...previous,
    confirmed: true,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function deleteMeal(uid, mealId) {
  requireFirebase();
  await deleteDoc(doc(db, "users", uid, "meals", mealId));
}

export async function saveWorkout(uid, workout) {
  requireFirebase();
  const workoutRef = doc(db, "users", uid, "workouts", workout.id);
  const previous = { createdAt: workout.createdAt ? restoreTimestamp(workout.createdAt) : serverTimestamp() };
  await setDoc(workoutRef, {
    ...workout,
    occurredAt: toFirestoreTimestamp(workout.occurredAt),
    ...previous,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function deleteWorkout(uid, workoutId) {
  requireFirebase();
  await deleteDoc(doc(db, "users", uid, "workouts", workoutId));
}

