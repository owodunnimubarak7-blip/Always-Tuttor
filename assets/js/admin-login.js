import { auth, db, authReady } from "./firebase.js";

import {
    signInWithEmailAndPassword,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const form = document.getElementById("adminLoginForm");
const message = document.getElementById("adminLoginMessage");

function showMessage(text, type = "error") {
    message.textContent = text;
    message.className = `notice ${type}`;
    message.classList.remove("hidden");
}

form?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email")
        .value.trim().toLowerCase();

    const password = document.getElementById("password").value;

    const button = form.querySelector('button[type="submit"]');

    try {
        button.disabled = true;
        button.textContent = "Signing in...";

        await authReady;

        const credential = await signInWithEmailAndPassword(
            auth,
            email,
            password
        );

        const user = credential.user;

        await user.reload();

        if (!user.emailVerified) {
            throw new Error(
                "Please verify your administrator email first."
            );
        }

        button.textContent = "Checking administrator access...";

        // The document ID MUST be the Firebase Authentication UID.
        const adminRef = doc(db, "admins", user.uid);
        const adminSnapshot = await getDoc(adminRef);

        if (!adminSnapshot.exists()) {
            throw new Error(
                "Administrator record not found for this account. Check the document ID in Firestore."
            );
        }

        const admin = adminSnapshot.data();

        if (admin.role !== "admin") {
            throw new Error(
                "Administrator role is incorrect in Firestore."
            );
        }

        if (admin.active !== true) {
            throw new Error(
                "This administrator account is inactive."
            );
        }

        if (
            String(admin.email || "").trim().toLowerCase() !==
            user.email.trim().toLowerCase()
        ) {
            throw new Error(
                "The email in your Firestore administrator record does not match your login email."
            );
        }

        showMessage("Administrator verified. Opening dashboard...", "success");

        window.location.replace("admin-dashboard.html");

    } catch (error) {
        console.error("Administrator login error:", error);

        if (auth.currentUser) {
            await signOut(auth);
        }

        const errors = {
            "auth/invalid-credential":
                "Incorrect email or password.",

            "auth/invalid-email":
                "Please enter a valid email.",

            "auth/too-many-requests":
                "Too many attempts. Wait before trying again.",

            "auth/network-request-failed":
                "Check your internet connection.",

            "permission-denied":
                "Firestore permission denied. Check your security rules."
        };

        showMessage(
            errors[error.code] || error.message ||
            "Administrator login failed."
        );

    } finally {
        button.disabled = false;
        button.textContent = "Secure Administrator Login";
    }
});