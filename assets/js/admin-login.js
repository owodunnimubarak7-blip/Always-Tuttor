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
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

function showMessage(text, type = "error") {
    if (!message) return;
    message.textContent = text;
    message.className = `notice ${type}`;
    message.classList.remove("hidden");
}

function readableAuthError(error) {
    const messages = {
        "auth/invalid-email": "Enter a valid Gmail/email address.",
        "auth/invalid-credential": "The email or password is incorrect.",
        "auth/user-not-found": "No Firebase account exists for this email.",
        "auth/wrong-password": "The password is incorrect.",
        "auth/user-disabled": "This administrator account has been disabled.",
        "auth/too-many-requests": "Too many attempts. Wait a little and try again.",
        "auth/network-request-failed": "Network error. Check your internet connection.",
        "auth/operation-not-allowed": "Email/password sign-in is disabled in Firebase Authentication.",
        "auth/unauthorized-domain": "This website domain is not authorized in Firebase Authentication. Add the current GitHub Pages domain under Authentication > Settings > Authorized domains.",
        "permission-denied": "Firebase denied access to the administrator record. Check Firestore rules and the admins document."
    };
    return messages[error?.code] || error?.message || "Administrator login failed. Please try again.";
}

if (!form) {
    console.error("Admin login form #adminLoginForm was not found.");
} else {
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email = (emailInput?.value || "").trim();
        const password = passwordInput?.value || "";
        const button = form.querySelector('button[type="submit"]');

        if (!email || !password) {
            showMessage("Enter both your administrator email and password.");
            return;
        }

        try {
            if (button) {
                button.disabled = true;
                button.textContent = "Signing in...";
            }
            showMessage("Connecting to Firebase...", "notice");

            await authReady;

            const credential = await signInWithEmailAndPassword(auth, email, password);
            const user = credential.user;

            if (button) button.textContent = "Verifying administrator account...";

            // Admin access is based on the pre-created admins/{Firebase UID}
            // document. Email verification is not used as an additional gate:
            // the protected admin record, role, active flag and matching email
            // are the authorization checks.
            const adminSnapshot = await getDoc(doc(db, "admins", user.uid));

            if (!adminSnapshot.exists()) {
                await signOut(auth);
                showMessage("Your email and password were accepted, but this account has no administrator record. Contact the site owner to check the admins collection.");
                return;
            }

            const admin = adminSnapshot.data();
            const accountEmail = String(user.email || "").trim().toLowerCase();
            const recordEmail = String(admin.email || "").trim().toLowerCase();

            if (
                admin.role !== "admin" ||
                admin.active !== true ||
                !accountEmail ||
                recordEmail !== accountEmail
            ) {
                await signOut(auth);
                showMessage("Your account exists, but its administrator record is inactive or does not match your email.");
                return;
            }

            showMessage("Login successful. Opening administrator dashboard...", "success");
            window.location.replace(new URL("admin/dashboard.html", window.location.href).href);

        } catch (error) {
            console.error("Administrator login error:", error);
            if (auth.currentUser) {
                try { await signOut(auth); } catch (signOutError) {
                    console.error("Could not clear failed login session:", signOutError);
                }
            }
            showMessage(readableAuthError(error));
        } finally {
            if (button) {
                button.disabled = false;
                button.textContent = "Secure Administrator Login";
            }
        }
    });
}
