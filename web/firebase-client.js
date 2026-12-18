// Firebase Auth (Google Sign-In ONLY) & Cloud Firestore Personal Groups Client
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

const ADMIN_EMAIL = "ny40ny40ny@gmail.com";

const firebaseConfig = {
  apiKey: "AIzaSyAalu6dSo2GfZDcqZYo9cDSMJHbOXGx2jU",
  authDomain: "japanmap-atlas-ny40.firebaseapp.com",
  projectId: "japanmap-atlas-ny40",
  storageBucket: "japanmap-atlas-ny40.firebasestorage.app",
  messagingSenderId: "857850187425",
  appId: "1:857850187425:web:a034e43a1693d728a4eae0",
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

const GROUP_COLORS = [
  "#c0392b",
  "#d35400",
  "#27ae60",
  "#2980b9",
  "#8e44ad",
  "#16a085",
  "#c2185b",
  "#5d6d7e",
];

let currentUser = null;
let authInitialized = false;
let groupsUnsub = null;
let userDocUnsub = null;
let currentGroups = [];

const authListeners = new Set();
const groupsListeners = new Set();
const favListeners = new Set();
const syncListeners = new Set();

function emitSync(status) {
  syncListeners.forEach((fn) => {
    try {
      fn(status);
    } catch (_) {}
  });
}

function normalizeUser(user) {
  if (!user) return null;
  return {
    uid: user.uid,
    displayName: user.displayName || "",
    email: user.email || "",
    photoURL: user.photoURL || "",
  };
}

function detachUserListeners() {
  if (groupsUnsub) {
    groupsUnsub();
    groupsUnsub = null;
  }
  if (userDocUnsub) {
    userDocUnsub();
    userDocUnsub = null;
  }
  currentGroups = [];
  groupsListeners.forEach((fn) => {
    try {
      fn([]);
    } catch (_) {}
  });
}

function attachUserListeners(uid) {
  detachUserListeners();
  emitSync("syncing");

  const groupsRef = collection(db, "users", uid, "groups");
  const groupsQuery = query(groupsRef, orderBy("createdAt", "desc"));
  groupsUnsub = onSnapshot(
    groupsQuery,
    (snap) => {
      const list = [];
      snap.forEach((d) => {
        const data = d.data() || {};
        list.push({
          id: d.id,
          name: typeof data.name === "string" ? data.name : "",
          note: typeof data.note === "string" ? data.note : "",
          color: typeof data.color === "string" ? data.color : GROUP_COLORS[0],
          attractionIds: Array.isArray(data.attractionIds) ? data.attractionIds : [],
          stationIds: Array.isArray(data.stationIds) ? data.stationIds : [],
          createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
          updatedAtMs: data.updatedAt?.toMillis ? data.updatedAt.toMillis() : Date.now(),
        });
      });
      currentGroups = list;
      emitSync("synced");
      groupsListeners.forEach((fn) => {
        try {
          fn(list);
        } catch (_) {}
      });
    },
    (err) => {
      console.error("[Firebase] groups snapshot error:", err);
      emitSync("error");
    }
  );

  const userRef = doc(db, "users", uid);
  userDocUnsub = onSnapshot(
    userRef,
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() || {};
        if (Array.isArray(data.favorites)) {
          favListeners.forEach((fn) => {
            try {
              fn(data.favorites);
            } catch (_) {}
          });
        }
      }
    },
    (err) => {
      console.error("[Firebase] user doc snapshot error:", err);
    }
  );
}

onAuthStateChanged(auth, (user) => {
  authInitialized = true;
  currentUser = normalizeUser(user);
  if (currentUser) {
    attachUserListeners(currentUser.uid);
  } else {
    detachUserListeners();
    emitSync("idle");
  }
  authListeners.forEach((fn) => {
    try {
      fn(currentUser);
    } catch (_) {}
  });
});

function isInAppWebView() {
  const ua = navigator.userAgent || "";
  return /\b(Line|FBAN|FBAV|Instagram|MicroMessenger|Weibo)\b/i.test(ua);
}

async function signInWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  const user = normalizeUser(result.user);
  return user;
}

async function signOutUser() {
  detachUserListeners();
  await signOut(auth);
}

