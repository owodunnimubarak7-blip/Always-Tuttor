
"use strict";

// ============================================================
// ALWAYS TUTOR
// COMPLETE CLOUD FUNCTIONS BACKEND
// Firebase Functions v2
// Node.js 20
// ============================================================

const crypto = require("crypto");

const { initializeApp } = require("firebase-admin/app");

const { getAuth } = require("firebase-admin/auth");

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


// ============================================================
// 1. INITIALIZE FIREBASE
// ============================================================

initializeApp();

const auth = getAuth();

const db = getFirestore();

const REGION = "europe-west1";


// ============================================================
// 2. ADMINISTRATOR CONFIGURATION
// ============================================================

// This must remain the email address authorised to create
// the FIRST administrator.

const FIRST_ADMIN_EMAIL =
    "owodunnimubarak7@gmail.com";

const bootstrapSecret =
    defineSecret("ADMIN_BOOTSTRAP_SECRET");


// ============================================================
// 3. COMMON SECURITY HELPERS
// ============================================================

function normalizeUid(rawUid) {

    if (typeof rawUid !== "string") {
        throw new HttpsError(
            "invalid-argument",
            "A valid student UID is required."
        );
    }

    const uid = rawUid.trim();

    if (!uid) {
        throw new HttpsError(
            "invalid-argument",
            "A valid student UID is required."
        );
    }

    return uid;
}


function timingSafeEquals(a, b) {

    if (
        typeof a !== "string" ||
        typeof b !== "string"
    ) {
        return false;
    }

    const bufA = Buffer.from(a, "utf8");

    const bufB = Buffer.from(b, "utf8");

    if (bufA.length !== bufB.length) {
        return false;
    }

    return crypto.timingSafeEqual(bufA, bufB);
}


async function getAuthUserOrNotFound(
    uid,
    notFoundMessage = "Account not found."
) {

    try {

        return await auth.getUser(uid);

    } catch (error) {

        if (
            error &&
            error.code === "auth/user-not-found"
        ) {

            throw new HttpsError(
                "not-found",
                notFoundMessage
            );

        }

        throw error;

    }

}


// ============================================================
// 4. VERIFY ADMINISTRATOR ACCESS
// ============================================================

async function requireAdmin(request) {

    if (!request.auth) {

        throw new HttpsError(
            "unauthenticated",
            "Please sign in."
        );

    }

    const user = await getAuthUserOrNotFound(
        request.auth.uid,
        "Administrator account not found."
    );


    if (
        !user.emailVerified ||
        user.customClaims?.admin !== true
    ) {

        throw new HttpsError(
            "permission-denied",
            "Administrator access required."
        );

    }


    const adminSnap = await db
        .doc(`admins/${user.uid}`)
        .get();

    const adminData = adminSnap.data();

    const tokenEmail = (
        user.email || ""
    ).trim().toLowerCase();

    const recordEmail = (
        adminData?.email || ""
    ).trim().toLowerCase();


    if (
        !adminSnap.exists ||
        adminData?.role !== "admin" ||
        adminData?.active !== true ||
        !tokenEmail ||
        recordEmail !== tokenEmail
    ) {

        throw new HttpsError(
            "permission-denied",
            "Active administrator record is required."
        );

    }

    return user;

}


// ============================================================
// 5. VERIFY STUDENT ACCOUNT
// ============================================================

async function getStudentDocOrThrow(uid) {

    const userRef = db.doc(`users/${uid}`);

    const snapshot = await userRef.get();

    if (!snapshot.exists) {

        throw new HttpsError(
            "not-found",
            "Student profile not found."
        );

    }

    const student = snapshot.data() || {};

    if (student.role !== "student") {

        throw new HttpsError(
            "failed-precondition",
            "This account is not a student account."
        );

    }

    return {
        userRef,
        student
    };

}


