
const { initializeApp } = require("firebase-admin/app");

const {
    getAuth
} = require("firebase-admin/auth");

const {
    getFirestore,
    FieldValue
} = require("firebase-admin/firestore");

const {
    onCall,
    HttpsError
} = require("firebase-functions/v2/https");

const {
    defineSecret
} = require("firebase-functions/params");

initializeApp();

const auth = getAuth();
const db = getFirestore();

const REGION = "europe-west1";

// Change this to the email address you choose
// for your first administrator.
const FIRST_ADMIN_EMAIL = "owodunnimubarak7@gmail.com";

const bootstrapSecret = defineSecret("ADMIN_BOOTSTRAP_SECRET");


// ------------------------------------------
// ADMINISTRATOR AUTHORIZATION
// ------------------------------------------

async function requireAdmin(request) {
    if (!request.auth) {
        throw new HttpsError(
            "unauthenticated",
            "Please sign in."
        );
    }

    const user = await auth.getUser(request.auth.uid);

    if (!user.emailVerified || user.customClaims?.admin !== true) {
        throw new HttpsError(
            "permission-denied",
            "Administrator access required."
        );
    }

    return user;
}


// ------------------------------------------
// FIRST ADMINISTRATOR BOOTSTRAP
// ------------------------------------------

exports.bootstrapFirstAdmin = onCall(
    {
        region: REGION,
        secrets: [bootstrapSecret]
    },
    async (request) => {

        if (!request.auth) {
            throw new HttpsError(
                "unauthenticated",
                "Sign in first."
            );
        }

        const user = await auth.getUser(request.auth.uid);

        if (!user.emailVerified) {
            throw new HttpsError(
                "permission-denied",
                "Verify your email first."
            );
        }

        if (
            user.email?.toLowerCase() !==
            FIRST_ADMIN_EMAIL.toLowerCase()
        ) {
            throw new HttpsError(
                "permission-denied",
                "This email is not authorized to become the first administrator."
            );
        }

        const suppliedSecret = request.data?.secret;

        if (
            typeof suppliedSecret !== "string" ||
            suppliedSecret.length < 20 ||
            suppliedSecret !== bootstrapSecret.value()
        ) {
            throw new HttpsError(
                "permission-denied",
                "Invalid administrator setup code."
            );
        }

        const lockRef = db.doc("system/adminBootstrap");

        // Transaction ensures that only one first administrator
        // can be created through this bootstrap process.
        await db.runTransaction(async (transaction) => {

            const lock = await transaction.get(lockRef);

            if (lock.exists && lock.data().completed === true) {
                throw new HttpsError(
                    "failed-precondition",
                    "First administrator setup has already been completed."
                );
            }

            const existingAdmin = await db
                .collection("users")
                .where("role", "==", "admin")
                .limit(1)
                .get();

            if (!existingAdmin.empty) {
                throw new HttpsError(
                    "failed-precondition",
                    "An administrator already exists."
                );
            }

            transaction.set(lockRef, {
                completed: true,
                adminUid: user.uid,
                completedAt: FieldValue.serverTimestamp()
            });
        });

        // Set trusted administrator custom claim.
        await auth.setCustomUserClaims(user.uid, {
            ...(user.customClaims || {}),
            admin: true
        });

        await db.doc(`users/${user.uid}`).set({
            uid: user.uid,
            email: user.email,
            fullName: user.displayName || "Administrator",
            role: "admin",
            approved: true,
            emailVerified: true,
            status: "approved",
            createdAt: FieldValue.serverTimestamp()
        }, { merge: true });

        return {
            success: true,
            message: "First administrator successfully created."
        };
    }
);


// ------------------------------------------
// APPROVE STUDENT
// ------------------------------------------

