import { auth, db, authReady } from "./firebase.js";
import {
  onAuthStateChanged,
  reload,
  signOut
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import {
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

function waitForCurrentUser() {
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  return new Promise((resolve, reject) => {
    let unsubscribe = () => {};
    const timeout = setTimeout(() => {
      unsubscribe();
      reject(new Error("Authentication timed out. Please refresh and sign in again."));
    }, 15000);
    unsubscribe = onAuthStateChanged(auth, user => {
      clearTimeout(timeout);
      unsubscribe();
      resolve(user);
    }, error => {
      clearTimeout(timeout);
      unsubscribe();
      reject(error);
    });
  });
}

export async function getUserProfile() {
  await authReady;
  const user = await waitForCurrentUser();
  if (!user) {
    window.location.replace("../login.html");
    throw new Error("Please sign in to continue.");
  }

  await reload(user);
  await user.getIdToken(true);

  if (!user.emailVerified) {
    await signOut(auth);
    window.location.replace("../pending.html");
    throw new Error("Please verify your email address before continuing.");
  }

  const snapshot = await getDoc(doc(db, "users", user.uid));
  if (!snapshot.exists()) {
    await signOut(auth);
    window.location.replace("../login.html");
    throw new Error("Your student profile could not be found.");
  }

  const profile = snapshot.data() || {};
  if (profile.role !== "student") {
    await signOut(auth);
    window.location.replace("../login.html");
    throw new Error("This area is for student accounts only.");
  }

  if (profile.status === "suspended" || profile.status === "rejected") {
    await signOut(auth);
    window.location.replace("../pending.html");
    throw new Error("Your account is currently " + profile.status + ". Contact the administrator.");
  }

  if (profile.approved !== true || profile.status !== "approved") {
    await signOut(auth);
    window.location.replace("../pending.html");
    throw new Error("Your account is awaiting administrator approval.");
  }

  return { user, profile };
}

export async function logout() {
  await authReady;
  await signOut(auth);
  window.location.replace("../login.html");
}

export function formatDate(value) {
  if (!value) return "Not available";
  const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? "Not available" : date.toLocaleString();
}

export function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[character]);
}

// Keep protected student pages hidden until their Firebase session is checked.
let accessCheckRunning = false;
if (document.body) document.body.style.visibility = "hidden";

await authReady;
onAuthStateChanged(auth, async user => {
  if (accessCheckRunning) return;
  accessCheckRunning = true;
  try {
    if (!user) {
      window.location.replace("../login.html");
      return;
    }
    await getUserProfile();
    if (document.body) document.body.style.visibility = "visible";
  } catch (error) {
    console.error("Always Tutor student access check:", error);
  } finally {
    accessCheckRunning = false;
  }
});
