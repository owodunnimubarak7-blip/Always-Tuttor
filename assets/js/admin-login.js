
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
  getDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


const form = document.getElementById("adminLoginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const message = document.getElementById("adminLoginMessage");
const button = document.getElementById("adminLoginButton");
const toggle = document.getElementById("togglePassword");

let busy = false;


function showMessage(text, type = "error") {
  message.textContent = text;
  message.className = `admin-message show ${type}`;
}


function loading(value) {
  button.disabled = value;
  button.textContent = value
    ? "Authenticating..."
    : "Secure administrator login";
}


toggle?.addEventListener("click", () => {

  const visible = passwordInput.type === "password";

  passwordInput.type = visible ? "text" : "password";

  toggle.textContent = visible ? "Hide" : "Show";

});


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
  loading(true);

  try {

    await authReady;

    const credential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    let user = credential.user;

    await reload(user);

    user = auth.currentUser;

    if (!user.emailVerified) {
      throw new Error(
        "Verify your administrator email before signing in."
      );
    }

    const snapshot = await getDoc(
      doc(db, "admins", user.uid)
    );

    if (!snapshot.exists()) {
      throw new Error(
        "This account has not been provisioned as an administrator."
      );
    }

    const admin = snapshot.data();

    const accountEmail = String(user.email || "")
      .trim()
      .toLowerCase();

    const recordEmail = String(admin.email || "")
      .trim()
      .toLowerCase();

    if (
      admin.role !== "admin" ||
      admin.active !== true ||
      !accountEmail ||
      accountEmail !== recordEmail
    ) {
      throw new Error(
        "Administrator access denied. Check your administrator record."
      );
    }

    showMessage(
      "Authentication successful. Opening your dashboard...",
      "success"
    );

    window.location.replace("admin/dashboard.html");

  } catch (error) {

    console.error("Administrator login error:", error);

    if (auth.currentUser) {
      try {
        await signOut(auth);
      } catch (cleanupError) {
        console.error(cleanupError);
      }
    }

    const errors = {
      "auth/invalid-credential":
        "Incorrect administrator email or password.",

      "auth/invalid-email":
        "Enter a valid email address.",

      "auth/too-many-requests":
        "Too many login attempts. Please wait.",

      "auth/network-request-failed":
        "Network connection failed.",

      "auth/unauthorized-domain":
        "This website domain is not authorised in Firebase."
    };

    showMessage(
      errors[error.code] || error.message ||
      "Administrator login failed."
    );

  } finally {

    busy = false;
    loading(false);

  }

});


console.log("Always Tutor admin login initialized.");
