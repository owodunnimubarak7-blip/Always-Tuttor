
import { auth } from "./firebase-config.js";

import {
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  initializeAuthPersistence,
  showAuthMessage,
  clearAuthMessage,
  getFriendlyAuthError,
  setButtonLoading
} from "./auth.js";


const form =
  document.getElementById("resetForm");

const message =
  document.getElementById("resetMessage");

const button =
  document.getElementById("resetButton");


form.addEventListener("submit", async event => {

  event.preventDefault();

  clearAuthMessage(message);

  const email =
    document.getElementById("email").value.trim();

  setButtonLoading(
    button,
    true,
    "Send reset link"
  );


  try {

    await initializeAuthPersistence();

    await sendPasswordResetEmail(auth, email);

    showAuthMessage(
      message,
      "If an account exists for that email address, a password reset email will be sent. Please check your inbox and spam folder.",
      "success"
    );

    form.reset();

  } catch (error) {

    console.error("Password reset error:", error);

    showAuthMessage(
      message,
      getFriendlyAuthError(error),
      "error"
    );

  } finally {

    setButtonLoading(
      button,
      false,
      "Send reset link"
    );

  }

});
