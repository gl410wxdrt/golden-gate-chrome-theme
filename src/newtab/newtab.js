import {
  hexToRgba,
  resolveAccentHex,
  resolveEffectiveTheme,
} from "../shared/tokens.js";
import {
  getConfig,
  getLocalWallpaperAsset,
  onConfigChange,
  saveLocalWallpaperAsset,
  updateConfig,
} from "../shared/storage.js";
import { extractAndPersistAccentsFromBlob } from "./wallpaper-accent.js";

const FAVORITES_KEY = "startPageFavorites";
const HIDDEN_TOPSITES_KEY = "hiddenTopSites";
const MAX_FAVORITES = 10;
const DEFAULT_FAVORITES = [
  { id: "github", title: "GitHub", url: "https://github.com" },
  { id: "youtube", title: "YouTube", url: "https://www.youtube.com" },
  { id: "google", title: "Google", url: "https://www.google.com" },
  { id: "gmail", title: "Gmail", url: "https://mail.google.com" },
];

const BUILTIN_WALLPAPERS = {
  light: "../../assets/wallpapers/golden-gate-sunset.svg",
  dark: "../../assets/wallpapers/golden-gate-night.svg",
};

const mediaDark = window.matchMedia("(prefers-color-scheme: dark)");

const el = {
  root: document.documentElement,
  wallpaperLayer: document.getElementById("wallpaper-layer"),
  bookmarksBar: document.getElementById("bookmarks-bar"),
  bookmarksList: document.getElementById("bookmarks-list"),
  bookmarksMoreWrap: document.getElementById("bookmarks-more-wrap"),
  bookmarksMoreBtn: document.getElementById("bookmarks-more-btn"),
  bookmarksOverflowMenu: document.getElementById("bookmarks-overflow-menu"),
  clockTime: document.getElementById("clock-time"),
  clockDate: document.getElementById("clock-date"),
  themeStatusLabel: document.getElementById("theme-status-label"),
  searchForm: document.getElementById("search-form"),
  searchInput: document.getElementById("search-input"),
  favoritesGrid: document.getElementById("favorites-grid"),
  addFavBtn: document.getElementById("add-fav-btn"),
  addFavDialog: document.getElementById("add-fav-dialog"),
  addFavForm: document.getElementById("add-fav-form"),
  favTitleInput: document.getElementById("fav-title-input"),
  favUrlInput: document.getElementById("fav-url-input"),
  favCancelBtn: document.getElementById("fav-cancel-btn"),
  modeButtons: [...document.querySelectorAll(".dock-mode-btn")],
  wallpaperUpload: document.getElementById("wallpaper-upload"),
  wallpaperResetBtn: document.getElementById("wallpaper-reset-btn"),
};

let customWallpaperObjectUrl = null;
let extractedAccents = null;
let allBookmarks = [];

