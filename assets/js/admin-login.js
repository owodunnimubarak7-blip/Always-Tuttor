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
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const message = document.getElementById("adminLoginMessage");

const ALLOWED_MESSAGE_TYPES = new Set(["notice", "error", "success"]);

function showMessage(text, type = "error") {
    if (!message) return;

    const safeType = ALLOWED_MESSAGE_TYPES.has(type) ? type : "error";

    message.textContent = text;
    message.classList.remove("notice", "error", "success", "hidden");
    message.classList.add("notice");
    if (safeType !== "notice") {
        message.classList.add(safeType);
    }
}

function getErrorMessage(error) {
    const code = error && typeof error.code === "string" ? error.code : "";

    const errors = {
        "auth/invalid-email":
            "Please enter a valid email address.",

        "auth/invalid-credential":
            "Incorrect email or password.",

        "auth/user-not-found":
            "This email is not registered.",

        "auth/wrong-password":
            "Your password is incorrect.",

        "auth/user-disabled":
            "This account has been disabled.",

        "auth/too-many-requests":
            "Too many attempts. Please wait and try again.",

        "auth/network-request-failed":
            "Network error. Check your internet connection.",

        "auth/operation-not-allowed":
            "Email and password login is not enabled in Firebase.",

        "auth/unauthorized-domain":
            "Your GitHub Pages domain is not authorized in Firebase.",

        "permission-denied":
            "Firestore denied access. Check your administrator record and security rules.",

        "firestore/permission-denied":
            "Firestore denied access. Check your administrator record and security rules."
    };

    return (
        errors[code] ||
        (error && typeof error.message === "string" && error.message) ||
        "An unexpected login error occurred."
    );
}

async function safeSignOut() {
    if (!auth.currentUser) return;
    try {
        await signOut(auth);
    } catch (logoutError) {
        console.error("Failed to sign out after failed check:", logoutError);
    }
}

if (!form || !emailInput || !passwordInput) {
    console.error("Administrator login form or required inputs were not found.");
} else {
    let isSubmitting = false;

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        if (isSubmitting) return;

        const email = emailInput.value.trim();
        const password = passwordInput.value;
        const button = form.querySelector('button[type="submit"]');
        const defaultButtonText = button ? button.textContent : "Secure Administrator Login";

        if (!email || !password) {
            showMessage("Please enter your email and password.", "error");
            return;
        }

        isSubmitting = true;
        if (button) {
            button.disabled = true;
            button.textContent = "Signing in...";
        }

        let shouldReenableButton = true;

        try {
            showMessage("Connecting to your account...", "notice");

            await authReady;

            const result = await signInWithEmailAndPassword(auth, email, password);
            const user = result.user;

            if (button) {
                button.textContent = "Verifying administrator...";
            }

            const adminRef = doc(db, "admins", user.uid);
            const adminSnapshot = await getDoc(adminRef);

            if (!adminSnapshot.exists()) {
                await safeSignOut();
                showMessage(
                    "Login details are correct, but this account has no administrator record. Please check the admins collection.",
                    "error"
                );
                return;
            }

            const admin = adminSnapshot.data() || {};
            const accountEmail = (user.email || "").trim().toLowerCase();
            const adminEmail = (admin.email || "").trim().toLowerCase();

            if (
                admin.role !== "admin" ||
                admin.active !== true ||
                !accountEmail ||
                adminEmail !== accountEmail
            ) {
                await safeSignOut();
                showMessage(
                    "Administrator permission is invalid. Check the role, active status and email in Firestore.",
                    "error"
                );
                return;
            }

            shouldReenableButton = false;
            showMessage("Login successful. Opening dashboard...", "success");

            // Adjust to "./dashboard.html" if this login page already lives at /admin/login.html.
            window.location.href = new URL("admin/dashboard.html", window.location.href).href;
        } catch (error) {
            console.error("Administrator login error:", error);
            await safeSignOut();
            showMessage(getErrorMessage(error), "error");
        } finally {
            isSubmitting = false;
            if (button && shouldReenableButton) {
                button.disabled = false;
                button.textContent = defaultButtonText || "Secure Administrator Login";
            }
        }
    });
}
