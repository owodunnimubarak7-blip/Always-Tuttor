
import { auth, db } from "./firebase.js";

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
const message = document.getElementById("loginMessage");

function showMessage(text, type = "error") {
    if (!message) return;

    message.textContent = text;
    message.className = "notice " + type;
    message.classList.remove("hidden");
}

if (form) {
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email =
            document.getElementById("email").value.trim().toLowerCase();

        const password =
            document.getElementById("password").value;

        const submitButton =
            form.querySelector('button[type="submit"]');

        try {
            if (submitButton) {
                submitButton.disabled = true;
                submitButton.textContent = "Signing in...";
            }

            // Sign in student
            const credential =
                await signInWithEmailAndPassword(
                    auth,
                    email,
                    password
                );

            const user = credential.user;

            // Refresh authentication information
            await reload(user);

            if (!user.emailVerified) {
                await signOut(auth);

                showMessage(
                    "Please verify your email address before accessing your account."
                );

                return;
            }

            // Find student's Firestore profile
            const userRef = doc(db, "users", user.uid);
            const userSnapshot = await getDoc(userRef);

            if (!userSnapshot.exists()) {
                await signOut(auth);

                showMessage(
                    "Your student profile was not found. Please contact the administrator."
                );

                return;
            }

            const profile = userSnapshot.data();

            // Update email verification status
            if (profile.emailVerified !== true) {
                await updateDoc(userRef, {
                    emailVerified: true
                });
            }

            // Check account approval
            if (profile.approved !== true) {
                await signOut(auth);

                showMessage(
                    "Your email is verified, but your account is awaiting administrator approval."
                );

                return;
            }

            // Student access granted
            window.location.href = "dashboard.html";

        } catch (error) {
            console.error("Login error:", error);

            let errorText = "Login failed. Please try again.";

            switch (error.code) {
                case "auth/invalid-credential":
                case "auth/wrong-password":
                case "auth/user-not-found":
                    errorText = "Incorrect email or password.";
                    break;

                case "auth/invalid-email":
                    errorText = "Please enter a valid email address.";
                    break;

                case "auth/too-many-requests":
                    errorText = "Too many attempts. Please try again later.";
                    break;

                case "auth/api-key-not-valid":
                    errorText = "Firebase API key is invalid. Check your configuration.";
                    break;

                case "auth/network-request-failed":
                    errorText = "Network error. Check your internet connection.";
                    break;

                case "permission-denied":
                    errorText = "Database access denied. Contact the administrator.";
                    break;
            }

            showMessage(errorText);

        } finally {
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "Login";
            }
        }
    });
}
