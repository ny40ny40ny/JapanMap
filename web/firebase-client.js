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
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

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

async function syncUserProfileAndFavorites(favoritesList) {
  if (!currentUser) return;
  const uid = currentUser.uid;
  const cleanFavs = Array.from(new Set((favoritesList || []).map(String))).slice(0, 300);
  emitSync("syncing");
  await setDoc(
    doc(db, "users", uid),
    {
      displayName: (currentUser.displayName || "").slice(0, 120),
      email: (currentUser.email || "").slice(0, 200),
      photoURL: (currentUser.photoURL || "").slice(0, 600),
      favorites: cleanFavs,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  emitSync("synced");
}

async function createGroup({ name, note = "", color = GROUP_COLORS[0], attractionIds = [] }) {
  if (!currentUser) throw new Error("NOT_SIGNED_IN");
  const trimmedName = String(name || "").trim().slice(0, 50);
  if (!trimmedName) throw new Error("EMPTY_NAME");
  const trimmedNote = String(note || "").trim().slice(0, 200);
  const cleanColor = String(color || GROUP_COLORS[0]).slice(0, 24);
  const cleanIds = Array.from(new Set((attractionIds || []).map(String))).slice(0, 250);
  emitSync("syncing");
  const ref = await addDoc(collection(db, "users", currentUser.uid, "groups"), {
    name: trimmedName,
    note: trimmedNote,
    color: cleanColor,
    attractionIds: cleanIds,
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
  getGroups: () => currentGroups,
  signInWithGoogle,
  signOutUser,
  syncUserProfileAndFavorites,
  createGroup,
  updateGroup,
  setGroupAttractions,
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
