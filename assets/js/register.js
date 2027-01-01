import { auth, db, authReady } from "./firebase.js";
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  updateProfile, sendEmailVerification, signOut, reload
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { doc, getDoc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const form = document.getElementById("registerForm");
const message = document.getElementById("registerMessage");
const submitButton = form?.querySelector('button[type="submit"]');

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
    "auth/email-already-in-use": "An account already exists with this email. Enter the password for that account to resend verification or continue registration.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Choose a password with at least 8 characters.",
    "auth/invalid-credential": "An account already exists, but the password you entered is incorrect.",
    "auth/too-many-requests": "Too many attempts. Wait a while and try again.",
    "auth/network-request-failed": "Network error. Check your internet connection.",
    "auth/operation-not-allowed": "Email/password registration is disabled in Firebase Authentication.",
    "auth/unauthorized-domain": "This website domain is not authorized in Firebase Authentication.",
    "permission-denied": "Firebase denied creating the student profile. Check the Firestore users/{uid} create rule.",
    "firestore/permission-denied": "Firebase denied creating the student profile. Check the Firestore users/{uid} create rule."
  };
  return map[error?.code] || error?.message || "Registration could not be completed.";
}

async function safeSignOut() {
  if (auth.currentUser) {
    try { await signOut(auth); } catch (error) { console.error("Registration sign-out failed:", error); }
  }
}

if (!form || !message || !submitButton) {
  console.error("Student registration page is missing required elements.");
  showMessage("This registration page did not load correctly. Refresh the page or contact the administrator.");
} else {
  let busy = false;
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (busy) return;

    const fullName = document.getElementById("fullName")?.value.trim() || "";
    const email = document.getElementById("email")?.value.trim().toLowerCase() || "";
    const phone = document.getElementById("phone")?.value.trim() || "";
    const password = document.getElementById("password")?.value || "";
    const confirmPassword = document.getElementById("confirmPassword")?.value || "";

    if (!fullName || !email || !phone || !password || !confirmPassword) {
      showMessage("Complete all fields before submitting.");
      return;
    }
    if (password.length < 8) {
      showMessage("Password must contain at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      showMessage("The passwords do not match.");
      return;
    }

    busy = true;
    submitButton.disabled = true;
    submitButton.textContent = "Creating account...";
    showMessage("Creating your account...", "notice");

    try {
      await authReady;
      let user;
      let isNewAccount = true;

      try {
        const credential = await createUserWithEmailAndPassword(auth, email, password);
        user = credential.user;
        await updateProfile(user, { displayName: fullName });
      } catch (error) {
        if (error?.code !== "auth/email-already-in-use") throw error;
        isNewAccount = false;
        const credential = await signInWithEmailAndPassword(auth, email, password);
        user = credential.user;
        await reload(user);
      }

      const profileRef = doc(db, "users", user.uid);
      const existingProfile = await getDoc(profileRef);

      if (existingProfile.exists()) {
        const existing = existingProfile.data() || {};
        if (existing.role !== "student") {
          throw new Error("This email belongs to a non-student account. Please use the correct login page.");
        }
      } else {
        await setDoc(profileRef, {
          uid: user.uid,
          fullName: fullName || user.displayName || "Student",
          email: user.email || email,
          phone,
          role: "student",
          approved: false,
          emailVerified: Boolean(user.emailVerified),
          status: "pending",
          createdAt: serverTimestamp()
        });
      }

      await reload(user);
      if (!user.emailVerified) {
        await sendEmailVerification(user);
        await safeSignOut();
        showMessage(
          isNewAccount
            ? "Your account has been created and a verification email has been sent. Check your inbox and spam folder, verify your email, then sign in. Administrator approval is also required."
            : "We found your existing account and sent a new verification email. Check your inbox and spam folder, verify your email, then sign in.",
          "success"
        );
      } else {
        await safeSignOut();
        showMessage("Your email is already verified. Your account is awaiting administrator approval, or you can sign in if it has been approved.", "success");
      }
      form.reset();
    } catch (error) {
      console.error("Always Tutor registration error:", error);
      await safeSignOut();
      showMessage(explain(error));
    } finally {
      busy = false;
      submitButton.disabled = false;
      submitButton.textContent = "Create Account";
    }
  });
  window.__alwaysTutorRegistrationReady = true;
}
