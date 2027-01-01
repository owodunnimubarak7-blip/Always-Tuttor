
import { db } from "./firebase.js";

import {
  collection,
  query,
  where,
  getDocs
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

import {
  getUserProfile,
  logout,
  formatDate
} from "./auth.js";


const $ = id => document.getElementById(id);


function showError(error) {
  console.error("Student dashboard error:", error);

  const element = $("dashboardError");

  if (element) {
    element.textContent =
      error.message || "Unable to load your dashboard.";

    element.classList.add("show");
  }
}


function getInitials(name) {
  return String(name || "Student")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part.charAt(0).toUpperCase())
    .join("");
}


function displayStudent(profile, user) {

  const name =
    profile.fullName ||
    user.displayName ||
    "Student";

  const email =
    profile.email ||
    user.email ||
    "Email unavailable";

  $("welcomeTitle").textContent =
    `Welcome back, ${name.split(" ")[0]}!`;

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


async function loadSubjectCount() {

  try {

    const snapshot = await getDocs(
      query(
        collection(db, "subjects"),
        where("active", "==", true)
      )
    );

    $("subjectCount").textContent =
      snapshot.size;

  } catch (error) {

    console.error("Subject loading error:", error);

    $("subjectCount").textContent = "—";

  }

}


function initialiseNavigation() {

  const button = $("menuButton");
  const nav = $("dashNav");

  button?.addEventListener("click", () => {

    const open = nav.classList.toggle("open");

    button.setAttribute(
      "aria-expanded",
      String(open)
    );

  });

  document.addEventListener("click", event => {

    if (
      nav &&
      button &&
      !nav.contains(event.target) &&
      !button.contains(event.target)
    ) {

      nav.classList.remove("open");

      button.setAttribute("aria-expanded", "false");

    }

  });

}


async function initialiseDashboard() {

  $("footerYear").textContent =
    new Date().getFullYear();

  $("todayDate").textContent =
    new Date().toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });

  initialiseNavigation();

  $("logoutButton").addEventListener("click", async () => {

    const confirmed = confirm(
      "Are you sure you want to log out?"
    );

    if (!confirmed) return;

    try {
      await logout();
    } catch (error) {
      showError(error);
    }

  });


  try {

    // Verify identity, email and administrator approval.

    const { user, profile } =
      await getUserProfile();

    // Show the student's actual details.

    displayStudent(profile, user);

    // Load available subjects.

    await loadSubjectCount();

    // This value will be connected to the examination
    // attempts system when its Firestore rules and
    // submission workflow are completed.

    $("completedCount").textContent = "—";

  } catch (error) {

    showError(error);

  }

}


initialiseDashboard();
