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
  where,
  orderBy,
  limit,
  serverTimestamp,
  increment,
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

const ADMIN_EMAIL_SHA256 = "0c4dee1c707db72a57fa60afd24da1ef6755206fcb3293ad28782e2c85a95b6e";
const SUBMIT_COOLDOWN_MS = 20000;
const lastSubmitAt = new Map();

function enforceSubmitCooldown(bucketKey, cooldownMs = SUBMIT_COOLDOWN_MS) {
  const now = Date.now();
  let prev = lastSubmitAt.get(bucketKey) || 0;
  try {
    const stored = Number(sessionStorage.getItem(`jm_cd_${bucketKey}`) || 0);
    if (stored > prev) prev = stored;
  } catch (_) {}
  const remainMs = cooldownMs - (now - prev);
  if (remainMs > 0) {
    const secs = Math.max(1, Math.ceil(remainMs / 1000));
    throw new Error(`送出過於頻繁，請於 ${secs} 秒後再試（Please wait ${secs}s）。`);
  }
}

function markSubmitCooldown(bucketKey) {
  const now = Date.now();
  lastSubmitAt.set(bucketKey, now);
  try {
    sessionStorage.setItem(`jm_cd_${bucketKey}`, String(now));
  } catch (_) {}
}

async function sha256Hex(str) {
  if (!window.crypto || !window.crypto.subtle) return "";
  const data = new TextEncoder().encode(str);
  const hashBuf = await window.crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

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
let isAdminCached = false;
let visitTrackedThisLoad = false;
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

function getTaipeiDateKey() {
  // Consistent Asia/Taipei (UTC+8) YYYY-MM-DD key for daily traffic rollup
  const d = new Date(Date.now() + 8 * 3600 * 1000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

async function trackPageVisit(user) {
  if (visitTrackedThisLoad) return;
  const host = (window.location && window.location.hostname) || "";
  if (host === "127.0.0.1" || host === "localhost") return;
  if (user && user.email) {
    const digest = await sha256Hex(user.email.trim().toLowerCase()).catch(() => "");
    if (digest === ADMIN_EMAIL_SHA256) return;
  }
  visitTrackedThisLoad = true;

  // Deduplicate rapid page refreshes (at most 1 visit write per 30 minutes per tab session)
  const now = Date.now();
  try {
    const lastTs = Number(sessionStorage.getItem("jm_visit_ts_v1") || 0);
    if (now - lastTs < 30 * 60 * 1000) return;
    sessionStorage.setItem("jm_visit_ts_v1", String(now));
  } catch (_) {}

  const dateKey = getTaipeiDateKey();
  let isUniqueToday = true;
  try {
    const prevDay = localStorage.getItem("jm_unique_day_v1") || "";
    if (prevDay === dateKey) isUniqueToday = false;
    else localStorage.setItem("jm_unique_day_v1", dateKey);
  } catch (_) {}

  const isGuest = !user;
  try {
    await setDoc(
      doc(db, "analyticsDaily", dateKey),
      {
        visits: increment(1),
        uniqueVisitors: increment(isUniqueToday ? 1 : 0),
        guestVisits: increment(isGuest ? 1 : 0),
        signedInVisits: increment(isGuest ? 0 : 1),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (_) {
    // Never interrupt browsing if offline or quota reached
  }
}

onAuthStateChanged(auth, (user) => {
  authInitialized = true;
  currentUser = normalizeUser(user);
  isAdminCached = false;
  trackPageVisit(currentUser);
  if (currentUser) {
    attachUserListeners(currentUser.uid);
    const emailLower = (currentUser.email || "").trim().toLowerCase();
    if (emailLower) {
      sha256Hex(emailLower)
        .then((digest) => {
          const match = digest === ADMIN_EMAIL_SHA256;
          if (currentUser && (currentUser.email || "").trim().toLowerCase() === emailLower && match !== isAdminCached) {
            isAdminCached = match;
            authListeners.forEach((fn) => {
              try {
                fn(currentUser);
              } catch (_) {}
            });
          }
        })
        .catch(() => {});
    }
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
  return /\b(Barcelona|Threads|Line|FBAN|FBAV|Instagram|MicroMessenger|Weibo)\b/i.test(ua);
}

async function signInWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  const user = normalizeUser(result.user);
  return user;
}

async function signOutUser() {
  isAdminCached = false;
  detachUserListeners();
  await signOut(auth);
}

function isAdminUser(user = currentUser) {
  return Boolean(user && currentUser && user.uid === currentUser.uid && isAdminCached);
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
      const cloud = existing.exists() ? existing.data() || {} : {};
      if (!cloud.createdAt) {
        payload.createdAt = serverTimestamp();
      }
      // At sign-in this device may know fewer favorites than the cloud: merge, never overwrite
      const cloudFavs = Array.isArray(cloud.favorites) ? cloud.favorites.map(String) : [];
      payload.favorites = Array.from(new Set([...cloudFavs, ...cleanFavs])).slice(0, 300);
    } catch (_) {
      // Cloud favorites are unknown, so leave them untouched
      delete payload.favorites;
    }
    if (!currentUser || currentUser.uid !== uid) return;
  }
  await setDoc(userRef, payload, { merge: true });
  emitSync("synced");
}

async function submitFeedback({ category, rating, message, pageContext = "" }) {
  if (!currentUser) throw new Error("NOT_SIGNED_IN");
  enforceSubmitCooldown("feedback");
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
  markSubmitCooldown("feedback");
  return ref.id;
}

function normalizeCommunityDoc(d) {
  const data = d.data() || {};
  const hasGps = typeof data.lat === "number" && Number.isFinite(data.lat) && typeof data.lon === "number" && Number.isFinite(data.lon);
  return {
    id: `comm-${d.id}`,
    docId: d.id,
    prefCode: String(data.prefCode || ""),
    municipalityCode: String(data.municipalityCode || ""),
    municipalityName: String(data.municipalityName || ""),
    name: String(data.name || ""),
    nameJa: String(data.nameJa || data.name || ""),
    category: String(data.category || "私房景點"),
    tagline: String(data.tagline || ""),
    description: String(data.description || ""),
    highlights: [],
    access: String(data.access || ""),
    bestSeason: String(data.bestSeason || ""),
    hours: String(data.hours || ""),
    images: Array.isArray(data.images) ? data.images : [],
    ...(hasGps ? { lat: data.lat, lon: data.lon } : {}),
    authorUid: String(data.authorUid || ""),
    authorName: String(data.authorName || ""),
    authorEmail: String(data.authorEmail || ""),
    status: String(data.status || "pending"),
    createdAtMs: data.createdAt?.toMillis ? data.createdAt.toMillis() : 0,
    isCommunity: true,
    isCustom: true,
  };
}

async function fetchApprovedCommunityByPref(prefCode) {
  const q = query(
    collection(db, "communityAttractions"),
    where("status", "==", "approved"),
    where("prefCode", "==", String(prefCode)),
    limit(100)
  );
  const snap = await getDocs(q);
  const list = [];
  snap.forEach((d) => list.push(normalizeCommunityDoc(d)));
  return list;
}

async function fetchMyCommunityAttractions() {
  if (!currentUser) return [];
  const q = query(
    collection(db, "communityAttractions"),
    where("authorUid", "==", currentUser.uid),
    limit(100)
  );
  const snap = await getDocs(q);
  const list = [];
  snap.forEach((d) => list.push(normalizeCommunityDoc(d)));
  return list;
}

async function submitCommunityAttraction(payload) {
  if (!currentUser) throw new Error("NOT_SIGNED_IN");
  enforceSubmitCooldown("community");
  const cleanImages = Array.isArray(payload.images)
    ? payload.images
        .filter((u) => typeof u === "string" && u.startsWith("data:image/jpeg;base64,") && u.length >= 24 && u.length <= 155000)
        .slice(0, 3)
    : [];
  const rawLat = typeof payload.lat === "number" ? payload.lat : Number(payload.lat);
  const rawLon = typeof payload.lon === "number" ? payload.lon : Number(payload.lon);
  const validGps =
    payload.lat != null && payload.lat !== "" &&
    payload.lon != null && payload.lon !== "" &&
    Number.isFinite(rawLat) && Number.isFinite(rawLon) &&
    rawLat >= 20 && rawLat <= 46 && rawLon >= 122 && rawLon <= 154;
  const docData = {
    prefCode: String(payload.prefCode || "").slice(0, 2),
    municipalityCode: String(payload.municipalityCode || "").slice(0, 10),
    municipalityName: String(payload.municipalityName || "").trim().slice(0, 80),
    name: String(payload.name || "").trim().slice(0, 80),
    nameJa: String(payload.nameJa || payload.name || "").trim().slice(0, 80),
    category: String(payload.category || "私房景點").trim().slice(0, 40),
    tagline: String(payload.tagline || "").trim().slice(0, 160),
    description: String(payload.description || "").trim().slice(0, 1500),
    access: String(payload.access || "").trim().slice(0, 200),
    bestSeason: String(payload.bestSeason || "四季皆宜").trim().slice(0, 80),
    hours: String(payload.hours || "").trim().slice(0, 120),
    images: cleanImages,
    ...(validGps ? { lat: Math.round(rawLat * 1e6) / 1e6, lon: Math.round(rawLon * 1e6) / 1e6 } : {}),
    authorUid: currentUser.uid,
    authorName: (currentUser.displayName || "").slice(0, 120),
    authorEmail: "",
    status: "pending",
    createdAt: serverTimestamp(),
  };
  const ref = await addDoc(collection(db, "communityAttractions"), docData);
  markSubmitCooldown("community");
  return {
    ...docData,
    id: `comm-${ref.id}`,
    docId: ref.id,
    highlights: [],
    createdAtMs: Date.now(),
    isCommunity: true,
    isCustom: true,
  };
}

async function deleteCommunityAttraction(docId) {
  if (!currentUser) throw new Error("NOT_SIGNED_IN");
  await deleteDoc(doc(db, "communityAttractions", docId));
}

async function updateCommunityAttractionStatus(docId, status) {
  if (!isAdminUser()) throw new Error("NOT_ADMIN");
  const allowed = new Set(["pending", "approved", "rejected"]);
  if (!allowed.has(status)) throw new Error("INVALID_STATUS");
  await updateDoc(doc(db, "communityAttractions", docId), {
    status,
    reviewedAt: serverTimestamp(),
  });
}

async function fetchAdminDashboardData() {
  if (!isAdminUser()) throw new Error("NOT_ADMIN");
  const [usersSnap, fbSnap, commSnap, trafficSnap] = await Promise.all([
    getDocs(collection(db, "users")),
    getDocs(query(collection(db, "feedback"), orderBy("createdAt", "desc"), limit(300))),
    getDocs(query(collection(db, "communityAttractions"), orderBy("createdAt", "desc"), limit(300))),
    getDocs(collection(db, "analyticsDaily")).catch(() => null),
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

  const emailByUid = new Map(users.map((u) => [u.uid, u.email]));
  const communityAttractions = [];
  commSnap.forEach((d) => {
    const item = normalizeCommunityDoc(d);
    if (!item.authorEmail && item.authorUid && emailByUid.has(item.authorUid)) {
      item.authorEmail = emailByUid.get(item.authorUid);
    }
    communityAttractions.push(item);
  });

  const dailyTraffic = [];
  if (trafficSnap) {
    trafficSnap.forEach((d) => {
      const data = d.data() || {};
      dailyTraffic.push({
        dateKey: d.id,
        visits: Number(data.visits) || 0,
        uniqueVisitors: Number(data.uniqueVisitors) || 0,
        guestVisits: Number(data.guestVisits) || 0,
        signedInVisits: Number(data.signedInVisits) || 0,
      });
    });
    dailyTraffic.sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }

  return { users, feedbacks, communityAttractions, dailyTraffic, todayKey: getTaipeiDateKey() };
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

function sanitizeGroupColor(color) {
  const s = String(color || "").trim();
  return /^#[0-9a-fA-F]{6}$/.test(s) ? s : GROUP_COLORS[0];
}

async function createGroup({ name, note = "", color = GROUP_COLORS[0], attractionIds = [], stationIds = [] }) {
  if (!currentUser) throw new Error("NOT_SIGNED_IN");
  const trimmedName = String(name || "").trim().slice(0, 50);
  if (!trimmedName) throw new Error("EMPTY_NAME");
  const trimmedNote = String(note || "").trim().slice(0, 200);
  const cleanColor = sanitizeGroupColor(color);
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
  const cleanColor = sanitizeGroupColor(color);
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
  fetchApprovedCommunityByPref,
  fetchMyCommunityAttractions,
  submitCommunityAttraction,
  deleteCommunityAttraction,
  updateCommunityAttractionStatus,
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
