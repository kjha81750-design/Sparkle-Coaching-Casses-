import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithRedirect, getRedirectResult, browserLocalPersistence, setPersistence, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, addDoc, collection, query, where, getDocs, orderBy, serverTimestamp, updateDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBMEv7UjbQ6DjyrZsRsy-IDGXl4ZQHY56c",
  authDomain: "sparkle-attendance-web.firebaseapp.com",
  projectId: "sparkle-attendance-web",
  storageBucket: "sparkle-attendance-web.firebasestorage.app",
  messagingSenderId: "596573774150",
  appId: "1:596573774150:web:02eec2d177b7c5c7154547",
  measurementId: "G-3628N8KJHQ"
};
const ADMIN_EMAIL = "kjha81750@gmail.com";
const CENTER = { lat: 21.198760, lon: 72.870545 };
const RADIUS_METERS = 100;
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
auth.useDeviceLanguage();
const $ = id => document.getElementById(id);
let currentUser = null, profile = null;

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const timeNow = () => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }).format(new Date());
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
const assigned = e => e.shift === "both" ? ["morning", "afternoon"] : [e.shift || "morning"];

function distanceMeters(a, b) {
  const rad = x => x * Math.PI / 180, R = 6371000;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
function getPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("This browser does not support GPS."));
    navigator.geolocation.getCurrentPosition(
      p => resolve({ lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy }),
      e => reject(new Error(e.message)),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }
    );
  });
}
async function verifyLocation() {
  const p = await getPosition();
  const d = distanceMeters(p, CENTER);
  if (p.accuracy > 80) throw new Error(`GPS accuracy is too low (${Math.round(p.accuracy)} m). Try an open area and retry.`);
  if (d > RADIUS_METERS) throw new Error(`You are approximately ${Math.round(d)} m from the class. Attendance is allowed within 100 m.`);
  return { distanceMeters: Math.round(d), accuracyMeters: Math.round(p.accuracy), lat: p.lat, lon: p.lon };
}
function showSignedIn(ok) {
  $("signedOut").classList.toggle("hidden", ok);
  $("app").classList.toggle("hidden", !ok);
  $("googleBtn").classList.toggle("hidden", ok);
  $("logoutBtn").classList.toggle("hidden", !ok);
}
async function ensureProfile(user) {
  const ref = doc(db, "employees", user.uid);
  const snap = await getDoc(ref);
  if (user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
    if (!snap.exists()) {
      await setDoc(ref, { uid:user.uid, email:user.email.toLowerCase(), name:user.displayName || "Admin", role:"admin", active:true, shift:"both", createdAt:serverTimestamp() });
    }
    return (await getDoc(ref)).data();
  }
  if (!snap.exists()) {
    await setDoc(ref, { uid:user.uid, email:(user.email || "").toLowerCase(), name:user.displayName || "", role:"employee", active:false, shift:"morning", createdAt:serverTimestamp() });
    return null;
  }
  const data = snap.data();
  return data.active === true && data.role === "employee" ? data : null;
}
async function loadMine() {
  if (!currentUser) return;
  const q = query(collection(db, "attendance"), where("uid", "==", currentUser.uid));
  const s = await getDocs(q);
  const orderedDocs = [...s.docs].sort((a,b) => String(b.data().date || "").localeCompare(String(a.data().date || "")));
  $("myRows").innerHTML = orderedDocs.map(d => {
    const x = d.data();
    return `<tr><td>${esc(x.date)}</td><td>${esc(x.shift)}</td><td>${esc(x.checkIn || "—")}</td><td>${esc(x.checkOut || "—")}</td><td>${esc(x.status || "present")}</td></tr>`;
  }).join("") || '<tr><td colspan="5" class="empty">No records yet</td></tr>';
  const ref = doc(db, "attendance", `${currentUser.uid}_${today()}_${$("shift").value}`);
  const r = await getDoc(ref);
  $("status").textContent = r.exists()
    ? `Today: ${r.data().checkIn || "Not checked in"} · ${r.data().checkOut || "Not checked out"}`
    : "No attendance recorded for this shift today.";
  $("inBtn").disabled = r.exists() && !!r.data().checkIn;
  $("outBtn").disabled = !r.exists() || !r.data().checkIn || !!r.data().checkOut;
}
async function punch(kind) {
  try {
    if (!profile || profile.active !== true) throw new Error("Your employee account is not activated by the admin.");
    const shift = $("shift").value;
    if (profile.role !== "admin" && profile.shift !== "both" && profile.shift !== shift) throw new Error("This shift is not assigned to your account.");
    const loc = await verifyLocation();
    const key = `${currentUser.uid}_${today()}_${shift}`;
    const ref = doc(db, "attendance", key);
    const snap = await getDoc(ref);
    if (kind === "in") {
      if (snap.exists() && snap.data().checkIn) throw new Error("Already checked in for this shift.");
      await setDoc(ref, {
        uid:currentUser.uid, email:currentUser.email.toLowerCase(),
        name:profile.name || currentUser.displayName || currentUser.email,
        date:today(), shift, checkIn:timeNow(), checkOut:null,
        checkInLocation:loc, status:"present", createdAt:serverTimestamp()
      });
    } else {
      if (!snap.exists() || !snap.data().checkIn) throw new Error("Check in first.");
      if (snap.data().checkOut) throw new Error("Already checked out.");
      await updateDoc(ref, { checkOut:timeNow(), checkOutLocation:loc, updatedAt:serverTimestamp() });
    }
    await loadMine();
    alert(kind === "in" ? "Check-in saved." : "Check-out saved.");
  } catch (e) { alert(e.message || "Attendance could not be saved."); }
}
async function submitLeave() {
  try {
    const date = $("leaveDate").value;
    if (!date) throw new Error("Select a leave date.");
    await addDoc(collection(db, "leaves"), {
      uid:currentUser.uid, email:currentUser.email.toLowerCase(),
      name:profile.name || currentUser.displayName || currentUser.email,
      date, type:$("leaveType").value, reason:$("leaveReason").value.trim(),
      status:"pending", createdAt:serverTimestamp()
    });
    $("leaveReason").value = "";
    alert("Leave request submitted.");
  } catch (e) { alert(e.message || "Leave request failed."); }
}
async function activateEmployee() {
  try {
    const email = $("newEmail").value.trim().toLowerCase();
    const name = $("newName").value.trim();
    const salary = Number($("newSalary").value);
    const shift = $("newShift").value;
    if (!email || !name || !Number.isFinite(salary) || salary < 0) throw new Error("Enter a valid email, name and salary.");
    const q = query(collection(db, "employees"), where("email", "==", email));
    const s = await getDocs(q);
    if (s.empty) throw new Error("Ask the employee to sign in with Google once, then refresh this page and activate them.");
    await updateDoc(s.docs[0].ref, { name, salary, shift, active:true, role:"employee", updatedAt:serverTimestamp() });
    $("newEmail").value = $("newName").value = $("newSalary").value = "";
    alert("Employee activated.");
    await loadAdmin();
  } catch (e) { alert(e.message || "Could not activate employee."); }
}
async function loadAdmin() {
  if (profile?.role !== "admin") return;
  const [a, l, e] = await Promise.all([
    getDocs(query(collection(db, "attendance"), where("date", "==", today()))),
    getDocs(query(collection(db, "leaves"), where("status", "==", "pending"))),
    getDocs(collection(db, "employees"))
  ]);
  $("employeeCount").textContent = e.size;
  $("recordCount").textContent = a.size;
  $("pendingCount").textContent = l.size;
  $("allRows").innerHTML = a.docs.map(d => {
    const x = d.data();
    return `<tr><td>${esc(x.date)}</td><td>${esc(x.name || x.email)}</td><td>${esc(x.shift)}</td><td>${esc(x.checkIn || "—")}</td><td>${esc(x.checkOut || "—")}</td><td>${x.checkInLocation?.distanceMeters ?? "—"} m</td></tr>`;
  }).join("") || '<tr><td colspan="6" class="empty">No attendance today</td></tr>';
  $("leaveRows").innerHTML = l.docs.map(d => {
    const x = d.data();
    return `<tr><td>${esc(x.name || x.email)}</td><td>${esc(x.date)}</td><td>${esc(x.type)}</td><td>${esc(x.reason)}</td><td><button data-id="${d.id}">Approve</button></td></tr>`;
  }).join("") || '<tr><td colspan="5" class="empty">No pending leave requests</td></tr>';
  $("leaveRows").querySelectorAll("button[data-id]").forEach(b => b.onclick = async () => {
    await updateDoc(doc(db, "leaves", b.dataset.id), { status:"approved", reviewedAt:serverTimestamp() });
    await loadAdmin();
  });
  $("employeesRows").innerHTML = e.docs.map(d => {
    const x = d.data();
    return `<tr><td>${esc(x.name || "—")}</td><td>${esc(x.email || "—")}</td><td>${esc(x.shift || "morning")}</td><td>₹${Number(x.salary || 0).toLocaleString("en-IN")}</td><td><span class="pill ${x.active ? "" : "pending"}">${x.active ? "Active" : "Pending"}</span></td></tr>`;
  }).join("") || '<tr><td colspan="5">No employees</td></tr>';
}
function setTab(which) {
  const admin = which === "admin";
  $("employee").classList.toggle("hidden", admin);
  $("admin").classList.toggle("hidden", !admin);
  $("empTab").classList.toggle("active", !admin);
  $("adminTab").classList.toggle("active", admin);
  if (admin) loadAdmin().catch(e => alert(e.message));
}
$("googleBtn").onclick = async () => {
  const btn = $("googleBtn");
  btn.disabled = true;
  btn.textContent = "Redirecting to Google…";
  $("loginMessage").textContent = "";
  try {
    await setPersistence(auth, browserLocalPersistence);
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    await signInWithRedirect(auth, provider);
  } catch (e) {
    btn.disabled = false;
    btn.textContent = "Continue with Google";
    const messages = {
      "auth/unauthorized-domain": "This website domain is not authorised in Firebase Authentication. Add kjha81750-design.github.io in Firebase Console → Authentication → Settings → Authorised domains.",
      "auth/operation-not-allowed": "Google sign-in is disabled. Enable Google under Firebase Console → Authentication → Sign-in method.",
      "auth/network-request-failed": "Network error. Check internet and try again."
    };
    $("loginMessage").textContent = messages[e.code] || (e.code ? e.code + ": " : "") + (e.message || "Google sign-in failed.");
  }
};
getRedirectResult(auth).catch(e => {
  const messages = {
    "auth/unauthorized-domain": "Firebase does not authorise this website domain. Add kjha81750-design.github.io under Authentication → Settings → Authorised domains.",
    "auth/operation-not-allowed": "Google sign-in provider is not enabled in Firebase.",
    "auth/network-request-failed": "Network error while completing Google sign-in."
  };
  $("loginMessage").textContent = messages[e.code] || (e.code ? e.code + ": " : "") + (e.message || "Google sign-in could not be completed.");
}); });
$("logoutBtn").onclick = () => signOut(auth);
$("empTab").onclick = () => setTab("employee");
$("adminTab").onclick = () => setTab("admin");
$("shift").onchange = () => loadMine().catch(e => alert(e.message));
$("inBtn").onclick = () => punch("in");
$("outBtn").onclick = () => punch("out");
$("leaveBtn").onclick = submitLeave;
$("addEmployee").onclick = activateEmployee;
$("refreshAdmin").onclick = () => loadAdmin().catch(e => alert(e.message));

