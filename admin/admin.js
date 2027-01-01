
import {
  auth,
  db,
  authReady
} from "../firebase-config.js";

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

    user = await new Promise((resolve, reject) => {

      let unsubscribe = () => {};

      const timeout = setTimeout(() => {
        unsubscribe();
        reject(new Error("Login timed out. Please sign in again."));
      }, 15000);

      unsubscribe = onAuthStateChanged(
        auth,
        currentUser => {
          clearTimeout(timeout);
          unsubscribe();
          resolve(currentUser);
        },
        error => {
          clearTimeout(timeout);
          unsubscribe();
          reject(error);
        }
      );

    });

  }

  if (!user) {
    location.replace("../admin-login.html");
    throw new Error("Administrator login required.");
  }

  await user.reload();

  user = auth.currentUser;

  if (!user || !user.emailVerified) {
    await signOut(auth);
    location.replace("../admin-login.html");
    throw new Error("Verify your administrator email first.");
  }

  const snapshot = await getDoc(
    doc(db, "admins", user.uid)
  );

  if (!snapshot.exists()) {
    await signOut(auth);
    location.replace("../admin-login.html");
    throw new Error("Administrator record not found.");
  }

  const admin = snapshot.data();

  const email = String(user.email || "")
    .trim()
    .toLowerCase();

  const recordEmail = String(admin.email || "")
    .trim()
    .toLowerCase();

  if (
    admin.role !== "admin" ||
    admin.active !== true ||
    !email ||
    email !== recordEmail
  ) {
    await signOut(auth);
    location.replace("../admin-login.html");
    throw new Error("Administrator access denied.");
  }

  return user;
}


export async function adminLogout() {
  await signOut(auth);
  location.replace("../admin-login.html");
}


export function showMessage(element, message, type = "info") {
  if (!element) return;

  element.textContent = message;
  element.className = `admin-message show ${type}`;
}


export function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[character]
  );
}


export function formatDate(value) {

  if (!value) return "Not available";

  const date = typeof value.toDate === "function"
    ? value.toDate()
    : new Date(value);

  return Number.isNaN(date.getTime())
    ? "Not available"
    : date.toLocaleString();
}


export { db, auth };
