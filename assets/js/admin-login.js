
import {
  auth,
  db,
  authReady
} from "../../firebase-config.js";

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

if (!form || !emailInput || !passwordInput || !button || !message) {
  console.error("Administrator login: Required HTML elements missing.");
  throw new Error("Administrator login page is incorrectly configured.");
}

form.addEventListener("submit", async event => {
  event.preventDefault();

  if (busy) return;

  const email = emailInput.value.trim().toLowerCase();
  const password = passwordInput.value;

  if (!email || !password) {
    showMessage("Please enter your email and password.");
    return;
  }

  busy = true;
  button.disabled = true;
  button.textContent = "Authenticating...";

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

    if (!user) {
      throw new Error("Authentication session unavailable.");
    }

    if (!user.emailVerified) {
      throw new Error(
        "Your administrator email is not verified. Verify it before logging in."
      );
    }

    const adminRef = doc(db, "admins", user.uid);
    const adminSnapshot = await getDoc(adminRef);

    if (!adminSnapshot.exists()) {
      throw new Error(
        "Administrator record not found. Contact the system owner."
      );
    }

    const admin = adminSnapshot.data();

    if (
      admin.role !== "admin" ||
      admin.active !== true ||
      String(admin.email || "").trim().toLowerCase() !==
      String(user.email || "").trim().toLowerCase()
    ) {
      throw new Error("Your administrator account is inactive or invalid.");
    }

    showMessage("Authentication successful. Opening dashboard...", "success");

    location.replace("admin/dashboard.html");

  } catch (error) {

    console.error("ADMIN LOGIN ERROR:", error);

    if (authenticated && auth.currentUser) {
      try {
        await signOut(auth);
      } catch (logoutError) {
        console.error("Logout error:", logoutError);
      }
    }

    const errors = {
      "auth/invalid-credential": "Incorrect email or password.",
      "auth/invalid-email": "Invalid email address.",
      "auth/user-disabled": "This account has been disabled.",
      "auth/too-many-requests": "Too many attempts. Try again later.",
      "auth/network-request-failed": "Network error. Check your internet.",
      "auth/unauthorized-domain": "This website domain is not authorised in Firebase.",
      "permission-denied": "Firestore permission denied. Check administrator security rules."
    };

    showMessage(
      errors[error.code] || error.message || "Login failed. Please try again."
    );

  } finally {

    busy = false;
    button.disabled = false;
    button.textContent = "Secure administrator login";

  }
});

$("year").textContent = new Date().getFullYear();