onAuthStateChanged(auth, async user => {
  currentUser = user;
  if (!user) { profile = null; showSignedIn(false); return; }
  try {
    profile = await ensureProfile(user);
    if (!profile) {
      await signOut(auth);
      alert("Your account is registered but pending admin approval. Ask the Sparkle admin to activate it.");
      return;
    }
    showSignedIn(true);
    const portal = document.body.dataset.portal || "all";
    if (portal === "admin" && profile.role !== "admin") {
      showSignedIn(false);
      $("loginMessage").textContent = "Admin access only. Sign in using the authorised administrator Google account.";
      await signOut(auth);
      return;
    }
    $("tabs").classList.toggle("hidden", portal !== "all");
    $("empTab").classList.toggle("hidden", portal === "admin");
    $("adminTab").classList.toggle("hidden", portal === "staff" || profile.role !== "admin");
    $("who").textContent = `${profile.name || user.displayName || user.email} · ${user.email}`;
    $("adminTab").classList.toggle("hidden", profile.role !== "admin");
    $("heading").textContent = profile.role === "admin" ? "Admin Dashboard" : "Employee Attendance";
    if (profile.role !== "admin") {
      $("shift").value = profile.shift === "afternoon" ? "afternoon" : "morning";
      $("shift").disabled = profile.shift !== "both";
    } else $("shift").disabled = false;
    if (portal === "admin") setTab("admin");
    else if (portal === "staff") setTab("employee");
    await loadMine();
    if (profile.role === "admin" && portal !== "staff") await loadAdmin();
  } catch (e) {
    console.error(e);
    alert("Account load failed: " + (e.message || "Check Firebase setup and Firestore rules."));
  }
});
function tick() { $("clock").textContent = timeNow(); }
$("dateLabel").textContent = new Intl.DateTimeFormat("en-IN", { timeZone:"Asia/Kolkata", dateStyle:"full" }).format(new Date());
$("leaveDate").min = today();
tick();
setInterval(tick, 1000);