function getFaviconUrl(siteUrl, size = 64) {
  try {
    const parsed = new URL(siteUrl);
    if (!/^https?:$/i.test(parsed.protocol)) return "";
    if (chrome?.runtime?.getURL) {
      const url = new URL(chrome.runtime.getURL("/_favicon/"));
      url.searchParams.set("pageUrl", siteUrl);
      url.searchParams.set("size", String(size));
      return url.toString();
    }
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsed.hostname)}&sz=${size}`;
  } catch {
    return "";
  }
}

function createBookmarkElement(bm) {
  const a = document.createElement("a");
  a.className = "bm-item";
  a.href = bm.url;
  a.title = bm.title || bm.url;

  const favUrl = getFaviconUrl(bm.url, 32);
  if (favUrl) {
    const img = document.createElement("img");
    img.className = "bm-favicon";
    img.src = favUrl;
    img.alt = "";
    img.loading = "lazy";
    img.addEventListener("error", () => {
      const dot = document.createElement("span");
      dot.className = "bm-dot";
      img.replaceWith(dot);
    });
    a.appendChild(img);
  } else {
    const dot = document.createElement("span");
    dot.className = "bm-dot";
    a.appendChild(dot);
  }

  const text = document.createElement("span");
  try {
    text.textContent = bm.title || new URL(bm.url).hostname;
  } catch {
    text.textContent = bm.title || bm.url;
  }
  a.appendChild(text);
  return a;
}

function layoutBookmarksBar() {
  if (!allBookmarks.length) {
    el.bookmarksBar.hidden = true;
    return;
  }

  el.bookmarksBar.hidden = false;
  el.bookmarksList.innerHTML = "";
  el.bookmarksOverflowMenu.innerHTML = "";
  el.bookmarksOverflowMenu.hidden = true;
  el.bookmarksMoreBtn.setAttribute("aria-expanded", "false");
  el.bookmarksMoreWrap.hidden = true;

  const maxBarWidth = Math.min(1180, window.innerWidth - 40);
  const moreReserve = 104;
  let usedWidth = 0;
  const overflowItems = [];

  for (const bm of allBookmarks) {
    const itemEl = createBookmarkElement(bm);
    el.bookmarksList.appendChild(itemEl);
    const itemWidth = itemEl.getBoundingClientRect().width + 4;

    if (overflowItems.length === 0 && usedWidth + itemWidth <= maxBarWidth - moreReserve) {
      usedWidth += itemWidth;
    } else {
      itemEl.remove();
      overflowItems.push(bm);
    }
  }

  if (overflowItems.length > 0) {
    el.bookmarksMoreWrap.hidden = false;
    el.bookmarksMoreBtn.textContent = `Lainnya (${overflowItems.length}) »`;
    for (const bm of overflowItems) {
      el.bookmarksOverflowMenu.appendChild(createBookmarkElement(bm));
    }
  }
}

async function loadAndRenderBookmarksBar() {
  if (!chrome.bookmarks?.getTree) return;
  try {
    const tree = await chrome.bookmarks.getTree();
    const barNode = tree?.[0]?.children?.find((n) => n.id === "1") || tree?.[0]?.children?.[0];
    allBookmarks = (barNode?.children || []).filter((n) => Boolean(n.url));
    layoutBookmarksBar();
  } catch {
    el.bookmarksBar.hidden = true;
  }
}

function updateClock() {
  const now = new Date();
  el.clockTime.textContent = now.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  el.clockDate.textContent = now.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

async function applyWallpaper(config, effectiveTheme) {
  const useCustom = config.wallpaperPreset === "custom";
  el.wallpaperResetBtn.hidden = !useCustom;

  if (useCustom) {
    const blob = await getLocalWallpaperAsset("customWallpaperBlob").catch(() => null);
    if (blob instanceof Blob) {
      if (customWallpaperObjectUrl) URL.revokeObjectURL(customWallpaperObjectUrl);
      customWallpaperObjectUrl = URL.createObjectURL(blob);
      el.wallpaperLayer.style.backgroundImage = `url("${customWallpaperObjectUrl}")`;
      return;
    }
  }

  el.wallpaperLayer.style.backgroundImage = `url("${BUILTIN_WALLPAPERS[effectiveTheme]}")`;
}

async function applyState(config) {
  const effectiveTheme = resolveEffectiveTheme(config.appearanceMode, mediaDark.matches);
  const accentHex = resolveAccentHex(config, effectiveTheme, extractedAccents);

  el.root.setAttribute("data-gg-theme", effectiveTheme);
  el.root.style.setProperty("--gg-accent", accentHex);
  el.root.style.setProperty("--gg-accent-soft", hexToRgba(accentHex, 0.24));

  el.themeStatusLabel.textContent =
    config.wallpaperPreset === "custom"
      ? `Custom (${effectiveTheme === "light" ? "Light" : "Dark"})`
      : effectiveTheme === "light"
        ? "Golden Gate Sunset"
        : "Golden Gate Night";

  el.modeButtons.forEach((btn) => {
    btn.setAttribute("aria-checked", String(btn.dataset.mode === config.appearanceMode));
  });

  await applyWallpaper(config, effectiveTheme);
}

function normalizeSiteUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.origin}${parsed.pathname}`.replace(/\/$/, "").toLowerCase();
  } catch {
    return String(rawUrl || "").trim().toLowerCase();
  }
}

