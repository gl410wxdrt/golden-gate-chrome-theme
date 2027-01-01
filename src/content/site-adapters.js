(() => {
  if (window.GGSiteAdapters) return;

  const DEFAULT_ELEVATED = [
    "header",
    "nav",
    "[role='banner']",
    "[role='navigation']",
    "[role='dialog']",
    "[role='menu']",
    "[role='listbox']",
    "dialog",
    "aside",
  ].join(",");

  const DEFAULT_SURFACE = [
    "article",
    "section[class*='card' i]",
    "div[class*='card' i]",
    "div[class*='navbar' i]",
    "div[class*='topbar' i]",
    "div[class*='modal' i]",
    "div[class*='popover' i]",
    "div[class*='dropdown' i]",
  ].join(",");

  const ADAPTERS = [
    {
      id: "youtube",
      match: (hostname) => hostname === "youtube.com" || hostname.endsWith(".youtube.com"),
      // Only apply Liquid Glass to the opened 3-line hamburger drawer, dropdowns, and dialogs
      allowOnly: true,
      elevatedSelector: [
        "tp-yt-iron-dropdown",
        "[role='dialog']",
      ].join(","),
      surfaceSelector: "",
      skipSelector: [
        "ytd-mini-guide-renderer",
        "ytd-guide-entry-renderer",
        "ytd-playlist-panel-renderer",
        "ytd-playlist-panel-video-renderer",
        "ytd-compact-video-renderer",
        "ytd-rich-item-renderer",
        "ytd-video-renderer",
        "ytd-watch-next-secondary-results-renderer",
        "#secondary",
        "#related",
        "#playlist",
        ".ytp-chrome-bottom",
        ".html5-video-player",
        "#movie_player",
      ].join(","),
      roundElevated: false,
      roundSurface: false,
    },
    {
      id: "gmail",
      match: (hostname) => hostname === "mail.google.com",
      // Respect user's custom Gmail theme: only style search bar and dialogs
      allowOnly: true,
      elevatedSelector: [
        "form[role='search']",
        "[role='dialog']",
        "[role='alertdialog']",
      ].join(","),
      surfaceSelector: "",
      skipSelector: "",
      roundElevated: true,
      roundSurface: false,
    },
    {
      id: "default",
      match: () => true,
      allowOnly: false,
      elevatedSelector: DEFAULT_ELEVATED,
      surfaceSelector: DEFAULT_SURFACE,
      skipSelector: "",
      roundElevated: false,
      roundSurface: true,
    },
  ];

  function normalizeHostname(hostname) {
    return String(hostname || "").toLowerCase().replace(/^www\./, "");
  }

  function resolveAdapter(hostname) {
    const clean = normalizeHostname(hostname);
    return ADAPTERS.find((adapter) => adapter.match(clean)) || ADAPTERS[ADAPTERS.length - 1];
  }

  window.GGSiteAdapters = {
    normalizeHostname,
    resolveAdapter,
  };
})();
