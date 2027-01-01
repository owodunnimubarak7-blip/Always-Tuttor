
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

function showMessage(text, type = "error") {
    if (!message) return;

    message.textContent = text;
    message.className = "notice " + type;
    message.classList.remove("hidden");
}

function getErrorMessage(error) {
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
            "Firestore denied access. Check your administrator record and security rules."
    };

    return errors[error.code] ||
        error.message ||
        "An unexpected login error occurred.";
}

if (!form) {
    console.error("Administrator login form was not found.");
} else {

    form.addEventListener("submit", async function(event) {

        event.preventDefault();

        const email = emailInput.value.trim();
        const password = passwordInput.value;

        const button = form.querySelector(
            'button[type="submit"]'
        );

        if (!email || !password) {
            showMessage(
                "Please enter your email and password."
            );
            return;
        }

        button.disabled = true;
        button.textContent = "Signing in...";

        let user = null;

        try {

            showMessage(
                "Connecting to your account...",
                "notice"
            );

            await authReady;

            // Authenticate using Firebase.
            const result =
                await signInWithEmailAndPassword(
                    auth,
                    email,
                    password
                );

            user = result.user;

            button.textContent = "Verifying administrator...";

            // Get administrator record using Firebase UID.
            const adminRef = doc(
                db,
                "admins",
                user.uid
            );

            const adminSnapshot = await getDoc(adminRef);

            if (!adminSnapshot.exists()) {

                await signOut(auth);
                user = null;

                showMessage(
                    "Login details are correct, but this account has no administrator record. Please check the admins collection."
                );

                return;
            }

            const admin = adminSnapshot.data();

            const accountEmail =
                (user.email || "").trim().toLowerCase();

            const adminEmail =
                (admin.email || "").trim().toLowerCase();

            // Strictly match the Firestore security rules.
            if (
                admin.role !== "admin" ||
                admin.active !== true ||
                adminEmail !== accountEmail
            ) {

                await signOut(auth);
                user = null;

                showMessage(
                    "Administrator permission is invalid. Check the role, active status and email in Firestore."
                );

                return;
            }

            showMessage(
                "Login successful. Opening dashboard...",
                "success"
            );

            // Correct path for GitHub Pages project hosting.
            window.location.href =
                new URL(
                    "admin/dashboard.html",
                    window.location.href
                ).href;

        } catch (error) {

            console.error(
                "Administrator login error:",
                error
            );

            if (auth.currentUser) {
                try {
                    await signOut(auth);
                } catch (logoutError) {
                    console.error(logoutError);
                }
            }

            showMessage(getErrorMessage(error));

        } finally {

            button.disabled = false;

            button.textContent =
                "Secure Administrator Login";
        }
    });
}
