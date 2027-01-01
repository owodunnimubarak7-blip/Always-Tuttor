
import { db } from "../firebase-config.js";

import {
  collection,
  getDocs,
  query,
  where
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

import {
  requireAdmin,
  adminLogout
} from "./admin.js";


const $ = id => document.getElementById(id);

const message = $("message");
const logout = $("logout");


function showError(error) {

  message.textContent =
    error.message || "Unable to load dashboard.";

  message.className = "admin-message show error";

}


logout.addEventListener("click", async () => {

  logout.disabled = true;

  try {
    await adminLogout();
  } catch (error) {
    showError(error);
    logout.disabled = false;
  }

});


async function countCollection(name) {

  const snapshot = await getDocs(
    collection(db, name)
  );

  return snapshot.size;

}


async function loadDashboard() {

  try {

    const user = await requireAdmin();

    $("adminName").textContent =
      `Signed in as ${user.displayName || user.email}`;

    const studentQuery = query(
      collection(db, "users"),
      where("role", "==", "student")
    );

    const studentsSnapshot = await getDocs(studentQuery);

    const students = studentsSnapshot.docs.map(
      item => item.data()
    );

    const pending = students.filter(
      student => student.status === "pending"
    ).length;

    const [
      subjects,
      questions,
      exams,
      attempts
    ] = await Promise.all([

      countCollection("subjects"),
      countCollection("questions"),
      countCollection("exams"),
      countCollection("attempts")

    ]);

    $("participants").textContent = students.length;
    $("pending").textContent = pending;
    $("subjects").textContent = subjects;
    $("questions").textContent = questions;
    $("exams").textContent = exams;
    $("attempts").textContent = attempts;

  } catch (error) {

    console.error("Dashboard error:", error);
    showError(error);

  }

}


loadDashboard();
