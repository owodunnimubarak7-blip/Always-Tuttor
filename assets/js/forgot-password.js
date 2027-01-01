
import { auth, authReady } from "./firebase.js";

import {
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";


const form = document.getElementById("resetForm");
const emailInput = document.getElementById("email");
const button = document.getElementById("resetButton");
const buttonText = document.getElementById("resetButtonText");
const message = document.getElementById("resetMessage");


function showMessage(text, type) {
  message.textContent = text;
  message.className = `login-message show ${type}`;
}


form.addEventListener("submit", async event => {

  event.preventDefault();

  const email = emailInput.value.trim().toLowerCase();

  if (!emailInput.validity.valid || !email) {
    showMessage("Enter a valid email address.", "error");
    return;
  }

  button.disabled = true;
  button.classList.add("loading");
  buttonText.textContent = "Sending...";

  try {

    await authReady;

    await sendPasswordResetEmail(auth, email);

    showMessage(
      "If an account exists for that address, a password reset email will be sent. Check your inbox and spam folder.",
      "success"
    );

    form.reset();

  } catch (error) {

    console.error("Password reset error:", error);

    const errors = {
      "auth/invalid-email": "Enter a valid email address.",
      "auth/too-many-requests": "Too many requests. Please wait and try again.",
      "auth/network-request-failed": "Check your internet connection.",
      "auth/unauthorized-domain": "This domain is not authorised in Firebase."
    };

    showMessage(
      errors[error.code] || "Unable to process your request. Please try again.",
      "error"
    );

  } finally {

    button.disabled = false;
    button.classList.remove("loading");
    buttonText.textContent = "Send reset link";

  }

});
