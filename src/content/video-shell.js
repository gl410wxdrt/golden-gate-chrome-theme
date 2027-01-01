(() => {
  const DEFAULT_CONFIG = {
    appearanceMode: "auto",
    disabledDomains: [],
    videoAmbientGlow: true,
  };

  const MIN_WIDTH = 300;
  const MIN_HEIGHT = 180;
  const SAMPLE_INTERVAL_MS = 1200;

  const ICONS = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
    volume: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"/></svg>',
    mute: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3z"/></svg>',
    fullscreen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>',
  };

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const attached = new WeakMap();
  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = 16;
  sampleCanvas.height = 9;
  const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });

  let currentConfig = { ...DEFAULT_CONFIG };
  let isActive = false;
  let observer = null;
  let glowTimer = null;

  function normalizeHostname(hostname) {
    return String(hostname || "").toLowerCase().replace(/^www\./, "");
  }

  function isCustomPlayerSite(container) {
    const h = normalizeHostname(window.location.hostname);
    if (h === "youtube.com" || h.endsWith(".youtube.com")) return true;
    return Boolean(container.matches("#movie_player, .html5-video-player") || container.querySelector(".ytp-chrome-bottom"));
  }

  function computeProgressRatio(currentTime, duration) {
    if (!Number.isFinite(duration) || duration <= 0 || !Number.isFinite(currentTime)) {
      return 0;
    }
    return Math.min(1, Math.max(0, currentTime / duration));
  }

  function computeSeekRatioFromPointer(clientX, barLeft, barWidth) {
    if (!Number.isFinite(clientX) || !Number.isFinite(barLeft) || !Number.isFinite(barWidth) || barWidth <= 0) {
      return 0;
    }
    return Math.min(1, Math.max(0, (clientX - barLeft) / barWidth));
  }

  function isYouTubeAdOrLive(video, container) {
    if (!Number.isFinite(video.duration) || video.duration <= 0) return true;
    return (
      container.classList.contains("ad-showing") ||
      container.classList.contains("ytp-live")
    );
  }

  function attachYouTubeProgressSync(video, container) {
    let rafId = null;
    let isDragging = false;
    let destroyed = false;

    const getElements = () => ({
      progressBar: container.querySelector(".ytp-progress-bar"),
      scrubber: container.querySelector(".ytp-scrubber-container"),
      barContainer: container.querySelector(".ytp-progress-bar-container"),
      playProgress: container.querySelector(".ytp-progress-list > .ytp-play-progress"),
    });

    const restoreNativeTransforms = () => {
      const { scrubber, playProgress } = getElements();
      if (scrubber instanceof HTMLElement) scrubber.style.removeProperty("transform");
      if (playProgress instanceof HTMLElement) playProgress.style.removeProperty("transform");
    };

    const syncAtRatio = (ratio) => {
      const { progressBar, scrubber, playProgress } = getElements();
      if (!(progressBar instanceof HTMLElement) || !(scrubber instanceof HTMLElement)) return;
      const barWidth = progressBar.getBoundingClientRect().width;
      if (barWidth <= 0) return;

      const px = ratio * barWidth;
      scrubber.style.setProperty("transform", `translateX(${px.toFixed(2)}px)`, "important");

      if (playProgress instanceof HTMLElement && !container.querySelector(".ytp-chapter-hover-container")) {
        playProgress.style.setProperty("transform", `scaleX(${ratio.toFixed(5)})`, "important");
      }
    };

    const syncNow = () => {
      if (destroyed) return;
      if (isYouTubeAdOrLive(video, container)) {
        restoreNativeTransforms();
        return;
      }
      syncAtRatio(computeProgressRatio(video.currentTime, video.duration));
    };

    const seekToPointer = (clientX) => {
      const { progressBar } = getElements();
      if (!(progressBar instanceof HTMLElement)) return false;
      const rect = progressBar.getBoundingClientRect();
      if (rect.width <= 0) return false;
      const ratio = computeSeekRatioFromPointer(clientX, rect.left, rect.width);
      video.currentTime = ratio * video.duration;
      syncAtRatio(ratio);
      return true;
    };

    const tick = () => {
      if (destroyed) return;
      if (!isDragging) syncNow();
      if (!video.paused && !video.ended) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const startLoop = () => {
      if (rafId === null && !destroyed) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onPointerDown = (e) => {
      if (e.button !== 0 || isYouTubeAdOrLive(video, container)) return;
      if (!(e.target instanceof Element) || !e.target.closest(".ytp-progress-bar-container")) return;
      isDragging = true;
      if (seekToPointer(e.clientX)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onPointerMove = (e) => {
      if (!isDragging || isYouTubeAdOrLive(video, container)) return;
      if ((e.buttons & 1) === 0) {
        isDragging = false;
        syncNow();
        return;
      }
      if (seekToPointer(e.clientX)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onPointerUp = (e) => {
      if (!isDragging) return;
      isDragging = false;
      if (!isYouTubeAdOrLive(video, container)) {
        seekToPointer(e.clientX);
      }
      requestAnimationFrame(syncNow);
    };

    const onClick = (e) => {
      if (isYouTubeAdOrLive(video, container)) return;
      if (!(e.target instanceof Element) || !e.target.closest(".ytp-progress-bar-container")) return;
      if (seekToPointer(e.clientX)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onResize = () => syncNow();
    let resizeObserver = null;
    const { barContainer } = getElements();
    if (typeof ResizeObserver === "function" && barContainer) {
      resizeObserver = new ResizeObserver(onResize);
      resizeObserver.observe(barContainer);
    }

    video.addEventListener("play", startLoop);
    video.addEventListener("playing", startLoop);
    video.addEventListener("timeupdate", syncNow);
    video.addEventListener("seeking", syncNow);
    video.addEventListener("seeked", syncNow);
    video.addEventListener("loadedmetadata", syncNow);
    video.addEventListener("durationchange", syncNow);
    container.addEventListener("pointerdown", onPointerDown, true);
    container.addEventListener("click", onClick, true);
    window.addEventListener("pointermove", onPointerMove, true);
    window.addEventListener("pointerup", onPointerUp, true);
    window.addEventListener("resize", onResize);

    if (!video.paused && !video.ended) {
      startLoop();
    } else {
      syncNow();
    }

    return () => {
      destroyed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      video.removeEventListener("play", startLoop);
      video.removeEventListener("playing", startLoop);
      video.removeEventListener("timeupdate", syncNow);
      video.removeEventListener("seeking", syncNow);
      video.removeEventListener("seeked", syncNow);
      video.removeEventListener("loadedmetadata", syncNow);
      video.removeEventListener("durationchange", syncNow);
      container.removeEventListener("pointerdown", onPointerDown, true);
      container.removeEventListener("click", onClick, true);
      window.removeEventListener("pointermove", onPointerMove, true);
      window.removeEventListener("pointerup", onPointerUp, true);
      window.removeEventListener("resize", onResize);
      restoreNativeTransforms();
    };
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const total = Math.floor(seconds);
    const hrs = Math.floor(total / 3600);
    const mins = Math.floor((total % 3600) / 60);
    const secs = total % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${mins}:${String(secs).padStart(2, "0")}`;
  }

  function findPlayerContainer(video) {
    const known = video.closest("#movie_player, .html5-video-player, [data-gg-player]");
    if (known instanceof HTMLElement) return known;
    return video.parentElement instanceof HTMLElement ? video.parentElement : null;
  }

  function sampleEdgeColor(video) {
    if (!sampleCtx || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      return null;
    }
    try {
      sampleCtx.drawImage(video, 0, 0, sampleCanvas.width, sampleCanvas.height);
      const data = sampleCtx.getImageData(0, 0, sampleCanvas.width, sampleCanvas.height).data;
      let r = 0;
      let g = 0;
      let b = 0;
      let count = 0;
      const w = sampleCanvas.width;
      const h = sampleCanvas.height;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (x === 0 || x === w - 1 || y === 0 || y === h - 1) {
            const idx = (y * w + x) * 4;
            r += data[idx];
            g += data[idx + 1];
            b += data[idx + 2];
            count += 1;
          }
        }
      }
      if (count === 0) return null;
      return `rgba(${Math.round(r / count)}, ${Math.round(g / count)}, ${Math.round(b / count)}, 0.85)`;
    } catch {
      return null;
    }
  }

  function updateFullscreenState(container) {
    const fsEl = document.fullscreenElement || document.webkitFullscreenElement;
    const isFs = Boolean(fsEl && (fsEl === container || container.contains(fsEl) || fsEl.contains(container)));
    container.classList.toggle("gg-is-fullscreen", isFs);
  }

  function buildPillController(video, container) {
    const pill = document.createElement("div");
    pill.className = "gg-video-pill";
    pill.setAttribute("role", "group");
    pill.setAttribute("aria-label", "Kontrol pemutar video Golden Gate");

    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "gg-pill-btn";
    playBtn.setAttribute("aria-label", "Putar atau jeda");

    const currentTimeEl = document.createElement("span");
    currentTimeEl.className = "gg-pill-time";
    currentTimeEl.textContent = "0:00";

    const scrubber = document.createElement("input");
    scrubber.type = "range";
    scrubber.className = "gg-pill-scrubber";
    scrubber.min = "0";
    scrubber.max = "100";
    scrubber.step = "0.1";
    scrubber.value = "0";
    scrubber.setAttribute("aria-label", "Posisi waktu video");

    const durationEl = document.createElement("span");
    durationEl.className = "gg-pill-time";
    durationEl.textContent = "0:00";

    const muteBtn = document.createElement("button");
    muteBtn.type = "button";
    muteBtn.className = "gg-pill-btn";
    muteBtn.setAttribute("aria-label", "Bisukan atau nyalakan suara");

    const fsBtn = document.createElement("button");
    fsBtn.type = "button";
    fsBtn.className = "gg-pill-btn";
    fsBtn.setAttribute("aria-label", "Layar penuh");
    fsBtn.innerHTML = ICONS.fullscreen;

    pill.append(playBtn, currentTimeEl, scrubber, durationEl, muteBtn, fsBtn);

    const syncUI = () => {
      playBtn.innerHTML = video.paused ? ICONS.play : ICONS.pause;
      muteBtn.innerHTML = video.muted || video.volume === 0 ? ICONS.mute : ICONS.volume;
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
      durationEl.textContent = formatTime(dur);
      currentTimeEl.textContent = formatTime(video.currentTime);
      scrubber.value = dur > 0 ? String((video.currentTime / dur) * 100) : "0";
      pill.classList.toggle("gg-pill-pinned", video.paused && video.currentTime > 0);
    };

    playBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (video.paused) {
        video.play().catch(() => {});
      } else {
        video.pause();
      }
      syncUI();
    });

    muteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      video.muted = !video.muted;
      syncUI();
    });

    scrubber.addEventListener("input", (e) => {
      e.stopPropagation();
      const dur = Number.isFinite(video.duration) ? video.duration : 0;
      if (dur > 0) {
        video.currentTime = (Number(scrubber.value) / 100) * dur;
      }
    });

    fsBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      } else {
        container.requestFullscreen?.().catch(() => {});
      }
    });

    const events = ["play", "pause", "timeupdate", "durationchange", "volumechange", "loadedmetadata"];
    for (const ev of events) {
      video.addEventListener(ev, syncUI);
    }

    syncUI();

    return {
      pill,
      cleanup: () => {
        for (const ev of events) {
          video.removeEventListener(ev, syncUI);
        }
        pill.remove();
      },
    };
  }

  function enhanceVideo(video) {
    if (!isActive || attached.has(video)) return;
    const rect = video.getBoundingClientRect();
    if (rect.width < MIN_WIDTH || rect.height < MIN_HEIGHT) return;

    const container = findPlayerContainer(video);
    if (!container) return;

    container.setAttribute("data-gg-video-shell", "true");
    video.classList.add("gg-video-target");
    container.classList.toggle("gg-glow-off", !currentConfig.videoAmbientGlow || reducedMotion.matches);

    const glow = document.createElement("div");
    glow.className = "gg-ambient-glow";
    glow.setAttribute("aria-hidden", "true");
    container.prepend(glow);

    // On YouTube/custom players, style the native control bar via CSS and sync scrubber pixel position
    // to real video.currentTime / video.duration * live progressBar.width (eliminating cached-width drift).
    const skipCustomPill = isCustomPlayerSite(container);
    let cleanupPill = () => {};

    if (!skipCustomPill) {
      const built = buildPillController(video, container);
      container.appendChild(built.pill);
      cleanupPill = built.cleanup;
    } else {
      cleanupPill = attachYouTubeProgressSync(video, container);
    }

    const onFsChange = () => updateFullscreenState(container);
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    updateFullscreenState(container);

    attached.set(video, {
      video,
      container,
      glow,
      cleanup: () => {
        document.removeEventListener("fullscreenchange", onFsChange);
        document.removeEventListener("webkitfullscreenchange", onFsChange);
        cleanupPill();
        glow.remove();
        video.classList.remove("gg-video-target");
        container.removeAttribute("data-gg-video-shell");
        container.classList.remove("gg-glow-off", "gg-is-fullscreen");
      },
    });
  }

  function scanVideos() {
    if (!isActive) return;
    document.querySelectorAll("video").forEach((video) => enhanceVideo(video));
  }

  function updateAmbientGlows() {
    if (!isActive || !currentConfig.videoAmbientGlow || reducedMotion.matches) return;
    document.querySelectorAll("video.gg-video-target").forEach((video) => {
      const entry = attached.get(video);
      if (!entry || video.paused || video.ended) return;
      const color = sampleEdgeColor(video);
      if (color) {
        entry.glow.style.setProperty("--gg-glow-color", color);
      } else {
        entry.glow.style.removeProperty("--gg-glow-color");
      }
    });
  }

  function syncGlowSetting() {
    const off = !currentConfig.videoAmbientGlow || reducedMotion.matches;
    document.querySelectorAll("[data-gg-video-shell='true']").forEach((container) => {
      container.classList.toggle("gg-glow-off", off);
    });
  }

  function startWatching() {
    if (!observer && document.documentElement) {
      observer = new MutationObserver(() => {
        if (isActive) scanVideos();
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
    if (!glowTimer) {
      glowTimer = window.setInterval(updateAmbientGlows, SAMPLE_INTERVAL_MS);
    }
    scanVideos();
  }

  function stopWatching() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
    if (glowTimer) {
      window.clearInterval(glowTimer);
      glowTimer = null;
    }
    document.querySelectorAll("video.gg-video-target").forEach((video) => {
      const entry = attached.get(video);
      if (entry) {
        entry.cleanup();
        attached.delete(video);
      }
    });
  }

  function applyConfig(config) {
    currentConfig = {
      ...DEFAULT_CONFIG,
      ...config,
      disabledDomains: Array.isArray(config?.disabledDomains) ? config.disabledDomains : [],
    };
    const hostname = normalizeHostname(window.location.hostname);
    const disabled = currentConfig.disabledDomains.includes(hostname);

    if (disabled) {
      isActive = false;
      stopWatching();
      return;
    }

    isActive = true;
    startWatching();
    syncGlowSetting();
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

    reducedMotion.addEventListener("change", syncGlowSetting);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
