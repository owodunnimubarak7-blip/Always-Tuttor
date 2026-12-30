
import { auth, db, authReady } from "../../firebase-config.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

let currentUser = null;
let currentProfile = null;

export async function getCurrentUser() {
  await authReady;

  if (auth.currentUser) {
    currentUser = auth.currentUser;
    return currentUser;
  }

  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      currentUser = user;
      resolve(user);
    });
  });
}

export async function getUserProfile() {
  const user = await getCurrentUser();

  if (!user) {
    location.replace("../login.html");
    throw new Error("You must log in first.");
  }

  const token = await user.getIdTokenResult(true);

  if (token.claims.admin === true) {
    location.replace("../admin/dashboard.html");
    throw new Error("Administrator account detected.");
  }

  const profileRef = doc(db, "users", user.uid);
  const profileSnap = await getDoc(profileRef);

  if (!profileSnap.exists()) {
    await logout();
    throw new Error("Participant profile not found.");
  }

  const profile = profileSnap.data();

  if (profile.status !== "approved") {
    location.replace("../pending.html");
    throw new Error("Your account is awaiting approval.");
  }

  if (!user.emailVerified) {
    await logout();
    location.replace("../login.html");
    throw new Error("Please verify your email.");
  }

  currentUser = user;
  currentProfile = profile;

  return {
    user,
    profile
  };
}

export async function logout() {
  await authReady;
  await signOut(auth);
  location.replace("../index.html");
}

export function getCachedUser() {
  return currentUser;
}

export function getCachedProfile() {
  return currentProfile;
}

export function showMessage(element, message, type = "notice") {
  if (!element) return;

  element.textContent = message;
  element.className = type;
}

export function formatDate(value) {
  if (!value) return "Not available";

  const date = value.toDate
    ? value.toDate()
    : new Date(value);

  return date.toLocaleString();
}

export function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}
