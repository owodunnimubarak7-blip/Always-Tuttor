
import { auth } from "./firebase-config.js";

import {
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  initializeAuthPersistence,
  showAuthMessage,
  clearAuthMessage,
  getFriendlyAuthError,
  setButtonLoading
} from "./auth.js";


const form = document.getElementById("loginForm");
const message = document.getElementById("loginMessage");
const button = document.getElementById("loginButton");

const passwordInput =
  document.getElementById("password");

const showPassword =
  document.getElementById("showPassword");


showPassword.addEventListener("change", () => {

  passwordInput.type = showPassword.checked
    ? "text"
    : "password";

});


form.addEventListener("submit", async event => {

  event.preventDefault();

  clearAuthMessage(message);

  const email =
    document.getElementById("email").value.trim();

  const password = passwordInput.value;

  setButtonLoading(button, true, "Log in");


  try {

    await initializeAuthPersistence();

    const credential =
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

    const user = credential.user;


    // Email verification is mandatory.

    if (!user.emailVerified) {

      showAuthMessage(
        message,
        "Your email address has not been verified. Please complete email verification.",
        "info"
      );

      // Keep session active for verification page.

      setTimeout(() => {
        window.location.href = "verify-email.html";
      }, 1000);

      return;
    }


    // Student approval and role verification
    // will be enforced in Batch 3.

    showAuthMessage(
      message,
      "Login successful. Opening your learning space...",
      "success"
    );

    setTimeout(() => {

      window.location.href = "student/dashboard.html";

    }, 700);


  } catch (error) {

    console.error("Login error:", error);

    showAuthMessage(
      message,
      getFriendlyAuthError(error),
      "error"
    );

    setButtonLoading(button, false, "Log in");

  }

});
