
import { auth } from "./firebase-config.js";

import {
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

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
    document.getElementById("email").value.trim();

  const password =
    document.getElementById("password").value;

  const confirmPassword =
    document.getElementById("confirmPassword").value;

  const acceptTerms =
    document.getElementById("acceptTerms").checked;


  if (fullName.length < 2) {
    showAuthMessage(
      message,
      "Please enter your full name.",
      "error"
    );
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

  if (!acceptTerms) {
    showAuthMessage(
      message,
      "Please accept the terms before continuing.",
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

    await sendEmailVerification(user);

    showAuthMessage(
      message,
      "Your account has been created. A verification email has been sent. Please check your inbox and spam folder.",
      "success"
    );

    form.reset();

    // Keep the Firebase session active so that the
    // verification page can access the signed-in user.

    setTimeout(() => {
      window.location.href = "verify-email.html";
    }, 1200);


  } catch (error) {

    console.error("Registration error:", error);

    showAuthMessage(
      message,
      getFriendlyAuthError(error),
      "error"
    );

    setButtonLoading(button, false, "Create account");

  }

});
