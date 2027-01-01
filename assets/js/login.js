
import { auth, db } from "./firebase.js";

import {
  signInWithEmailAndPassword,
  reload,
  signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

import {
  initializeAuthPersistence,
  showAuthMessage,
  clearAuthMessage,
  getFriendlyAuthError,
  setButtonLoading
} from "./auth.js";


const form = document.getElementById("loginForm");
const message = document.getElementById("loginMessage");
const button = document.getElementById("loginButton");

const passwordInput =
  document.getElementById("password");

const showPassword =
  document.getElementById("showPassword");


showPassword?.addEventListener("change", () => {
  passwordInput.type =
    showPassword.checked ? "text" : "password";
});


form.addEventListener("submit", async event => {

  event.preventDefault();

  clearAuthMessage(message);

  const email =
    document.getElementById("email").value.trim();

  const password = passwordInput.value;

  setButtonLoading(button, true, "Log in");


  try {

    await initializeAuthPersistence();

    const credential =
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

    const user = credential.user;

    await reload(user);

    if (!user.emailVerified) {

      showAuthMessage(
        message,
        "Please verify your email address before continuing.",
        "info"
      );

      setTimeout(() => {
        window.location.href = "verify-email.html";
      }, 900);

      return;
    }

    await user.getIdToken(true);

    const profileSnapshot =
      await getDoc(doc(db, "users", user.uid));

    
if (!profileSnapshot.exists()) {
  const legacyProfile = {
    uid: user.uid,
    fullName: user.displayName || email.split("@")[0],
    email: user.email,
    phone: "",
    role: "student",
    approved: false,
    status: "pending",
    emailVerified: true,
    createdAt: serverTimestamp()
  };

  await setDoc(
    doc(db, "users", user.uid),
    legacyProfile
  );

  window.location.replace("pending.html");
  return;
}


    const profile = profileSnapshot.data();

    if (profile.role !== "student") {

      await signOut(auth);

      throw new Error(
        "This login page is for student accounts only."
      );

    }

    if (
      profile.status === "rejected" ||
      profile.status === "suspended"
    ) {

      await signOut(auth);

      throw new Error(
        "Your account is currently restricted. Please contact the administrator."
      );

    }

    if (
      profile.approved !== true ||
      profile.status !== "approved"
    ) {

      showAuthMessage(
        message,
        "Your email is verified, but your account is awaiting administrator approval.",
        "info"
      );

      setTimeout(() => {
        window.location.href = "pending.html";
      }, 1200);

      return;
    }


    showAuthMessage(
      message,
      `Welcome back, ${profile.fullName || user.displayName || "Student"}!`,
      "success"
    );

    setTimeout(() => {
      window.location.href = "student/dashboard.html";
    }, 700);


  } catch (error) {

    console.error("Student login error:", error);

    showAuthMessage(
      message,
      getFriendlyAuthError(error),
      "error"
    );

    setButtonLoading(button, false, "Log in");

  }

});
