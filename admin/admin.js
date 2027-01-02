
import {
  auth,
  db,
  authReady
} from "../firebase-config.js";

import {
  onAuthStateChanged,
  signOut,
  reload
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


let adminVerificationPromise = null;


function waitForUser() {
  return new Promise((resolve, reject) => {
    let unsubscribe = () => {};

    const timeout = setTimeout(() => {
      unsubscribe();
      reject(new Error("Authentication timed out."));
    }, 15000);

    unsubscribe = onAuthStateChanged(
      auth,
      user => {
        clearTimeout(timeout);
        unsubscribe();
        resolve(user);
      },
      error => {
        clearTimeout(timeout);
        unsubscribe();
        reject(error);
      }
    );
  });
}


export async function requireAdmin() {
  if (adminVerificationPromise) {
    return adminVerificationPromise;
  }

  adminVerificationPromise = (async () => {
    await authReady;

    let user = auth.currentUser;

    if (!user) {
      user = await waitForUser();
    }

    if (!user) {
      location.replace("../admin-login.html");
      throw new Error("Administrator login required.");
    }

    await reload(user);

    user = auth.currentUser;

    if (!user || !user.emailVerified) {
      await signOut(auth);
      location.replace("../admin-login.html");
      throw new Error("Administrator email verification required.");
    }

    await user.getIdToken(true);

    const reference = doc(db, "admins", user.uid);
    const snapshot = await getDoc(reference);

    if (!snapshot.exists()) {
      await signOut(auth);
      location.replace("../admin-login.html");
      throw new Error("Administrator record not found.");
    }

    const admin = snapshot.data();

    const accountEmail = String(user.email || "")
      .trim()
      .toLowerCase();

    const registeredEmail = String(admin.email || "")
      .trim()
      .toLowerCase();

    if (
      admin.role !== "admin" ||
      admin.active !== true ||
      !accountEmail ||
      accountEmail !== registeredEmail
    ) {
      await signOut(auth);
      location.replace("../admin-login.html");
      throw new Error("Administrator access denied.");
    }

    return {
      user,
      admin
    };
  })();

  try {
    return await adminVerificationPromise;
  } catch (error) {
    adminVerificationPromise = null;
    throw error;
  }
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

  if (Number.isNaN(date.getTime())) {
    return "Not available";
  }

  return date.toLocaleString("en-GB");
}


export { db, auth };
