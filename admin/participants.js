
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
  doc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";


const $ = id => document.getElementById(id);

const tbody = $("participants");
const message = $("message");

let students = [];
let activeFilter = "all";
let busy = false;


function getStatus(student) {
  return student.status || "pending";
}


function updateStatistics() {

  $("totalCount").textContent = students.length;

  $("pendingCount").textContent =
    students.filter(s => getStatus(s) === "pending").length;

  $("approvedCount").textContent =
    students.filter(
      s => getStatus(s) === "approved" && s.approved === true
    ).length;

  $("restrictedCount").textContent =
    students.filter(
      s => ["rejected", "suspended"].includes(getStatus(s))
    ).length;

}


function makeCell(row, value) {

  const cell = document.createElement("td");

  cell.textContent = value || "Not provided";

  row.appendChild(cell);

  return cell;

}


function makeAction(label, callback, danger = false) {

  const button = document.createElement("button");

  button.type = "button";
  button.className = "admin-button";
  button.textContent = label;

  if (danger) {
    button.classList.add("danger");
  }

  button.addEventListener("click", callback);

  return button;

}


function renderStudents() {

  const term = $("search").value.trim().toLowerCase();

  const filtered = students.filter(student => {

    const status = getStatus(student);

    const matchesStatus =
      activeFilter === "all" ||
      status === activeFilter;

    const matchesSearch = [
      student.fullName,
      student.email,
      student.phone,
      student.uid
    ].join(" ").toLowerCase().includes(term);

    return matchesStatus && matchesSearch;

  });

  tbody.replaceChildren();

  $("recordCount").textContent =
    `Showing ${filtered.length} of ${students.length} students.`;

  if (!filtered.length) {

    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = 7;
    cell.textContent = "No matching student records found.";

    row.appendChild(cell);
    tbody.appendChild(row);

    return;

  }

  filtered.forEach(student => {

    const row = document.createElement("tr");

    makeCell(row, student.fullName || "Unnamed student");

    makeCell(row, student.email);

    makeCell(row, student.phone);

    makeCell(
      row,
      student.emailVerified ? "Verified" : "Not verified"
    );

    makeCell(row, formatDate(student.createdAt));

    const statusCell = document.createElement("td");

    const badge = document.createElement("span");

    const status = getStatus(student);

    badge.className = `admin-status ${status}`;
    badge.textContent = status;

    statusCell.appendChild(badge);
    row.appendChild(statusCell);

    const actions = document.createElement("td");

    if (status === "pending") {

      actions.appendChild(
        makeAction(
          "Approve",
          () => updateStudent(student.uid, "approved")
        )
      );

      actions.appendChild(
        makeAction(
          "Reject",
          () => updateStudent(student.uid, "rejected"),
          true
        )
      );

    } else if (status === "approved") {

      actions.appendChild(
        makeAction(
          "Suspend",
          () => updateStudent(student.uid, "suspended"),
          true
        )
      );

    } else {

      actions.appendChild(
        makeAction(
          "Reactivate",
          () => updateStudent(student.uid, "approved")
        )
      );

    }

    row.appendChild(actions);

    tbody.appendChild(row);

  });

}


async function loadStudents() {

  if (busy) return;

  busy = true;

  $("refresh").disabled = true;
  $("refresh").textContent = "Loading...";

  tbody.innerHTML =
    "<tr><td colspan='7'>Loading student records...</td></tr>";

  try {

    await requireAdmin();

    const studentQuery = query(
      collection(db, "users"),
      where("role", "==", "student")
    );

    const snapshot = await getDocs(studentQuery);

    students = snapshot.docs.map(item => ({
      uid: item.id,
      ...item.data()
    }));

    updateStatistics();

    renderStudents();

    showMessage(
      message,
      `${students.length} student records loaded.`,
      "success"
    );

  } catch (error) {

    console.error("Student loading error:", error);

    tbody.innerHTML =
      "<tr><td colspan='7'>Unable to load student records. Check your permissions and connection.</td></tr>";

    showMessage(
      message,
      error.message || "Student loading failed.",
      "error"
    );

  } finally {

    busy = false;

    $("refresh").disabled = false;
    $("refresh").textContent = "Refresh records";

  }

}


async function updateStudent(uid, newStatus) {

  const student = students.find(item => item.uid === uid);

  if (!student) {
    showMessage(message, "Student record not found.", "error");
    return;
  }

  if (newStatus === "approved" && student.emailVerified !== true) {

    showMessage(
      message,
      "This student must verify their email before approval.",
      "error"
    );

    return;

  }

  const actionNames = {
    approved: "approve",
    rejected: "reject",
    suspended: "suspend"
  };

  const action = actionNames[newStatus];

  if (!confirm(
    `Are you sure you want to ${action} ${student.fullName || "this student"}?`
  )) {
    return;
  }

  try {

    const { user } = await requireAdmin();

    showMessage(
      message,
      "Updating student account...",
      "info"
    );

    const updates = {
      approved: newStatus === "approved",
      status: newStatus
    };

    if (newStatus === "approved") {

      updates.approvedAt = serverTimestamp();
      updates.approvedBy = user.uid;

      if (
        student.status === "rejected" ||
        student.status === "suspended"
      ) {

        updates.reactivatedAt = serverTimestamp();
        updates.reactivatedBy = user.uid;

      }

    } else if (newStatus === "rejected") {

      updates.rejectedAt = serverTimestamp();
      updates.rejectedBy = user.uid;

    } else if (newStatus === "suspended") {

      updates.suspendedAt = serverTimestamp();
      updates.suspendedBy = user.uid;

    }

    await updateDoc(
      doc(db, "users", uid),
      updates
    );

    // Reload from Firestore so the table reflects
    // the actual saved server record.

    await loadStudents();

    showMessage(
      message,
      `Student account successfully ${action}d.`,
      "success"
    );

  } catch (error) {

    console.error("Student account update error:", error);

    showMessage(
      message,
      error.message || "Unable to update student account.",
      "error"
    );

  }

}


// ======================================
// SEARCH AND FILTERS
// ======================================

$("search").addEventListener(
  "input",
  renderStudents
);


$("statusFilter").addEventListener(
  "change",
  event => {

    activeFilter = event.target.value;

    document.querySelectorAll("[data-filter]").forEach(button => {

      button.classList.toggle(
        "active",
        button.dataset.filter === activeFilter
      );

    });

    renderStudents();

  }
);


document.querySelectorAll("[data-filter]").forEach(button => {

  button.addEventListener("click", () => {

    activeFilter = button.dataset.filter;

    $("statusFilter").value = activeFilter;

    document.querySelectorAll("[data-filter]").forEach(item => {

      item.classList.toggle(
        "active",
        item === button
      );

    });

    renderStudents();

  });

});


$("refresh").addEventListener(
  "click",
  loadStudents
);


$("logout").addEventListener(
  "click",
  async () => {

    if (!confirm("Are you sure you want to log out?")) {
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


loadStudents();
