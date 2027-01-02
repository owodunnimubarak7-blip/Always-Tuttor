
import { auth, db } from "./firebase-config.js";

import {
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  doc,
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


const form = document.getElementById("registerForm");
const message = document.getElementById("registerMessage");
const button = document.getElementById("registerButton");


form.addEventListener("submit", async event => {

  event.preventDefault();

  clearAuthMessage(message);

  const fullName =
    document.getElementById("fullName").value.trim();

  const email =
    document.getElementById("email").value.trim().toLowerCase();

  const password =
    document.getElementById("password").value;

  const confirmPassword =
    document.getElementById("confirmPassword").value;

  const acceptTerms =
    document.getElementById("acceptTerms").checked;


  if (fullName.length < 2 || fullName.length > 100) {

    showAuthMessage(
      message,
      "Enter a valid full name.",
      "error"
    );

    return;

  }

  if (password.length < 8) {

    showAuthMessage(
      message,
      "Password must contain at least 8 characters.",
      "error"
    );

    return;

  }

  if (password !== confirmPassword) {

    showAuthMessage(
      message,
      "Your passwords do not match.",
      "error"
    );

    return;

  }

  if (!acceptTerms) {

    showAuthMessage(
      message,
      "Please accept the terms and conditions.",
      "error"
    );

    return;

  }


  setButtonLoading(button, true, "Create account");


  let createdUser = null;

  try {

    await initializeAuthPersistence();

    // 1. Create authentication account.

    const credential =
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

    createdUser = credential.user;

    // 2. Save student's real name.

    await updateProfile(createdUser, {
      displayName: fullName
    });

    // 3. Create pending student profile in Firestore.

    await setDoc(
      doc(db, "users", createdUser.uid),
      {

        uid: createdUser.uid,

        fullName: fullName,

        email: email,

        phone: "",

        role: "student",

        approved: false,

        status: "pending",

        emailVerified: false,

        createdAt: serverTimestamp()

      }
    );

    // 4. Send verification email.

    await sendEmailVerification(createdUser);

    showAuthMessage(
      message,
      "Registration successful! Your student profile has been created. Please verify your email.",
      "success"
    );

    // 5. Keep the session active.

    setTimeout(() => {

      location.replace("verify-email.html");

    }, 1200);


  } catch (error) {

    console.error("Registration error:", error);

    // If Firestore profile creation fails, do not leave
    // an incomplete authentication account silently active.

    if (createdUser) {

      try {
        await createdUser.delete();
      } catch (cleanupError) {

        console.error(
          "Incomplete registration cleanup failed:",
          cleanupError
        );

        try {
          await auth.signOut();
        } catch (signOutError) {
          console.error(signOutError);
        }

      }

    }

    showAuthMessage(
      message,
      getFriendlyAuthError(error),
      "error"
    );

    setButtonLoading(button, false, "Create account");

  }

});
