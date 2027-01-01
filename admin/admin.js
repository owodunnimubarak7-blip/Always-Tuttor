import { auth, db, authReady } from "../firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

export async function requireAdmin() {
  await authReady;
  let user = auth.currentUser;

  if (!user) {
    user = await new Promise((resolve, reject) => {
      let unsubscribe = () => {};
      const timeout = setTimeout(() => {
        unsubscribe();
        reject(new Error("Administrator authentication timed out. Please sign in again."));
      }, 15000);
      unsubscribe = onAuthStateChanged(auth, current => {
        clearTimeout(timeout);
        unsubscribe();
        resolve(current);
      }, error => {
        clearTimeout(timeout);
        unsubscribe();
        reject(error);
      });
    });
  }

  if (!user) {
    location.replace("../admin-login.html");
    throw new Error("Administrator login required.");
  }

  await user.reload();
  const token = await user.getIdTokenResult(true);
  if (!user.emailVerified || token.claims.admin !== true) {
    await signOut(auth);
    location.replace("../admin-login.html");
    throw new Error("This account is missing verified administrator credentials.");
  }

  const snapshot = await getDoc(doc(db, "admins", user.uid));
  if (!snapshot.exists()) {
    await signOut(auth);
    location.replace("../admin-login.html");
    throw new Error("Administrator record not found.");
  }

  const admin = snapshot.data() || {};
  const accountEmail = String(user.email || "").trim().toLowerCase();
  const recordEmail = String(admin.email || "").trim().toLowerCase();
  if (admin.role !== "admin" || admin.active !== true || !accountEmail || recordEmail !== accountEmail) {
    await signOut(auth);
    location.replace("../admin-login.html");
    throw new Error("Administrator access denied. Check the role, active status and email in Firestore.");
  }

  return user;
}

export async function adminLogout() {
  await signOut(auth);
  location.replace("../admin-login.html");
}

export function showMessage(element, message, type = "notice") {
  if (!element) return;
  element.textContent = message;
  element.className = type;
}

export function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[character]);
}

export function formatDate(value) {
  if (!value) return "Not available";
  const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? "Not available" : date.toLocaleString();
}

export { db, auth };
