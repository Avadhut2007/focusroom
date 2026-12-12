
/**
 * FocusRoom Application Controller
 * Pomodoro timer, ambient sound mixer, presets, tasks and persistence.
 */

(() => {
  "use strict";

  const STORAGE_KEY = "focusroom_state_v1";
  const RING_RADIUS = 114;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

  // Ten ready-made sound combinations.
  const PRESETS = {
    rainy: { rain: 0.55, lofi: 0.28 },
    cozy: { fire: 0.50, rain: 0.35, wind: 0.20 },
    deep: { brown: 0.65 },
    ocean: { ocean: 0.45, stream: 0.30, brown: 0.20 },
    forest: { birds: 0.35, stream: 0.40, wind: 0.20 },
    journey: { train: 0.35, rain: 0.25, brown: 0.25 },
    coding: { cafe: 0.35, typing: 0.30, brown: 0.20 },
    storm: { thunder: 0.40, rain: 0.50, brown: 0.20 },
    creative: { lofi: 0.40, ocean: 0.25, birds: 0.15 },
    clear: {},
  };

  const SOUND_ICONS = {
    rain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 14.5a4 4 0 01-.4-7.98A5.5 5.5 0 0116.9 7.5a3.5 3.5 0 01.6 6.95"/><path d="M9 18v2M13 17v3M16.5 18v2"/></svg>',
    brown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M3 9c2.5-2 5.5-2 8 0s5.5 2 8 0M3 15c2.5-2 5.5-2 8 0s5.5 2 8 0"/></svg>',
    fire: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M12 3c.5 3.2 3.5 5 3.5 8.5a3.5 3.5 0 11-7 0c0-1.6.7-3 1.7-4.2.2 1.3 1 2.2 1.8 2.2.8 0 1.4-.9 1.4-2.2 0-1.5-.6-3-1.4-4.3z"/></svg>',
    lofi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M9 17V6l10-2v11"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/></svg>',
    cafe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M4 9h12v5a5 5 0 01-5 5H9a5 5 0 01-5-5V9zM16 10h2a2.5 2.5 0 010 5h-2M8 5v1.5M12 4.5v2"/></svg>',
    wind: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M3 9h11a2 2 0 10-2-2M3 13h15a2 2 0 110 4h-1M3 17h7"/></svg>',
    ocean: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M3 8c2.2-2 4.3-2 6.5 0s4.3 2 6.5 0 4.3-2 6 0M3 14c2.2-2 4.3-2 6.5 0s4.3 2 6.5 0 4.3-2 6 0M3 19h18"/></svg>',
    stream: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M3 7c4-3 6 3 10 0s6 0 8 1M3 12c4-3 6 3 10 0s6 0 8 1M3 17c4-3 6 3 10 0s6 0 8 1"/></svg>',
    birds: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M3 15c3-5 6-5 9-1 2-4 5-5 9-4-2 2-3 4-5 5-4 3-9 3-13 0zM14 8l2-3 2 3"/></svg>',
    train: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><rect x="5" y="3" width="14" height="15" rx="3"/><path d="M8 7h8M8 13h.01M16 13h.01M8 21l2-3m6 3-2-3M5 18h14"/></svg>',
    typing: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><rect x="3" y="6" width="18" height="12" rx="2"/><path d="M7 10h.01M10 10h.01M13 10h.01M16 10h.01M8 14h8"/></svg>',
    thunder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M6 16a4 4 0 01-.3-8A6 6 0 0117 9a3.5 3.5 0 01.5 7M13 13l-3 5h3l-1 4 4-6h-3l1-3"/></svg>',
  };

  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function getYesterdayKey() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function defaultState() {
    const sounds = {};
    window.SOUND_CHANNELS.forEach(ch => {
      sounds[ch.id] = { active: false, volume: ch.defaultVol };
    });

    return {
      theme: "midnight",
      durations: { focus: 25, short: 5, long: 15 },
      dailyGoal: 4,
      muted: false,
      tasks: [],
      pinnedTaskId: null,
      sounds,
      stats: {
        date: getTodayKey(),
        todaySessions: 0,
        todayMinutes: 0,
        streak: 0,
        lastSessionDate: null,
      },
    };
  }

  // Merge each sound separately so older saved settings gain the new sounds.
  function mergeWithDefaults(parsed) {
    const base = defaultState();
    if (!parsed || typeof parsed !== "object") return base;

    const sounds = {};
    Object.entries(base.sounds).forEach(([id, defaults]) => {
      sounds[id] = {
        ...defaults,
        ...((parsed.sounds && parsed.sounds[id]) || {}),
      };
    });

    const merged = {
      ...base,
      ...parsed,
      durations: { ...base.durations, ...(parsed.durations || {}) },
      sounds,
      stats: { ...base.stats, ...(parsed.stats || {}) },
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    };

    const today = getTodayKey();
    if (merged.stats.date !== today) {
      merged.stats.date = today;
      merged.stats.todaySessions = 0;
      merged.stats.todayMinutes = 0;

      if (
        merged.stats.lastSessionDate &&
        merged.stats.lastSessionDate !== getYesterdayKey() &&
        merged.stats.lastSessionDate !== today
      ) {
        merged.stats.streak = 0;
      }
    }

    return merged;
  }

  function loadLocalState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? mergeWithDefaults(JSON.parse(raw)) : defaultState();
    } catch (_) {
      return defaultState();
    }
  }

  let state = loadLocalState();
  const audio = new window.AmbientAudioEngine();

  let currentMode = "focus";
  let isRunning = false;
  let remainingMs = state.durations.focus * 60000;
  let totalPhaseMs = remainingMs;
  let endTimestamp = null;
  let timerInterval = null;
  let syncTimeout = null;
  let toastTimeout = null;
  let pythonConnected = false;

  const el = {
    html: document.documentElement,
    syncBadge: document.getElementById("syncBadge"),
    themeButtons: document.querySelectorAll("[data-theme-btn]"),
    muteAllBtn: document.getElementById("muteAllBtn"),
    soundOnIcon: document.getElementById("soundOnIcon"),
    soundOffIcon: document.getElementById("soundOffIcon"),
    zenBtn: document.getElementById("zenBtn"),
    aboutBtn: document.getElementById("aboutBtn"),
    aboutModal: document.getElementById("aboutModal"),
    closeAboutBtn: document.getElementById("closeAboutBtn"),
    liveClock: document.getElementById("liveClock"),
    modeTabs: document.querySelectorAll("[data-mode]"),
    toggleSettingsBtn: document.getElementById("toggleSettingsBtn"),
    durationPanel: document.getElementById("durationPanel"),
    focusMinInput: document.getElementById("focusMinInput"),
    shortMinInput: document.getElementById("shortMinInput"),
    longMinInput: document.getElementById("longMinInput"),
    ringProgress: document.getElementById("ringProgress"),
    timerStatusLabel: document.getElementById("timerStatusLabel"),
    timerDisplay: document.getElementById("timerDisplay"),
    activeTaskCaption: document.getElementById("activeTaskCaption"),
    startPauseBtn: document.getElementById("startPauseBtn"),
    playIcon: document.getElementById("playIcon"),
    pauseIcon: document.getElementById("pauseIcon"),
    startPauseText: document.getElementById("startPauseText"),
    resetTimerBtn: document.getElementById("resetTimerBtn"),
    skipTimerBtn: document.getElementById("skipTimerBtn"),
    todaySessionsStat: document.getElementById("todaySessionsStat"),
    todayMinutesStat: document.getElementById("todayMinutesStat"),
    streakStat: document.getElementById("streakStat"),
    goalLabel: document.getElementById("goalLabel"),
    goalFill: document.getElementById("goalFill"),
    soundGrid: document.getElementById("soundGrid"),
    presetChips: document.querySelectorAll("[data-preset]"),
    taskForm: document.getElementById("taskForm"),
    taskInput: document.getElementById("taskInput"),
    taskList: document.getElementById("taskList"),
    taskEmptyState: document.getElementById("taskEmptyState"),
    taskCountLabel: document.getElementById("taskCountLabel"),
    clearDoneBtn: document.getElementById("clearDoneBtn"),
    toast: document.getElementById("toast"),
  };

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}

    if (pythonConnected) {
      clearTimeout(syncTimeout);
      syncTimeout = setTimeout(() => {
        fetch("/api/state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(state),
        }).catch(() => {});
      }, 300);
    }
  }

  async function tryConnectPythonBackend() {
    if (location.protocol === "file:") return;

    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) return;

      pythonConnected = true;
      el.syncBadge.textContent = "Python Sync";
      el.syncBadge.title = "Connected to Python JSON storage";

      const serverData = await res.json();
      if (serverData && Object.keys(serverData).length) {
        state = mergeWithDefaults(serverData);
        if (!isRunning) {
          remainingMs = state.durations[currentMode] * 60000;
          totalPhaseMs = remainingMs;
        }
        renderAll();
      } else {
        saveState();
      }
    } catch (_) {}
  }

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.add("is-visible");
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      el.toast.classList.remove("is-visible");
    }, 2400);
  }

  function updateClock() {
    el.liveClock.textContent = new Date().toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function applyTheme(themeName) {
    state.theme = themeName;
    el.html.setAttribute("data-theme", themeName);
    el.themeButtons.forEach(btn => {
      btn.classList.toggle("is-active", btn.dataset.themeBtn === themeName);
    });
  }

  function formatMs(ms) {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
  }

  function updateTimerDisplay() {
    const formatted = formatMs(remainingMs);
    el.timerDisplay.textContent = formatted;

    const modeLabel =
      currentMode === "focus" ? "Focus" :
      currentMode === "short" ? "Short Break" : "Long Break";

    document.title = isRunning
      ? `${formatted} • ${modeLabel} — FocusRoom`
      : "FocusRoom — Deep Work & Study Space";

    const fraction = totalPhaseMs > 0 ? remainingMs / totalPhaseMs : 0;
    const offset = RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, fraction)));

    el.ringProgress.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
    el.ringProgress.style.strokeDashoffset = `${offset}`;

    if (isRunning) {
      el.timerStatusLabel.textContent =
        currentMode === "focus" ? "Deep work in progress" : "Recharging mind";
      el.startPauseText.textContent = "Pause";
      el.playIcon.classList.add("hidden");
      el.pauseIcon.classList.remove("hidden");
    } else {
      el.timerStatusLabel.textContent =
        remainingMs < totalPhaseMs ? "Paused" : `Ready • ${modeLabel}`;
      el.startPauseText.textContent =
        remainingMs < totalPhaseMs ? "Resume" :
        currentMode === "focus" ? "Start Focus" : "Start Break";
      el.playIcon.classList.remove("hidden");
      el.pauseIcon.classList.add("hidden");
    }
  }

  function pauseTimer() {
    if (!isRunning) return;
    remainingMs = Math.max(0, endTimestamp - Date.now());
    isRunning = false;
    clearInterval(timerInterval);
    timerInterval = null;
    updateTimerDisplay();
  }

  function switchMode(mode, autoReset = true) {
    pauseTimer();
    currentMode = mode;

    el.modeTabs.forEach(tab => {
      const active = tab.dataset.mode === mode;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });

    if (autoReset) {
      totalPhaseMs = state.durations[mode] * 60000;
      remainingMs = totalPhaseMs;
    }
    updateTimerDisplay();
  }

  function startTimer() {
    if (isRunning) return;

    if (remainingMs <= 0) {
      remainingMs = state.durations[currentMode] * 60000;
      totalPhaseMs = remainingMs;
    }

    isRunning = true;
    endTimestamp = Date.now() + remainingMs;

    timerInterval = setInterval(() => {
      remainingMs = Math.max(0, endTimestamp - Date.now());
      updateTimerDisplay();
      if (remainingMs <= 0) completeCurrentPhase();
    }, 200);

    updateTimerDisplay();
  }

  function resetTimer() {
    pauseTimer();
    totalPhaseMs = state.durations[currentMode] * 60000;
    remainingMs = totalPhaseMs;
    updateTimerDisplay();
  }

  function recordCompletedFocusSession() {
    const today = getTodayKey();

    if (state.stats.date !== today) {
      state.stats.date = today;
      state.stats.todaySessions = 0;
      state.stats.todayMinutes = 0;
    }

    state.stats.todaySessions += 1;
    state.stats.todayMinutes += state.durations.focus;

    if (state.stats.lastSessionDate !== today) {
      state.stats.streak =
        state.stats.lastSessionDate === getYesterdayKey()
          ? state.stats.streak + 1
          : 1;
      state.stats.lastSessionDate = today;
    }

    saveState();
    renderStats();
  }

  function completeCurrentPhase(skipped = false) {
    pauseTimer();
    if (!skipped) audio.playCompletionChime();

    if (currentMode === "focus") {
      if (!skipped) {
        recordCompletedFocusSession();
        showToast("Focus session complete! Take a breather.");
      }

      const nextBreak =
        state.stats.todaySessions > 0 && state.stats.todaySessions % 4 === 0
          ? "long" : "short";
      switchMode(nextBreak, true);
    } else {
      if (!skipped) showToast("Break finished! Ready for another round.");
      switchMode("focus", true);
    }
  }

  function renderStats() {
    const sessions = state.stats.todaySessions || 0;
    const minutes = state.stats.todayMinutes || 0;
    const streak = state.stats.streak || 0;
    const goal = state.dailyGoal || 4;

    el.todaySessionsStat.textContent = String(sessions);
    el.todayMinutesStat.textContent = `${minutes}m`;
    el.streakStat.textContent = `${streak}d`;
    el.goalLabel.textContent = `${sessions} / ${goal} sessions`;
    el.goalFill.style.width = `${Math.min(100, Math.round(sessions / goal * 100))}%`;
  }

  // Sound mixer: unique IDs prevent duplicate tiles even if a channel is repeated.
  function renderSoundGrid() {
    el.soundGrid.innerHTML = "";
    const renderedIds = new Set();

    window.SOUND_CHANNELS.forEach(channel => {
      if (renderedIds.has(channel.id)) return;
      renderedIds.add(channel.id);

      if (!state.sounds[channel.id]) {
        state.sounds[channel.id] = {
          active: false,
          volume: channel.defaultVol,
        };
      }

      const chState = state.sounds[channel.id];
      const pct = Math.round(chState.volume * 100);

      const tile = document.createElement("div");
      tile.className = `sound-tile${chState.active ? " is-active" : ""}`;
      tile.dataset.soundTile = channel.id;

      const top = document.createElement("div");
      top.className = "sound-top";

      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = "sound-toggle";
      toggleBtn.setAttribute("aria-pressed", String(chState.active));

      const icon = document.createElement("span");
      icon.className = "sound-icon";
      icon.innerHTML = SOUND_ICONS[channel.id] || SOUND_ICONS.brown;

      const name = document.createElement("span");
      name.textContent = channel.name;
      toggleBtn.append(icon, name);

      const pctLabel = document.createElement("span");
      pctLabel.className = "sound-pct";
      pctLabel.textContent = chState.active ? `${pct}%` : "Off";

      top.append(toggleBtn, pctLabel);

      const slider = document.createElement("input");
      slider.type = "range";
      slider.min = "0";
      slider.max = "100";
      slider.value = String(pct);
      slider.className = "sound-slider";
      slider.setAttribute("aria-label", `${channel.name} volume`);

      toggleBtn.addEventListener("click", () => {
        chState.active = !chState.active;
        if (chState.active && chState.volume <= 0) {
          chState.volume = channel.defaultVol;
        }
        audio.setChannel(channel.id, chState.active, chState.volume);
        saveState();
        renderSoundGrid();
      });

      slider.addEventListener("input", event => {
        const value = Number(event.target.value) / 100;
        chState.volume = value;
        chState.active = value > 0;
        pctLabel.textContent = chState.active ? `${Math.round(value * 100)}%` : "Off";
        tile.classList.toggle("is-active", chState.active);
        toggleBtn.setAttribute("aria-pressed", String(chState.active));
        audio.setChannel(channel.id, chState.active, value);
      });

      slider.addEventListener("change", saveState);

      tile.append(top, slider);
      el.soundGrid.appendChild(tile);
    });
  }

  function applySoundPreset(presetKey) {
    const preset = PRESETS[presetKey] || {};

    window.SOUND_CHANNELS.forEach(ch => {
      if (!state.sounds[ch.id]) {
        state.sounds[ch.id] = { active: false, volume: ch.defaultVol };
      }

      if (Object.prototype.hasOwnProperty.call(preset, ch.id)) {
        state.sounds[ch.id] = {
          active: true,
          volume: preset[ch.id],
        };
        audio.setChannel(ch.id, true, preset[ch.id]);
      } else {
        state.sounds[ch.id].active = false;
        audio.setChannel(ch.id, false, state.sounds[ch.id].volume);
      }
    });

    saveState();
    renderSoundGrid();
    showToast(presetKey === "clear" ? "All ambient sounds muted" : "Sound mix updated");
  }

  function updateMuteUI() {
    audio.setMuted(state.muted);
    el.muteAllBtn.classList.toggle("is-muted", state.muted);
    el.soundOnIcon.classList.toggle("hidden", state.muted);
    el.soundOffIcon.classList.toggle("hidden", !state.muted);
  }

  function renderActiveTaskCaption() {
    const pinned = state.tasks.find(t => t.id === state.pinnedTaskId && !t.done);
    el.activeTaskCaption.textContent = pinned
      ? `Focusing on: ${pinned.text}`
      : "Click a task to pin it here";
  }

  function renderTasks() {
    el.taskList.innerHTML = "";

    const hasTasks = state.tasks.length > 0;
    const doneCount = state.tasks.filter(t => t.done).length;
    const openCount = state.tasks.length - doneCount;

    el.taskEmptyState.classList.toggle("hidden", hasTasks);
    el.clearDoneBtn.classList.toggle("hidden", doneCount === 0);
    el.taskCountLabel.textContent =
      doneCount ? `${openCount} open · ${doneCount} done` : `${openCount} open`;

    state.tasks.forEach(task => {
      const pinned = task.id === state.pinnedTaskId && !task.done;
      const li = document.createElement("li");
      li.className = `task-item${task.done ? " is-done" : ""}${pinned ? " is-pinned" : ""}`;

      const checkBtn = document.createElement("button");
      checkBtn.type = "button";
      checkBtn.className = "task-check";
      checkBtn.setAttribute("aria-label", task.done ? "Mark task incomplete" : "Mark task complete");

      if (task.done) {
        checkBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>';
      }

      checkBtn.addEventListener("click", () => {
        task.done = !task.done;
        if (task.done && state.pinnedTaskId === task.id) state.pinnedTaskId = null;
        saveState();
        renderTasks();
      });

      const titleBtn = document.createElement("button");
      titleBtn.type = "button";
      titleBtn.className = "task-title-btn";
      titleBtn.textContent = task.text;
      titleBtn.title = "Click to pin/unpin on timer";

      titleBtn.addEventListener("click", () => {
        if (task.done) return;
        state.pinnedTaskId = state.pinnedTaskId === task.id ? null : task.id;
        saveState();
        renderTasks();
      });

      li.append(checkBtn, titleBtn);

      if (pinned) {
        const tag = document.createElement("span");
        tag.className = "task-pin-tag";
        tag.textContent = "Pinned";
        li.appendChild(tag);
      }

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "task-del-btn";
      deleteBtn.setAttribute("aria-label", "Delete task");
      deleteBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>';

      deleteBtn.addEventListener("click", () => {
        state.tasks = state.tasks.filter(t => t.id !== task.id);
        if (state.pinnedTaskId === task.id) state.pinnedTaskId = null;
        saveState();
        renderTasks();
      });

      li.appendChild(deleteBtn);
      el.taskList.appendChild(li);
    });

    renderActiveTaskCaption();
  }

  function bindEvents() {
    el.themeButtons.forEach(btn => {
      btn.addEventListener("click", () => {
        applyTheme(btn.dataset.themeBtn);
        saveState();
      });
    });

    el.muteAllBtn.addEventListener("click", () => {
      state.muted = !state.muted;
      updateMuteUI();
      saveState();
      showToast(state.muted ? "Sound muted" : "Sound unmuted");
    });

    el.zenBtn.addEventListener("click", () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {
          showToast("Fullscreen unavailable in this window");
        });
      } else {
        document.exitFullscreen().catch(() => {});
      }
    });

    el.aboutBtn.addEventListener("click", () => el.aboutModal.classList.remove("hidden"));
    el.closeAboutBtn.addEventListener("click", () => el.aboutModal.classList.add("hidden"));
    el.aboutModal.addEventListener("click", event => {
      if (event.target === el.aboutModal) el.aboutModal.classList.add("hidden");
    });

    el.modeTabs.forEach(tab => {
      tab.addEventListener("click", () => switchMode(tab.dataset.mode, true));
    });

    el.toggleSettingsBtn.addEventListener("click", () => {
      el.focusMinInput.value = state.durations.focus;
      el.shortMinInput.value = state.durations.short;
      el.longMinInput.value = state.durations.long;
      el.durationPanel.classList.toggle("hidden");
    });

    el.durationPanel.addEventListener("submit", event => {
      event.preventDefault();

      state.durations = {
        focus: Math.max(1, Math.min(120, Number(el.focusMinInput.value) || 25)),
        short: Math.max(1, Math.min(45, Number(el.shortMinInput.value) || 5)),
        long: Math.max(1, Math.min(60, Number(el.longMinInput.value) || 15)),
      };

      saveState();
      el.durationPanel.classList.add("hidden");
      resetTimer();
      showToast("Timer durations saved");
    });

    el.startPauseBtn.addEventListener("click", () => {
      if (isRunning) pauseTimer();
      else startTimer();
    });

    el.resetTimerBtn.addEventListener("click", () => {
      resetTimer();
      showToast("Timer reset");
    });

    el.skipTimerBtn.addEventListener("click", () => completeCurrentPhase(true));

    el.presetChips.forEach(chip => {
      chip.addEventListener("click", () => applySoundPreset(chip.dataset.preset));
    });

    el.taskForm.addEventListener("submit", event => {
      event.preventDefault();
      const text = el.taskInput.value.trim();
      if (!text) return;

      const task = {
        id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text,
        done: false,
      };

      state.tasks.unshift(task);
      if (!state.pinnedTaskId) state.pinnedTaskId = task.id;
      el.taskInput.value = "";
      saveState();
      renderTasks();
    });

    el.clearDoneBtn.addEventListener("click", () => {
      state.tasks = state.tasks.filter(task => !task.done);
      saveState();
      renderTasks();
      showToast("Cleared completed tasks");
    });

    document.addEventListener("keydown", event => {
      const tag = document.activeElement ? document.activeElement.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (event.key === "Escape" && !el.aboutModal.classList.contains("hidden")) {
        el.aboutModal.classList.add("hidden");
        return;
      }

      if (event.code === "Space") {
        event.preventDefault();
        if (isRunning) pauseTimer();
        else startTimer();
      } else if (event.key.toLowerCase() === "r") {
        resetTimer();
        showToast("Timer reset");
      } else if (event.key.toLowerCase() === "m") {
        state.muted = !state.muted;
        updateMuteUI();
        saveState();
        showToast(state.muted ? "Sound muted" : "Sound unmuted");
      }
    });
  }

  function renderAll() {
    applyTheme(state.theme);
    updateMuteUI();
    renderStats();
    renderSoundGrid();
    renderTasks();
    updateTimerDisplay();
  }

  function init() {
    // Ensure the browser does not autoplay saved sounds on page load.
    window.SOUND_CHANNELS.forEach(ch => {
      if (state.sounds[ch.id]) state.sounds[ch.id].active = false;
    });

    renderAll();
    bindEvents();
    updateClock();
    setInterval(updateClock, 15000);
    tryConnectPythonBackend();
  }

  init();
})();
