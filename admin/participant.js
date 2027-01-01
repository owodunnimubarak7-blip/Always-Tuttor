
import { functions } from "../firebase-config.js";

import {
  httpsCallable
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-functions.js";

import {
  requireAdmin,
  adminLogout
} from "./admin.js";


const tbody = document.getElementById("participants");
const message = document.getElementById("message");
const search = document.getElementById("search");

let students = [];
let filter = "all";
let busy = false;


const listParticipants = httpsCallable(
  functions,
  "listParticipants"
);

const approveStudent = httpsCallable(
  functions,
  "approveStudent"
);

const rejectStudent = httpsCallable(
  functions,
  "rejectStudent"
);

const suspendStudent = httpsCallable(
  functions,
  "suspendStudent"
);

const reactivateStudent = httpsCallable(
  functions,
  "reactivateStudent"
);


function notify(text, type = "info") {
  message.textContent = text;
  message.className = `admin-message show ${type}`;
}


function makeCell(row, value) {
  const cell = document.createElement("td");
  cell.textContent = value || "Not provided";
  row.appendChild(cell);
  return cell;
}


async function loadStudents() {

  if (busy) return;

  busy = true;

  tbody.innerHTML =
    "<tr><td colspan='5'>Loading student records...</td></tr>";

  try {

    await requireAdmin();

    const response = await listParticipants({});

    students = response.data.participants || [];

    render();

    notify(
      `${students.length} student record(s) loaded.`,
      "success"
    );

  } catch (error) {

    console.error("Student loading error:", error);

    tbody.innerHTML =
      "<tr><td colspan='5'>Unable to load student records.</td></tr>";

    notify(
      error.message || "Unable to load students.",
      "error"
    );

  } finally {

    busy = false;

  }

}


function render() {

  const term = search.value.trim().toLowerCase();

  const filtered = students.filter(student => {

    const status = student.status || "pending";

    const matchesStatus =
      filter === "all" || status === filter;

    const searchText = [
      student.fullName,
      student.email,
      student.phone
    ].join(" ").toLowerCase();

    return matchesStatus && searchText.includes(term);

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

    makeCell(row, student.fullName);
    makeCell(row, student.email);
    makeCell(row, student.phone);

    const statusCell = document.createElement("td");
    const statusBadge = document.createElement("span");

    const status = student.status || "pending";

    statusBadge.className = `admin-status ${status}`;
    statusBadge.textContent = status;

    statusCell.appendChild(statusBadge);
    row.appendChild(statusCell);

    const actionCell = document.createElement("td");

    function addButton(label, callback, color = "") {

      const button = document.createElement("button");

      button.className = "admin-button";
      button.textContent = label;

      if (color === "danger") {
        button.style.background = "#dc2626";
      }

      button.addEventListener("click", callback);

      actionCell.appendChild(button);

    }


    if (status === "pending") {

      addButton("Approve", () =>
        updateStudent(student.uid, "approve")
      );

      addButton("Reject", () =>
        updateStudent(student.uid, "reject"), "danger"
      );

    } else if (status === "approved") {

      addButton("Suspend", () =>
        updateStudent(student.uid, "suspend"), "danger"
      );

    } else if (
      status === "rejected" ||
      status === "suspended"
    ) {

      addButton("Reactivate", () =>
        updateStudent(student.uid, "reactivate")
      );

    }

    row.appendChild(actionCell);

    tbody.appendChild(row);

  });

}


async function updateStudent(uid, action) {

  const labels = {
    approve: "approve",
    reject: "reject",
    suspend: "suspend",
    reactivate: "reactivate"
  };

  if (!confirm(`Are you sure you want to ${labels[action]} this student?`)) {
    return;
  }

  try {

    notify("Updating student account...", "info");

    const actions = {
      approve: approveStudent,
      reject: rejectStudent,
      suspend: suspendStudent,
      reactivate: reactivateStudent
    };

    const result = await actions[action]({ uid });

    students = students.map(student => {

      if (student.uid !== uid) return student;

      const nextStatus =
        action === "approve" || action === "reactivate"
          ? "approved"
          : action === "reject"
            ? "rejected"
            : "suspended";

      return {
        ...student,
        status: nextStatus,
        approved: nextStatus === "approved"
      };

    });

    render();

    notify(
      result.data.message || "Student updated successfully.",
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

    filter = button.dataset.filter;

    document.querySelectorAll("[data-filter]").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    render();

  });

});


search.addEventListener("input", render);

document.getElementById("refresh").addEventListener(
  "click",
  loadStudents
);

document.getElementById("logout").addEventListener(
  "click",
  adminLogout
);


loadStudents();
