import {
    auth,
    db,
    authReady
} from "./firebase.js";

import {
    signInWithEmailAndPassword,
    reload,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    doc,
    getDoc,
    updateDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const form = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const message = document.getElementById("loginMessage");

const ALLOWED_TYPES = new Set(["notice", "error", "success"]);

function showMessage(text, type = "error") {
    if (!message) return;

    const safeType = ALLOWED_TYPES.has(type) ? type : "error";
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
        "auth/invalid-credential": "Incorrect email or password.",
        "auth/invalid-email": "Enter a valid email address.",
        "auth/too-many-requests": "Too many attempts. Try again later.",
        "auth/network-request-failed": "Check your internet connection.",
        "permission-denied": "Database access denied.",
        "firestore/permission-denied": "Database access denied."
    };
    return errors[code] || "Login failed. Please try again.";
}

async function safeSignOut() {
    if (!auth.currentUser) return;
    try {
        await signOut(auth);
    } catch (signOutError) {
        console.error("Student signOut failed:", signOutError);
    }
}

function getStudentDashboardUrl() {
    // Adjust if your login HTML lives inside /student/ (e.g. "./dashboard.html").
    return new URL("../../student/dashboard.html", import.meta.url).href;
}

if (form && emailInput && passwordInput) {
    let isSubmitting = false;

    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (isSubmitting) return;

        const email = emailInput.value.trim().toLowerCase();
        const password = passwordInput.value;
        const button = form.querySelector('button[type="submit"]');
        const originalLabel = button ? button.textContent : "Login";

        if (!email || !password) {
            showMessage("Please enter your email and password.", "error");
            return;
        }

        isSubmitting = true;
        if (button) {
            button.disabled = true;
            button.textContent = "Signing in...";
        }

        let shouldResetButton = true;

        try {
            await authReady;

            const credential = await signInWithEmailAndPassword(auth, email, password);
            const user = credential.user;

            await reload(user);
            await user.getIdToken(true);

            if (!user.emailVerified) {
                await safeSignOut();
                showMessage("Please verify your email address before logging in.", "error");
                return;
            }

            const userRef = doc(db, "users", user.uid);
            const snapshot = await getDoc(userRef);

            if (!snapshot.exists()) {
                await safeSignOut();
                showMessage("Student profile not found.", "error");
                return;
            }

            const profile = snapshot.data() || {};

            if (profile.role !== "student") {
                await safeSignOut();
                showMessage("This login is for student accounts only.", "error");
                return;
            }

            if (profile.emailVerified !== true) {
                try {
                    await updateDoc(userRef, { emailVerified: true });
                } catch (updateError) {
                    console.error("Failed to sync emailVerified:", updateError);
                    await safeSignOut();
                    showMessage(
                        "Email is verified, but syncing your profile was denied. Contact support.",
                        "error"
                    );
                    return;
                }
            }

            if (profile.status === "suspended" || profile.status === "rejected") {
                await safeSignOut();
                showMessage(
                    `Your account is currently ${profile.status}. Contact the administrator.`,
                    "error"
                );
                return;
            }

            if (profile.approved !== true || profile.status !== "approved") {
                await safeSignOut();
                showMessage(
                    "Your email is verified, but your account is awaiting administrator approval.",
                    "notice"
                );
                return;
            }

            shouldResetButton = false;
            window.location.replace(getStudentDashboardUrl());
        } catch (error) {
            console.error("Student login:", error);
            await safeSignOut();
            showMessage(getErrorMessage(error), "error");
        } finally {
            isSubmitting = false;
            if (button && shouldResetButton) {
                button.disabled = false;
                button.textContent = originalLabel || "Login";
            }
        }
    });
}
