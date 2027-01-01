
/* ==========================================
   ALWAYS TUTOR
   CENTRAL FIREBASE CONFIGURATION
   Firebase SDK: 12.6.0
========================================== */

import {
    initializeApp,
    getApps,
    getApp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
    getAuth,
    setPersistence,
    browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    getFirestore
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

import {
    getFunctions
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-functions.js";

// ==========================================
// 1. FIREBASE PROJECT CONFIGURATION
// ==========================================

const firebaseConfig = {
    apiKey: "AIzaSyArrJSmhfCJeUu7wZZOsVntDDUO1JjIWE8",
    authDomain: "always-tutor.firebaseapp.com",
    projectId: "always-tutor",
    storageBucket: "always-tutor.firebasestorage.app",
    messagingSenderId: "561098807933",
    appId: "1:561098807933:web:1a707e7bbf81ecc6286f14"
};

// ==========================================
// 2. INITIALIZE FIREBASE ONCE
// ==========================================

export const app = getApps().length
    ? getApp()
    : initializeApp(firebaseConfig);

// ==========================================
// 3. FIREBASE AUTHENTICATION
// ==========================================

export const auth = getAuth(app);

// ==========================================
// 4. FIRESTORE DATABASE
// ==========================================

export const db = getFirestore(app);

// ==========================================
// 5. CLOUD FUNCTIONS
// ==========================================

export const functions = getFunctions(
    app,
    "europe-west1"
);

// ==========================================
// 6. AUTHENTICATION PERSISTENCE
// ==========================================

export const authReady = setPersistence(
    auth,
    browserLocalPersistence
);

// ==========================================
// 7. PROJECT INFORMATION
// ==========================================

export const firebaseProjectId = "always-tutor";

console.log("Always Tutor Firebase initialized.");

authReady
    .then(() => {
        console.log(
            "Firebase authentication persistence enabled."
        );
    })
    .catch(error => {
        console.error(
            "Firebase persistence error:",
            error.code,
            error.message
        );
    });
