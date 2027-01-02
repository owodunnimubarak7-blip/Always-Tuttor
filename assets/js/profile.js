
import { auth, db } from "./firebase-config.js";

import {
  onAuthStateChanged,
  reload,
  signOut,
  updateProfile,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  doc,
  getDoc,
  updateDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


const $ = id => document.getElementById(id);

let currentUser = null;
let currentProfile = null;
let savingProfile = false;
let changingPassword = false;


// ======================================
// MESSAGE DISPLAY
// ======================================

function showMessage(element, text, type = "info") {

  element.textContent = text;
  element.className = type;

}


function showError(text) {

  const element = $("profileError");

  element.textContent = text;
  element.classList.add("show");

}


// ======================================
// FORMATTING
// ======================================

function formatDate(value) {

  if (!value) return "Unavailable";

  const date = typeof value.toDate === "function"
    ? value.toDate()
    : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });

}


function getInitials(name) {

  return String(name || "Student")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(word => word.charAt(0).toUpperCase())
    .join("");

}


function friendlyError(error) {

  const errors = {

    "auth/wrong-password":
      "Your current password is incorrect.",

    "auth/invalid-credential":
      "Your current password is incorrect.",

    "auth/requires-recent-login":
      "Please sign out and sign in again before changing your password.",

    "auth/weak-password":
      "Your new password is too weak.",

    "auth/network-request-failed":
      "Network error. Check your internet connection.",

    "permission-denied":
      "Firebase security rules prevented this update.",

    "auth/too-many-requests":
      "Too many attempts. Please wait before trying again."

  };

  return errors[error.code] ||
    error.message ||
    "Something went wrong. Please try again.";

}


// ======================================
// AUTHENTICATION
// ======================================

async function authenticateStudent(user) {

  await reload(user);

  user = auth.currentUser;

  if (!user) {

    location.replace("../login.html");

    throw new Error("Please sign in again.");

  }

  if (!user.emailVerified) {

    location.replace("../pending.html");

    throw new Error("Your email is not verified.");

  }

  await user.getIdToken(true);

  const reference = doc(
    db,
    "users",
    user.uid
  );

  const snapshot = await getDoc(reference);

  if (!snapshot.exists()) {

    throw new Error(
      "Your student profile could not be found."
    );

  }

  const profile = snapshot.data();

  if (
    profile.uid !== user.uid ||
    profile.role !== "student"
  ) {

    throw new Error(
      "Your account is not recognised as a student account."
    );

  }

  if (
    profile.status === "suspended" ||
    profile.status === "rejected"
  ) {

    location.replace("../pending.html");

    throw new Error(
      "Your account is currently restricted."
    );

  }

  if (
    profile.status !== "approved" ||
    profile.approved !== true
  ) {

    location.replace("../pending.html");

    throw new Error(
      "Your account is awaiting approval."
    );

  }

  return {
    user,
    profile
  };

}


// ======================================
// DISPLAY PROFILE
// ======================================

function displayProfile(user, profile) {

  const name =
    profile.fullName ||
    user.displayName ||
    "Student";

  $("heroName").textContent = name;

  $("heroEmail").textContent = user.email || "";

  $("profileAvatar").textContent =
    getInitials(name);

  $("fullName").value = name;

  $("email").value = user.email || "";

  $("phone").value = profile.phone || "";

  $("accountStatus").textContent =
    profile.status || "Unknown";

  $("verificationStatus").textContent =
    user.emailVerified ? "Verified" : "Not verified";

  $("registrationDate").textContent =
    formatDate(profile.createdAt);

  $("studentId").textContent =
    user.uid;

  const accountBadge = $("accountBadge");

  accountBadge.textContent =
    profile.status === "approved"
      ? "Approved student"
      : profile.status;

  accountBadge.className =
    `profile-badge ${profile.status || "pending"}`;

  const emailBadge = $("emailBadge");

  emailBadge.textContent =
    user.emailVerified
      ? "Email verified"
      : "Email not verified";

  emailBadge.className =
    `profile-badge ${user.emailVerified ? "verified" : "pending"}`;

}


// ======================================
// SAVE PERSONAL INFORMATION
// ======================================

