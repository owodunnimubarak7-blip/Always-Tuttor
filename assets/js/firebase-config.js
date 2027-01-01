
/*
 * ALWAYS TUTOR 2.0
 * Central Firebase Configuration
 *
 * Firebase project: always-tutor
 * SDK: Modular Firebase 12.6.0
 */

import { initializeApp } from
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import { getAuth } from
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import { getFirestore } from
  "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


// ========================================
// FIREBASE PROJECT CONFIGURATION
// ========================================

const firebaseConfig = {

  apiKey: "YOUR_FIREBASE_API_KEY",

  authDomain: "always-tutor.firebaseapp.com",

  projectId: "always-tutor",

  storageBucket: "YOUR_FIREBASE_STORAGE_BUCKET",

  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",

  appId: "YOUR_FIREBASE_APP_ID"

};


// ========================================
// INITIALISE FIREBASE
// ========================================

if (
  Object.values(firebaseConfig).some(
    value =>
      !value ||
      value.startsWith("YOUR_")
  )
) {
  throw new Error(
    "Firebase configuration is incomplete. " +
    "Update assets/js/firebase-config.js with " +
    "the actual Firebase project configuration."
  );
}

const app = initializeApp(firebaseConfig);


// ========================================
// FIREBASE SERVICES
// ========================================

const auth = getAuth(app);

const db = getFirestore(app);


// ========================================
// EXPORT SHARED SERVICES
// ========================================

export {
  app,
  auth,
  db,
  firebaseConfig
};
