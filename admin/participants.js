
import { db } from "../firebase-config.js";

import {
  collection,
  getDocs,
  query,
  where,
  doc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

import {
  requireAdmin,
  adminLogout
} from "./admin.js";


const $ = id => document.getElementById(id);

const tbody = $("participants");
const message = $("message");
const search = $("search");

let students = [];
let currentFilter = "all";
let loading = false;


function notify(text, type = "info") {
  message.textContent = text;
  message.className = `admin-message show ${type}`;
}


async function loadStudents() {

  if (loading) return;

  loading = true;

  tbody.innerHTML =
    "<tr><td colspan='5'>Loading students...</td></tr>";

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

    render();

    notify(
      `${students.length} student records loaded.`,
      "success"
    );

  } catch (error) {

    console.error(error);

    tbody.innerHTML =
      "<tr><td colspan='5'>Unable to load students.</td></tr>";

    notify(
      error.message || "Student loading failed.",
      "error"
    );

  } finally {

    loading = false;

  }

}


function createCell(row, value) {

  const cell = document.createElement("td");

  cell.textContent = value || "Not provided";

  row.appendChild(cell);

  return cell;

}


function createButton(label, callback, danger = false) {

  const button = document.createElement("button");

  button.type = "button";
  button.className = "admin-button";
  button.textContent = label;

  if (danger) {
    button.style.background = "#dc2626";
  }

  button.addEventListener("click", callback);

  return button;

}


function render() {

  const term = search.value.trim().toLowerCase();

  const filtered = students.filter(student => {

    const status = student.status || "pending";

    const matchesStatus =
      currentFilter === "all" ||
      currentFilter === status;

    const searchable = [
      student.fullName,
      student.email,
      student.phone
    ].join(" ").toLowerCase();

    return matchesStatus && searchable.includes(term);

  });

  tbody.replaceChildren();

  if (!filtered.length) {

    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = 5;
    cell.textContent = "No matching students found.";

    row.appendChild(cell);
    tbody.appendChild(row);

    return;

  }

  filtered.forEach(student => {

    const row = document.createElement("tr");

    createCell(row, student.fullName);
    createCell(row, student.email);
    createCell(row, student.phone);

    const statusCell = document.createElement("td");

    const badge = document.createElement("span");

    const status = student.status || "pending";

    badge.className = `admin-status ${status}`;
    badge.textContent = status;

    statusCell.appendChild(badge);
    row.appendChild(statusCell);

    const actionCell = document.createElement("td");

    if (status === "pending") {

      actionCell.appendChild(
        createButton(
          "Approve",
          () => updateStudent(student.uid, "approved")
        )
      );

      actionCell.appendChild(
        createButton(
          "Reject",
          () => updateStudent(student.uid, "rejected"),
          true
        )
      );

    } else if (status === "approved") {

      actionCell.appendChild(
        createButton(
          "Suspend",
          () => updateStudent(student.uid, "suspended"),
          true
        )
      );

    } else if (
      status === "suspended" ||
      status === "rejected"
    ) {

      actionCell.appendChild(
        createButton(
          "Reactivate",
          () => updateStudent(student.uid, "approved")
        )
      );

    }

    row.appendChild(actionCell);

    tbody.appendChild(row);

  });

}


async function updateStudent(uid, newStatus) {

  const action = {
    approved: "approve",
    rejected: "reject",
    suspended: "suspend"
  }[newStatus];

  if (!confirm(`Are you sure you want to ${action} this student?`)) {
    return;
  }

  try {

    notify("Updating student record...", "info");

    const student = students.find(
      item => item.uid === uid
    );

    if (!student) {
      throw new Error("Student record not found.");
    }

    if (
      newStatus === "approved" &&
      student.emailVerified !== true
    ) {
      throw new Error(
        "This student has not verified their email address."
      );
    }

    const updates = {

      approved: newStatus === "approved",

      status: newStatus

    };

    const now = serverTimestamp();

    if (newStatus === "approved") {

      updates.approvedAt = now;

      updates.approvedBy = "administrator";

      if (
        student.status === "rejected" ||
        student.status === "suspended"
      ) {
        updates.reactivatedAt = now;
        updates.reactivatedBy = "administrator";
      }

    } else if (newStatus === "rejected") {

      updates.rejectedAt = now;
      updates.rejectedBy = "administrator";

    } else if (newStatus === "suspended") {

      updates.suspendedAt = now;
      updates.suspendedBy = "administrator";

    }

    await updateDoc(
      doc(db, "users", uid),
      updates
    );

    students = students.map(item =>
      item.uid === uid
        ? { ...item, ...updates }
        : item
    );

    render();

    notify(
      `Student ${action}d successfully.`,
      "success"
    );

  } catch (error) {

    console.error("Student update error:", error);

    notify(
      error.message || "Unable to update student.",
      "error"
    );

  }

}


document.querySelectorAll("[data-filter]").forEach(button => {

  button.addEventListener("click", () => {

    currentFilter = button.dataset.filter;

    document.querySelectorAll("[data-filter]").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    render();

  });

});


search.addEventListener("input", render);

$("refresh").addEventListener("click", loadStudents);

$("logout").addEventListener("click", adminLogout);


loadStudents();
