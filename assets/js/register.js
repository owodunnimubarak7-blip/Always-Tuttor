
import { auth, db } from "./firebase.js";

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

import {
  initializeAuthPersistence,
  showAuthMessage,
  clearAuthMessage,
  getFriendlyAuthError,
  setButtonLoading
} from "./auth.js";


const form = document.getElementById("registerForm");
const message = document.getElementById("registerMessage");
const button = document.getElementById("registerButton");


form.addEventListener("submit", async event => {

  event.preventDefault();

  clearAuthMessage(message);

  const fullName =
    document.getElementById("fullName").value.trim();

  const email =
    document.getElementById("email").value.trim().toLowerCase();

  const password =
    document.getElementById("password").value;

  const confirmPassword =
    document.getElementById("confirmPassword").value;

  const phone =
    document.getElementById("phone")?.value.trim() || "";

  const accepted =
    document.getElementById("acceptTerms").checked;


  if (fullName.length < 2) {
    showAuthMessage(message, "Enter your full name.", "error");
    return;
  }

  if (password.length < 8) {
    showAuthMessage(
      message,
      "Your password must contain at least 8 characters.",
      "error"
    );
    return;
  }

  if (password !== confirmPassword) {
    showAuthMessage(
      message,
      "Your passwords do not match.",
      "error"
    );
    return;
  }

  if (!accepted) {
    showAuthMessage(
      message,
      "Please accept the terms and conditions.",
      "error"
    );
    return;
  }


  setButtonLoading(button, true, "Create account");

  try {

    await initializeAuthPersistence();

    const credential =
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

    const user = credential.user;

    await updateProfile(user, {
      displayName: fullName
    });


    // Create the official student profile.

    await setDoc(
      doc(db, "users", user.uid),
      {
        uid: user.uid,
        fullName,
        email: user.email,
        phone,

        role: "student",

        approved: false,
        status: "pending",

        emailVerified: false,

        createdAt: serverTimestamp()
      }
    );


    // Send verification email.

    await sendEmailVerification(user);

    showAuthMessage(
      message,
      "Account created successfully. Check your email to verify your account.",
      "success"
    );

    form.reset();

    setTimeout(() => {
      window.location.href = "verify-email.html";
    }, 1200);


  } catch (error) {

    console.error("Registration error:", error);

    showAuthMessage(
      message,
      error.code === "permission-denied"
        ? "Your account was created, but the student profile could not be saved. Please contact the administrator before registering again."
        : getFriendlyAuthError(error),
      "error"
    );

    setButtonLoading(button, false, "Create account");

  }

});
