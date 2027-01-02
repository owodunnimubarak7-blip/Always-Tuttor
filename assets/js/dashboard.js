
import { auth, db } from "./firebase-config.js";

import {
  onAuthStateChanged,
  reload,
  signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  doc,
  getDoc,
  getDocs,
  collection,
  query,
  where,
  updateDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


const $ = id => document.getElementById(id);

let currentUser = null;
let dashboardLoading = false;


// ======================================
// AUTHENTICATION
// ======================================

function waitForAuthentication() {

  return new Promise((resolve, reject) => {

    let unsubscribe = () => {};

    const timeout = setTimeout(() => {

      unsubscribe();

      reject(
        new Error("Authentication timed out. Please refresh the page.")
      );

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


// ======================================
// DISPLAY HELPERS
// ======================================

function getInitials(name) {

  return String(name || "Student")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join("");

}


function formatDate(value) {

  if (!value) return "Unavailable";

  let date;

  if (typeof value.toDate === "function") {
    date = value.toDate();
  } else {
    date = new Date(value);
  }

  if (Number.isNaN(date.getTime())) {
    return "Unavailable";
  }

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });

}


function showError(error) {

  console.error("Always Tutor dashboard:", error);

  const element = $("dashboardError");

  element.textContent =
    error.message || "Unable to load your dashboard.";

  element.classList.add("show");

}


function clearError() {

  const element = $("dashboardError");

  element.textContent = "";

  element.classList.remove("show");

}


// ======================================
// STUDENT PROFILE
// ======================================

function displayStudent(profile, user) {

  const name =
    profile.fullName ||
    user.displayName ||
    "Student";

  const email =
    user.email ||
    profile.email ||
    "Email unavailable";

  $("welcomeTitle").textContent =
    `Welcome back, ${name.split(/\s+/)[0]}!`;

  $("studentName").textContent = name;

  $("studentEmail").textContent = email;

  $("studentAvatar").textContent =
    getInitials(name);

  $("infoName").textContent = name;

  $("infoEmail").textContent = email;

  $("infoPhone").textContent =
    profile.phone || "Not provided";

  $("infoStatus").textContent =
    profile.status || "Unknown";

  $("infoVerification").textContent =
    user.emailVerified ? "Verified" : "Not verified";

  $("infoJoined").textContent =
    formatDate(profile.createdAt);

  $("approvalStatus").textContent =
    "Approved student account";

}


// ======================================
// ACCOUNT ACCESS CONTROL
// ======================================

async function verifyStudent(user) {

  await reload(user);

  user = auth.currentUser;

  if (!user) {

    location.replace("../login.html");

    throw new Error("Please sign in to continue.");

  }

  // Refresh the token to obtain the latest
  // Firebase email verification information.

  await user.getIdToken(true);

  if (!user.emailVerified) {

    location.replace("../pending.html");

    throw new Error("Please verify your email address.");

  }

  const profileRef = doc(
    db,
    "users",
    user.uid
  );

  const snapshot = await getDoc(profileRef);

  if (!snapshot.exists()) {

    throw new Error(
      "Your student profile was not found. Contact support."
    );

  }

  const profile = snapshot.data();

  if (
    profile.uid !== user.uid ||
    profile.role !== "student"
  ) {

    throw new Error(
      "Your student account could not be verified."
    );

  }

  // Synchronise the verified email with Firestore.

  if (profile.emailVerified !== true) {

    await updateDoc(profileRef, {
      emailVerified: true
    });

    profile.emailVerified = true;

  }

  if (
    profile.status === "rejected" ||
    profile.status === "suspended"
  ) {

    location.replace("../pending.html");

    throw new Error(
      "Your account is currently restricted."
    );

  }

  if (
    profile.approved !== true ||
    profile.status !== "approved"
  ) {

    location.replace("../pending.html");

    throw new Error(
      "Your account is awaiting administrator approval."
    );

  }

  return {
    user,
    profile
  };

}


// ======================================
// AVAILABLE SUBJECTS
// ======================================

async function loadSubjectCount() {

  try {

    const subjectsQuery = query(
      collection(db, "subjects"),
      where("active", "==", true)
    );

    const snapshot = await getDocs(subjectsQuery);

    $("subjectCount").textContent =
      snapshot.size;

  } catch (error) {

    console.error(
      "Subject count error:",
      error
    );

    $("subjectCount").textContent = "—";

  }

}


// ======================================
// COMPLETED EXAMINATIONS
// ======================================

function loadCompletedCount() {

  // We will connect this to the final
  // examination submission and attempts
  // collection when that module is migrated.

  $("completedCount").textContent = "—";

}


// ======================================
// MOBILE NAVIGATION
// ======================================

function initialiseNavigation() {

  const button = $("menuButton");

  const nav = $("dashNav");

  button.addEventListener("click", () => {

    const open = nav.classList.toggle("open");

    button.setAttribute(
      "aria-expanded",
      String(open)
    );

  });

  document.addEventListener("click", event => {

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

  nav.querySelectorAll("a").forEach(link => {

    link.addEventListener("click", () => {

      nav.classList.remove("open");

      button.setAttribute(
        "aria-expanded",
        "false"
      );

    });

  });

}


// ======================================
// LOGOUT
// ======================================

async function handleLogout() {

  const confirmed = confirm(
    "Are you sure you want to log out of Always Tutor?"
  );

  if (!confirmed) return;

  const button = $("logoutButton");

  button.disabled = true;

  button.textContent = "Logging out...";

  try {

    await signOut(auth);

    location.replace("../login.html");

  } catch (error) {

    console.error("Logout error:", error);

    showError(
      new Error("Unable to log out. Please try again.")
    );

    button.disabled = false;

    button.textContent = "Log out";

  }

}


// ======================================
// INITIALISE DASHBOARD
// ======================================

async function initialiseDashboard() {

  if (dashboardLoading) return;

  dashboardLoading = true;

  $("footerYear").textContent =
    new Date().getFullYear();

  $("todayDate").textContent =
    new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });

  initialiseNavigation();

  $("logoutButton").addEventListener(
    "click",
    handleLogout
  );

  try {

    currentUser = await waitForAuthentication();

    if (!currentUser) {

      location.replace("../login.html");

      return;

    }

    const result = await verifyStudent(currentUser);

    currentUser = result.user;

    const profile = result.profile;

    // Display the actual student's information.

    displayStudent(profile, currentUser);

    // Load academic overview.

    await loadSubjectCount();

    loadCompletedCount();

    clearError();

  } catch (error) {

    showError(error);

  } finally {

    dashboardLoading = false;

  }

}


initialiseDashboard();
