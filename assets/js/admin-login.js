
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
const button = document.getElementById("adminLoginButton");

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


function explain(error) {

  const errors = {
    "auth/invalid-email":
      "Enter a valid administrator email.",

    "auth/invalid-credential":
      "Incorrect administrator email or password.",

    "auth/user-not-found":
      "No account exists with this email.",

    "auth/wrong-password":
      "Incorrect password.",

    "auth/user-disabled":
      "This administrator account is disabled.",

    "auth/too-many-requests":
      "Too many login attempts. Please wait.",

    "auth/network-request-failed":
      "Network connection failed.",

    "auth/operation-not-allowed":
      "Enable Email/Password authentication in Firebase.",

    "auth/unauthorized-domain":
      "This website domain is not authorised in Firebase."
  };

  return errors[error.code] ||
    error.message ||
    "Administrator authentication failed.";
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
  loading(true);

  try {

    await authReady;

    const credential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;

    await reload(user);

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
        "No administrator record exists for this account. Complete the authorised administrator setup first."
      );
    }

    const admin = snapshot.data();

    const accountEmail =
      String(user.email || "").trim().toLowerCase();

    const recordEmail =
      String(admin.email || "").trim().toLowerCase();

    if (
      admin.role !== "admin" ||
      admin.active !== true ||
      !accountEmail ||
      accountEmail !== recordEmail
    ) {
      throw new Error(
        "Administrator access denied. Your administrator record is inactive or incorrect."
      );
    }

    const token = await user.getIdTokenResult(true);

    if (token.claims.admin !== true) {
      throw new Error(
        "Your administrator custom claim is missing. Contact the system administrator."
      );
    }

    showMessage(
      "Authentication successful. Opening administration centre...",
      "success"
    );

    window.location.replace("admin/dashboard.html");

  } catch (error) {

    console.error("Administrator login error:", error);

    if (auth.currentUser) {
      try {
        await signOut(auth);
      } catch (signOutError) {
        console.error("Cleanup error:", signOutError);
      }
    }

    showMessage(explain(error));

  } finally {

    busy = false;
    loading(false);

  }

});


console.log("Always Tutor administrator login initialized.");
