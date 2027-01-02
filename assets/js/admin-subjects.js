
import { auth, db, authReady } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const table = document.getElementById("subjectsTable");
const modal = document.getElementById("subjectModal");
const form = document.getElementById("subjectForm");
const message = document.getElementById("message");

let subjects = [];
let currentAdmin = null;
let busy = false;

function notify(text, type = "success") {
  message.hidden = false;
  message.className = `notice ${type}`;
  message.textContent = text;
}

function hideModal() {
  modal.classList.remove("show");
}

async function verifyAdmin(user) {
  await user.reload();
  await user.getIdToken(true);

  if (!user.emailVerified) {
    throw new Error("Administrator email is not verified.");
  }

  const snap = await getDoc(doc(db, "admins", user.uid));

  if (!snap.exists()) {
    throw new Error("Administrator record not found.");
  }

  const admin = snap.data();

  if (
    admin.role !== "admin" ||
    admin.active !== true ||
    String(admin.email || "").toLowerCase() !==
      String(user.email || "").toLowerCase()
  ) {
    throw new Error("Administrator access denied.");
  }

  return admin;
}

function updateStatistics() {
  document.getElementById("totalCount").textContent =
    subjects.length;

  document.getElementById("activeCount").textContent =
    subjects.filter(s => s.active === true).length;

  document.getElementById("inactiveCount").textContent =
    subjects.filter(s => s.active !== true).length;
}

function makeCell(value) {
  const td = document.createElement("td");
  td.textContent = value || "—";
  return td;
}

function makeButton(label, className, callback) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.className = className;
  button.addEventListener("click", callback);
  return button;
}

function renderSubjects() {
  const search = document.getElementById("searchInput")
    .value.trim().toLowerCase();

  const filter = document.getElementById("filterSelect").value;

  const filtered = subjects.filter(subject => {
    const matchesSearch =
      `${subject.name} ${subject.code}`
        .toLowerCase().includes(search);

    const matchesStatus =
      filter === "all" ||
      (filter === "active" && subject.active === true) ||
      (filter === "inactive" && subject.active !== true);

    return matchesSearch && matchesStatus;
  });

  table.replaceChildren();

  if (!filtered.length) {
    const row = document.createElement("tr");
    const cell = document.createElement("td");

    cell.colSpan = 5;
    cell.className = "empty";
    cell.textContent = "No subjects found.";

    row.appendChild(cell);
    table.appendChild(row);
  }

  filtered.forEach(subject => {
    const row = document.createElement("tr");

    row.appendChild(makeCell(subject.name));
    row.appendChild(makeCell(subject.code));
    row.appendChild(makeCell(subject.category));

    const statusCell = document.createElement("td");
    const badge = document.createElement("span");

    badge.className = subject.active
      ? "status active"
      : "status inactive";

    badge.textContent = subject.active ? "Active" : "Inactive";

    statusCell.appendChild(badge);
    row.appendChild(statusCell);

    const actions = document.createElement("td");
    actions.className = "actions";

    actions.appendChild(
      makeButton("Edit", "secondary", () => openEdit(subject))
    );

    actions.appendChild(
      makeButton(
        subject.active ? "Deactivate" : "Activate",
        "secondary",
        () => toggleSubject(subject)
      )
    );

    actions.appendChild(
      makeButton("Delete", "danger", () => removeSubject(subject))
    );

    row.appendChild(actions);
    table.appendChild(row);
  });

  document.getElementById("recordCount").textContent =
    `Showing ${filtered.length} of ${subjects.length} subjects.`;

  updateStatistics();
}

async function loadSubjects() {
  if (busy) return;

  busy = true;

  try {
    const snapshot = await getDocs(collection(db, "subjects"));

    subjects = snapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));

    subjects.sort((a, b) =>
      String(a.name || "").localeCompare(String(b.name || ""))
    );

    renderSubjects();
    notify("Subject records loaded successfully.");

  } catch (error) {
    console.error(error);
    notify(error.message || "Unable to load subjects.", "error");

  } finally {
    busy = false;
  }
}

function openAdd() {
  form.reset();

  document.getElementById("subjectId").value = "";
  document.getElementById("subjectActive").checked = true;
  document.getElementById("modalTitle").textContent = "Add subject";
  document.getElementById("saveButton").textContent = "Save subject";

  modal.classList.add("show");
}

