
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
const message = document.getElementById("loginMessage");

function showMessage(text, type = "error") {
    message.textContent = text;
    message.className = `notice ${type}`;
    message.classList.remove("hidden");
}

form?.addEventListener("submit", async event => {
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

        await reload(user);
        await user.getIdToken(true);

        if (!user.emailVerified) {
            await signOut(auth);

            showMessage(
                "Please verify your email address before logging in."
            );
            return;
        }

        const userRef = doc(db, "users", user.uid);
        const snapshot = await getDoc(userRef);

        if (!snapshot.exists()) {
            await signOut(auth);

            showMessage("Student profile not found.");
            return;
        }

        const profile = snapshot.data();

        if (profile.role !== "student") {
            await signOut(auth);

            showMessage("This login is for student accounts only.");
            return;
        }

        if (profile.emailVerified !== true) {
            await updateDoc(userRef, {
                emailVerified: true
            });
        }

        if (
            profile.status === "suspended" ||
            profile.status === "rejected"
        ) {
            await signOut(auth);

            showMessage(
                `Your account is currently ${profile.status}. Contact the administrator.`
            );
            return;
        }

        if (
            profile.approved !== true ||
            profile.status !== "approved"
        ) {
            await signOut(auth);

            showMessage(
                "Your email is verified, but your account is awaiting administrator approval.",
                "notice"
            );
            return;
        }

        window.location.replace("student/dashboard.html");

    } catch (error) {
        console.error("Student login:", error);

        const errors = {
            "auth/invalid-credential":
                "Incorrect email or password.",

            "auth/invalid-email":
                "Enter a valid email address.",

            "auth/too-many-requests":
                "Too many attempts. Try again later.",

            "auth/network-request-failed":
                "Check your internet connection.",

            "permission-denied":
                "Database access denied."
        };

        showMessage(
            errors[error.code] || "Login failed. Please try again."
        );

    } finally {
        button.disabled = false;
        button.textContent = "Login";
    }
});
