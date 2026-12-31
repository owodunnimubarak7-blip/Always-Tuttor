
import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged,
    reload,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

// ======================================
// ALWAYS TUTOR STUDENT ACCESS PROTECTION
// ======================================

let checkingAccess = false;

function redirectTo(page) {
    window.location.replace(page);
}

async function checkStudentAccess(user) {

    if (!user) {
        redirectTo("../login.html");
        return;
    }

    try {

        // Refresh Firebase user information.
        await reload(user);

        // Email verification is compulsory.
        if (!user.emailVerified) {
            await signOut(auth);
            redirectTo("../pending.html");
            return;
        }

        // Retrieve student account.
        const studentRef = doc(db, "users", user.uid);

        const snapshot = await getDoc(studentRef);

        if (!snapshot.exists()) {
            await signOut(auth);
            redirectTo("../login.html");
            return;
        }

        const student = snapshot.data();

        // Only approved student accounts can continue.
        if (
            student.role !== "student" ||
            student.approved !== true ||
            student.status !== "approved"
        ) {

            await signOut(auth);

            redirectTo("../pending.html");
            return;
        }

        // Student access granted.
        document.body.style.visibility = "visible";

        console.log(
            "Always Tutor: Student access verified."
        );

    } catch (error) {

        console.error(
            "Student access verification failed:",
            error
        );

        await signOut(auth);

        redirectTo("../login.html");
    }
}

// Hide protected content while checking access.
if (document.body) {
    document.body.style.visibility = "hidden";
}

// Monitor Firebase authentication.
onAuthStateChanged(auth, async (user) => {

    if (checkingAccess) return;

    checkingAccess = true;

    try {
        await checkStudentAccess(user);
    } finally {
        checkingAccess = false;
    }

});
