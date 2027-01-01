export const DEFAULT_CONFIG = Object.freeze({
  appearanceMode: "auto", // "auto" | "light" | "dark"
  accentSource: "wallpaper", // "wallpaper" | "custom"
  customAccentHex: "#0A84FF",
  disabledDomains: [],
  wallpaperPreset: "golden-gate-auto",
  videoAmbientGlow: true,
  autoGuardEnabled: true,
});

export const THEME_TOKENS = Object.freeze({
  light: {
    glassBg: "rgba(255, 255, 255, 0.24)",
    glassBgElevated: "rgba(255, 255, 255, 0.36)",
    glassScrim: "rgba(255, 255, 255, 0.62)",
    glassBlur: "18px",
    glassBlurClamped: "8px",
    glassBorderOuter: "rgba(20, 24, 34, 0.14)",
    glassHighlight: "rgba(255, 255, 255, 0.68)",
    wallpaperAccent: "#E07A2E",
    textPrimary: "#141822",
    textSecondary: "rgba(20, 24, 34, 0.68)",
  },
  dark: {
    glassBg: "rgba(18, 22, 32, 0.28)",
    glassBgElevated: "rgba(28, 34, 48, 0.40)",
    glassScrim: "rgba(12, 16, 24, 0.66)",
    glassBlur: "20px",
    glassBlurClamped: "8px",
    glassBorderOuter: "rgba(0, 0, 0, 0.42)",
    glassHighlight: "rgba(255, 255, 255, 0.22)",
    wallpaperAccent: "#409CFF",
    textPrimary: "#F5F7FC",
    textSecondary: "rgba(245, 247, 252, 0.68)",
  },
});

export const MACOS_ACCENT_PRESETS = Object.freeze([
  { id: "blue", label: "Blue", hex: "#0A84FF" },
  { id: "sunset", label: "Sunset", hex: "#E07A2E" },
  { id: "purple", label: "Purple", hex: "#BF5AF2" },
  { id: "pink", label: "Pink", hex: "#FF375F" },
  { id: "red", label: "Red", hex: "#FF453A" },
  { id: "yellow", label: "Yellow", hex: "#FFD60A" },
  { id: "green", label: "Green", hex: "#30D158" },
  { id: "graphite", label: "Graphite", hex: "#8E8E93" },
]);

export const AUTO_GUARD_THRESHOLDS = Object.freeze({
  minContrastRatioNormalText: 4.5,
  minContrastRatioLargeText: 3.0,
  maxActiveBackdropNodes: 16,
  clampedBlurPx: 8,
});

export function hexToRgba(hex, alpha = 0.2) {
  const normalized = String(hex || "").replace("#", "").trim();
  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    return `rgba(10, 132, 255, ${alpha})`;
  }
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function resolveEffectiveTheme(appearanceMode, prefersDark) {
  if (appearanceMode === "light" || appearanceMode === "dark") {
    return appearanceMode;
  }
  return prefersDark ? "dark" : "light";
}

export function resolveAccentHex(config, effectiveTheme, extractedAccents = null) {
  if (config?.accentSource === "custom" && /^#[0-9a-fA-F]{6}$/.test(config.customAccentHex)) {
    return config.customAccentHex;
  }
  if (effectiveTheme === "light" && extractedAccents?.light) {
    return extractedAccents.light;
  }
  if (effectiveTheme === "dark" && extractedAccents?.dark) {
    return extractedAccents.dark;
  }
  return THEME_TOKENS[effectiveTheme]?.wallpaperAccent ?? THEME_TOKENS.dark.wallpaperAccent;
}
