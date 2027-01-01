import { DEFAULT_CONFIG } from "./tokens.js";

const IDB_NAME = "gg_theme_local";
const IDB_VERSION = 1;
const IDB_STORE = "wallpaper_store";

export function normalizeHostname(input) {
  if (!input || typeof input !== "string") return "";
  try {
    const parsed = input.includes("://") ? new URL(input) : new URL(`https://${input}`);
    return parsed.hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

export async function getConfig() {
  const stored = await chrome.storage.sync.get(Object.keys(DEFAULT_CONFIG));
  return {
    ...DEFAULT_CONFIG,
    ...stored,
    disabledDomains: Array.isArray(stored.disabledDomains) ? stored.disabledDomains : [],
  };
}

export async function updateConfig(patch) {
  const current = await getConfig();
  const next = {
    ...current,
    ...patch,
    disabledDomains: Array.isArray(patch.disabledDomains)
      ? [...new Set(patch.disabledDomains.map(normalizeHostname).filter(Boolean))]
      : current.disabledDomains,
  };
  await chrome.storage.sync.set(next);
  return next;
}

export async function isDomainDisabled(hostname) {
  const normalized = normalizeHostname(hostname);
  if (!normalized) return false;
  const { disabledDomains } = await getConfig();
  return disabledDomains.includes(normalized);
}

export async function setDomainOverride(hostname, disabled) {
  const normalized = normalizeHostname(hostname);
  if (!normalized) {
    return getConfig();
  }
  const current = await getConfig();
  const nextSet = new Set(current.disabledDomains);
  if (disabled) {
    nextSet.add(normalized);
  } else {
    nextSet.delete(normalized);
  }
  return updateConfig({ disabledDomains: [...nextSet].sort() });
}

export function onConfigChange(callback) {
  const listener = async (changes, areaName) => {
    if (areaName !== "sync") return;
    const config = await getConfig();
    callback(config, changes);
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}

function openWallpaperDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, IDB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveLocalWallpaperAsset(key, value) {
  const db = await openWallpaperDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function getLocalWallpaperAsset(key) {
  const db = await openWallpaperDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, "readonly");
    const req = tx.objectStore(IDB_STORE).get(key);
    req.onsuccess = () => {
      db.close();
      resolve(req.result ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error);
    };
  });
}
