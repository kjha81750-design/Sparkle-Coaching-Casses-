SPARKLE COACHING CLASSES - ATTENDANCE PORTAL
Files:
- index.html: website interface
- app.js: Firebase Authentication + Firestore app logic
- firestore.rules: Firestore security rules

UPLOAD
1. Upload index.html and app.js to the ROOT of your GitHub repository (same folder).
2. Commit changes. Keep the filename exactly app.js.
3. In Firebase Console > Firestore Database > Rules, replace the rules with firestore.rules and Publish.
4. Confirm Firebase Authentication > Sign-in method > Google is enabled.
5. In Firebase Authentication > Settings > Authorized domains, add your deployed website hostname.
6. Deploy/enable GitHub Pages or your existing static hosting and open the HTTPS site.
7. Sign in as kjha81750@gmail.com. This email is the admin account in app.js and firestore.rules.
8. Each employee must sign in once. Their profile will be created as pending. Admin then activates them by email.

IMPORTANT
- The class GPS centre is set to 21.198760, 72.870545 and radius is 100 metres.
- The 100m check is currently performed in the browser. Browser GPS can be spoofed; this is NOT tamper-proof server-side geofencing.
- Before payroll or official use, add server-side validation (for example a trusted Cloud Function) and test with real devices.
- The app uses Firestore queries that may prompt Firebase to create a composite index. If Firebase shows an index link, open it and create the suggested index.
- Do not publish private employee data until access controls and deployment have been tested.
