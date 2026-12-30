
import { auth, db } from "./firebase.js";

import {
    createUserWithEmailAndPassword,
    sendEmailVerification,
    updateProfile
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    doc,
    setDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const form = document.getElementById("registerForm");
const message = document.getElementById("registerMessage");

function showMessage(text, type = "error") {
    if (!message) return;

    message.textContent = text;
    message.className = "notice " + type;
    message.classList.remove("hidden");
}

if (form) {
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const fullName =
            document.getElementById("fullName").value.trim();

        const email =
            document.getElementById("email").value.trim().toLowerCase();

        const phone =
            document.getElementById("phone").value.trim();

        const password =
            document.getElementById("password").value;

        const confirmPassword =
            document.getElementById("confirmPassword").value;

        const submitButton =
            form.querySelector('button[type="submit"]');

        if (!fullName || !email || !phone || !password) {
            showMessage("Please complete all fields.");
            return;
        }

        if (password.length < 6) {
            showMessage("Password must contain at least 6 characters.");
            return;
        }

        if (password !== confirmPassword) {
            showMessage("Your passwords do not match.");
            return;
        }

        try {
            if (submitButton) {
                submitButton.disabled = true;
                submitButton.textContent = "Creating account...";
            }

            // Create Firebase account
            const credential =
                await createUserWithEmailAndPassword(
                    auth,
                    email,
                    password
                );

            const user = credential.user;

            // Save student's display name
            await updateProfile(user, {
                displayName: fullName
            });

            // Create student profile in Firestore
            await setDoc(doc(db, "users", user.uid), {
                uid: user.uid,
                fullName: fullName,
                email: email,
                phone: phone,
                role: "student",
                approved: false,
                emailVerified: false,
                status: "pending",
                createdAt: serverTimestamp()
            });

            // Send verification email
            await sendEmailVerification(user);

            showMessage(
                "Account created successfully! Please check your email and click the verification link. Your examination access will remain pending until an administrator approves your account.",
                "success"
            );

            form.reset();

        } catch (error) {
            console.error("Registration error:", error);

            let errorText = "Registration failed. Please try again.";

            switch (error.code) {
                case "auth/email-already-in-use":
                    errorText = "This email already has an account. Please log in.";
                    break;

                case "auth/invalid-email":
                    errorText = "Please enter a valid email address.";
                    break;

                case "auth/weak-password":
                    errorText = "Please choose a stronger password.";
                    break;

                case "auth/api-key-not-valid":
                    errorText = "Firebase API key is invalid. Check your Firebase configuration.";
                    break;

                case "auth/network-request-failed":
                    errorText = "Network error. Check your internet connection.";
                    break;

                case "permission-denied":
                    errorText = "Firestore permission denied. Check your database security rules.";
                    break;
            }

            showMessage(errorText);

        } finally {
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = "Create Account";
            }
        }
    });
}
