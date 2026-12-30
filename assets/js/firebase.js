
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
    getAuth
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

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Authentication
const auth = getAuth(app);

// Initialize Firestore
const db = getFirestore(app);

export { app, auth, db };
