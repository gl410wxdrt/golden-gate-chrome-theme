import {
  MACOS_ACCENT_PRESETS,
  hexToRgba,
  resolveAccentHex,
  resolveEffectiveTheme,
} from "../shared/tokens.js";
import {
  getConfig,
  getLocalWallpaperAsset,
  normalizeHostname,
  setDomainOverride,
  updateConfig,
} from "../shared/storage.js";

const mediaDark = window.matchMedia("(prefers-color-scheme: dark)");

const elements = {
  root: document.documentElement,
  effectiveModeBadge: document.getElementById("effective-mode-badge"),
  modeButtons: [...document.querySelectorAll(".seg-btn")],
  currentDomain: document.getElementById("current-domain"),
  domainToggle: document.getElementById("domain-override-toggle"),
  domainStatus: document.getElementById("domain-status"),
  accentAutoBtn: document.getElementById("accent-auto-btn"),
  accentSwatches: document.getElementById("accent-swatches"),
  customAccentInput: document.getElementById("custom-accent-input"),
  autoGuardToggle: document.getElementById("auto-guard-toggle"),
  ambientGlowToggle: document.getElementById("ambient-glow-toggle"),
  saveToast: document.getElementById("save-toast"),
};

let activeHostname = "";
let extractedAccents = null;
let toastTimer = null;

function showToast(text = "Tersimpan") {
  elements.saveToast.textContent = text;
  elements.saveToast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    elements.saveToast.classList.remove("visible");
  }, 1200);
}

function applyPopupTheme(config) {
  const effectiveTheme = resolveEffectiveTheme(config.appearanceMode, mediaDark.matches);
  const accentHex = resolveAccentHex(config, effectiveTheme, extractedAccents);

  elements.root.setAttribute("data-gg-theme", effectiveTheme);
  elements.root.style.setProperty("--gg-accent", accentHex);
  elements.root.style.setProperty("--gg-accent-soft", hexToRgba(accentHex, 0.22));

  const label = effectiveTheme === "light" ? "Light" : "Dark";
  elements.effectiveModeBadge.textContent =
    config.appearanceMode === "auto" ? `Auto (${label})` : label;

  elements.modeButtons.forEach((btn) => {
    btn.setAttribute("aria-checked", String(btn.dataset.mode === config.appearanceMode));
  });

  const isAutoAccent = config.accentSource === "wallpaper";
  elements.accentAutoBtn.classList.toggle("active", isAutoAccent);
  elements.customAccentInput.value = config.customAccentHex || accentHex;

  elements.accentSwatches.querySelectorAll(".swatch").forEach((swatch) => {
    const isSelected =
      config.accentSource === "custom" &&
      swatch.dataset.hex.toLowerCase() === (config.customAccentHex || "").toLowerCase();
    swatch.classList.toggle("active", isSelected);
  });

  elements.autoGuardToggle.checked = Boolean(config.autoGuardEnabled);
  elements.ambientGlowToggle.checked = Boolean(config.videoAmbientGlow);

  if (activeHostname) {
    const isDisabled = config.disabledDomains.includes(activeHostname);
    elements.domainToggle.checked = !isDisabled;
    elements.domainToggle.disabled = false;
    elements.currentDomain.textContent = activeHostname;
    elements.domainStatus.textContent = isDisabled
      ? "Global Glass Injection dinonaktifkan pada situs ini."
      : "Global Glass Injection aktif pada situs ini.";
  } else {
    elements.domainToggle.checked = false;
    elements.domainToggle.disabled = true;
    elements.currentDomain.textContent = "Halaman internal browser";
    elements.domainStatus.textContent = "Domain Override tersedia untuk halaman http/https.";
  }
}

function renderAccentSwatches() {
  elements.accentSwatches.innerHTML = "";
  for (const preset of MACOS_ACCENT_PRESETS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "swatch";
    btn.dataset.hex = preset.hex;
    btn.title = preset.label;
    btn.setAttribute("aria-label", `Aksen ${preset.label}`);
    btn.style.background = preset.hex;
    btn.addEventListener("click", async () => {
      const next = await updateConfig({
        accentSource: "custom",
        customAccentHex: preset.hex,
      });
      applyPopupTheme(next);
      showToast();
    });
    elements.accentSwatches.appendChild(btn);
  }
}

async function resolveActiveHostname() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = tab?.url || "";
  if (!/^https?:\/\//i.test(url)) return "";
  return normalizeHostname(url);
}

async function init() {
  renderAccentSwatches();

  const [hostname, lightAccent, darkAccent, config] = await Promise.all([
    resolveActiveHostname(),
    getLocalWallpaperAsset("extractedAccentLight").catch(() => null),
    getLocalWallpaperAsset("extractedAccentDark").catch(() => null),
    getConfig(),
  ]);

  activeHostname = hostname;
  extractedAccents = { light: lightAccent, dark: darkAccent };
  applyPopupTheme(config);

  elements.modeButtons.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const next = await updateConfig({ appearanceMode: btn.dataset.mode });
      applyPopupTheme(next);
      showToast();
    });
  });

  elements.domainToggle.addEventListener("change", async () => {
    if (!activeHostname) return;
    const disableInjection = !elements.domainToggle.checked;
    const next = await setDomainOverride(activeHostname, disableInjection);
    applyPopupTheme(next);
    showToast(disableInjection ? "Dinonaktifkan" : "Diaktifkan");
  });

  elements.accentAutoBtn.addEventListener("click", async () => {
    const next = await updateConfig({ accentSource: "wallpaper" });
    applyPopupTheme(next);
    showToast();
  });

  elements.customAccentInput.addEventListener("input", async () => {
    const next = await updateConfig({
      accentSource: "custom",
      customAccentHex: elements.customAccentInput.value,
    });
    applyPopupTheme(next);
    showToast();
  });

  elements.autoGuardToggle.addEventListener("change", async () => {
    const next = await updateConfig({ autoGuardEnabled: elements.autoGuardToggle.checked });
    applyPopupTheme(next);
    showToast();
  });

  elements.ambientGlowToggle.addEventListener("change", async () => {
    const next = await updateConfig({ videoAmbientGlow: elements.ambientGlowToggle.checked });
    applyPopupTheme(next);
    showToast();
  });

  mediaDark.addEventListener("change", async () => {
    const latest = await getConfig();
    applyPopupTheme(latest);
  });
}

init();
