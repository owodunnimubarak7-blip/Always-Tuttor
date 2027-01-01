
import { auth, db, authReady } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


const $ = id => document.getElementById(id);

const form = $("registerForm");
const button = $("registerButton");
const buttonText = $("registerButtonText");
const message = $("registerMessage");

const fullNameInput = $("fullName");
const emailInput = $("email");
const phoneInput = $("phone");
const passwordInput = $("password");
const confirmInput = $("confirmPassword");
const termsInput = $("acceptTerms");


function showMessage(text, type = "info") {
  message.textContent = text;
  message.className = `register-message show ${type}`;
}


function setLoading(loading) {
  button.disabled = loading;
  button.classList.toggle("loading", loading);

  buttonText.textContent = loading
    ? "Creating your account..."
    : "Create my account";
}


function friendlyError(error) {

  const errors = {
    "auth/email-already-in-use":
      "This email already has an account. Please sign in instead.",

    "auth/invalid-email":
      "Enter a valid email address.",

    "auth/weak-password":
      "Your password is too weak. Use at least 8 characters.",

    "auth/operation-not-allowed":
      "Email and password registration is not enabled in Firebase.",

    "auth/network-request-failed":
      "Network connection failed. Please check your internet.",

    "auth/too-many-requests":
      "Too many attempts. Please wait before trying again.",

    "auth/unauthorized-domain":
      "This website is not authorised in Firebase.",

    "permission-denied":
      "Firebase denied permission to save your student profile. Please contact support."
  };

  return errors[error.code] ||
    error.message ||
    "Registration failed. Please try again.";
}


// Password visibility controls.

document.querySelectorAll("[data-password]").forEach(control => {

  control.addEventListener("click", () => {

    const input = $(control.dataset.password);

    const visible = input.type === "password";

    input.type = visible ? "text" : "password";

    control.textContent = visible ? "Hide" : "Show";

  });

});


// Password strength indicator.

passwordInput.addEventListener("input", () => {

  const password = passwordInput.value;

  let score = 0;

  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  const width = [0, 20, 40, 60, 80, 100][score];

  $("strengthBar").style.width = `${width}%`;

  const labels = [
    "Use at least 8 characters.",
    "Very weak password.",
    "Weak password.",
    "Fair password.",
    "Strong password.",
    "Excellent password."
  ];

  $("strengthText").textContent = labels[score];

});


// Validate the registration form.

function validateForm() {

  const fullName = fullNameInput.value.trim();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const confirmation = confirmInput.value;

  if (fullName.length < 2) {
    showMessage("Please enter your full name.", "error");
    fullNameInput.focus();
    return false;
  }

  if (fullName.length > 100) {
    showMessage("Your name is too long.", "error");
    return false;
  }

  if (!emailInput.validity.valid || !email) {
    showMessage("Enter a valid email address.", "error");
    emailInput.focus();
    return false;
  }

  if (password.length < 8) {
    showMessage(
      "Your password must contain at least 8 characters.",
      "error"
    );
    passwordInput.focus();
    return false;
  }

  if (password !== confirmation) {
    showMessage(
      "Your passwords do not match.",
      "error"
    );
    confirmInput.focus();
    return false;
  }

  if (!termsInput.checked) {
    showMessage(
      "Please accept the terms and conditions.",
      "error"
    );
    return false;
  }

  return true;
}


// Main registration process.

form.addEventListener("submit", async event => {

  event.preventDefault();

  message.className = "register-message";

  if (!validateForm()) return;

  setLoading(true);

  const fullName = fullNameInput.value.trim();
  const email = emailInput.value.trim().toLowerCase();
  const phone = phoneInput.value.trim();
  const password = passwordInput.value;

  let accountCreated = false;

  try {

    // Wait for the existing Firebase instance.

    await authReady;

    // Create authentication account.

    const credential =
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

    const user = credential.user;

    accountCreated = true;

    // Save student's display name.

    await updateProfile(user, {
      displayName: fullName
    });

    // Create the Firestore student profile.

    await setDoc(
      doc(db, "users", user.uid),
      {
        uid: user.uid,
        fullName: fullName,
        email: user.email,
        phone: phone,

        role: "student",

        approved: false,
        status: "pending",

        emailVerified: false,

        createdAt: serverTimestamp()
      }
    );

    // Send verification email.

    await sendEmailVerification(user);

    showMessage(
      "Your account has been created! A verification link has been sent to your email.",
      "success"
    );

    form.reset();

    $("strengthBar").style.width = "0%";
    $("strengthText").textContent =
      "Use at least 8 characters.";

    setTimeout(() => {
      window.location.replace("verify-email.html");
    }, 1500);

  } catch (error) {

    console.error(
      "ALWAYS TUTOR REGISTRATION ERROR:",
      error
    );

    if (accountCreated) {

      showMessage(
        "Your Firebase account was created, but a later registration step failed. Do not register again with another account. Please sign in with the password you created or contact support. Error: " +
        friendlyError(error),
        "error"
      );

    } else {

      showMessage(friendlyError(error), "error");

    }

    setLoading(false);

  }

});


// Footer year.

$("registerYear").textContent =
  new Date().getFullYear();

console.log("Always Tutor registration initialized.");
