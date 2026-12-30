
import {
    auth,
    authReady,
    functions
} from "./firebase-config.js";

import {
    signInWithEmailAndPassword,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    httpsCallable
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-functions.js";

const form = document.getElementById("adminLoginForm");
const message = document.getElementById("adminLoginMessage");

function showMessage(text, type = "error") {
    message.textContent = text;
    message.className = `notice ${type}`;
    message.classList.remove("hidden");
}

const bootstrapFirstAdmin = httpsCallable(
    functions,
    "bootstrapFirstAdmin"
);

if (form) {
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email = document.getElementById("email")
            .value.trim().toLowerCase();

        const password = document.getElementById("password").value;

        const secret = document.getElementById("bootstrapSecret")
            .value.trim();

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

            if (!user.emailVerified) {
                await signOut(auth);

                showMessage(
                    "Please verify your administrator email before continuing."
                );

                return;
            }

            // Check trusted Firebase custom claim.
            let tokenResult = await user.getIdTokenResult(true);

            // First administrator setup, if no admin claim exists.
            if (tokenResult.claims.admin !== true && secret) {

                button.textContent = "Setting up administrator...";

                await bootstrapFirstAdmin({
                    secret: secret
                });

                await user.getIdToken(true);

                tokenResult = await user.getIdTokenResult(true);
            }

            if (tokenResult.claims.admin !== true) {
                await signOut(auth);

                showMessage(
                    "Administrator access denied. This account does not have administrator privileges."
                );

                return;
            }

            window.location.replace("admin-dashboard.html");

        } catch (error) {
            console.error("Administrator login:", error);

            const messages = {
                "auth/invalid-credential":
                    "Incorrect administrator email or password.",

                "auth/invalid-email":
                    "Enter a valid email address.",

                "auth/too-many-requests":
                    "Too many attempts. Try again later.",

                "auth/network-request-failed":
                    "Network error. Check your internet connection.",

                "permission-denied":
                    "Administrator authorization failed.",

                "functions/permission-denied":
                    "Invalid setup code or unauthorized administrator.",

                "functions/failed-precondition":
                    "First administrator setup has already been completed or cannot proceed.",

                "functions/unavailable":
                    "Administrator service is unavailable. Check deployment and billing."
            };

            showMessage(
                messages[error.code] ||
                error.message ||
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