exports.approveStudent = onCall(
    { region: REGION },
    async (request) => {

        await requireAdmin(request);

        const uid = request.data?.uid;

        if (typeof uid !== "string" || !uid.trim()) {
            throw new HttpsError(
                "invalid-argument",
                "A valid student UID is required."
            );
        }

        const userRef = db.doc(`users/${uid}`);

        const snapshot = await userRef.get();

        if (!snapshot.exists) {
            throw new HttpsError(
                "not-found",
                "Student profile not found."
            );
        }

        const student = snapshot.data();

        if (student.role !== "student") {
            throw new HttpsError(
                "failed-precondition",
                "This account is not a student account."
            );
        }

        const studentAuth = await auth.getUser(uid);

        if (!studentAuth.emailVerified) {
            throw new HttpsError(
                "failed-precondition",
                "Student must verify their email first."
            );
        }

        if (student.status === "suspended") {
            throw new HttpsError(
                "failed-precondition",
                "Suspended accounts cannot be approved."
            );
        }

        await userRef.update({
            approved: true,
            status: "approved",
            emailVerified: true,
            approvedAt: FieldValue.serverTimestamp(),
            approvedBy: request.auth.uid
        });

        return {
            success: true,
            message: "Student approved successfully."
        };
    }
);


// ------------------------------------------
// REJECT STUDENT
// ------------------------------------------

exports.rejectStudent = onCall(
    { region: REGION },
    async (request) => {

        await requireAdmin(request);

        const uid = request.data?.uid;

        if (typeof uid !== "string" || !uid.trim()) {
            throw new HttpsError(
                "invalid-argument",
                "Student UID is required."
            );
        }

        const userRef = db.doc(`users/${uid}`);

        const snapshot = await userRef.get();

        if (!snapshot.exists ||
            snapshot.data().role !== "student") {
            throw new HttpsError(
                "not-found",
                "Student not found."
            );
        }

        await userRef.update({
            approved: false,
            status: "rejected",
            rejectedAt: FieldValue.serverTimestamp(),
            rejectedBy: request.auth.uid
        });

        return {
            success: true,
            message: "Student application rejected."
        };
    }
);


// ------------------------------------------
// SUSPEND STUDENT
// ------------------------------------------

exports.suspendStudent = onCall(
    { region: REGION },
    async (request) => {

        await requireAdmin(request);

        const uid = request.data?.uid;

        if (typeof uid !== "string" || !uid.trim()) {
            throw new HttpsError(
                "invalid-argument",
                "Student UID is required."
            );
        }

        const userRef = db.doc(`users/${uid}`);

        const snapshot = await userRef.get();

        if (!snapshot.exists ||
            snapshot.data().role !== "student") {
            throw new HttpsError(
                "not-found",
                "Student not found."
            );
        }

        await userRef.update({
            approved: false,
            status: "suspended",
            suspendedAt: FieldValue.serverTimestamp(),
            suspendedBy: request.auth.uid
        });

        return {
            success: true,
            message: "Student suspended successfully."
        };
    }
);


// ------------------------------------------
// REACTIVATE STUDENT
// ------------------------------------------

exports.reactivateStudent = onCall(
    { region: REGION },
    async (request) => {

        await requireAdmin(request);

        const uid = request.data?.uid;

        if (typeof uid !== "string" || !uid.trim()) {
            throw new HttpsError(
                "invalid-argument",
                "Student UID is required."
            );
        }

        const userRef = db.doc(`users/${uid}`);

        const snapshot = await userRef.get();

        if (!snapshot.exists ||
            snapshot.data().role !== "student") {
            throw new HttpsError(
                "not-found",
                "Student not found."
            );
        }

        const studentAuth = await auth.getUser(uid);

        if (!studentAuth.emailVerified) {
            throw new HttpsError(
                "failed-precondition",
                "Student must verify their email first."
            );
        }

        await userRef.update({
            approved: true,
            status: "approved",
            reactivatedAt: FieldValue.serverTimestamp(),
            reactivatedBy: request.auth.uid
        });

        return {
            success: true,
            message: "Student reactivated successfully."
        };
    }
);
