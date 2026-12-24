(() => {
  "use strict";

  // ── Track Configuration ───────────────────────────────────
  // Place your song file at `audio/kmba.mp3` (exact lowercase match for
  // Linux static hosts like GitHub Pages, Netlify, Vercel, Cloudflare Pages).
  // If you use a different filename or format (e.g. .wav or .m4a), update `audioSrc`.
  const TRACK_CONFIG = {
    title: "KMBA",
    subtitle: "khufiya · Single",
    audioSrc: "audio/kmba.mp3",
  };

  // ── Elements ──────────────────────────────────────────────
  const body = document.body;
  const cdTrigger = document.getElementById("cdTrigger");
  const backToDiscBtn = document.getElementById("backToDiscBtn");
  const playPauseBtn = document.getElementById("playPauseBtn");
  const playerView = document.getElementById("playerView");

  const trackTitleEl = document.getElementById("trackTitle");
  const trackSubtitleEl = document.getElementById("trackSubtitle");
  const audioStatusEl = document.getElementById("audioStatus");

  const progressTrack = document.getElementById("progressTrack");
  const progressFill = document.getElementById("progressFill");
  const progressThumb = document.getElementById("progressThumb");
  const progressTooltip = document.getElementById("progressTooltip");
  const currentTimeEl = document.getElementById("currentTime");
  const durationTimeEl = document.getElementById("durationTime");

  const coverFrame = document.getElementById("coverFrame");
  const artLightbox = document.getElementById("artLightbox");
  const waveformCanvas = document.getElementById("waveformCanvas");

  const audioEl = document.getElementById("audioEl");

  // Apply config
  trackTitleEl.textContent = TRACK_CONFIG.title;
  trackSubtitleEl.textContent = TRACK_CONFIG.subtitle;
  audioEl.src = TRACK_CONFIG.audioSrc;

  // ── State ─────────────────────────────────────────────────
  const state = {
    view: "disc",          // "disc" | "player"
    isPlaying: false,
    artZoom: false,
    duration: 0,
    currentTime: 0,
    isSeeking: false,
    rafId: null,
  };

  // ── Utilities ─────────────────────────────────────────────
  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const whole = Math.floor(seconds);
    const mins = Math.floor(whole / 60);
    const secs = whole % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function showStatus(msg) {
    if (!audioStatusEl) return;
    if (msg) {
      audioStatusEl.textContent = msg;
      audioStatusEl.hidden = false;
    } else {
      audioStatusEl.textContent = "";
      audioStatusEl.hidden = true;
    }
  }

  // ── Web Audio Analyser (subtle live waveform) ─────────────
  // Only attaches MediaElementSource over http(s) so opening index.html
  // directly via file:// never gets muted by browser CORS rules.
  const audioGraph = (() => {
    let ctx = null;
    let analyser = null;
    let mediaSource = null;
    let freqData = null;
    const isHttp = location.protocol === "http:" || location.protocol === "https:";

    function ensure() {
      if (!isHttp) return null;
      if (ctx) return ctx;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.84;
      analyser.connect(ctx.destination);
      freqData = new Uint8Array(analyser.frequencyBinCount);
      return ctx;
    }

    return {
      async connectAndResume(el) {
        if (!isHttp) return;
        const c = ensure();
        if (!c) return;
        if (!mediaSource) {
          try {
            mediaSource = c.createMediaElementSource(el);
            mediaSource.connect(analyser);
          } catch (_) {
            /* Graceful fallback if restricted */
          }
        }
        if (c.state === "suspended") {
          try {
            await c.resume();
          } catch (_) {
            /* ignore */
          }
        }
      },
      getLevels() {
        if (!analyser || !freqData) return null;
        analyser.getByteFrequencyData(freqData);
        return freqData;
      },
    };
  })();

  // ── Subtle Mirrored Waveform Renderer ─────────────────────
  const waveform = (() => {
    const BARS = 44;
    const smoothBars = new Float32Array(BARS);
    const waveCtx = waveformCanvas ? waveformCanvas.getContext("2d") : null;
    let rafId = null;

    function resize() {
      if (!waveformCanvas || !waveCtx) return null;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = waveformCanvas.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      if (waveformCanvas.width !== w * dpr || waveformCanvas.height !== h * dpr) {
        waveformCanvas.width = w * dpr;
        waveformCanvas.height = h * dpr;
      }
      waveCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    }

    function drawFrame(ts) {
      if (!waveCtx || !waveformCanvas) return;
      const dims = resize();
      if (!dims) return;
      const { w, h } = dims;
      const midY = h / 2;
      const gap = w / BARS;
      const barW = Math.max(1.5, Math.min(2.4, gap * 0.34));
      const maxAmp = (h - 4) * 0.48;

      waveCtx.clearRect(0, 0, w, h);

      const freq = state.isPlaying ? audioGraph.getLevels() : null;
      let maxEnergy = 0;
      if (freq) {
        for (let i = 0; i < Math.min(48, freq.length); i++) {
          if (freq[i] > maxEnergy) maxEnergy = freq[i];
        }
      }

      const t = ts * 0.001;
      for (let i = 0; i < BARS; i++) {
        const normPos = i / (BARS - 1);
        const edgeEnv = Math.sin(normPos * Math.PI);
        const distFromCenter = Math.abs(normPos - 0.5) * 2;

        let target = 0.03;
        if (state.isPlaying) {
          if (freq && maxEnergy > 4) {
            const bin = Math.min(freq.length - 1, Math.floor(distFromCenter * 38) + 1);
            const raw = freq[bin] / 255;
            const neighbor = freq[Math.min(freq.length - 1, bin + 1)] / 255;
            const blended = raw * 0.72 + neighbor * 0.28;
            const shimmer = 0.05 * Math.abs(Math.sin(t * 2.1 + i * 0.38));
            target = clamp((blended * 0.94 + shimmer) * (0.28 + 0.72 * edgeEnv), 0.06, 0.96);
          } else {
            // Soft motion fallback when running over file:// without AnalyserNode
            const wave =
              0.22 * Math.abs(Math.sin(t * 2.0 + i * 0.32)) +
              0.12 * Math.abs(Math.sin(t * 3.1 - i * 0.21));
            target = clamp(wave * (0.24 + 0.76 * edgeEnv), 0.06, 0.68);
          }
        }

        const lerp = target > smoothBars[i] ? 0.22 : 0.09;
        smoothBars[i] += (target - smoothBars[i]) * lerp;

        const barH = Math.max(2, smoothBars[i] * maxAmp * 2);
        const x = i * gap + (gap - barW) / 2;
        const y = midY - barH / 2;
        const alpha = state.isPlaying
          ? 0.24 + smoothBars[i] * 0.52 * (0.45 + 0.55 * edgeEnv)
          : 0.28 * (0.4 + 0.6 * edgeEnv);

        waveCtx.fillStyle = `rgba(232, 225, 213, ${alpha.toFixed(3)})`;
        waveCtx.beginPath();
        if (waveCtx.roundRect) {
          waveCtx.roundRect(x, y, barW, barH, barW / 2);
        } else {
          waveCtx.rect(x, y, barW, barH);
        }
        waveCtx.fill();
      }

      const settled =
        !state.isPlaying && smoothBars.every((v) => Math.abs(v - 0.03) < 0.006);
      if (!settled) {
        rafId = requestAnimationFrame(drawFrame);
      } else {
        rafId = null;
      }
    }

    window.addEventListener("resize", () => {
      if (!rafId) rafId = requestAnimationFrame(drawFrame);
    });

    return {
      wake() {
        if (!rafId) {
          rafId = requestAnimationFrame(drawFrame);
        }
      },
    };
  })();

  // ── UI Rendering ──────────────────────────────────────────
  function renderProgress(ratioOverride) {
    const hasDuration = state.duration > 0;
    const ratio =
      typeof ratioOverride === "number"
        ? clamp(ratioOverride, 0, 1)
        : hasDuration
          ? clamp(state.currentTime / state.duration, 0, 1)
          : 0;
    const pct = `${(ratio * 100).toFixed(3)}%`;

    progressFill.style.width = pct;
    progressThumb.style.left = pct;

    const displayedTime = hasDuration ? ratio * state.duration : 0;
    currentTimeEl.textContent = formatTime(displayedTime);
    durationTimeEl.textContent = hasDuration ? formatTime(state.duration) : "--:--";

    progressTrack.setAttribute("aria-valuemax", String(Math.round(state.duration)));
    progressTrack.setAttribute("aria-valuenow", String(Math.round(displayedTime)));
    progressTrack.setAttribute(
      "aria-valuetext",
      hasDuration
        ? `${formatTime(displayedTime)} of ${formatTime(state.duration)}`
        : formatTime(displayedTime)
    );
  }

  function syncPlayStateUI() {
    body.setAttribute("data-playing", String(state.isPlaying));
    playPauseBtn.setAttribute(
      "aria-label",
      state.isPlaying ? `Pause ${TRACK_CONFIG.title}` : `Play ${TRACK_CONFIG.title}`
    );
  }

  function setArtZoom(open) {
    state.artZoom = Boolean(open);
    body.setAttribute("data-art-zoom", String(state.artZoom));
    if (artLightbox) {
      artLightbox.setAttribute("aria-hidden", String(!state.artZoom));
    }
  }

  function setView(viewName) {
    state.view = viewName;
    body.setAttribute("data-view", viewName);
    const isPlayer = viewName === "player";
    playerView.setAttribute("aria-hidden", String(!isPlayer));
    backToDiscBtn.tabIndex = isPlayer ? 0 : -1;
    cdTrigger.tabIndex = isPlayer ? -1 : 0;
    if (!isPlayer && state.artZoom) {
      setArtZoom(false);
    }
    if (isPlayer) {
      waveform.wake();
    }
  }

  // ── Playback Loop (Smooth 60fps progress updates) ─────────
  function startTickLoop() {
    cancelAnimationFrame(state.rafId);

    function tick() {
      if (!state.isPlaying) return;
      if (!state.isSeeking) {
        state.currentTime = audioEl.currentTime || 0;
        if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
          state.duration = audioEl.duration;
        }
        renderProgress();
      }
      state.rafId = requestAnimationFrame(tick);
    }

    state.rafId = requestAnimationFrame(tick);
  }

  async function startPlayback() {
    showStatus("");
    await audioGraph.connectAndResume(audioEl);
    try {
      await audioEl.play();
      state.isPlaying = true;
      syncPlayStateUI();
      waveform.wake();
      startTickLoop();
    } catch (_) {
      state.isPlaying = false;
      syncPlayStateUI();
      waveform.wake();
      if (audioEl.error || audioEl.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
        showStatus(`Audio file missing — add your track at ${TRACK_CONFIG.audioSrc}`);
      } else {
        showStatus("Press play to start audio.");
      }
    }
  }

  function pausePlayback() {
    state.isPlaying = false;
    syncPlayStateUI();
    cancelAnimationFrame(state.rafId);
    audioEl.pause();
    waveform.wake();
  }

  function togglePlayback() {
    if (state.isPlaying) {
      pausePlayback();
    } else {
      startPlayback();
    }
  }

  function seekToRatio(ratio) {
    if (state.duration <= 0) return;
    const clamped = clamp(ratio, 0, 1);
    const target = clamped * state.duration;
    state.currentTime = target;
    try {
      audioEl.currentTime = target;
    } catch (_) {
      /* Wait until media metadata is ready */
    }
    renderProgress(clamped);
  }

  // ── Audio Events ──────────────────────────────────────────
  audioEl.addEventListener("loadedmetadata", () => {
    if (Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
      state.duration = audioEl.duration;
      showStatus("");
      renderProgress();
    }
  });

  audioEl.addEventListener("canplay", () => {
    showStatus("");
  });

  audioEl.addEventListener("ended", () => {
    state.currentTime = 0;
    pausePlayback();
    renderProgress(0);
  });

  audioEl.addEventListener("error", () => {
    state.isPlaying = false;
    syncPlayStateUI();
    waveform.wake();
    showStatus(`Audio file missing — add your track at ${TRACK_CONFIG.audioSrc}`);
  });

  // ── Core Interactions ─────────────────────────────────────
  cdTrigger.addEventListener("click", () => {
    setView("player");
    startPlayback();
  });

  backToDiscBtn.addEventListener("click", () => {
    setArtZoom(false);
    pausePlayback();
    setView("disc");
  });

  playPauseBtn.addEventListener("click", togglePlayback);

  if (coverFrame) {
    coverFrame.addEventListener("click", () => setArtZoom(true));
    coverFrame.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setArtZoom(true);
      }
    });
  }

  if (artLightbox) {
    artLightbox.addEventListener("click", () => setArtZoom(false));
  }

  // ── Seek Bar Pointer & Keyboard Scrubbing ─────────────────
  function ratioFromPointer(clientX) {
    const rect = progressTrack.getBoundingClientRect();
    return clamp((clientX - rect.left) / Math.max(rect.width, 1), 0, 1);
  }

  function updateTooltip(ratio) {
    if (state.duration <= 0) return;
    progressTooltip.style.left = `${(ratio * 100).toFixed(2)}%`;
    progressTooltip.textContent = formatTime(ratio * state.duration);
  }

  progressTrack.addEventListener("pointerenter", (e) => {
    updateTooltip(ratioFromPointer(e.clientX));
  });

  progressTrack.addEventListener("pointermove", (e) => {
    const ratio = ratioFromPointer(e.clientX);
    updateTooltip(ratio);
    if (state.isSeeking && state.duration > 0) {
      state.currentTime = ratio * state.duration;
      renderProgress(ratio);
    }
  });

  progressTrack.addEventListener("pointerdown", (e) => {
    if (state.duration <= 0) return;
    e.preventDefault();
    state.isSeeking = true;
    progressTrack.classList.add("is-seeking");
    progressTrack.setPointerCapture(e.pointerId);
    const ratio = ratioFromPointer(e.clientX);
    updateTooltip(ratio);
    state.currentTime = ratio * state.duration;
    renderProgress(ratio);
  });

  progressTrack.addEventListener("pointerup", (e) => {
    if (!state.isSeeking) return;
    state.isSeeking = false;
    progressTrack.classList.remove("is-seeking");
    try {
      progressTrack.releasePointerCapture(e.pointerId);
    } catch (_) {
      /* ignore */
    }
    seekToRatio(ratioFromPointer(e.clientX));
  });

  progressTrack.addEventListener("pointercancel", () => {
    state.isSeeking = false;
    progressTrack.classList.remove("is-seeking");
    renderProgress();
  });

  progressTrack.addEventListener("keydown", (e) => {
    if (state.duration <= 0) return;
    const step = 5 / state.duration;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      seekToRatio(state.currentTime / state.duration + step);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      seekToRatio(state.currentTime / state.duration - step);
    } else if (e.key === "Home") {
      e.preventDefault();
      seekToRatio(0);
    } else if (e.key === "End") {
      e.preventDefault();
      seekToRatio(1);
    }
  });

  // Global keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;

    if (e.key === "Escape" && state.artZoom) {
      e.preventDefault();
      setArtZoom(false);
    } else if (e.code === "Space" && state.view === "player" && !state.artZoom) {
      e.preventDefault();
      togglePlayback();
    } else if (e.key === "Escape" && state.view === "player") {
      pausePlayback();
      setView("disc");
    }
  });

  // ── Boot ──────────────────────────────────────────────────
  renderProgress(0);
  syncPlayStateUI();
  waveform.wake();
})();
