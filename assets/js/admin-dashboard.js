
import {
    auth,
    db,
    functions,
    authReady
} from "./firebase-config.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    collection,
    getDocs,
    query,
    where
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

import {
    httpsCallable
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-functions.js";

const table = document.getElementById("studentsTable");
const searchInput = document.getElementById("searchStudents");
const statusFilter = document.getElementById("statusFilter");
const message = document.getElementById("dashboardMessage");

let students = [];
let busy = false;

const approveStudent = httpsCallable(functions, "approveStudent");
const rejectStudent = httpsCallable(functions, "rejectStudent");
const suspendStudent = httpsCallable(functions, "suspendStudent");
const reactivateStudent = httpsCallable(functions, "reactivateStudent");

function showMessage(text, type = "notice") {
    message.textContent = text;
    message.className = `notice ${type}`;
    message.classList.remove("hidden");
}

function updateStatistics() {
    const total = students.length;

    const pending = students.filter(
        student => student.status === "pending"
    ).length;

    const approved = students.filter(
        student => student.status === "approved" &&
                   student.approved === true
    ).length;

    const restricted = students.filter(
        student => ["rejected", "suspended"].includes(student.status)
    ).length;

    document.getElementById("totalStudents").textContent = total;
    document.getElementById("pendingStudents").textContent = pending;
    document.getElementById("approvedStudents").textContent = approved;
    document.getElementById("restrictedStudents").textContent = restricted;
}

function createCell(value) {
    const td = document.createElement("td");
    td.textContent = value || "—";
    return td;
}

function createButton(label, className, callback) {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = label;
    button.className = `action-button ${className}`;

    button.addEventListener("click", callback);

    return button;
}

function renderStudents() {
    const search = searchInput.value.toLowerCase().trim();
    const filter = statusFilter.value;

    const filtered = students.filter(student => {

        const matchesSearch = [
            student.fullName,
            student.email,
            student.phone
        ].some(value =>
            String(value || "").toLowerCase().includes(search)
        );

        const matchesStatus =
            filter === "all" || student.status === filter;

        return matchesSearch && matchesStatus;
    });

    table.replaceChildren();

    if (!filtered.length) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 6;
        cell.className = "empty-state";
        cell.textContent = "No matching students found.";

        row.appendChild(cell);
        table.appendChild(row);

        document.getElementById("studentCount").textContent =
            "Showing 0 students.";

        return;
    }

    filtered.forEach(student => {

        const row = document.createElement("tr");

        row.appendChild(createCell(student.fullName));
        row.appendChild(createCell(student.email));
        row.appendChild(createCell(student.phone));

        const verifiedCell = createCell(
            student.emailVerified ? "Verified" : "Not verified"
        );

        row.appendChild(verifiedCell);

        const statusCell = document.createElement("td");
        const badge = document.createElement("span");

        badge.className =
            `status status-${student.status || "pending"}`;

        badge.textContent = student.status || "pending";

        statusCell.appendChild(badge);
        row.appendChild(statusCell);

        const actions = document.createElement("td");

        if (student.status === "pending") {

            actions.appendChild(createButton(
                "Approve",
                "approve-button",
                () => performAction(
                    approveStudent,
                    student.uid,
                    "Student approved."
                )
            ));

            actions.appendChild(createButton(
                "Reject",
                "reject-button",
                () => performAction(
                    rejectStudent,
                    student.uid,
                    "Student rejected."
                )
            ));

        } else if (student.status === "approved") {

            actions.appendChild(createButton(
                "Suspend",
                "suspend-button",
                () => performAction(
                    suspendStudent,
                    student.uid,
                    "Student suspended."
                )
            ));

        } else if (
            student.status === "suspended" ||
            student.status === "rejected"
        ) {

            actions.appendChild(createButton(
                "Reactivate",
                "reactivate-button",
                () => performAction(
                    reactivateStudent,
                    student.uid,
                    "Student reactivated."
                )
            ));

        }

        row.appendChild(actions);
        table.appendChild(row);
    });

    document.getElementById("studentCount").textContent =
        `Showing ${filtered.length} of ${students.length} students.`;
}

async function loadStudents() {

    if (busy) return;

    busy = true;

    try {
        const currentUser = auth.currentUser;

        if (!currentUser) {
            throw new Error("Administrator session not found.");
        }

        // Confirm administrator privileges with Firebase.
        const token = await currentUser.getIdTokenResult(true);

        if (token.claims.admin !== true) {
            throw new Error("Administrator access denied.");
        }

        // Retrieve student profiles only.
        const studentQuery = query(
            collection(db, "users"),
            where("role", "==", "student")
        );

        const snapshot = await getDocs(studentQuery);

        students = snapshot.docs.map(document => ({
            uid: document.id,
            ...document.data()
        }));

        updateStatistics();
        renderStudents();

        showMessage("Student records loaded successfully.", "success");

    } catch (error) {
        console.error("Loading students:", error);

        showMessage(
            error.message || "Unable to load student records.",
            "error"
        );

    } finally {
        busy = false;
    }
}

async function performAction(action, uid, successMessage) {

    if (busy) return;

    const confirmed = window.confirm(
        "Are you sure you want to perform this action?"
    );

    if (!confirmed) return;

    try {
        busy = true;

        await action({ uid });

        showMessage(successMessage, "success");

        await loadStudents();

    } catch (error) {
        console.error("Student management error:", error);

        showMessage(
            error.message || "The operation failed.",
            "error"
        );

    } finally {
        busy = false;
    }
}


// SEARCH AND FILTER

searchInput.addEventListener("input", renderStudents);
statusFilter.addEventListener("change", renderStudents);

document.getElementById("refreshButton")
    .addEventListener("click", loadStudents);


// LOGOUT

document.getElementById("logoutButton")
    .addEventListener("click", async () => {

        if (!window.confirm("Are you sure you want to log out?")) {
            return;
        }

        await signOut(auth);

        window.location.replace("admin-login.html");
    });


// AUTHENTICATION GUARD

await authReady;

onAuthStateChanged(auth, async (user) => {

    if (!user) {
        window.location.replace("admin-login.html");
        return;
    }

    try {
        const token = await user.getIdTokenResult(true);

        if (
            !user.emailVerified ||
            token.claims.admin !== true
        ) {
            await signOut(auth);

            window.location.replace("admin-login.html");
            return;
        }

        await loadStudents();

    } catch (error) {
        console.error("Admin verification:", error);

        await signOut(auth);

        window.location.replace("admin-login.html");
    }
});
