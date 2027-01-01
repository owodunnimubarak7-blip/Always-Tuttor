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

        // Match the administrator dashboard and Firestore rules:
        // the administrator record is keyed by the Firebase Auth UID.
        const adminSnapshot = await getDoc(
            doc(db, "admins", user.uid)
        );

        if (!adminSnapshot.exists()) {
            throw new Error("Administrator record not found for this account.");
        }

        const admin = adminSnapshot.data();
        if (
            admin.role !== "admin" ||
            admin.active !== true ||
            String(admin.email || "").trim().toLowerCase() !==
                String(user.email || "").trim().toLowerCase()
        ) {
            throw new Error("Administrator access denied. Check that your administrator record is active.");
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
                "Administrator access was denied. Your account may need its administrator role configured."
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