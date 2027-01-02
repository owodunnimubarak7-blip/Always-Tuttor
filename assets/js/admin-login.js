
import {
  auth,
  db,
  authReady
} from "../../firebase-config.js";

import {
  signInWithEmailAndPassword,
  signOut,
  reload
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


const $ = id => document.getElementById(id);

const form = $("adminLoginForm");
const email = $("email");
const password = $("password");
const button = $("adminLoginButton");
const message = $("adminLoginMessage");

let processing = false;


function display(text, type = "error") {
  message.textContent = text;
  message.className = `login-status ${type}`;
}


function setLoading(loading) {
  button.disabled = loading;
  button.textContent = loading
    ? "Authenticating..."
    : "Secure administrator login";
}


if (!form || !email || !password || !button || !message) {
  throw new Error("Administrator login HTML elements are missing.");
}


// Confirm that the JavaScript module loaded successfully.
window.__alwaysTutorAdminReady = true;

display("Login system ready. Enter your administrator credentials.", "success");

setLoading(false);


form.addEventListener("submit", async event => {

  event.preventDefault();

  if (processing) return;

  const enteredEmail = email.value.trim().toLowerCase();
  const enteredPassword = password.value;

  if (!enteredEmail || !enteredPassword) {
    display("Enter your email and password.");
    return;
  }

  processing = true;
  setLoading(true);

  let signedIn = false;

  try {

    display("Connecting to Firebase...", "success");

    await authReady;

    const credential = await signInWithEmailAndPassword(
      auth,
      enteredEmail,
      enteredPassword
    );

    signedIn = true;

    const user = credential.user;

    await reload(user);

    if (!user.emailVerified) {
      throw new Error(
        "Your administrator email has not been verified."
      );
    }

    display("Checking administrator permissions...", "success");

    const adminReference = doc(db, "admins", user.uid);

    const adminSnapshot = await getDoc(adminReference);

    if (!adminSnapshot.exists()) {
      throw new Error("Administrator record not found in Firestore.");
    }

    const admin = adminSnapshot.data();

    if (
      admin.role !== "admin" ||
      admin.active !== true ||
      String(admin.email || "").trim().toLowerCase() !==
      String(user.email || "").trim().toLowerCase()
    ) {
      throw new Error("Administrator access denied.");
    }

    display("Login successful. Opening administration centre...", "success");

    location.href = "./admin/dashboard.html";

  } catch (error) {

    console.error("ALWAYS TUTOR ADMIN LOGIN ERROR:", error);

    if (signedIn && auth.currentUser) {
      try {
        await signOut(auth);
      } catch (logoutError) {
        console.error(logoutError);
      }
    }

    const errors = {
      "auth/invalid-credential": "Incorrect email or password.",
      "auth/user-not-found": "Administrator account not found.",
      "auth/wrong-password": "Incorrect password.",
      "auth/user-disabled": "This account has been disabled.",
      "auth/too-many-requests": "Too many attempts. Try again later.",
      "auth/network-request-failed": "Internet connection problem.",
      "auth/unauthorized-domain": "Authorise this domain in Firebase.",
      "permission-denied": "Firestore permission denied."
    };

    display(
      errors[error.code] || error.message || "Administrator login failed."
    );

  } finally {

    processing = false;
    setLoading(false);

  }

});
