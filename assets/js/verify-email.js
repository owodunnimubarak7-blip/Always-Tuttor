
import { auth } from "./firebase-config.js";

import {
  onAuthStateChanged,
  sendEmailVerification,
  reload,
  signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  showAuthMessage,
  getFriendlyAuthError,
  setButtonLoading
} from "./auth.js";


const message =
  document.getElementById("verificationMessage");

const checkButton =
  document.getElementById("checkVerification");

const resendButton =
  document.getElementById("resendVerification");

let currentUser = null;


onAuthStateChanged(auth, user => {

  currentUser = user;

  if (!user) {

    showAuthMessage(
      message,
      "Please log in or register to access email verification.",
      "info"
    );

    checkButton.disabled = true;
    resendButton.disabled = true;

  }

});


checkButton.addEventListener("click", async () => {

  if (!currentUser) return;

  setButtonLoading(
    checkButton,
    true,
    "I've verified my email"
  );

  try {

    await reload(currentUser);

    if (currentUser.emailVerified) {

      showAuthMessage(
        message,
        "Your email has been verified successfully! Your account will now proceed to the next stage.",
        "success"
      );

      // Student approval and dashboard access
      // will be implemented in Batch 3.

      setTimeout(() => {
        window.location.href = "pending-approval.html";
      }, 1200);

    } else {

      showAuthMessage(
        message,
        "We have not detected verification yet. Open the verification email and try again.",
        "info"
      );

    }

  } catch (error) {

    console.error("Verification check error:", error);

    showAuthMessage(
      message,
      getFriendlyAuthError(error),
      "error"
    );

  } finally {

    if (!currentUser?.emailVerified) {
      setButtonLoading(
        checkButton,
        false,
        "I've verified my email"
      );
    }

  }

});


resendButton.addEventListener("click", async () => {

  if (!currentUser) return;

  setButtonLoading(
    resendButton,
    true,
    "Resend verification email"
  );

  try {

    await reload(currentUser);

    if (currentUser.emailVerified) {

      showAuthMessage(
        message,
        "Your email is already verified. Continue to the next stage.",
        "success"
      );

      return;
    }

    await sendEmailVerification(currentUser);

    showAuthMessage(
      message,
      "A new verification email has been sent. Please check your inbox and spam folder.",
      "success"
    );

  } catch (error) {

    console.error("Resend verification error:", error);

    showAuthMessage(
      message,
      getFriendlyAuthError(error),
      "error"
    );

  } finally {

    setButtonLoading(
      resendButton,
      false,
      "Resend verification email"
    );

  }

});
