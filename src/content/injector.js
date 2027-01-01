(() => {
  const DEFAULT_CONFIG = {
    appearanceMode: "auto",
    accentSource: "wallpaper",
    customAccentHex: "#0A84FF",
    disabledDomains: [],
    wallpaperPreset: "golden-gate-auto",
    videoAmbientGlow: true,
    autoGuardEnabled: true,
  };

  const WALLPAPER_ACCENTS = {
    light: "#E07A2E",
    dark: "#409CFF",
  };

  const EXCLUDED_TAGS = new Set([
    "VIDEO",
    "IMG",
    "CANVAS",
    "IFRAME",
    "SVG",
    "PATH",
    "SCRIPT",
    "STYLE",
    "HTML",
    "BODY",
  ]);

  const CONTENT_CHILD_SELECTOR =
    "img, svg, canvas, video, input, textarea, select, button, [role='button'], [role='option'], [role='menuitem'], [role='listitem'], a";

  const OBSERVED_ATTRIBUTES = [
    "class",
    "style",
    "hidden",
    "aria-hidden",
    "aria-expanded",
    "open",
    "data-state",
  ];

  const adapters = window.GGSiteAdapters;
  const mediaDark = window.matchMedia("(prefers-color-scheme: dark)");
  let currentConfig = { ...DEFAULT_CONFIG };
  let activeAdapter = adapters.resolveAdapter(window.location.hostname);
  let isActive = false;
  let observer = null;
  let transitionBound = false;
  let scanScheduled = false;

  function hexToRgba(hex, alpha = 0.22) {
    const clean = String(hex || "").replace("#", "").trim();
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return `rgba(64, 156, 255, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  function resolveTheme(mode) {
    if (mode === "light" || mode === "dark") return mode;
    return mediaDark.matches ? "dark" : "light";
  }

  function parseColorAlpha(color) {
    if (!color || color === "transparent") return 0;
    const match = color.match(/^rgba?\(([^)]+)\)$/i);
    if (!match) return 0;
    const parts = match[1].split(/[\s,/]+/).filter(Boolean);
    if (parts.length < 4) return 1;
    const alpha = parseFloat(parts[3]);
    return Number.isNaN(alpha) ? 0 : alpha;
  }

  function hasVisiblePaint(el) {
    const style = window.getComputedStyle(el);
    if (style.backgroundImage && style.backgroundImage !== "none") {
      return true;
    }
    return parseColorAlpha(style.backgroundColor) > 0.04;
  }

  function isOversizedOverlayWrapper(el, rect) {
    if (
      rect.width >= window.innerWidth * 0.72 &&
      rect.height >= window.innerHeight * 0.65 &&
      el.matches("[role='menu'], [role='listbox'], div[class*='popover' i], div[class*='dropdown' i], div[class*='modal' i]")
    ) {
      return true;
    }
    return false;
  }

  function isElementHiddenOrCollapsed(el, rect) {
    if (!el.isConnected) return true;
    if (el.hidden || el.closest("[hidden], [aria-hidden='true'], [data-state='closed']")) {
      return true;
    }

    const r = rect || el.getBoundingClientRect();
    if (r.width < 80 || r.height < 28) return true;

    const style = window.getComputedStyle(el);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      style.visibility === "collapse"
    ) {
      return true;
    }

    const opacity = parseFloat(style.opacity);
    if (!Number.isNaN(opacity) && opacity <= 0.02) {
      return true;
    }

    if (style.transform && style.transform.startsWith("matrix(")) {
      const parts = style.transform
        .slice(7, -1)
        .split(",")
        .map((n) => parseFloat(n.trim()));
      if (parts.length === 6) {
        const scaleX = Math.hypot(parts[0], parts[1]);
        const scaleY = Math.hypot(parts[2], parts[3]);
        if (scaleX < 0.05 || scaleY < 0.05) return true;
      }
    }

    return false;
  }

  function hasVisibleContent(el) {
    if (typeof el.innerText === "string" && el.innerText.trim().length > 0) {
      return true;
    }

    const nodes = el.querySelectorAll(CONTENT_CHILD_SELECTOR);
    for (const node of nodes) {
      if (!(node instanceof Element)) continue;
      if (node.closest("[hidden], [aria-hidden='true']")) continue;
      const r = node.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const st = window.getComputedStyle(node);
      if (st.display === "none" || st.visibility === "hidden") continue;
      const op = parseFloat(st.opacity);
      if (!Number.isNaN(op) && op <= 0.02) continue;
      return true;
    }

    return false;
  }

  function isElementRenderable(el, rect) {
    if (isElementHiddenOrCollapsed(el, rect)) return false;
    return hasVisibleContent(el);
  }

  function isEligibleElement(el) {
    if (!(el instanceof HTMLElement)) return false;
    if (EXCLUDED_TAGS.has(el.tagName)) return false;
    if (el.hasAttribute("data-gg-ignore")) return false;
    if (el.isContentEditable) return false;

    // Single-Layer Glass rule: never nest glass inside another glass container
    if (el.parentElement && el.parentElement.closest("[data-gg-glass]")) {
      return false;
    }

    if (
      activeAdapter.skipSelector &&
      (el.matches(activeAdapter.skipSelector) || el.closest(activeAdapter.skipSelector))
    ) {
      return false;
    }

    return true;
  }

  function clearGlassOnElement(el) {
    el.removeAttribute("data-gg-glass");
    el.removeAttribute("data-gg-glass-rounded");
    el.removeAttribute("data-gg-gpu");
    delete el.dataset.ggBaseRole;
  }

  function clearInjectedAttributes() {
    document.querySelectorAll("[data-gg-glass], [data-gg-glass-rounded], [data-gg-gpu]").forEach(clearGlassOnElement);
  }

  function pruneStaleGlass() {
    document.querySelectorAll("[data-gg-glass]").forEach((el) => {
      if (!(el instanceof HTMLElement)) {
        clearGlassOnElement(el);
        return;
      }
      if (!isEligibleElement(el) || !isElementRenderable(el)) {
        clearGlassOnElement(el);
      }
    });
  }

  function markElement(el, role, shouldRound) {
    if (!isEligibleElement(el)) return;
    const rect = el.getBoundingClientRect();
    if (!isElementRenderable(el, rect)) {
      if (el.hasAttribute("data-gg-glass")) {
        clearGlassOnElement(el);
      }
      return;
    }

    // Skip full-page root wrappers and oversized floating overlay wrappers (e.g. Gemini cdk-overlay)
    if (
      !activeAdapter.allowOnly &&
      (isOversizedOverlayWrapper(el, rect) ||
        (rect.width >= window.innerWidth * 0.98 && rect.height >= window.innerHeight * 1.6))
    ) {
      return;
    }

    // Only inject Liquid Glass when the element itself has a painted background (checked before glass is applied).
    // Transparent structural wrappers fall back to native site styling so invisible containers never turn into glass walls.
    if (!el.hasAttribute("data-gg-glass") && !hasVisiblePaint(el)) {
      return;
    }

    if (!el.dataset.ggBaseRole) {
      el.dataset.ggBaseRole = role;
    }
    if (!el.hasAttribute("data-gg-glass")) {
      el.setAttribute("data-gg-glass", role);
    }
    if (shouldRound && rect.width < window.innerWidth * 0.92) {
      el.setAttribute("data-gg-glass-rounded", "true");
    }
  }

  function reconcileTree(root = document) {
    if (!isActive || !root.querySelectorAll) return;

    // 1. Dynamic Glass Lifecycle: remove ghost glass from hidden, collapsed, or emptied containers
    pruneStaleGlass();

    // 2. Apply glass to newly visible / newly inserted matching elements
    if (activeAdapter.elevatedSelector) {
      root.querySelectorAll(activeAdapter.elevatedSelector).forEach((el) => {
        const shouldRound =
          activeAdapter.roundElevated || el.matches("[role='dialog'], [role='menu'], dialog");
        markElement(el, "elevated", shouldRound);
      });
    }

    if (activeAdapter.surfaceSelector) {
      root.querySelectorAll(activeAdapter.surfaceSelector).forEach((el) => {
        markElement(el, "surface", activeAdapter.roundSurface);
      });
    }

    if (window.GGAutoGuard && currentConfig.autoGuardEnabled) {
      window.GGAutoGuard.scheduleAudit();
    }
  }

  function scheduleScan() {
    if (!isActive || scanScheduled) return;
    scanScheduled = true;
    requestAnimationFrame(() => {
      scanScheduled = false;
      reconcileTree(document);
    });
  }

  function onTransitionOrAnimationEnd(event) {
    if (!isActive) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.hasAttribute("data-gg-glass") || target.closest("[data-gg-glass]"))) {
      scheduleScan();
    }
  }

  function startObserver() {
    if (!observer && document.documentElement) {
      observer = new MutationObserver((mutations) => {
        if (!isActive) return;
        for (const m of mutations) {
          if (
            m.type === "attributes" ||
            m.type === "characterData" ||
            (m.addedNodes && m.addedNodes.length > 0) ||
            (m.removedNodes && m.removedNodes.length > 0)
          ) {
            scheduleScan();
            break;
          }
        }
      });
      observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: OBSERVED_ATTRIBUTES,
        characterData: true,
      });
    }

    if (!transitionBound) {
      document.addEventListener("transitionend", onTransitionOrAnimationEnd, true);
      document.addEventListener("animationend", onTransitionOrAnimationEnd, true);
      transitionBound = true;
    }
  }

  function stopObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (transitionBound) {
      document.removeEventListener("transitionend", onTransitionOrAnimationEnd, true);
      document.removeEventListener("animationend", onTransitionOrAnimationEnd, true);
      transitionBound = false;
    }
  }

  function applyConfig(config) {
    currentConfig = {
      ...DEFAULT_CONFIG,
      ...config,
      disabledDomains: Array.isArray(config?.disabledDomains) ? config.disabledDomains : [],
    };

    const hostname = adapters.normalizeHostname(window.location.hostname);
    activeAdapter = adapters.resolveAdapter(hostname);
    const disabled = currentConfig.disabledDomains.includes(hostname);
    const effectiveTheme = resolveTheme(currentConfig.appearanceMode);
    const accentHex =
      currentConfig.accentSource === "custom" && /^#[0-9a-fA-F]{6}$/.test(currentConfig.customAccentHex)
        ? currentConfig.customAccentHex
        : WALLPAPER_ACCENTS[effectiveTheme];

    const root = document.documentElement;
    root.setAttribute("data-gg-theme", effectiveTheme);
    root.setAttribute("data-gg-adapter", activeAdapter.id);
    root.style.setProperty("--gg-accent", accentHex);
    root.style.setProperty("--gg-accent-soft", hexToRgba(accentHex, 0.22));

    if (disabled) {
      isActive = false;
      root.removeAttribute("data-gg-active");
      stopObserver();
      clearInjectedAttributes();
      window.GGAutoGuard?.setEnabled(false);
      return;
    }

    isActive = true;
    root.setAttribute("data-gg-active", "true");
    clearInjectedAttributes();
    window.GGAutoGuard?.setEnabled(Boolean(currentConfig.autoGuardEnabled));
    startObserver();

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => reconcileTree(document), { once: true });
    } else {
      reconcileTree(document);
    }
  }

  async function init() {
    try {
      const stored = await chrome.storage.sync.get(Object.keys(DEFAULT_CONFIG));
      applyConfig(stored);
    } catch {
      applyConfig(DEFAULT_CONFIG);
    }

    chrome.runtime.onMessage.addListener((message) => {
      if (message?.type === "GG_CONFIG_UPDATED" && message.payload) {
        applyConfig(message.payload);
      }
    });

    chrome.storage.onChanged.addListener(async (_changes, areaName) => {
      if (areaName !== "sync") return;
      const latest = await chrome.storage.sync.get(Object.keys(DEFAULT_CONFIG));
      applyConfig(latest);
    });

    mediaDark.addEventListener("change", () => {
      if (currentConfig.appearanceMode === "auto") {
        applyConfig(currentConfig);
      }
    });
  }

  init();
})();
