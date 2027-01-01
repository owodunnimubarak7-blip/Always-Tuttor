import { auth, db, authReady } from "./firebase.js";
import { signInWithEmailAndPassword, reload, signOut } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const form = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const message = document.getElementById("loginMessage");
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
  const code = error?.code || "";
  const map = {
    "auth/invalid-email": "Enter a valid email address.",
    "auth/invalid-credential": "The email address or password is incorrect.",
    "auth/user-not-found": "No account exists for this email address.",
    "auth/wrong-password": "The password is incorrect.",
    "auth/user-disabled": "This account has been disabled. Contact the administrator.",
    "auth/too-many-requests": "Too many attempts. Wait a while and try again.",
    "auth/network-request-failed": "Network error. Check your internet connection.",
    "auth/operation-not-allowed": "Email/password sign-in is disabled in Firebase Authentication.",
    "auth/unauthorized-domain": "This website domain is not authorized in Firebase Authentication.",
    "permission-denied": "Firebase denied access to the student profile. Check Firestore rules.",
    "firestore/permission-denied": "Firebase denied access to the student profile. Check Firestore rules."
  };
  return map[code] || error?.message || "Login failed. Please try again.";
}

async function clearSession() {
  if (auth.currentUser) {
    try { await signOut(auth); } catch (error) { console.error("Sign-out cleanup failed:", error); }
  }
}

if (!form || !emailInput || !passwordInput || !message || !button) {
  console.error("Student login page is missing required elements.");
  showMessage("This login page did not load correctly. Refresh the page or contact the administrator.");
} else {
  let busy = false;
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy) return;

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;
    if (!email || !password) {
      showMessage("Enter your email address and password.");
      return;
    }

    busy = true;
    button.disabled = true;
    button.textContent = "Signing in...";
    showMessage("Connecting securely...", "notice");

    try {
      await authReady;
      const credential = await signInWithEmailAndPassword(auth, email, password);
      const user = credential.user;
      await reload(user);

      if (!user.emailVerified) {
        await clearSession();
        showMessage("Your email is not verified yet. Open the verification link sent to your email, then try again.");
        return;
      }

      await user.getIdToken(true);
      const profileSnapshot = await getDoc(doc(db, "users", user.uid));
      if (!profileSnapshot.exists()) {
        await clearSession();
        showMessage("Your sign-in succeeded, but your student profile is missing. Please register again using this account or contact the administrator.");
        return;
      }

      const profile = profileSnapshot.data() || {};
      if (profile.role !== "student") {
        await clearSession();
        showMessage("This is not a student account. Use the appropriate login page.");
        return;
      }
      if (profile.status === "suspended" || profile.status === "rejected") {
        await clearSession();
        showMessage("Your account is " + profile.status + ". Contact the administrator.");
        return;
      }
      if (profile.approved !== true || profile.status !== "approved") {
        await clearSession();
        showMessage("Your email is verified. Your account is awaiting administrator approval.", "notice");
        return;
      }

      showMessage("Login successful. Opening your dashboard...", "success");
      window.location.assign(new URL("../../student/dashboard.html", import.meta.url).href);
    } catch (error) {
      console.error("Always Tutor student login error:", error);
      await clearSession();
      showMessage(explain(error));
    } finally {
      busy = false;
      button.disabled = false;
      button.textContent = "Login";
    }
  });
  window.__alwaysTutorStudentLoginReady = true;
}
