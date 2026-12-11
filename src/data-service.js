import { initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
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
    meals: mealSnapshots.docs.map((snapshot) => ({ ...snapshot.data(), id: snapshot.id })),
    workouts: workoutSnapshots.docs.map((snapshot) => ({ ...snapshot.data(), id: snapshot.id })),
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
  const previous = meal.createdAt ? {} : { createdAt: serverTimestamp() };
  await setDoc(mealRef, {
    ...meal,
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
  const previous = workout.createdAt ? {} : { createdAt: serverTimestamp() };
  await setDoc(workoutRef, {
    ...workout,
    ...previous,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function deleteWorkout(uid, workoutId) {
  requireFirebase();
  await deleteDoc(doc(db, "users", uid, "workouts", workoutId));
}
