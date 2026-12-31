
/* ==========================================
   ALWAYS TUTOR
   STUDENT REGISTRATION SYSTEM
========================================== */

import {
    auth,
    db,
    authReady
} from "./firebase.js";

import {
    createUserWithEmailAndPassword,
    sendEmailVerification,
    updateProfile,
    signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

import {
    doc,
    setDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

// ==========================================
// 1. HTML ELEMENTS
// ==========================================

const form = document.getElementById("registerForm");

const message = document.getElementById("registerMessage");

const submitButton = form?.querySelector(
    'button[type="submit"]'
);

// ==========================================
// 2. MESSAGE HANDLER
// ==========================================

function showMessage(text, type = "error") {

    if (!message) return;

    message.textContent = text;

    message.className = `notice ${type}`;

    message.classList.remove("hidden");
}

// ==========================================
// 3. REGISTRATION SYSTEM
// ==========================================

async function registerStudent(event) {

    event.preventDefault();

    if (!form) return;

    const fullName = document
        .getElementById("fullName")
        .value.trim();

    const email = document
        .getElementById("email")
        .value.trim()
        .toLowerCase();

    const phone = document
        .getElementById("phone")
        .value.trim();

    const password = document
        .getElementById("password")
        .value;

    const confirmPassword = document
        .getElementById("confirmPassword")
        .value;

    // ======================================
    // 4. VALIDATION
    // ======================================

    if (!fullName || !email || !phone || !password) {

        showMessage("Please complete all required fields.");

        return;
    }

    if (fullName.length < 2) {

        showMessage("Please enter your full name.");

        return;
    }

    if (password.length < 8) {

        showMessage(
            "Password must contain at least 8 characters."
        );

        return;
    }

    if (password !== confirmPassword) {

        showMessage("Your passwords do not match.");

        return;
    }

    try {

        submitButton.disabled = true;

        submitButton.textContent = "Creating account...";

        showMessage(
            "Please wait while we create your account.",
            "notice"
        );

        await authReady;

        // ==================================
        // 5. CREATE FIREBASE ACCOUNT
        // ==================================

        const credential =
            await createUserWithEmailAndPassword(
                auth,
                email,
                password
            );

        const user = credential.user;

        // ==================================
        // 6. SAVE DISPLAY NAME
        // ==================================

        await updateProfile(user, {
            displayName: fullName
        });

        // ==================================
        // 7. CREATE STUDENT PROFILE
        // ==================================

        await setDoc(
            doc(db, "users", user.uid),
            {
                uid: user.uid,

                fullName: fullName,

                email: email,

                phone: phone,

                role: "student",

                approved: false,

                emailVerified: false,

                status: "pending",

                createdAt: serverTimestamp()
            }
        );

        // ==================================
        // 8. SEND VERIFICATION EMAIL
        // ==================================

        await sendEmailVerification(user);

        // ==================================
        // 9. SIGN OUT AFTER REGISTRATION
        // ==================================

        await signOut(auth);

        // ==================================
        // 10. SUCCESS MESSAGE
        // ==================================

        showMessage(
            "Your account has been created successfully! " +
            "Please check your email and click the verification link. " +
            "After verification, wait for administrator approval " +
            "before accessing examinations.",
            "success"
        );

        form.reset();

    } catch (error) {

        console.error(
            "Always Tutor registration error:",
            error
        );

        let errorMessage =
            "Registration failed. Please try again.";

        switch (error.code) {

            case "auth/email-already-in-use":

                errorMessage =
                    "This email already has an account. Please log in.";

                break;

            case "auth/invalid-email":

                errorMessage =
                    "Please enter a valid email address.";

                break;

            case "auth/weak-password":

                errorMessage =
                    "Your password is too weak.";

                break;

            case "auth/network-request-failed":

                errorMessage =
                    "Network error. Check your internet connection.";

                break;

            case "auth/api-key-not-valid":

                errorMessage =
                    "Firebase API key is invalid. Check your configuration.";

                break;

            case "permission-denied":

            case "firestore/permission-denied":

                errorMessage =
                    "Database permission denied. Check Firestore security rules.";

                break;
        }

        showMessage(errorMessage, "error");

    } finally {

        submitButton.disabled = false;

        submitButton.textContent = "Create Account";
    }
}

// ==========================================
// 11. INITIALIZE REGISTRATION FORM
// ==========================================

if (form) {

    form.addEventListener(
        "submit",
        registerStudent
    );

} else {

    console.warn(
        "Registration form was not found on this page."
    );
}
