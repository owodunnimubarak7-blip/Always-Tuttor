
import { auth, db, authReady } from "./firebase.js";

import {
  signInWithEmailAndPassword,
  reload,
  signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


const form = document.getElementById("loginForm");
const button = document.getElementById("loginButton");
const buttonText = document.getElementById("buttonText");
const message = document.getElementById("loginMessage");

const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

const togglePassword = document.getElementById("togglePassword");


// Display messages.

function showMessage(text, type = "info") {
  message.textContent = text;
  message.className = `login-message show ${type}`;
}


// Button loading state.

function setLoading(loading) {
  button.disabled = loading;
  button.classList.toggle("loading", loading);

  buttonText.textContent = loading
    ? "Signing you in..."
    : "Sign in securely";
}


// Friendly Firebase errors.

function getErrorMessage(error) {

  const messages = {
    "auth/invalid-email":
      "Please enter a valid email address.",

    "auth/invalid-credential":
      "Incorrect email or password. Please check your details.",

    "auth/user-not-found":
      "No account exists with this email address.",

    "auth/wrong-password":
      "Your password is incorrect.",

    "auth/user-disabled":
      "Your account has been disabled. Contact the administrator.",

    "auth/too-many-requests":
      "Too many login attempts. Please wait and try again.",

    "auth/network-request-failed":
      "Network connection failed. Check your internet connection.",

    "auth/operation-not-allowed":
      "Email and password login is not enabled in Firebase.",

    "auth/unauthorized-domain":
      "This website domain is not authorised in Firebase.",

    "permission-denied":
      "Firebase denied access to your student profile. Please contact support."
  };

  return messages[error.code] ||
    error.message ||
    "Unable to log in. Please try again.";
}


// Password visibility.

togglePassword.addEventListener("click", () => {

  const visible = passwordInput.type === "password";

  passwordInput.type = visible ? "text" : "password";

  togglePassword.textContent = visible ? "Hide" : "Show";

  togglePassword.setAttribute(
    "aria-label",
    visible ? "Hide password" : "Show password"
  );

  togglePassword.setAttribute(
    "aria-pressed",
    String(visible)
  );

});


// Main student login.

form.addEventListener("submit", async event => {

  event.preventDefault();

  const email = emailInput.value.trim().toLowerCase();

  const password = passwordInput.value;

  if (!email || !password) {
    showMessage(
      "Please enter your email address and password.",
      "error"
    );
    return;
  }

  setLoading(true);

  message.className = "login-message";

  try {

    // Wait for Firebase initialization and persistence.

    await authReady;

    // Authenticate student.

    const credential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;

    // Refresh the user's account information.

    await reload(user);

    // Email verification is compulsory.

    if (!user.emailVerified) {

      showMessage(
        "Your email address has not been verified. Redirecting you to email verification...",
        "info"
      );

      setTimeout(() => {
        window.location.replace("verify-email.html");
      }, 1200);

      return;
    }

    // Refresh Firebase security token.

    await user.getIdToken(true);

    // Retrieve the student's Firestore profile.

    const profileRef = doc(db, "users", user.uid);

    let profileSnapshot = await getDoc(profileRef);


    // Support older verified accounts without a profile.
    // Such accounts are created as PENDING, never approved.

    if (!profileSnapshot.exists()) {

      const newProfile = {
        uid: user.uid,
        fullName: user.displayName || email.split("@")[0],
        email: user.email,
        phone: "",
        role: "student",
        approved: false,
        status: "pending",
        emailVerified: true,
        createdAt: serverTimestamp()
      };

      await setDoc(profileRef, newProfile);

      showMessage(
        "Your student profile has been created. Your account is awaiting administrator approval.",
        "success"
      );

      setTimeout(() => {
        window.location.replace("pending.html");
      }, 1200);

      return;
    }


    const profile = profileSnapshot.data();


    // Only student accounts can use this login page.

    if (profile.role !== "student") {

      await signOut(auth);

      showMessage(
        "This account is not registered as a student account.",
        "error"
      );

      setLoading(false);

      return;
    }


    // Reject suspended or rejected accounts.

    if (
      profile.status === "rejected" ||
      profile.status === "suspended"
    ) {

      await signOut(auth);

      showMessage(
        "Your account is currently restricted. Please contact the administrator.",
        "error"
      );

      setLoading(false);

      return;
    }


    // Check administrator approval.

    if (
      profile.approved !== true ||
      profile.status !== "approved"
    ) {

      showMessage(
        "Your email is verified. Your student account is awaiting administrator approval.",
        "info"
      );

      setTimeout(() => {
        window.location.replace("pending.html");
      }, 1200);

      return;
    }


    // Successful login.

    const studentName =
      profile.fullName ||
      user.displayName ||
      "Student";

    showMessage(
      `Welcome back, ${studentName}! Opening your dashboard...`,
      "success"
    );

    setTimeout(() => {
      window.location.replace("student/dashboard.html");
    }, 900);


  } catch (error) {

    console.error("ALWAYS TUTOR LOGIN ERROR:", error);

    showMessage(
      getErrorMessage(error),
      "error"
    );

    setLoading(false);

  }

});


// Footer year.

document.getElementById("loginYear").textContent =
  new Date().getFullYear();


// Confirm that the login interface has initialized.

console.log("Always Tutor student login initialized successfully.");
