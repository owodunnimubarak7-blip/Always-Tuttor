
import { auth, db, authReady } from "./firebase-config.js";

import {
  signInWithEmailAndPassword,
  reload,
  signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const $ = id => document.getElementById(id);

const form = $("adminLoginForm");
const emailInput = $("email");
const passwordInput = $("password");
const button = $("adminLoginButton");
const message = $("adminLoginMessage");

let busy = false;

function showMessage(text, type = "error") {
  message.textContent = text;
  message.className = `admin-message show ${type}`;
}

form.addEventListener("submit", async event => {
  event.preventDefault();

  if (busy) return;

  const email = emailInput.value.trim().toLowerCase();
  const password = passwordInput.value;

  if (!email || !password) {
    showMessage("Enter your administrator email and password.");
    return;
  }

  busy = true;
  button.disabled = true;
  button.textContent = "Verifying administrator...";

  let authenticated = false;

  try {
    await authReady;

    const credential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    authenticated = true;

    await reload(credential.user);

    const user = auth.currentUser;

    if (!user || !user.emailVerified) {
      throw new Error(
        "Please verify your administrator email before continuing."
      );
    }

    const snapshot = await getDoc(
      doc(db, "admins", user.uid)
    );

    if (!snapshot.exists()) {
      throw new Error(
        "This account has not been registered as an administrator."
      );
    }

    const admin = snapshot.data();

    const registeredEmail = String(admin.email || "")
      .trim()
      .toLowerCase();

    if (
      admin.role !== "admin" ||
      admin.active !== true ||
      registeredEmail !== String(user.email || "").toLowerCase()
    ) {
      throw new Error("Administrator access denied.");
    }

    showMessage("Login successful. Opening dashboard...", "success");

    location.replace("admin/dashboard.html");

  } catch (error) {
    console.error("Admin login:", error);

    if (authenticated && auth.currentUser) {
      try {
        await signOut(auth);
      } catch (logoutError) {
        console.error(logoutError);
      }
    }

    const errors = {
      "auth/invalid-credential":
        "Incorrect email or password.",

      "auth/invalid-email":
        "Enter a valid email address.",

      "auth/too-many-requests":
        "Too many attempts. Please wait and try again.",

      "auth/network-request-failed":
        "Network error. Check your internet connection.",

      "auth/unauthorized-domain":
        "This domain is not authorised in Firebase."
    };

    showMessage(
      errors[error.code] || error.message ||
      "Administrator login failed."
    );

  } finally {
    busy = false;
    button.disabled = false;
    button.textContent = "Secure administrator login";
  }
});

$("year").textContent = new Date().getFullYear();
