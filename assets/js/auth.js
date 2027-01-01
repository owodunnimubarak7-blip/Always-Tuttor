
import { auth } from "./firebase-config.js";

import {
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

export async function initializeAuthPersistence() {
  await setPersistence(auth, browserLocalPersistence);
}

export function showAuthMessage(element, message, type = "info") {
  if (!element) return;

  element.textContent = message;
  element.className = `auth-message show ${type}`;
}

export function clearAuthMessage(element) {
  if (!element) return;

  element.textContent = "";
  element.className = "auth-message";
}

export function getFriendlyAuthError(error) {
  const code = error?.code || "";

  const messages = {
    "auth/email-already-in-use":
      "This email address already has an account. Please log in instead.",

    "auth/invalid-email":
      "Please enter a valid email address.",

    "auth/weak-password":
      "Your password is too weak. Use at least 8 characters.",

    "auth/user-not-found":
      "No account was found with this email address.",

    "auth/wrong-password":
      "The password you entered is incorrect.",

    "auth/invalid-credential":
      "The email or password is incorrect.",

    "auth/user-disabled":
      "This account has been disabled. Contact the administrator.",

    "auth/too-many-requests":
      "Too many attempts. Please wait and try again.",

    "auth/network-request-failed":
      "Network error. Check your internet connection.",

    "auth/operation-not-allowed":
      "This authentication method is not enabled in Firebase.",

    "auth/unauthorized-domain":
      "This website domain is not authorised in Firebase Authentication.",

    "auth/missing-password":
      "Please enter your password.",

    "auth/requires-recent-login":
      "Please log in again before performing this operation."
  };

  return messages[code] ||
    "Something went wrong. Please try again. If the problem continues, contact support.";
}

export function setButtonLoading(button, loading, normalText) {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading
    ? "Please wait..."
    : normalText;
}
