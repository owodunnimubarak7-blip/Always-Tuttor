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

function errorText(error) {
    const messages = {
        "auth/invalid-email": "Enter a valid email address.",
        "auth/invalid-credential": "The email or password is incorrect.",
        "auth/user-not-found": "No account exists for this email address.",
        "auth/wrong-password": "The password is incorrect.",
        "auth/user-disabled": "This account has been disabled in Firebase Authentication.",
        "auth/too-many-requests": "Too many attempts. Wait a few minutes and try again.",
        "auth/network-request-failed": "Network connection failed. Check your internet and retry.",
        "auth/operation-not-allowed": "Email/password sign-in is disabled. Enable it in Firebase Authentication > Sign-in method.",
        "auth/unauthorized-domain": "This website domain is not authorized. In Firebase Authentication > Settings > Authorized domains, add the exact pages.dev hostname you use.",
        "permission-denied": "Firebase Authentication succeeded, but Firestore denied access to the admin record. Check the admins/{UID} document and Firestore rules."
    };
    return messages[error?.code] || error?.message || "Login failed. Please try again.";
}

if (form) {
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email = (emailInput?.value || "").trim();
        const password = passwordInput?.value || "";
        const button = form.querySelector('button[type="submit"]');

        if (!email || !password) {
            showMessage("Enter both your email address and password.");
            return;
        }

        if (button) {
            button.disabled = true;
            button.textContent = "Signing in...";
        }
        showMessage("Connecting securely...", "notice");

        let signedInUser = null;
        try {
            await authReady;
            const credential = await signInWithEmailAndPassword(auth, email, password);
            signedInUser = credential.user;

            if (button) button.textContent = "Checking administrator access...";
            const snapshot = await getDoc(doc(db, "admins", signedInUser.uid));

            if (!snapshot.exists()) {
                await signOut(auth);
                signedInUser = null;
                showMessage("The email and password are correct, but this account is not registered as an administrator. The site owner must verify the admins collection record for this Firebase UID.");
                return;
            }

            const admin = snapshot.data();
            const accountEmail = String(signedInUser.email || "").trim().toLowerCase();
            const recordEmail = String(admin.email || "").trim().toLowerCase();

            // Older admin records may not have an active field. Treat an
            // explicitly disabled record as inactive, while preserving older
            // records that already have role=admin.
            if (
                admin.role !== "admin" ||
                admin.active === false ||
                (recordEmail && accountEmail && recordEmail !== accountEmail)
            ) {
                await signOut(auth);
                signedInUser = null;
                showMessage("This account does not currently have active administrator permission. Check the admins/{UID} record (role must be admin and active must not be false).");
                return;
            }

            showMessage("Administrator verified. Opening dashboard...", "success");
            window.location.assign(new URL("admin/dashboard.html", window.location.href).href);
        } catch (error) {
            console.error("Always Tutor admin login failed:", error);
            if (signedInUser || auth.currentUser) {
                try { await signOut(auth); } catch (signOutError) {
                    console.error("Could not clear failed sign-in:", signOutError);
                }
            }
            showMessage(errorText(error));
        } finally {
            if (button) {
                button.disabled = false;
                button.textContent = "Secure Administrator Login";
            }
        }
    });
} else {
    console.error("Always Tutor: #adminLoginForm was not found on admin-login.html");
}
