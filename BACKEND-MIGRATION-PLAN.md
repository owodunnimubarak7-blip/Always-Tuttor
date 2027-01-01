# Always Tutor backend migration plan

## Chosen architecture

Keep Firebase Authentication for existing student and administrator accounts. Keep the Firebase project on the Spark plan. Move application data and privileged server operations to a Supabase Free project using PostgreSQL, Row Level Security (RLS), and Supabase Edge Functions.

Supabase must be configured to accept Firebase Authentication tokens from the Firebase project `always-tutor`. Never accept tokens from arbitrary Firebase projects.

## Important safety rules

- Do not upgrade Firebase to Blaze.
- Do not deploy Firebase Cloud Functions.
- Do not put Supabase secret/service-role keys, Firebase service-account private keys, or bootstrap secrets in browser code or Git.
- Keep RLS enabled on every exposed table.
- Verify Firebase ID tokens and check the Firebase project issuer/audience before any privileged operation.
- Check the user's role and approval status on the server for every protected operation.
- Never trust a score, answer key, role, approval flag, or user ID supplied by the browser without server-side validation.
- Do not delete Firestore data until migration and verification are complete.

## Planned data model

- profiles: Firebase UID, email, display name, role, approval status and timestamps.
- subjects: subject title, description, active flag and timestamps.
- exams: subject, title, instructions, duration, question count, publication state and timestamps.
- questions: exam/subject association, prompt, options, answer key and explanation. Answer keys must not be sent to students before submission.
- attempts: student, exam, start/submission timestamps, answers, score, status and release state.
- attempt_answers: per-question selected answer and correctness, accessible only according to the attempt owner/admin policy.
- audit_events: administrator actions and sensitive state changes.

The exact schema and field mapping must be reconciled against the current pages and existing Firestore records before data migration.

## Required server operations

- one-time first-admin bootstrap with a secure secret and fixed owner identity;
- approve, reject, suspend and reactivate students;
- create, update, list and publish subjects and exams;
- add, edit, delete and bulk-import questions;
- start an exam and issue a server-controlled attempt;
- submit an attempt and calculate its score on the server;
- release results and retrieve student/admin reports;
- return dashboard and analytics summaries.

## Migration sequence

1. Create a Supabase Free project and register Firebase project ID `always-tutor` as a third-party authentication provider.
2. Add database schema, indexes, RLS policies and automated policy tests.
3. Add Edge Functions and server-side Firebase-token verification.
4. Set backend secrets through Supabase Secrets; never commit them.
5. Create the first administrator securely and verify admin access.
6. Migrate existing profiles, subjects, exams, questions and results from Firestore with counts and spot checks.
7. Update all student and admin pages to call the new backend.
8. Test registration, verification, approval, login, exam lifecycle, scoring, release and reporting on mobile and desktop.
9. Only after successful verification, disable old Cloud Functions calls and tighten Firestore rules. Preserve a backup/export until sign-off.

## Current known blockers

- The existing `functions/index.js` exports only five callable functions, while several student/admin pages call additional names that are not implemented there.
- The current student examination and results pages still call Firebase Cloud Functions.
- The student subject page reads Firestore directly and depends on Firestore rules/profile state.
- The current admin login checks a Firebase custom claim. The old first-admin bootstrap is itself a Firebase Cloud Function, so it cannot be used on Spark.
- The website must not be considered fully repaired until every route and operation is tested against the new backend.

## Rollback

Keep the current Firestore data and existing site code until the Supabase-backed workflows pass. Do not delete collections or authentication users during the migration.
