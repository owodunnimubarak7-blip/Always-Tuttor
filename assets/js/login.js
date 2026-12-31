
import {
    auth,
    db,
    authReady
} from "./firebase.js";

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
    if (!message) return;

    message.textContent = text;
    message.className = `notice ${type}`;
    message.classList.remove("hidden");
}

if (form) {
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email = document.getElementById("email")
            .value.trim().toLowerCase();

        const password = document.getElementById("password").value;

        const button = form.querySelector('button[type="submit"]');

        try {
            button.disabled = true;
            button.textContent = "Verifying administrator...";

            await authReady;

            const credential = await signInWithEmailAndPassword(
                auth,
                email,
                password
            );

            const user = credential.user;

            await user.reload();
            await user.getIdToken(true);

            if (!user.emailVerified) {
                await signOut(auth);

                showMessage(
                    "Please verify your administrator email first."
                );
                return;
            }

            button.textContent = "Checking permissions...";

            const adminRef = doc(db, "admins", user.uid);
            const adminSnapshot = await getDoc(adminRef);

            if (!adminSnapshot.exists()) {
                await signOut(auth);

                showMessage("Administrator account not found.");
                return;
            }

            const admin = adminSnapshot.data();

            if (
                admin.role !== "admin" ||
                admin.active !== true ||
                admin.email !== user.email
            ) {
                await signOut(auth);

                showMessage("Administrator access denied.");
                return;
            }

            window.location.replace("admin-dashboard.html");

        } catch (error) {
            console.error("Admin login error:", error);

            const messages = {
                "auth/invalid-credential":
                    "Incorrect email or password.",

                "auth/invalid-email":
                    "Enter a valid email address.",

                "auth/too-many-requests":
                    "Too many attempts. Try again later.",

                "auth/network-request-failed":
                    "Check your internet connection.",

                "permission-denied":
                    "Database permission denied. Check Firestore rules."
            };

            showMessage(
                messages[error.code] ||
                "Administrator login failed."
            );

            if (auth.currentUser) {
                await signOut(auth);
            }

        } finally {
            button.disabled = false;
            button.textContent = "Secure Administrator Login";
        }
    });
}
