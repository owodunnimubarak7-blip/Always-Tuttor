
import {
    auth,
    db,
    authReady
} from "./firebase.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    collection,
    getDocs,
    query,
    where,
    doc,
    getDoc,
    updateDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

const table = document.getElementById("studentsTable");
const searchInput = document.getElementById("searchStudents");
const statusFilter = document.getElementById("statusFilter");
const message = document.getElementById("dashboardMessage");

let students = [];
let busy = false;

function showMessage(text, type = "notice") {
    message.textContent = text;
    message.className = `notice ${type}`;
    message.classList.remove("hidden");
}

async function verifyAdmin(user) {
    await user.reload();
    await user.getIdToken(true);

    if (!user.emailVerified) {
        throw new Error("Administrator email is not verified.");
    }

    const snapshot = await getDoc(
        doc(db, "admins", user.uid)
    );

    if (!snapshot.exists()) {
        throw new Error("Administrator record not found.");
    }

    const admin = snapshot.data();

    if (
        admin.role !== "admin" ||
        admin.active !== true ||
        admin.email !== user.email
    ) {
        throw new Error("Administrator access denied.");
    }
}

function updateStatistics() {
    document.getElementById("totalStudents").textContent =
        students.length;

    document.getElementById("pendingStudents").textContent =
        students.filter(s => s.status === "pending").length;

    document.getElementById("approvedStudents").textContent =
        students.filter(s => s.status === "approved").length;

    document.getElementById("restrictedStudents").textContent =
        students.filter(s =>
            ["rejected", "suspended"].includes(s.status)
        ).length;
}

function createCell(value) {
    const cell = document.createElement("td");
    cell.textContent = value || "—";
    return cell;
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
    if (!table) return;

    const search = searchInput.value.trim().toLowerCase();
    const filter = statusFilter.value;

    const filtered = students.filter(student => {
        const matchesSearch = [
            student.fullName,
            student.email,
            student.phone
        ].some(value =>
            String(value || "").toLowerCase().includes(search)
        );

        return matchesSearch &&
            (filter === "all" || student.status === filter);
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
        row.appendChild(createCell(
            student.emailVerified ? "Verified" : "Not verified"
        ));

        const statusCell = document.createElement("td");
        const badge = document.createElement("span");

        badge.className = `status status-${student.status}`;
        badge.textContent = student.status;

        statusCell.appendChild(badge);
        row.appendChild(statusCell);

        const actions = document.createElement("td");

        if (student.status === "pending") {
            actions.appendChild(createButton(
                "Approve",
                "approve-button",
                () => performAction(student, "approved")
            ));

            actions.appendChild(createButton(
                "Reject",
                "reject-button",
                () => performAction(student, "rejected")
            ));
        } else if (student.status === "approved") {
            actions.appendChild(createButton(
                "Suspend",
                "suspend-button",
                () => performAction(student, "suspended")
            ));
        } else if (
            student.status === "suspended" ||
            student.status === "rejected"
        ) {
            actions.appendChild(createButton(
                "Reactivate",
                "reactivate-button",
                () => performAction(student, "approved")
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
        const result = await getDocs(
            query(
                collection(db, "users"),
                where("role", "==", "student")
            )
        );

        students = result.docs.map(item => ({
            uid: item.id,
            ...item.data()
        }));

        updateStatistics();
        renderStudents();

        showMessage("Student records loaded successfully.", "success");

    } catch (error) {
        console.error(error);
        showMessage(error.message, "error");

    } finally {
        busy = false;
    }
}

async function performAction(student, newStatus) {
    if (busy) return;

    if (
        newStatus === "approved" &&
        student.emailVerified !== true
    ) {
        showMessage(
            "This student must verify their email before approval.",
            "error"
        );
        return;
    }

    if (!confirm(
        `Are you sure you want to ${newStatus} ${student.fullName}?`
    )) return;

    busy = true;

    try {
        const user = auth.currentUser;

        if (!user) throw new Error("Session expired.");

        await verifyAdmin(user);

        const updates = {
            approved: newStatus === "approved",
            status: newStatus
        };

        const actionNames = {
            approved: "approved",
            rejected: "rejected",
            suspended: "suspended"
        };

        const timestampFields = {
            approved: "approvedAt",
            rejected: "rejectedAt",
            suspended: "suspendedAt"
        };

        const actorFields = {
            approved: "approvedBy",
            rejected: "rejectedBy",
            suspended: "suspendedBy"
        };

        updates[timestampFields[newStatus]] = serverTimestamp();
        updates[actorFields[newStatus]] = user.uid;

        await updateDoc(
            doc(db, "users", student.uid),
            updates
        );

        showMessage(
            `Student ${actionNames[newStatus]} successfully.`,
            "success"
        );

    } catch (error) {
        console.error("Student management:", error);
        showMessage(error.message, "error");

    } finally {
        busy = false;
        await loadStudents();
    }
}

if (searchInput) {
    searchInput.addEventListener("input", renderStudents);
}

if (statusFilter) {
    statusFilter.addEventListener("change", renderStudents);
}

document.getElementById("refreshButton")
    ?.addEventListener("click", loadStudents);

document.getElementById("logoutButton")
    ?.addEventListener("click", async () => {
        if (!confirm("Are you sure you want to log out?")) return;

        await signOut(auth);
        window.location.replace("admin-login.html");
    });

await authReady;

onAuthStateChanged(auth, async user => {
    if (!user) {
        window.location.replace("admin-login.html");
        return;
    }

    try {
        await verifyAdmin(user);
        await loadStudents();

    } catch (error) {
        console.error(error);
        await signOut(auth);
        window.location.replace("admin-login.html");
    }
});
