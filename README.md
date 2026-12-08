# SPARKLE COACHING CLASSES Attendance Portal

## Included
- Google sign-in using Firebase Authentication
- Admin account: kjha81750@gmail.com
- Employee activation by admin after employee signs in once
- Firestore attendance and leave records
- Two shifts: morning 7–9 and afternoon 3–5
- Browser GPS proximity check: 100m from 21.198760, 72.870545
- Basic employee and admin screens

## Important production limitations
1. Browser geolocation requires HTTPS and user permission.
2. Client-side GPS checks are not tamper-proof. This build is a practical proximity gate, not certified proof of presence. Do not use it as the sole basis for payroll or disciplinary decisions.
3. Salary input is stored on employee profiles, but payroll calculation/export and robust payroll policy are not implemented in this starter.
4. Admin identity is hard-coded by email in Firestore rules and app code. Keep the admin Google account secure.
5. Firestore rules do not validate GPS coordinates server-side; a determined user can alter client requests. For stronger assurance, add an authenticated Cloud Function/backend, abuse controls and device testing.
6. Test the full flow with separate admin and employee Google accounts before real use.

## Firebase setup
1. In Firebase Console > Authentication > Sign-in method, enable Google.
2. Add your Render domain and localhost to Authentication > Settings > Authorized domains.
3. Create Firestore in the same project as the supplied web config.
4. Publish `firestore.rules` in Firestore > Rules.
5. Ensure `sparkle-attendance-web` is the Firebase project.
6. Upload `index.html`, `app.js`, `firestore.rules`, `firebase.json`, and your existing `logo.png` to the GitHub repository.
7. Redeploy the Render static site. Serve from the repository root; `index.html` must be at the root.

## Employee activation flow
- Employee signs in with Google once. A pending employee profile is created.
- Admin signs in with `kjha81750@gmail.com`.
- Admin enters employee email, name, salary and shift, then selects Save employee.
- Employee signs in again and can use attendance.

## Attendance
- Morning: 7:00 AM–9:00 AM (shift selection only; time-window enforcement is not implemented in this starter).
- Afternoon: 3:00 PM–5:00 PM (shift selection only; time-window enforcement is not implemented in this starter).
- The 100m radius is checked in the browser using the supplied coordinates. GPS accuracy above 80m is rejected.

## Security
The public Firebase web config is expected in browser apps. Never publish service-account JSON, private keys, passwords, or OTPs. Review rules and test with Firebase Emulator before production use.
