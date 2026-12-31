
import { initializeApp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
    getAuth,
    setPersistence,
    browserLocalPersistence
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

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

const authReady = setPersistence(
    auth,
    browserLocalPersistence
);

export {
    app,
    auth,
    db,
    authReady
};

console.log("Always Tutor Firebase connected.");
