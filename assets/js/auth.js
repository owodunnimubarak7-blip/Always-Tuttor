
import { auth, db, authReady } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut,
  reload
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


export async function initializeAuthPersistence() {
  await authReady;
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
      "This email already has an account. Please log in.",

    "auth/invalid-email":
      "Enter a valid email address.",

    "auth/weak-password":
      "Use a stronger password with at least 8 characters.",

    "auth/user-not-found":
      "No account was found with this email address.",

    "auth/wrong-password":
      "The password is incorrect.",

    "auth/invalid-credential":
      "The email or password is incorrect.",

    "auth/user-disabled":
      "This account has been disabled.",

    "auth/too-many-requests":
      "Too many attempts. Please wait and try again.",

    "auth/network-request-failed":
      "Network error. Check your internet connection.",

    "auth/operation-not-allowed":
      "Email/password authentication is not enabled in Firebase.",

    "auth/unauthorized-domain":
      "This domain is not authorised in Firebase.",

    "permission-denied":
      "Access denied. Check your account permissions."
  };

  return messages[code] ||
    error?.message ||
    "Something went wrong. Please try again.";
}


export function setButtonLoading(button, loading, normalText) {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? "Please wait..." : normalText;
}


// Wait until Firebase has restored the login session.

export function waitForCurrentUser() {
  return new Promise(resolve => {

    const unsubscribe = onAuthStateChanged(auth, user => {
      unsubscribe();
      resolve(user);
    });

  });
}


// Format Firestore dates safely.

export function formatDate(value) {
  if (!value) return "Not available";

  let date;

  if (typeof value.toDate === "function") {
    date = value.toDate();
  } else {
    date = new Date(value);
  }

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}


// Get and validate the currently logged-in student.

export async function getUserProfile() {

  await authReady;

  const user = await waitForCurrentUser();

  if (!user) {
    window.location.replace("../login.html");
    throw new Error("You must log in first.");
  }

  await reload(user);

  if (!user.emailVerified) {
    window.location.replace("../verify-email.html");
    throw new Error("Please verify your email.");
  }

  // Refresh Firebase's email_verified token claim.
  await user.getIdToken(true);

  const profileRef = doc(db, "users", user.uid);
  const snapshot = await getDoc(profileRef);

  if (!snapshot.exists()) {
    throw new Error(
      "Your student profile could not be found. " +
      "Please contact the administrator."
    );
  }

  const profile = snapshot.data();

  if (profile.role !== "student") {
    await signOut(auth);
    window.location.replace("../login.html");
    throw new Error("This account is not a student account.");
  }

  if (
    profile.status === "rejected" ||
    profile.status === "suspended"
  ) {
    await signOut(auth);
    window.location.replace("../login.html");
    throw new Error("Your student account is not currently active.");
  }

  if (
    profile.approved !== true ||
    profile.status !== "approved"
  ) {
    window.location.replace("../pending.html");
    throw new Error("Your account is awaiting administrator approval.");
  }

  return {
    user,
    profile
  };
}


// Logout.

export async function logout() {
  await signOut(auth);
  window.location.replace("../login.html");
}
