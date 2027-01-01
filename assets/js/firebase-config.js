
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

  apiKey: "AIzaSyArrJSmhfCJeUu7wZZOsVntDDUO1JjIWE8",

  authDomain: "always-tutor.firebaseapp.com",

  projectId: "always-tutor",

  storageBucket: "always-tutor.firebasestorage.app",

  messagingSenderId: "561098807933",

  appId: "1:561098807933:web:1a707e7bbf81ecc6286f14"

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
