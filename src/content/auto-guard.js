(() => {
  if (window.GGAutoGuard) return;

  const MIN_CONTRAST_NORMAL = 4.5;
  const MIN_CONTRAST_LARGE = 3.0;
  const MAX_ACTIVE_BACKDROP_NODES = 16;

  const PRIORITY_SELECTOR = "header, nav, [role='banner'], [role='dialog'], dialog, aside";
  const reducedTransparency = window.matchMedia("(prefers-reduced-transparency: reduce)");

  let rafId = null;
  let enabled = true;

  function parseRgba(colorStr) {
    if (!colorStr || colorStr === "transparent") return null;
    const match = colorStr.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?\s*\)/i);
    if (!match) return null;
    return {
      r: Math.min(255, Math.max(0, Number(match[1]))),
      g: Math.min(255, Math.max(0, Number(match[2]))),
      b: Math.min(255, Math.max(0, Number(match[3]))),
      a: match[4] !== undefined ? Math.min(1, Math.max(0, Number(match[4]))) : 1,
    };
  }

  function composite(fg, bg) {
    const a = fg.a + bg.a * (1 - fg.a);
    if (a <= 0) return { r: 255, g: 255, b: 255, a: 1 };
    return {
      r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
      g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
      b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
      a,
    };
  }

  function relativeLuminance({ r, g, b }) {
    const channel = (v) => {
      const s = v / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  }

  function contrastRatio(c1, c2) {
    const l1 = relativeLuminance(c1);
    const l2 = relativeLuminance(c2);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  }

  function resolveEffectiveBackground(el) {
    const layers = [];
    let current = el;
    while (current && current !== document.documentElement.parentNode) {
      const bg = parseRgba(getComputedStyle(current).backgroundColor);
      if (bg && bg.a > 0) {
        layers.push(bg);
        if (bg.a >= 0.99) break;
      }
      current = current.parentElement;
    }

    const theme = document.documentElement.getAttribute("data-gg-theme");
    const base = theme === "light" ? { r: 245, g: 247, b: 250, a: 1 } : { r: 16, g: 20, b: 28, a: 1 };

    let result = base;
    for (let i = layers.length - 1; i >= 0; i--) {
      result = composite(layers[i], result);
    }
    return result;
  }

  function isInViewport(el) {
    const rect = el.getBoundingClientRect();
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      rect.bottom > 0 &&
      rect.right > 0 &&
      rect.top < window.innerHeight &&
      rect.left < window.innerWidth
    );
  }

  function needsContrastGuard(el) {
    if (reducedTransparency.matches) return true;

    const style = getComputedStyle(el);
    const fg = parseRgba(style.color);
    if (!fg) return false;

    const fontSize = parseFloat(style.fontSize) || 14;
    const fontWeight = parseInt(style.fontWeight, 10) || 400;
    const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
    const threshold = isLarge ? MIN_CONTRAST_LARGE : MIN_CONTRAST_NORMAL;

    const bg = resolveEffectiveBackground(el);
    const blendedFg = composite(fg, bg);
    const ratio = contrastRatio(blendedFg, bg);

    return ratio < threshold;
  }

  function audit() {
    if (!enabled) return;

    const nodes = [...document.querySelectorAll("[data-gg-glass]")];
    const visible = nodes.filter(isInViewport);

    // Prioritize structural overlays for full blur budget
    visible.sort((a, b) => {
      const aP = a.matches(PRIORITY_SELECTOR) ? 1 : 0;
      const bP = b.matches(PRIORITY_SELECTOR) ? 1 : 0;
      return bP - aP;
    });

    let activeBackdropCount = 0;

    for (const el of visible) {
      const baseRole = el.dataset.ggBaseRole || "surface";

      if (needsContrastGuard(el)) {
        el.setAttribute("data-gg-glass", "guard");
      } else {
        el.setAttribute("data-gg-glass", baseRole);
      }

      if (activeBackdropCount >= MAX_ACTIVE_BACKDROP_NODES) {
        el.setAttribute("data-gg-gpu", "clamped");
      } else {
        el.removeAttribute("data-gg-gpu");
        activeBackdropCount += 1;
      }
    }
  }

  function scheduleAudit() {
    if (!enabled || rafId !== null) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      audit();
    });
  }

  function setEnabled(nextEnabled) {
    enabled = Boolean(nextEnabled);
    if (!enabled) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      document.querySelectorAll("[data-gg-glass]").forEach((el) => {
        if (el.dataset.ggBaseRole) {
          el.setAttribute("data-gg-glass", el.dataset.ggBaseRole);
        }
        el.removeAttribute("data-gg-gpu");
      });
    } else {
      scheduleAudit();
    }
  }

  window.addEventListener("scroll", scheduleAudit, { passive: true });
  window.addEventListener("resize", scheduleAudit, { passive: true });
  reducedTransparency.addEventListener("change", scheduleAudit);

  window.GGAutoGuard = {
    audit,
    scheduleAudit,
    setEnabled,
  };
})();
