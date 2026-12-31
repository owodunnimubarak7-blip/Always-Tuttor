
import { auth, db, authReady } from "./firebase.js";

import {
    createUserWithEmailAndPassword,
    updateProfile,
    sendEmailVerification,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    doc,
    setDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const form = document.getElementById("registerForm");
const message = document.getElementById("registerMessage");

function showMessage(text, type = "error") {
    message.textContent = text;
    message.className = `notice ${type}`;
    message.classList.remove("hidden");
}

if (form) {
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const fullName = document.getElementById("fullName").value.trim();
        const email = document.getElementById("email").value.trim().toLowerCase();
        const phone = document.getElementById("phone").value.trim();
        const password = document.getElementById("password").value;
        const confirmPassword = document.getElementById("confirmPassword").value;

        const button = form.querySelector('button[type="submit"]');

        if (!fullName || !email || !phone || !password) {
            showMessage("Please complete all fields.");
            return;
        }

        if (password.length < 8) {
            showMessage("Password must contain at least 8 characters.");
            return;
        }

        if (password !== confirmPassword) {
            showMessage("Your passwords do not match.");
            return;
        }

        try {
            await authReady;

            button.disabled = true;
            button.textContent = "Creating account...";

            const credential = await createUserWithEmailAndPassword(
                auth,
                email,
                password
            );

            const user = credential.user;

            await updateProfile(user, {
                displayName: fullName
            });

            await setDoc(doc(db, "users", user.uid), {
                uid: user.uid,
                fullName,
                email,
                phone,

                role: "student",
                approved: false,
                emailVerified: false,
                status: "pending",

                createdAt: serverTimestamp()
            });

            await sendEmailVerification(user);

            await signOut(auth);

            showMessage(
                "Registration successful! Check your email and verify your address. Your account will remain pending until the administrator approves it.",
                "success"
            );

            form.reset();

        } catch (error) {
            console.error("Registration error:", error);

            const messages = {
                "auth/email-already-in-use":
                    "This email already has an account. Please log in.",

                "auth/invalid-email":
                    "Please enter a valid email address.",

                "auth/weak-password":
                    "Your password is too weak.",

                "auth/network-request-failed":
                    "Network error. Check your internet connection.",

                "permission-denied":
                    "Database permission denied. Please contact the administrator."
            };

            showMessage(
                messages[error.code] ||
                error.message ||
                "Registration failed."
            );

        } finally {
            button.disabled = false;
            button.textContent = "Create Account";
        }
    });
}
p