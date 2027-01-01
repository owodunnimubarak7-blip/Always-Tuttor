
import { auth, db } from "./firebase.js";

import {
  onAuthStateChanged,
  sendEmailVerification,
  reload
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  doc,
  updateDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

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
      "Please log in before verifying your email.",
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

    if (!currentUser.emailVerified) {

      showAuthMessage(
        message,
        "Email verification has not been detected yet. Open the email link and try again.",
        "info"
      );

      return;
    }

    // Refresh the verified email claim.

    await currentUser.getIdToken(true);

    // Update only the permitted profile field.

    await updateDoc(
      doc(db, "users", currentUser.uid),
      {
        emailVerified: true
      }
    );

    showAuthMessage(
      message,
      "Email successfully verified. Your account is now awaiting administrator approval.",
      "success"
    );

    setTimeout(() => {
      window.location.href = "pending.html";
    }, 1200);


  } catch (error) {

    console.error("Verification error:", error);

    showAuthMessage(
      message,
      getFriendlyAuthError(error),
      "error"
    );

  } finally {

    setButtonLoading(
      checkButton,
      false,
      "I've verified my email"
    );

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
        "Your email is already verified.",
        "success"
      );

      return;
    }

    await sendEmailVerification(currentUser);

    showAuthMessage(
      message,
      "A new verification email has been sent.",
      "success"
    );

  } catch (error) {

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
