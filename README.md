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

The `verifier` role can create certificates, list and view them, open the print view, edit the existing editable fields, and use public certificate verification. Certificate deletion requires an administrator session and that administrator's password. Authenticator enrollment, activation, and recovery require an administrator session.

Run `node --test tests/certificate-roles.test.mjs` with Node.js 24 to exercise these permissions against a local SQLite fixture.

## Cloudflare rollout

1. In Cloudflare Pages, identify the production D1 database bound as `DB`. Confirm `PRAGMA table_info(admin_users);` shows the existing user table and no `role` column. The repository does not contain the original production D1 schema. Apply [the additive migration](migrations/0001_certificate_roles.sql) to that database before publishing the new Pages code. Apply it to any separate preview database used to test the feature as well.
2. Check that the existing users have role `admin` using `SELECT role, COUNT(*) FROM admin_users GROUP BY role;`. The migration keeps the existing password hashes, session records, TOTP records, and certificates in place.
3. Publish the Pages code and confirm an existing administrator can open the certificate list from an established session. Check the public verification page.

## Student register rollout

Before publishing the student register, apply [migration 0008](migrations/0008_students.sql) to the production D1 database bound as `DB` (and to any preview database). It creates a separate student register; existing certificates and mark sheets remain unchanged. The `/students` page and `/api/students` endpoints require an administrator session. Archiving keeps the student record and can be reversed from the archived records view.

For the expanded enrollment form, apply [migration 0009](migrations/0009_student_enrollment_fields.sql) to the same D1 database before publishing the updated Pages code. It adds family, gender/category, session, fee, referral, and Aadhaar-last-four fields and backfills the first name from existing student names.

For private student photos, create an R2 bucket named `masscom-student-files` and leave public access/custom domains disabled. In the Pages project settings, add an R2 bucket binding named `STUDENT_FILES` pointing to that bucket for production (and preview if used). Apply [migration 0010](migrations/0010_student_documents.sql) to the same D1 database before publishing the photo-upload code. The `/api/students/files` endpoint requires an administrator session, accepts JPG, PNG, or WebP student photos up to 5 MB, validates file signatures, and returns downloads as private attachments.

The enrollment form requires a student photo, shares its course dropdown with certificate generation, and does not collect a referral enrollment number or other document uploads.

## Provision a confirmed verifier

After confirming the recipient email and permissions, a Cloudflare administrator with D1 write access can run `node scripts/prepare-verifier.mjs <confirmed-email>` in a private terminal. The command generates a random password and an insert statement. It does not connect to D1. Use the insert in the production D1 console after deployment, verify that it inserted one row, and share the generated password privately with the intended recipient. Keep the generated password and statement out of source control and shared logs. An existing email is never updated by the statement.

To revoke access, update the intended account to `role = 'disabled'` with a `WHERE` clause that matches its ID and current `verifier` role. This blocks new logins and existing sessions while retaining certificate attribution. To restore access, issue a new password hash and remove that account's old sessions before reenabling it.