function isAdminUser(user = currentUser) {
  return Boolean(user && typeof user.email === "string" && user.email.toLowerCase() === ADMIN_EMAIL);
}

async function syncUserProfileAndFavorites(favoritesList, { recordLogin = false } = {}) {
  if (!currentUser) return;
  const uid = currentUser.uid;
  const cleanFavs = Array.from(new Set((favoritesList || []).map(String))).slice(0, 300);
  const userRef = doc(db, "users", uid);
  emitSync("syncing");
  const payload = {
    displayName: (currentUser.displayName || "").slice(0, 120),
    email: (currentUser.email || "").slice(0, 200),
    photoURL: (currentUser.photoURL || "").slice(0, 600),
    favorites: cleanFavs,
    updatedAt: serverTimestamp(),
  };
  if (recordLogin) {
    payload.lastLoginAt = serverTimestamp();
    try {
      const existing = await getDoc(userRef);
      if (!existing.exists() || !existing.data()?.createdAt) {
        payload.createdAt = serverTimestamp();
      }
    } catch (_) {
      // Proceed cleanly if initial getDoc fails
    }
  }
  await setDoc(userRef, payload, { merge: true });
  emitSync("synced");
}

async function submitFeedback({ category, rating, message, pageContext = "" }) {
  if (!currentUser) throw new Error("NOT_SIGNED_IN");
  const trimmed = String(message || "").trim().slice(0, 1000);
  if (trimmed.length < 2) throw new Error("EMPTY_MESSAGE");
  const allowedCats = new Set(["suggestion", "bug", "attraction", "railway", "other"]);
  const safeCat = allowedCats.has(category) ? category : "other";
  const safeRating = Math.max(1, Math.min(5, Math.round(Number(rating) || 5)));

  const ref = await addDoc(collection(db, "feedback"), {
    uid: currentUser.uid,
    displayName: (currentUser.displayName || "").slice(0, 120),
    email: (currentUser.email || "").slice(0, 200),
    photoURL: (currentUser.photoURL || "").slice(0, 600),
    category: safeCat,
    rating: safeRating,
    message: trimmed,
    pageContext: String(pageContext || "").slice(0, 120),
    status: "open",
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

async function fetchAdminDashboardData() {
  if (!isAdminUser()) throw new Error("NOT_ADMIN");
  const [usersSnap, fbSnap] = await Promise.all([
    getDocs(collection(db, "users")),
    getDocs(query(collection(db, "feedback"), orderBy("createdAt", "desc"), limit(300))),
  ]);

  const users = [];
  usersSnap.forEach((d) => {
    const data = d.data() || {};
    users.push({
      uid: d.id,
      displayName: data.displayName || "",
      email: data.email || "",
      photoURL: data.photoURL || "",
      favCount: Array.isArray(data.favorites) ? data.favorites.length : 0,
      createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : (data.updatedAt?.toMillis ? data.updatedAt.toMillis() : 0),
      lastLoginAtMs: data.lastLoginAt?.toMillis ? data.lastLoginAt.toMillis() : (data.updatedAt?.toMillis ? data.updatedAt.toMillis() : 0),
    });
  });
  users.sort((a, b) => (b.lastLoginAtMs || 0) - (a.lastLoginAtMs || 0));

  const feedbacks = [];
  fbSnap.forEach((d) => {
    const data = d.data() || {};
    feedbacks.push({
      id: d.id,
      uid: data.uid || "",
      displayName: data.displayName || "",
      email: data.email || "",
      photoURL: data.photoURL || "",
      category: data.category || "other",
      rating: typeof data.rating === "number" ? data.rating : 5,
      message: data.message || "",
      pageContext: data.pageContext || "",
      status: data.status || "open",
      createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : 0,
    });
  });

  return { users, feedbacks };
}

async function updateFeedbackStatus(feedbackId, status) {
  if (!isAdminUser()) throw new Error("NOT_ADMIN");
  const allowed = new Set(["open", "reviewed", "resolved"]);
  if (!allowed.has(status)) throw new Error("INVALID_STATUS");
  await updateDoc(doc(db, "feedback", feedbackId), {
    status,
    reviewedAt: serverTimestamp(),
  });
}

async function deleteFeedback(feedbackId) {
  if (!isAdminUser()) throw new Error("NOT_ADMIN");
  await deleteDoc(doc(db, "feedback", feedbackId));
}

async function createGroup({ name, note = "", color = GROUP_COLORS[0], attractionIds = [], stationIds = [] }) {
  if (!currentUser) throw new Error("NOT_SIGNED_IN");
  const trimmedName = String(name || "").trim().slice(0, 50);
  if (!trimmedName) throw new Error("EMPTY_NAME");
  const trimmedNote = String(note || "").trim().slice(0, 200);
  const cleanColor = String(color || GROUP_COLORS[0]).slice(0, 24);
  const cleanIds = Array.from(new Set((attractionIds || []).map(String))).slice(0, 250);
  const cleanStnIds = Array.from(new Set((stationIds || []).map((s) => String(s).slice(0, 120)))).slice(0, 250);
  emitSync("syncing");
  const ref = await addDoc(collection(db, "users", currentUser.uid, "groups"), {
    name: trimmedName,
    note: trimmedNote,
    color: cleanColor,
    attractionIds: cleanIds,
    stationIds: cleanStnIds,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  emitSync("synced");
  return ref.id;
}

async function updateGroup(groupId, { name, note = "", color = GROUP_COLORS[0] }) {
  if (!currentUser) throw new Error("NOT_SIGNED_IN");
  const trimmedName = String(name || "").trim().slice(0, 50);
  if (!trimmedName) throw new Error("EMPTY_NAME");
  const trimmedNote = String(note || "").trim().slice(0, 200);
  const cleanColor = String(color || GROUP_COLORS[0]).slice(0, 24);
  emitSync("syncing");
  await updateDoc(doc(db, "users", currentUser.uid, "groups", groupId), {
    name: trimmedName,
    note: trimmedNote,
    color: cleanColor,
    updatedAt: serverTimestamp(),
  });
  emitSync("synced");
}

async function setGroupAttractions(groupId, attractionIds) {
  if (!currentUser) throw new Error("NOT_SIGNED_IN");
  const cleanIds = Array.from(new Set((attractionIds || []).map(String))).slice(0, 250);
  emitSync("syncing");
  await updateDoc(doc(db, "users", currentUser.uid, "groups", groupId), {
    attractionIds: cleanIds,
    updatedAt: serverTimestamp(),
  });
  emitSync("synced");
}

async function setGroupStations(groupId, stationIds) {
  if (!currentUser) throw new Error("NOT_SIGNED_IN");
  const cleanIds = Array.from(new Set((stationIds || []).map((s) => String(s).slice(0, 120)))).slice(0, 250);
  emitSync("syncing");
  await updateDoc(doc(db, "users", currentUser.uid, "groups", groupId), {
    stationIds: cleanIds,
    updatedAt: serverTimestamp(),
  });
  emitSync("synced");
}

async function deleteGroup(groupId) {
  if (!currentUser) throw new Error("NOT_SIGNED_IN");
  emitSync("syncing");
  await deleteDoc(doc(db, "users", currentUser.uid, "groups", groupId));
  emitSync("synced");
}

window.FirebaseClient = {
  GROUP_COLORS,
  isReady: () => true,
  isInAppWebView,
  getUser: () => currentUser,
  isAdmin: () => isAdminUser(),
  getGroups: () => currentGroups,
  signInWithGoogle,
  signOutUser,
  syncUserProfileAndFavorites,
  submitFeedback,
  fetchAdminDashboardData,
  updateFeedbackStatus,
  deleteFeedback,
  createGroup,
  updateGroup,
  setGroupAttractions,
  setGroupStations,
  deleteGroup,
  onAuthChange(cb) {
    authListeners.add(cb);
    if (authInitialized) cb(currentUser);
    return () => authListeners.delete(cb);
  },
  onGroupsChange(cb) {
    groupsListeners.add(cb);
    cb(currentGroups);
    return () => groupsListeners.delete(cb);
  },
  onCloudFavoritesChange(cb) {
    favListeners.add(cb);
    return () => favListeners.delete(cb);
  },
  onSyncStatusChange(cb) {
    syncListeners.add(cb);
    return () => syncListeners.delete(cb);
  },
};

window.dispatchEvent(new CustomEvent("firebase-client-ready"));