$("profileForm").addEventListener(
  "submit",
  async event => {

    event.preventDefault();

    if (savingProfile) return;

    const fullName =
      $("fullName").value.trim();

    const phone =
      $("phone").value.trim();

    if (fullName.length < 2 || fullName.length > 100) {

      showMessage(
        $("profileMessage"),
        "Enter a valid full name.",
        "error"
      );

      return;

    }

    if (phone.length > 20) {

      showMessage(
        $("profileMessage"),
        "Phone number is too long.",
        "error"
      );

      return;

    }

    savingProfile = true;

    const button = $("saveProfileButton");

    button.disabled = true;

    button.textContent = "Saving changes...";

    try {

      // Update Firestore student record.

      await updateDoc(
        doc(db, "users", currentUser.uid),
        {
          fullName,
          phone
        }
      );

      // Update Firebase Authentication display name.

      await updateProfile(currentUser, {
        displayName: fullName
      });

      currentProfile.fullName = fullName;
      currentProfile.phone = phone;

      $("heroName").textContent = fullName;

      $("profileAvatar").textContent =
        getInitials(fullName);

      showMessage(
        $("profileMessage"),
        "Your profile was updated successfully.",
        "success"
      );

    } catch (error) {

      console.error("Profile update error:", error);

      showMessage(
        $("profileMessage"),
        friendlyError(error),
        "error"
      );

    } finally {

      savingProfile = false;

      button.disabled = false;

      button.textContent = "Save changes";

    }

  }
);


// ======================================
// CHANGE PASSWORD
// ======================================

$("passwordForm").addEventListener(
  "submit",
  async event => {

    event.preventDefault();

    if (changingPassword) return;

    const currentPassword =
      $("currentPassword").value;

    const newPassword =
      $("newPassword").value;

    const confirmPassword =
      $("confirmNewPassword").value;

    if (newPassword.length < 8) {

      showMessage(
        $("passwordMessage"),
        "Your new password must contain at least 8 characters.",
        "error"
      );

      return;

    }

    if (newPassword !== confirmPassword) {

      showMessage(
        $("passwordMessage"),
        "The new passwords do not match.",
        "error"
      );

      return;

    }

    if (currentPassword === newPassword) {

      showMessage(
        $("passwordMessage"),
        "Choose a different password from your current one.",
        "error"
      );

      return;

    }

    changingPassword = true;

    const button = $("changePasswordButton");

    button.disabled = true;

    button.textContent = "Updating password...";

    try {

      const credential =
        EmailAuthProvider.credential(
          currentUser.email,
          currentPassword
        );

      // Verify the current password first.

      await reauthenticateWithCredential(
        currentUser,
        credential
      );

      // Update password securely.

      await updatePassword(
        currentUser,
        newPassword
      );

      $("passwordForm").reset();

      showMessage(
        $("passwordMessage"),
        "Your password has been changed successfully.",
        "success"
      );

    } catch (error) {

      console.error("Password update error:", error);

      showMessage(
        $("passwordMessage"),
        friendlyError(error),
        "error"
      );

    } finally {

      changingPassword = false;

      button.disabled = false;

      button.textContent = "Update password";

    }

  }
);


// ======================================
// MOBILE NAVIGATION
// ======================================

$("menuButton").addEventListener("click", () => {

  const nav = $("dashNav");

  const open = nav.classList.toggle("open");

  $("menuButton").setAttribute(
    "aria-expanded",
    String(open)
  );

});


document.addEventListener("click", event => {

  const nav = $("dashNav");

  const button = $("menuButton");

  if (
    !nav.contains(event.target) &&
    !button.contains(event.target)
  ) {

    nav.classList.remove("open");

    button.setAttribute(
      "aria-expanded",
      "false"
    );

  }

});


// ======================================
// LOGOUT
// ======================================

$("logoutButton").addEventListener(
  "click",
  async () => {

    if (!confirm("Are you sure you want to log out?")) {
      return;
    }

    const button = $("logoutButton");

    button.disabled = true;

    button.textContent = "Logging out...";

    try {

      await signOut(auth);

      location.replace("../login.html");

    } catch (error) {

      console.error("Logout error:", error);

      showError("Unable to log out. Please try again.");

      button.disabled = false;

      button.textContent = "Log out";

    }

  }
);


// ======================================
// INITIALISE
// ======================================

async function initialiseProfile() {

  $("footerYear").textContent =
    new Date().getFullYear();

  try {

    const user = await new Promise((resolve, reject) => {

      const unsubscribe = onAuthStateChanged(
        auth,

        value => {
          unsubscribe();
          resolve(value);
        },

        error => {
          unsubscribe();
          reject(error);
        }
      );

    });

    if (!user) {

      location.replace("../login.html");

      return;

    }

    const result = await authenticateStudent(user);

    currentUser = result.user;

    currentProfile = result.profile;

    displayProfile(
      currentUser,
      currentProfile
    );

  } catch (error) {

    console.error("Profile initialisation error:", error);

    showError(
      error.message || "Unable to load your profile."
    );

  }

}


initialiseProfile();

console.log("Always Tutor student profile initialized.");
