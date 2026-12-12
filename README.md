# Masscom Certificate Management System

Certificate and student management application for Masscom Infotech Education, deployed on Cloudflare Pages with Cloudflare D1 and R2.

## Local development

Requirements: Node.js 24 and npm.

```sh
npm install
npm run dev
```

Create a production build with:

```sh
npm run build
```

## Technology

- Vite
- TypeScript
- React
- Tailwind CSS
- Cloudflare Pages Functions, D1, and R2

# Certificate staff access

Administrators can use the **Add user** control beside Sign Out to create staff (`verifier`) accounts, reset their passwords, and remove their access. Staff sign in using their own email and password and can add or edit certificates, marksheets, student records, ID cards, and student photos. Delete actions require an administrator session and the administrator's password; removing a staff user disables sign-in while preserving record attribution.

Run `node --test tests/certificate-roles.test.mjs` with Node.js 24 to exercise these permissions against a local SQLite fixture.

## Cloudflare rollout

1. In Cloudflare Pages, identify the production D1 database bound as `DB`. Confirm `PRAGMA table_info(admin_users);` shows the existing user table and no `role` column. The repository does not contain the original production D1 schema. Apply [the additive migration](migrations/0001_certificate_roles.sql) to that database before publishing the new Pages code. Apply it to any separate preview database used to test the feature as well.
2. Check that the existing users have role `admin` using `SELECT role, COUNT(*) FROM admin_users GROUP BY role;`. The migration keeps the existing password hashes, session records, TOTP records, and certificates in place.
3. Publish the Pages code and confirm an existing administrator can open the certificate list from an established session. Check the public verification page.

## Student register rollout

Before publishing the student register, apply [migration 0008](migrations/0008_students.sql) to the production D1 database bound as `DB` (and to any preview database). It creates a separate student register; existing certificates and mark sheets remain unchanged. The `/students` page and student read/create/edit endpoints allow authenticated staff and administrators. Permanent deletion requires an administrator session and the administrator's password. Archiving keeps the student record and can be reversed from the archived records view.

For the expanded enrollment form, apply [migration 0009](migrations/0009_student_enrollment_fields.sql) to the same D1 database before publishing the updated Pages code. It adds family, gender/category, session, fee, referral, and Aadhaar-last-four fields and backfills the first name from existing student names.

For private student photos, create an R2 bucket named `masscom-student-files` and leave public access/custom domains disabled. In the Pages project settings, add an R2 bucket binding named `STUDENT_FILES` pointing to that bucket for production (and preview if used). Apply [migration 0010](migrations/0010_student_documents.sql) to the same D1 database before publishing the photo-upload code. The `/api/students/files` endpoint allows staff to view or upload JPG, PNG, or WebP student photos up to 5 MB, validates file signatures, and returns downloads as private attachments. Deleting a photo requires an administrator session.

The enrollment form requires a student photo, shares its course dropdown with certificate generation, and does not collect a referral enrollment number or other document uploads.

## Staff account management

An administrator can create staff accounts, reset their passwords, or remove their access from the **Add user** dialog in the application header. Staff passwords are 8–20 characters. Removed accounts are disabled and their active sessions are revoked, while historical record attribution remains intact. A disabled email can be created again from the dialog.
