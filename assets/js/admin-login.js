import { auth, db, authReady } from "./firebase.js";
import {
  signInWithEmailAndPassword,
  reload,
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
const submitButton = form?.querySelector('button[type="submit"]');

function showMessage(text, type = "error") {
  if (!message) return;
  message.textContent = text;
  message.className = "notice";
  if (type === "error") message.classList.add("error");
  if (type === "success") message.classList.add("success");
  message.classList.remove("hidden");
}

function errorText(error) {
  const code = String(error?.code || "");
  const messages = {
    "auth/invalid-email": "Enter a valid administrator email address.",
    "auth/invalid-credential": "The email address or password is incorrect.",
    "auth/user-not-found": "No Firebase account exists for this email address.",
    "auth/wrong-password": "The password is incorrect.",
    "auth/user-disabled": "This account has been disabled in Firebase Authentication.",
    "auth/too-many-requests": "Too many login attempts. Wait a little and try again.",
    "auth/network-request-failed": "Network error. Check your internet connection.",
    "auth/operation-not-allowed": "Email/password sign-in is not enabled in Firebase Authentication.",
    "auth/unauthorized-domain": "This website domain is not authorized in Firebase Authentication.",
    "permission-denied": "Firestore denied the administrator lookup. Check the admins/{uid} access rule.",
    "firestore/permission-denied": "Firestore denied the administrator lookup. Check the admins/{uid} access rule."
  };
  return messages[code] || error?.message || "Login could not be completed. Please try again.";
}

let submitting = false;

if (!form || !emailInput || !passwordInput || !message || !submitButton) {
  console.error("Always Tutor admin login: required form elements are missing.");
  if (message) showMessage("The login page is incomplete. Please refresh or contact the website administrator.");
} else {
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submitting) return;

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    if (!email || !password) {
      showMessage("Enter your administrator email and password.");
      return;
    }

    submitting = true;
    submitButton.disabled = true;
    submitButton.textContent = "Signing in...";
    showMessage("Connecting to Firebase Authentication...", "notice");

    try {
      await authReady;

      const credential = await signInWithEmailAndPassword(auth, email, password);
      const user = credential.user;
      await reload(user);
      await user.getIdToken(true);

      if (!user.emailVerified) {
        await signOut(auth);
        throw new Error("Your administrator email is not verified. Verify it before signing in.");
      }

      submitButton.textContent = "Checking administrator permissions...";
      const adminSnapshot = await getDoc(doc(db, "admins", user.uid));

      if (!adminSnapshot.exists()) {
        await signOut(auth);
        throw new Error("Your password is correct, but no admins/" + user.uid + " record exists in Firestore.");
      }

      const admin = adminSnapshot.data() || {};
      const accountEmail = String(user.email || "").trim().toLowerCase();
      const recordEmail = String(admin.email || "").trim().toLowerCase();

      if (admin.role !== "admin" || admin.active !== true || !accountEmail || recordEmail !== accountEmail) {
        await signOut(auth);
        throw new Error("Administrator record is invalid. It must have role=admin, active=true, and the same email as your Firebase account.");
      }

      const token = await user.getIdTokenResult(true);
      if (token.claims.admin !== true) {
        await signOut(auth);
        throw new Error("Your administrator record exists, but the Firebase admin custom claim is missing. Complete the secure first-administrator setup before using the dashboard.");
      }

      showMessage("Login successful. Opening the administrator dashboard...", "success");
      window.location.replace(new URL("../admin/dashboard.html", window.location.href).href);
    } catch (error) {
      console.error("Always Tutor administrator login failed:", error);
      try {
        if (auth.currentUser) await signOut(auth);
      } catch (signOutError) {
        console.error("Could not clear the failed administrator session:", signOutError);
      }
      showMessage(errorText(error));
      submitting = false;
      submitButton.disabled = false;
      submitButton.textContent = "Secure Administrator Login";
    }
  });

  window.__alwaysTutorAdminLoginReady = true;
}
