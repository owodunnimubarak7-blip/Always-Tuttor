
import { auth, db, authReady } from "../firebase-config.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

export async function requireAdmin() {
  await authReady;

  let user = auth.currentUser;

  if (!user) {
    user = await new Promise(resolve => {
      const unsubscribe = onAuthStateChanged(auth, current => {
        unsubscribe();
        resolve(current);
      });
    });
  }

  if (!user) {
    location.replace("../login.html");
    throw new Error("Administrator login required.");
  }

  const token = await user.getIdTokenResult(true);

  if (token.claims.admin !== true) {
    location.replace("../student/dashboard.html");
    throw new Error("Administrator permission required.");
  }

  return user;
}

export async function adminLogout() {
  await signOut(auth);
  location.replace("../index.html");
}

export function showMessage(element, message, type = "notice") {
  element.textContent = message;
  element.className = type;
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

export function formatDate(value) {
  if (!value) return "Not available";

  const date = value.toDate
    ? value.toDate()
    : new Date(value);

  return date.toLocaleString();
}

export { db, auth };