// ============================================================
// 6. FIRST ADMINISTRATOR BOOTSTRAP
// ============================================================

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


        const user = await getAuthUserOrNotFound(
            request.auth.uid,
            "User not found."
        );


        if (
            !user.emailVerified ||
            !user.email
        ) {

            throw new HttpsError(
                "permission-denied",
                "Verify your email first."
            );

        }


        if (
            user.email.trim().toLowerCase() !==
            FIRST_ADMIN_EMAIL.trim().toLowerCase()
        ) {

            throw new HttpsError(
                "permission-denied",
                "This email is not authorized to become the first administrator."
            );

        }


        const suppliedSecret = request.data?.secret;

        const expectedSecret = bootstrapSecret.value();


        if (
            typeof suppliedSecret !== "string" ||
            suppliedSecret.length < 20 ||
            !timingSafeEquals(
                suppliedSecret,
                expectedSecret
            )
        ) {

            throw new HttpsError(
                "permission-denied",
                "Invalid administrator setup code."
            );

        }


        const lockRef =
            db.doc("system/adminBootstrap");

        const adminRef =
            db.doc(`admins/${user.uid}`);

        const userRef =
            db.doc(`users/${user.uid}`);


        await db.runTransaction(
            async (transaction) => {

                const lock = await transaction.get(
                    lockRef
                );

                if (
                    lock.exists &&
                    lock.data()?.completed === true
                ) {

                    throw new HttpsError(
                        "failed-precondition",
                        "First administrator setup has already been completed."
                    );

                }


                const existingAdminsQuery = db
                    .collection("admins")
                    .where("role", "==", "admin")
                    .limit(1);


                const existingAdmins =
                    await transaction.get(
                        existingAdminsQuery
                    );


                if (!existingAdmins.empty) {

                    throw new HttpsError(
                        "failed-precondition",
                        "An administrator already exists."
                    );

                }


                transaction.set(
                    adminRef,
                    {
                        uid: user.uid,

                        email: user.email
                            .trim()
                            .toLowerCase(),

                        role: "admin",

                        active: true,

                        createdAt:
                            FieldValue.serverTimestamp()

                    },
                    { merge: true }
                );


                transaction.set(
                    userRef,
                    {
                        uid: user.uid,

                        email: user.email
                            .trim()
                            .toLowerCase(),

                        fullName:
                            user.displayName ||
                            "Administrator",

                        role: "admin",

                        approved: true,

                        emailVerified: true,

                        status: "approved",

                        createdAt:
                            FieldValue.serverTimestamp()

                    },
                    { merge: true }
                );


                transaction.set(
                    lockRef,
                    {
                        completed: true,

                        adminUid: user.uid,

                        completedAt:
                            FieldValue.serverTimestamp()

                    }
                );

            }
        );


        await auth.setCustomUserClaims(
            user.uid,
            {
                ...(user.customClaims || {}),
                admin: true
            }
        );


        return {
            success: true,

            message:
                "First administrator successfully created."
        };

    }
);


// ============================================================
// 7. APPROVE STUDENT
// ============================================================

exports.approveStudent = onCall(
    { region: REGION },

    async (request) => {

        await requireAdmin(request);

        const uid = normalizeUid(
            request.data?.uid
        );


        const {
            userRef,
            student
        } = await getStudentDocOrThrow(uid);


        const studentAuth =
            await getAuthUserOrNotFound(
                uid,
                "Student auth user not found."
            );


        if (!studentAuth.emailVerified) {

            throw new HttpsError(
                "failed-precondition",
                "Student must verify their email first."
            );

        }


        if (student.status === "suspended") {

            throw new HttpsError(
                "failed-precondition",
                "Suspended accounts cannot be approved directly; reactivate them instead."
            );

        }


        await userRef.update({

            approved: true,

            status: "approved",

            emailVerified: true,

            approvedAt:
                FieldValue.serverTimestamp(),

            approvedBy:
                request.auth.uid

        });


        return {
            success: true,
            message: "Student approved successfully."
        };

    }
);


// ============================================================
// 8. REJECT STUDENT
// ============================================================

exports.rejectStudent = onCall(
    { region: REGION },

    async (request) => {

        await requireAdmin(request);

        const uid = normalizeUid(
            request.data?.uid
        );


        const { userRef } =
            await getStudentDocOrThrow(uid);


        await userRef.update({

            approved: false,

            status: "rejected",

            rejectedAt:
                FieldValue.serverTimestamp(),

            rejectedBy:
                request.auth.uid

        });


        return {
            success: true,
            message: "Student application rejected."
        };

    }
);


// ============================================================
// 9. SUSPEND STUDENT
// ============================================================

