import { auth, db, authReady } from "./firebase.js";
import { signInWithEmailAndPassword, reload, signOut } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const form = document.getElementById("adminLoginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const message = document.getElementById("adminLoginMessage");
const button = form?.querySelector('button[type="submit"]');

function showMessage(text, type = "error") {
  if (!message) return;
  message.textContent = text;
  message.className = "notice";
  if (type === "error") message.classList.add("error");
  if (type === "success") message.classList.add("success");
  message.classList.remove("hidden");
}
function explain(error) {
  const map = {
    "auth/invalid-email": "Enter a valid administrator email address.",
    "auth/invalid-credential": "The email address or password is incorrect.",
    "auth/user-not-found": "No Firebase account exists for this email.",
    "auth/wrong-password": "The password is incorrect.",
    "auth/user-disabled": "This administrator account is disabled.",
    "auth/too-many-requests": "Too many attempts. Wait and try again.",
    "auth/network-request-failed": "Network error. Check your connection.",
    "auth/operation-not-allowed": "Email/password sign-in is disabled in Firebase Authentication.",
    "auth/unauthorized-domain": "This website domain is not authorized in Firebase Authentication.",
    "permission-denied": "Firestore denied access to the administrator record. Check the admins/{uid} read rule."
  };
  return map[error?.code] || error?.message || "Administrator login failed.";
}
async function safeSignOut() {
  if (auth.currentUser) {
    try { await signOut(auth); } catch (error) { console.error("Admin sign-out cleanup failed:", error); }
  }
}

if (!form || !emailInput || !passwordInput || !message || !button) {
  console.error("Administrator login page is missing required elements.");
  showMessage("The administrator login page did not load correctly. Refresh the page.");
} else {
  let busy = false;
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy) return;
    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;
    if (!email || !password) {
      showMessage("Enter your administrator email and password.");
      return;
    }

    busy = true;
    button.disabled = true;
    button.textContent = "Signing in...";
    showMessage("Connecting to Firebase Authentication...", "notice");
    try {
      await authReady;
      const credential = await signInWithEmailAndPassword(auth, email, password);
      const user = credential.user;
      await reload(user);
      if (!user.emailVerified) {
        await safeSignOut();
        throw new Error("Verify this administrator email before signing in.");
      }
      const snapshot = await getDoc(doc(db, "admins", user.uid));
      if (!snapshot.exists()) {
        await safeSignOut();
        throw new Error("Your password is correct, but this account has no admins/{uid} Firestore record. The first administrator must be provisioned.");
      }
      const admin = snapshot.data() || {};
      const normalizedEmail = String(user.email || "").trim().toLowerCase();
      if (admin.role !== "admin" || admin.active !== true ||
          !normalizedEmail || String(admin.email || "").trim().toLowerCase() !== normalizedEmail) {
        await safeSignOut();
        throw new Error("Administrator record is inactive or does not match this email.");
      }
      const token = await user.getIdTokenResult(true);
      if (token.claims.admin !== true) {
        await safeSignOut();
        throw new Error("Administrator record exists, but its Firebase admin custom claim is missing. The administrator setup must be completed securely.");
      }
      showMessage("Login successful. Opening administrator dashboard...", "success");
      window.location.assign(new URL("../admin/dashboard.html", import.meta.url).href);
    } catch (error) {
      console.error("Always Tutor administrator login error:", error);
      await safeSignOut();
      showMessage(explain(error));
    } finally {
      busy = false;
      button.disabled = false;
      button.textContent = "Secure Administrator Login";
    }
  });
  window.__alwaysTutorAdminLoginReady = true;
}