async function loadNativeTopSites() {
  if (!chrome?.topSites?.get) return [];
  try {
    const sites = await chrome.topSites.get();
    return Array.isArray(sites) ? sites : [];
  } catch {
    return [];
  }
}

async function loadCustomFavorites() {
  const data = await chrome.storage.sync.get([FAVORITES_KEY]);
  return Array.isArray(data[FAVORITES_KEY]) ? data[FAVORITES_KEY] : [];
}

async function loadHiddenTopSites() {
  const data = await chrome.storage.sync.get([HIDDEN_TOPSITES_KEY]);
  return Array.isArray(data[HIDDEN_TOPSITES_KEY]) ? data[HIDDEN_TOPSITES_KEY] : [];
}

async function loadFavorites() {
  const [customItems, topSites, hiddenUrls] = await Promise.all([
    loadCustomFavorites(),
    loadNativeTopSites(),
    loadHiddenTopSites(),
  ]);

  const hiddenSet = new Set(hiddenUrls.map(normalizeSiteUrl));
  const seen = new Set();
  const merged = [];

  for (const item of topSites) {
    const key = normalizeSiteUrl(item.url);
    if (!key || hiddenSet.has(key) || seen.has(key)) continue;
    seen.add(key);
    merged.push({
      id: `top:${key}`,
      title: item.title || item.url,
      url: item.url,
      source: "topsite",
    });
    if (merged.length >= MAX_FAVORITES) return merged;
  }

  for (const item of customItems) {
    const key = normalizeSiteUrl(item.url);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push({
      ...item,
      source: "custom",
    });
    if (merged.length >= MAX_FAVORITES) return merged;
  }

  return merged.length > 0 ? merged : DEFAULT_FAVORITES.map((item) => ({ ...item, source: "default" }));
}

async function saveFavorites(items) {
  const customOnly = items
    .filter((entry) => entry.source !== "topsite" && entry.source !== "default")
    .map(({ id, title, url }) => ({ id, title, url }));
  await chrome.storage.sync.set({ [FAVORITES_KEY]: customOnly });
}

async function renderFavorites() {
  const items = await loadFavorites();
  el.favoritesGrid.innerHTML = "";

  for (const item of items) {
    const tile = document.createElement("a");
    tile.className = "fav-tile";
    tile.href = item.url;

    const iconWrap = document.createElement("div");
    iconWrap.className = "fav-icon-wrap";

    const favUrl = getFaviconUrl(item.url, 64);
    const makeMonogram = () => {
      const mono = document.createElement("span");
      mono.className = "fav-monogram";
      mono.textContent = (item.title || "?").trim().charAt(0).toUpperCase();
      return mono;
    };

    if (favUrl) {
      const img = document.createElement("img");
      img.className = "fav-favicon";
      img.src = favUrl;
      img.alt = "";
      img.addEventListener("error", () => {
        img.replaceWith(makeMonogram());
      });
      iconWrap.appendChild(img);
    } else {
      iconWrap.appendChild(makeMonogram());
    }

    const title = document.createElement("span");
    title.className = "fav-title";
    title.textContent = item.title;

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "fav-remove";
    removeBtn.title = "Hapus favorit";
    removeBtn.textContent = "×";
    removeBtn.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (item.source === "topsite") {
        const hidden = await loadHiddenTopSites();
        const key = normalizeSiteUrl(item.url);
        if (key && !hidden.includes(key)) {
          await chrome.storage.sync.set({ [HIDDEN_TOPSITES_KEY]: [...hidden, key] });
        }
      } else {
        const customItems = await loadCustomFavorites();
        const next = customItems.filter((entry) => entry.id !== item.id);
        await saveFavorites(next);
      }
      renderFavorites();
    });

    tile.append(iconWrap, title, removeBtn);
    el.favoritesGrid.appendChild(tile);
  }
}