function openEdit(subject) {
  document.getElementById("subjectId").value = subject.id;
  document.getElementById("subjectName").value = subject.name || "";
  document.getElementById("subjectCode").value = subject.code || "";
  document.getElementById("subjectCategory").value = subject.category || "";
  document.getElementById("subjectDescription").value =
    subject.description || "";

  document.getElementById("subjectActive").checked =
    subject.active === true;

  document.getElementById("modalTitle").textContent = "Edit subject";
  document.getElementById("saveButton").textContent = "Update subject";

  modal.classList.add("show");
}

form.addEventListener("submit", async event => {
  event.preventDefault();

  if (busy) return;

  const id = document.getElementById("subjectId").value;

  const name = document.getElementById("subjectName")
    .value.trim();

  const code = document.getElementById("subjectCode")
    .value.trim().toUpperCase();

  const category = document.getElementById("subjectCategory").value;

  const description = document.getElementById("subjectDescription")
    .value.trim();

  const active = document.getElementById("subjectActive").checked;

  if (!name || !code || !category) {
    notify("Please complete all required fields.", "error");
    return;
  }

  const duplicate = subjects.some(subject =>
    subject.code?.toUpperCase() === code &&
    subject.id !== id
  );

  if (duplicate) {
    notify("This subject code already exists.", "error");
    return;
  }

  busy = true;

  const saveButton = document.getElementById("saveButton");
  saveButton.disabled = true;
  saveButton.textContent = "Saving...";

  try {
    const data = {
      name,
      code,
      category,
      description,
      active,
      updatedAt: serverTimestamp()
    };

    if (id) {
      await updateDoc(doc(db, "subjects", id), data);
      notify("Subject updated successfully.");
    } else {
      await addDoc(collection(db, "subjects"), {
        ...data,
        createdAt: serverTimestamp(),
        createdBy: currentAdmin.uid
      });
      notify("Subject created successfully.");
    }

    hideModal();
    await loadSubjects();

  } catch (error) {
    console.error(error);
    notify(error.message || "Unable to save subject.", "error");

  } finally {
    busy = false;
    saveButton.disabled = false;
    saveButton.textContent = id ? "Update subject" : "Save subject";
  }
});

async function toggleSubject(subject) {
  if (busy) return;

  const next = !subject.active;

  if (!confirm(
    `Are you sure you want to ${next ? "activate" : "deactivate"} ${subject.name}?`
  )) return;

  busy = true;

  try {
    await updateDoc(doc(db, "subjects", subject.id), {
      active: next,
      updatedAt: serverTimestamp()
    });

    notify("Subject status updated.");
    await loadSubjects();

  } catch (error) {
    console.error(error);
    notify(error.message, "error");

  } finally {
    busy = false;
  }
}

async function removeSubject(subject) {
  if (busy) return;

  const confirmed = confirm(
    `Permanently delete "${subject.name}"? This action cannot be undone.`
  );

  if (!confirmed) return;

  busy = true;

  try {
    await deleteDoc(doc(db, "subjects", subject.id));

    notify("Subject deleted successfully.");
    await loadSubjects();

  } catch (error) {
    console.error(error);
    notify(error.message || "Unable to delete subject.", "error");

  } finally {
    busy = false;
  }
}

document.getElementById("addButton")
  .addEventListener("click", openAdd);

document.getElementById("closeModal")
  .addEventListener("click", hideModal);

document.getElementById("cancelButton")
  .addEventListener("click", hideModal);

document.getElementById("refreshButton")
  .addEventListener("click", loadSubjects);

document.getElementById("searchInput")
  .addEventListener("input", renderSubjects);

document.getElementById("filterSelect")
  .addEventListener("change", renderSubjects);

document.getElementById("logoutButton")
  .addEventListener("click", async () => {
    if (!confirm("Are you sure you want to log out?")) return;

    await signOut(auth);
    window.location.replace("admin-login.html");
  });

modal.addEventListener("click", event => {
  if (event.target === modal) hideModal();
});

await authReady;

onAuthStateChanged(auth, async user => {
  if (!user) {
    window.location.replace("admin-login.html");
    return;
  }

  try {
    currentAdmin = await verifyAdmin(user);
    await loadSubjects();

  } catch (error) {
    console.error(error);
    window.location.replace("admin-login.html");
  }
});
