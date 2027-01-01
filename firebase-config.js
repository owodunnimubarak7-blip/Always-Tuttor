
import {
  initializeApp,
  getApps,
  getApp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
  getAuth,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  inMemoryPersistence
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  getFirestore
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyArrJSmhfCJeUu7wZZOsVntDDUO1JjIWE8",
  authDomain: "always-tutor.firebaseapp.com",
  projectId: "always-tutor",
  storageBucket: "always-tutor.firebasestorage.app",
  messagingSenderId: "561098807933",
  appId: "1:561098807933:web:1a707e7bbf81ecc6286f14"
};

export const app = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig);

export const auth = getAuth(app);

export const db = getFirestore(app);

async function configureAuthPersistence() {

  const candidates = [
    browserLocalPersistence,
    browserSessionPersistence,
    inMemoryPersistence
  ];

  for (const persistence of candidates) {

    try {
      await setPersistence(auth, persistence);
      return persistence;

    } catch (error) {

      console.warn(
        "Authentication persistence fallback:",
        error.code || error
      );

    }

  }

  return null;
}

export const authReady =
  configureAuthPersistence().then(persistence => {

    console.log(
      persistence === browserLocalPersistence
        ? "Local authentication persistence enabled."
        : "Authentication persistence fallback enabled."
    );

    return auth;
  });

export const firebaseProjectId = firebaseConfig.projectId;

console.log("Always Tutor Firebase initialized.");