async function init() {
  updateClock();
  setInterval(updateClock, 15000);

  const [lightAccent, darkAccent, config] = await Promise.all([
    getLocalWallpaperAsset("extractedAccentLight").catch(() => null),
    getLocalWallpaperAsset("extractedAccentDark").catch(() => null),
    getConfig(),
  ]);
  extractedAccents = { light: lightAccent, dark: darkAccent };

  await applyState(config);
  await Promise.all([renderFavorites(), loadAndRenderBookmarksBar()]);

  el.bookmarksMoreBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isHidden = el.bookmarksOverflowMenu.hidden;
    el.bookmarksOverflowMenu.hidden = !isHidden;
    el.bookmarksMoreBtn.setAttribute("aria-expanded", String(isHidden));
  });

  document.addEventListener("click", (e) => {
    if (!el.bookmarksMoreWrap.contains(e.target)) {
      el.bookmarksOverflowMenu.hidden = true;
      el.bookmarksMoreBtn.setAttribute("aria-expanded", "false");
    }
  });

  window.addEventListener("resize", () => layoutBookmarksBar());

  el.searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = el.searchInput.value.trim();
    if (!raw) return;
    if (/^https?:\/\//i.test(raw)) {
      window.location.href = raw;
      return;
    }
    if (/^[\w-]+(\.[\w-]+)+/.test(raw) && !raw.includes(" ")) {
      window.location.href = `https://${raw}`;
      return;
    }
    window.location.href = `https://www.google.com/search?q=${encodeURIComponent(raw)}`;
  });

  el.modeButtons.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const next = await updateConfig({ appearanceMode: btn.dataset.mode });
      await applyState(next);
    });
  });

  el.wallpaperUpload.addEventListener("change", async () => {
    const file = el.wallpaperUpload.files?.[0];
    if (!file) return;
    await saveLocalWallpaperAsset("customWallpaperBlob", file);
    await saveLocalWallpaperAsset("customWallpaperMime", file.type);
    const extracted = await extractAndPersistAccentsFromBlob(file);
    if (extracted) {
      extractedAccents = { light: extracted, dark: extracted };
    }
    const next = await updateConfig({ wallpaperPreset: "custom" });
    await applyState(next);
    el.wallpaperUpload.value = "";
  });

  el.wallpaperResetBtn.addEventListener("click", async () => {
    await Promise.all([
      saveLocalWallpaperAsset("extractedAccentLight", null),
      saveLocalWallpaperAsset("extractedAccentDark", null),
    ]);
    extractedAccents = { light: null, dark: null };
    const next = await updateConfig({ wallpaperPreset: "golden-gate-auto" });
    await applyState(next);
  });

  el.addFavBtn.addEventListener("click", () => {
    el.favTitleInput.value = "";
    el.favUrlInput.value = "";
    el.addFavDialog.showModal();
  });

  el.favCancelBtn.addEventListener("click", () => el.addFavDialog.close());

  el.addFavForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = el.favTitleInput.value.trim();
    const url = el.favUrlInput.value.trim();
    if (!title || !url) return;
    const current = await loadFavorites();
    await saveFavorites([...current, { id: `fav-${Date.now()}`, title, url }]);
    el.addFavDialog.close();
    renderFavorites();
  });

  onConfigChange(async (latest) => {
    await applyState(latest);
  });

  mediaDark.addEventListener("change", async () => {
    const latest = await getConfig();
    if (latest.appearanceMode === "auto") {
      await applyState(latest);
    }
  });
}

init();
