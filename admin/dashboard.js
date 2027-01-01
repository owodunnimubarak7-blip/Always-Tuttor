
import { auth, functions } from "../firebase-config.js";

import {
  httpsCallable
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-functions.js";

import {
  requireAdmin,
  adminLogout
} from "./admin.js";


const message = document.getElementById("message");
const logout = document.getElementById("logout");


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


async function loadDashboard() {

  try {

    const user = await requireAdmin();

    document.getElementById("adminName").textContent =
      `Signed in as ${user.displayName || user.email}`;

    const getStats = httpsCallable(
      functions,
      "getDashboardStats"
    );

    const response = await getStats({});

    const stats = response.data;

    document.getElementById("participants").textContent =
      stats.totalParticipants ?? 0;

    document.getElementById("pending").textContent =
      stats.pendingParticipants ?? 0;

    document.getElementById("subjects").textContent =
      stats.totalSubjects ?? 0;

    document.getElementById("questions").textContent =
      stats.totalQuestions ?? 0;

    document.getElementById("exams").textContent =
      stats.totalExams ?? 0;

    document.getElementById("attempts").textContent =
      stats.totalAttempts ?? 0;

  } catch (error) {

    console.error("Admin dashboard error:", error);
    showError(error);

  }

}


loadDashboard();
