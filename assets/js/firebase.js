// Shared Firebase instances for every page in Always Tutor.
// Do not initialize Firebase again in this module: multiple default-app
// initializations caused app/duplicate-app errors across student pages.
export {
  app,
  auth,
  db,
  authReady,
  functions,
  firebaseProjectId
} from "../firebase-config.js";