exports.suspendStudent = onCall(
    { region: REGION },

    async (request) => {

        await requireAdmin(request);

        const uid = normalizeUid(
            request.data?.uid
        );


        const { userRef } =
            await getStudentDocOrThrow(uid);


        await userRef.update({

            approved: false,

            status: "suspended",

            suspendedAt:
                FieldValue.serverTimestamp(),

            suspendedBy:
                request.auth.uid

        });


        return {
            success: true,
            message: "Student suspended successfully."
        };

    }
);


// ============================================================
// 10. REACTIVATE STUDENT
// ============================================================

exports.reactivateStudent = onCall(
    { region: REGION },

    async (request) => {

        await requireAdmin(request);

        const uid = normalizeUid(
            request.data?.uid
        );


        const {
            userRef,
            student
        } = await getStudentDocOrThrow(uid);


        const studentAuth =
            await getAuthUserOrNotFound(
                uid,
                "Student auth user not found."
            );


        if (!studentAuth.emailVerified) {

            throw new HttpsError(
                "failed-precondition",
                "Student must verify their email first."
            );

        }


        if (
            student.status !== "suspended" &&
            student.status !== "rejected"
        ) {

            throw new HttpsError(
                "failed-precondition",
                "Only suspended or rejected accounts can be reactivated."
            );

        }


        await userRef.update({

            approved: true,

            status: "approved",

            emailVerified: true,

            reactivatedAt:
                FieldValue.serverTimestamp(),

            reactivatedBy:
                request.auth.uid

        });


        return {
            success: true,
            message: "Student reactivated successfully."
        };

    }
);


// ============================================================
// 11. LIST ALL STUDENTS
// ============================================================

exports.listParticipants = onCall(
    { region: REGION },

    async (request) => {

        await requireAdmin(request);


        const snapshot = await db
            .collection("users")
            .where("role", "==", "student")
            .get();


        const participants = snapshot.docs.map(
            (document) => {

                const data = document.data();

                return {

                    uid: document.id,

                    fullName:
                        data.fullName ||
                        "Unnamed student",

                    email:
                        data.email || "",

                    phone:
                        data.phone || "",

                    status:
                        data.status || "pending",

                    approved:
                        data.approved === true,

                    emailVerified:
                        data.emailVerified === true,

                    createdAt:
                        data.createdAt?.toDate?.()
                            .toISOString() || null

                };

            }
        );


        participants.sort((a, b) => {

            return a.fullName.localeCompare(
                b.fullName
            );

        });


        return {

            success: true,

            total: participants.length,

            participants

        };

    }
);


// ============================================================
// 12. DASHBOARD STATISTICS
// ============================================================

exports.getDashboardStats = onCall(
    { region: REGION },

    async (request) => {

        await requireAdmin(request);


        const [
            studentSnapshot,
            subjectCount,
            questionCount,
            examCount,
            attemptCount

        ] = await Promise.all([


            db.collection("users")
                .where("role", "==", "student")
                .get(),


            db.collection("subjects")
                .count()
                .get(),


            db.collection("questions")
                .count()
                .get(),


            db.collection("exams")
                .count()
                .get(),


            db.collection("attempts")
                .count()
                .get()

        ]);


        const studentRecords =
            studentSnapshot.docs.map(
                document => document.data()
            );


        const pendingParticipants =
            studentRecords.filter(
                student =>
                    student.status === "pending"
            ).length;


        const approvedParticipants =
            studentRecords.filter(
                student =>
                    student.status === "approved"
            ).length;


        const suspendedParticipants =
            studentRecords.filter(
                student =>
                    student.status === "suspended"
            ).length;


        const rejectedParticipants =
            studentRecords.filter(
                student =>
                    student.status === "rejected"
            ).length;


        return {

            success: true,

            totalParticipants:
                studentRecords.length,

            pendingParticipants,

            approvedParticipants,

            suspendedParticipants,

            rejectedParticipants,

            totalSubjects:
                subjectCount.data().count,

            totalQuestions:
                questionCount.data().count,

            totalExams:
                examCount.data().count,

            totalAttempts:
                attemptCount.data().count

        };

    }
);


// ============================================================
// 13. BACKEND STATUS
// ============================================================

exports.healthCheck = onCall(
    { region: REGION },

    async () => {

        return {

            success: true,

            service: "Always Tutor",

            status: "operational",

            timestamp: new Date().toISOString()

        };

    }
);


// ============================================================
// END OF ALWAYS TUTOR CLOUD FUNCTIONS
// ============================================================

console.log(
    "Always Tutor Cloud Functions loaded successfully."
);
