
import { auth, db } from "./firebase-config.js";

import {
  onAuthStateChanged,
  reload,
  signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  doc,
  getDoc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


const $ = id => document.getElementById(id);

const refreshButton = $("refreshStatus");
const logoutButton = $("logoutButton");

let currentUser = null;
let checking = false;


function message(text, type = "info") {

  const element = $("pendingMessage");

  element.textContent = text;
  element.className = `auth-message show ${type}`;

}


function setProgress(completed, current, percentage) {

  $("progressFill").style.width = `${percentage}%`;

  $("progressText").textContent =
    `${percentage}% completed`;

  const steps = [
    "stepAccount",
    "stepEmail",
    "stepApproval",
    "stepAccess"
  ];

  steps.forEach((id, index) => {

    const element = $(id);

    element.classList.remove("complete", "current");

    if (index < completed) {
      element.classList.add("complete");
    }

    if (index === current) {
      element.classList.add("current");
    }

  });

}


function displayStudent(user, profile = {}) {

  const name =
    profile.fullName ||
    user.displayName ||
    "Student";

  $("studentName").textContent = name;

  $("studentEmail").textContent = user.email || "";

  $("studentAvatar").textContent =
    name.trim().charAt(0).toUpperCase() || "S";

}


function setStatusIcon(status) {

  const icon = $("statusIcon");

  icon.className = "pending-status-icon";

  if (status === "approved") {

    icon.classList.add("approved");
    icon.innerHTML = "✓";

  } else if (
    status === "rejected" ||
    status === "suspended"
  ) {

    icon.classList.add(status);
    icon.innerHTML = "×";

  } else {

    icon.innerHTML = "◷";

  }

}


function setBusy(value) {

  refreshButton.disabled = value;

  $("refreshText").textContent = value
    ? "Checking account..."
    : "Refresh account status";

}


async function checkStatus() {

  if (checking) return;

  checking = true;
  setBusy(true);

  try {

    if (!currentUser) {
      throw new Error("Please sign in to continue.");
    }

    await reload(currentUser);

    currentUser = auth.currentUser;

    if (!currentUser) {
      location.replace("login.html");
      return;
    }

    displayStudent(currentUser);

    if (!currentUser.emailVerified) {

      $("statusTitle").textContent =
        "Verify your email";

      $("statusDescription").textContent =
        "Your email address must be verified before your application can proceed.";

      setStatusIcon("pending");

      setProgress(1, 1, 25);

      message(
        "Please verify your email address before continuing.",
        "info"
      );

      return;

    }

    // Refresh Firebase ID token so Firestore rules
    // receive the latest email_verified claim.

    await currentUser.getIdToken(true);

    const profileRef = doc(
      db,
      "users",
      currentUser.uid
    );

    const snapshot = await getDoc(profileRef);

    if (!snapshot.exists()) {

      throw new Error(
        "Your student registration record was not found. Please contact support."
      );

    }

    const profile = snapshot.data();

    if (
      profile.role !== "student" ||
      profile.uid !== currentUser.uid
    ) {

      throw new Error(
        "Your student profile could not be verified."
      );

    }

    displayStudent(currentUser, profile);

    // Sync email verification with the student profile.

    if (profile.emailVerified !== true) {

      await updateDoc(profileRef, {
        emailVerified: true
      });

    }

    const status = profile.status || "pending";

    if (status === "approved" && profile.approved === true) {

      $("statusTitle").textContent =
        "You're approved!";

      $("statusDescription").textContent =
        "Your student account has been approved. Welcome to Always Tutor.";

      setStatusIcon("approved");

      setProgress(4, -1, 100);

      message(
        "Your learning environment is ready. Redirecting to your dashboard...",
        "success"
      );

      setTimeout(() => {

        if (auth.currentUser?.uid === currentUser.uid) {
          location.replace("student/dashboard.html");
        }

      }, 1500);

      return;

    }

    if (status === "rejected") {

      $("statusTitle").textContent =
        "Application not approved";

      $("statusDescription").textContent =
        "Your application was not approved. Please contact the administration team for assistance.";

      setStatusIcon("rejected");

      setProgress(2, -1, 50);

      message(
        "Your application has been rejected. Contact support for clarification.",
        "error"
      );

      return;

    }

    if (status === "suspended") {

      $("statusTitle").textContent =
        "Account suspended";

      $("statusDescription").textContent =
        "Your student account is currently suspended. Please contact the administrator.";

      setStatusIcon("suspended");

      setProgress(2, -1, 50);

      message(
        "Your account has been suspended. Learning access is currently unavailable.",
        "error"
      );

      return;

    }

    $("statusTitle").textContent =
      "Approval pending";

    $("statusDescription").textContent =
      "Your email is verified. Your registration is awaiting administrator approval.";

    setStatusIcon("pending");

    setProgress(2, 2, 50);

    message(
      "Your application has been received. Please wait for administrator approval.",
      "info"
    );

  } catch (error) {

    console.error("Pending approval error:", error);

    $("statusTitle").textContent =
      "Unable to check account";

    $("statusDescription").textContent =
      "We could not retrieve your account status.";

    message(
      error.message || "Please check your connection and try again.",
      "error"
    );

  } finally {

    checking = false;
    setBusy(false);

  }

}


refreshButton.addEventListener("click", checkStatus);


logoutButton.addEventListener("click", async () => {

  logoutButton.disabled = true;

  try {

    await signOut(auth);

    location.replace("login.html");

  } catch (error) {

    console.error("Logout error:", error);

    message(
      "Unable to sign out. Please try again.",
      "error"
    );

    logoutButton.disabled = false;

  }

});


onAuthStateChanged(auth, user => {

  currentUser = user;

  if (!user) {

    location.replace("login.html");
    return;

  }

  checkStatus();

});


console.log("Always Tutor pending approval initialized.");
