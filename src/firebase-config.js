// Copy the web app configuration from Firebase Console > Project settings.
// The Firebase web API key identifies this app; Firestore rules enforce access.
export const firebaseConfig = {
  apiKey: "AIzaSyAHXaZbv3sQK6b-G4lH-sLiELdWpTC4954",
  authDomain: "daily-wellness-6b434.firebaseapp.com",
  projectId: "daily-wellness-6b434",
  storageBucket: "daily-wellness-6b434.firebasestorage.app",
  messagingSenderId: "552875201034",
  appId: "1:552875201034:web:c090c497494c0b7b9bc5f3",
};

export const firestoreDatabaseId = "wellness";
export const firebaseRegion = "asia-east1";

export const isFirebaseConfigured = Object.values(firebaseConfig).every(
  (value) => typeof value === "string" && value.trim().length > 0,
);
