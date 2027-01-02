
import {
  db,
  requireAdmin,
  adminLogout,
  showMessage,
  formatDate
} from "./admin.js";

import {
  collection,
  getDocs,
  query,
  where,
  limit,
  orderBy
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


const $ = id => document.getElementById(id);

let refreshing = false;


async function loadDashboard() {

  if (refreshing) return;

  refreshing = true;

  const refreshButton = $("refreshButton");

  refreshButton.disabled = true;
  refreshButton.textContent = "Refreshing...";

  try {

    const result = await requireAdmin();

    const { user, admin } = result;

    $("adminName").textContent =
      admin.fullName ||
      user.displayName ||
      "Administrator";

    $("adminEmail").textContent = user.email;

    $("currentDate").textContent =
      new Date().toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric"
      });

    const studentQuery = query(
      collection(db, "users"),
      where("role", "==", "student")
    );

    const [studentSnapshot, subjectSnapshot] =
      await Promise.all([
        getDocs(studentQuery),
        getDocs(collection(db, "subjects"))
      ]);

    const students = studentSnapshot.docs.map(item => ({
      uid: item.id,
      ...item.data()
    }));

    const pending = students.filter(
      item => item.status === "pending"
    ).length;

    const approved = students.filter(
      item =>
        item.status === "approved" &&
        item.approved === true
    ).length;

    const restricted = students.filter(
      item =>
        item.status === "rejected" ||
        item.status === "suspended"
    ).length;

    $("participants").textContent = students.length;
    $("pending").textContent = pending;
    $("approved").textContent = approved;
    $("restricted").textContent = restricted;
    $("subjects").textContent = subjectSnapshot.size;

    renderRecentStudents(students);

    showMessage(
      $("message"),
      "Dashboard information updated successfully.",
      "success"
    );

  } catch (error) {

    console.error("Admin dashboard error:", error);

    showMessage(
      $("message"),
      error.message || "Unable to load dashboard information.",
      "error"
    );

  } finally {

    refreshing = false;

    refreshButton.disabled = false;
    refreshButton.textContent = "Refresh data";

  }

}


function renderRecentStudents(students) {

  const tbody = $("recentStudents");

  tbody.replaceChildren();

  const recent = [...students]
    .sort((a, b) => {
      const first = a.createdAt?.toMillis
        ? a.createdAt.toMillis()
        : new Date(a.createdAt || 0).getTime();

      const second = b.createdAt?.toMillis
        ? b.createdAt.toMillis()
        : new Date(b.createdAt || 0).getTime();

      return second - first;
    })
    .slice(0, 6);

  if (!recent.length) {

    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = 4;
    cell.textContent = "No student registrations yet.";

    row.appendChild(cell);
    tbody.appendChild(row);

    return;

  }

  recent.forEach(student => {

    const row = document.createElement("tr");

    const name = document.createElement("td");
    name.textContent = student.fullName || "Unnamed student";

    const email = document.createElement("td");
    email.textContent = student.email || "Unavailable";

    const date = document.createElement("td");
    date.textContent = formatDate(student.createdAt);

    const statusCell = document.createElement("td");

    const badge = document.createElement("span");

    const status = student.status || "pending";

    badge.className = `admin-status ${status}`;
    badge.textContent = status;

    statusCell.appendChild(badge);

    row.append(name, email, date, statusCell);

    tbody.appendChild(row);

  });

}


$("refreshButton").addEventListener(
  "click",
  loadDashboard
);

$("logout").addEventListener(
  "click",
  async () => {
    if (!confirm("Log out of the administration centre?")) {
      return;
    }

    await adminLogout();
  }
);


$("menuButton").addEventListener("click", () => {

  const nav = $("adminNav");

  const open = nav.classList.toggle("open");

  $("menuButton").setAttribute(
    "aria-expanded",
    String(open)
  );

});


$("year").textContent = new Date().getFullYear();

loadDashboard();
