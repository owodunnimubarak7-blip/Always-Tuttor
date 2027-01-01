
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
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


const $ = id => document.getElementById(id);

const form = $("loginForm");
const button = $("loginButton");
const buttonText = $("buttonText");
const message = $("loginMessage");

const emailInput = $("email");
const passwordInput = $("password");
const togglePassword = $("togglePassword");

let busy = false;


function showMessage(text, type = "info") {
  message.textContent = text;
  message.className = `login-message show ${type}`;
}


function setLoading(value) {
  button.disabled = value;
  button.classList.toggle("loading", value);

  buttonText.textContent = value
    ? "Signing you in..."
    : "Sign in securely";
}


togglePassword?.addEventListener("click", () => {

  const visible = passwordInput.type === "password";

  passwordInput.type = visible ? "text" : "password";

  togglePassword.textContent = visible ? "Hide" : "Show";

  togglePassword.setAttribute(
    "aria-label",
    visible ? "Hide password" : "Show password"
  );

});


form.addEventListener("submit", async event => {

  event.preventDefault();

  if (busy) return;

  const email = emailInput.value.trim().toLowerCase();
  const password = passwordInput.value;

  if (!email || !password) {
    showMessage("Enter your email and password.", "error");
    return;
  }

  busy = true;
  setLoading(true);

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

      showMessage(
        "Please verify your email address first. Redirecting...",
        "info"
      );

      setTimeout(() => {
        location.replace("verify-email.html");
      }, 1000);

      return;
    }

    await user.getIdToken(true);

    const profileRef = doc(db, "users", user.uid);

    let snapshot = await getDoc(profileRef);

    // Recover an older verified account without a profile.
    // Never automatically approve it.

    if (!snapshot.exists()) {

      await setDoc(profileRef, {
        uid: user.uid,
        fullName: user.displayName || email.split("@")[0],
        email: user.email,
        phone: "",
        role: "student",
        approved: false,
        status: "pending",
        emailVerified: false,
        createdAt: serverTimestamp()
      });

      snapshot = await getDoc(profileRef);

    }

    const profile = snapshot.data();

    if (profile.role !== "student") {

      await signOut(auth);

      throw new Error(
        "This account is not registered as a student."
      );

    }

    // Sync Firebase's verified email status with Firestore.

    if (profile.emailVerified !== true) {

      await updateDoc(profileRef, {
        emailVerified: true
      });

    }

    if (
      profile.status === "rejected" ||
      profile.status === "suspended"
    ) {

      await signOut(auth);

      throw new Error(
        "Your account is restricted. Please contact the administrator."
      );

    }

    if (
      profile.approved !== true ||
      profile.status !== "approved"
    ) {

      showMessage(
        "Your email is verified. Your account is awaiting administrator approval.",
        "info"
      );

      setTimeout(() => {
        location.replace("pending.html");
      }, 1000);

      return;

    }

    const name =
      profile.fullName ||
      user.displayName ||
      "Student";

    showMessage(
      `Welcome back, ${name}! Opening your dashboard...`,
      "success"
    );

    setTimeout(() => {
      location.replace("student/dashboard.html");
    }, 900);

  } catch (error) {

    console.error("Student login error:", error);

    const errors = {
      "auth/invalid-credential":
        "Incorrect email or password.",

      "auth/user-not-found":
        "No account exists with this email.",

      "auth/invalid-email":
        "Enter a valid email address.",

      "auth/user-disabled":
        "Your account has been disabled.",

      "auth/too-many-requests":
        "Too many attempts. Please wait.",

      "auth/network-request-failed":
        "Check your internet connection.",

      "permission-denied":
        "Your profile update was denied by Firebase security rules.",

      "auth/unauthorized-domain":
        "This website is not authorised in Firebase."
    };

    showMessage(
      errors[error.code] || error.message ||
      "Unable to sign in. Please try again.",
      "error"
    );

  } finally {

    busy = false;
    setLoading(false);

  }

});


$("loginYear").textContent = new Date().getFullYear();

console.log("Always Tutor student login initialized.");
