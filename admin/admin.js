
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
    location.replace("../admin-login.html");
    throw new Error("Administrator login required.");
  }

  // Use the same administrator record checked by admin-login.js.
  // The document ID must be the Firebase Authentication UID.
  const adminSnapshot = await getDoc(doc(db, "admins", user.uid));

  if (!adminSnapshot.exists()) {
    await signOut(auth);
    location.replace("../admin-login.html");
    throw new Error("Administrator record not found for this account.");
  }

  const admin = adminSnapshot.data();
  const accountEmail = String(user.email || "").trim().toLowerCase();
  const recordEmail = String(admin.email || "").trim().toLowerCase();

  if (
    admin.role !== "admin" ||
    admin.active === false ||
    !accountEmail ||
    (recordEmail && recordEmail !== accountEmail)
  ) {
    await signOut(auth);
    location.replace("../admin-login.html");
    throw new Error("Administrator access denied. Check your administrator record.");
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
