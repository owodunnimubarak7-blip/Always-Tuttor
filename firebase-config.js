
/* ==========================================
   ALWAYS TUTOR - FIREBASE CONFIGURATION
   Firebase SDK Version: 12.6.0
========================================== */

// FIREBASE APP
import {
    initializeApp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

// FIREBASE AUTHENTICATION
import {
    getAuth,
    setPersistence,
    browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

// FIRESTORE DATABASE
import {
    getFirestore
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

// FIREBASE CLOUD FUNCTIONS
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
// 2. INITIALIZE FIREBASE
// ==========================================

export const app = initializeApp(firebaseConfig);


// ==========================================
// 3. INITIALIZE AUTHENTICATION
// ==========================================

export const auth = getAuth(app);


// ==========================================
// 4. INITIALIZE FIRESTORE DATABASE
// ==========================================

export const db = getFirestore(app);


// ==========================================
// 5. INITIALIZE CLOUD FUNCTIONS
// ==========================================

export const functions = getFunctions(
    app,
    "europe-west1"
);


// ==========================================
// 6. SET LOGIN PERSISTENCE
// ==========================================

export const authReady = setPersistence(
    auth,
    browserLocalPersistence
);


// ==========================================
// 7. FIREBASE CONNECTION INFORMATION
// ==========================================

export const firebaseProjectId = "always-tutor";

console.log("Always Tutor Firebase initialized.");

authReady
    .then(() => {
        console.log("Firebase authentication persistence enabled.");
    })
    .catch((error) => {
        console.error(
            "Firebase persistence error:",
            error.code,
            error.message
        );
    });
