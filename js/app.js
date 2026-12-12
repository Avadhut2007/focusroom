/**
 * FocusRoom Application Controller
 * Handles Pomodoro timer (drift-free Date.now() math), SVG progress ring,
 * ambient sound mixer state, session tasks, streaks, themes, and JS/Python sync.
 */

(() => {
  "use strict";

  const STORAGE_KEY = "focusroom_state_v1";
  const RING_RADIUS = 114;
  const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

  const PRESETS = {
    rainy: { rain: 0.55, lofi: 0.28 },
    cozy: { fire: 0.5, rain: 0.35, wind: 0.2 },
    deep: { brown: 0.65 },
    clear: {},
  };

  const SOUND_ICONS = {
    rain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 14.5a4 4 0 01-.4-7.98A5.5 5.5 0 0116.9 7.5a3.5 3.5 0 01.6 6.95"/><path d="M9 18v2M13 17v3M16.5 18v2"/></svg>',
    brown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9c2.5-2 5.5-2 8 0s5.5 2 8 0"/><path d="M3 15c2.5-2 5.5-2 8 0s5.5 2 8 0"/></svg>',
    fire: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3c.5 3.2 3.5 5 3.5 8.5a3.5 3.5 0 11-7 0c0-1.6.7-3 1.7-4.2.2 1.3 1 2.2 1.8 2.2.8 0 1.4-.9 1.4-2.2 0-1.5-.6-3-1.4-4.3z"/><path d="M7.5 12.5a4.5 4.5 0 109 0"/></svg>',
    lofi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 17V6l10-2v11"/><circle cx="6.5" cy="17.5" r="2.5"/><circle cx="16.5" cy="15.5" r="2.5"/></svg>',
    cafe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h12v5a5 5 0 01-5 5H9a5 5 0 01-5-5V9z"/><path d="M16 10h2a2.5 2.5 0 010 5h-2"/><path d="M8 5v1.5M12 4.5v2"/></svg>',
    wind: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h11a2 2 0 10-2-2"/><path d="M3 13h15a2 2 0 110 4h-1"/><path d="M3 17h7"/></svg>',
  };

  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function getYesterdayKey() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function defaultState() {
    const soundState = {};
    window.SOUND_CHANNELS.forEach((ch) => {
      soundState[ch.id] = { active: false, volume: ch.defaultVol };
    });

    return {
      theme: "midnight",
      ownerName: "Avadhut",
      durations: { focus: 25, short: 5, long: 15 },
      dailyGoal: 4,
      muted: false,
      tasks: [],
      pinnedTaskId: null,
      sounds: soundState,
      stats: {
        date: getTodayKey(),
        todaySessions: 0,
        todayMinutes: 0,
        streak: 0,
        lastSessionDate: null,
      },
    };
  }

  // Application State
  let state = loadLocalState();
  const audio = new window.AmbientAudioEngine();

  // Ephemeral Timer State
  let currentMode = "focus";
  let isRunning = false;
  let remainingMs = state.durations.focus * 60 * 1000;
  let totalPhaseMs = state.durations.focus * 60 * 1000;
  let endTimestamp = null;
  let timerInterval = null;
  let syncTimeout = null;
  let toastTimeout = null;
  let pythonConnected = false;

  // DOM References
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
    ownerForm: document.getElementById("ownerForm"),
    ownerInput: document.getElementById("ownerInput"),
    ownerName: document.getElementById("ownerName"),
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
    clearDoneBtn: document.getElementById("clearDoneBtn"),
    toast: document.getElementById("toast"),
  };

  /* ------------------------------------------------------------------------
     Persistence (localStorage + Optional Python Backend Sync)
     ------------------------------------------------------------------------ */

  function mergeWithDefaults(parsed) {
    const base = defaultState();
    if (!parsed || typeof parsed !== "object") return base;

    const merged = {
      ...base,
      ...parsed,
      durations: { ...base.durations, ...(parsed.durations || {}) },
      sounds: { ...base.sounds, ...(parsed.sounds || {}) },
      stats: { ...base.stats, ...(parsed.stats || {}) },
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
    };

    if (!merged.ownerName || merged.ownerName === "Your Name") {
      merged.ownerName = "Avadhut";
    }

    // Roll over daily counters if a new calendar day started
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
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      return mergeWithDefaults(JSON.parse(raw));
    } catch (_) {
      return defaultState();
    }
  }

  function saveState() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore quota errors in private browsing
    }

    if (pythonConnected) {
      window.clearTimeout(syncTimeout);
      syncTimeout = window.setTimeout(() => {
        fetch("/api/state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(state),
        }).catch(() => {});
      }, 300);
    }
  }

  async function tryConnectPythonBackend() {
    if (window.location.protocol === "file:") return;
    try {
      const res = await fetch("/api/state", { cache: "no-store" });
      if (!res.ok) return;

      pythonConnected = true;
      el.syncBadge.textContent = "Python Sync";
      el.syncBadge.title = "Connected to Python JSON storage (server.py)";

      const serverData = await res.json();
      if (serverData && Object.keys(serverData).length > 0) {
        state = mergeWithDefaults(serverData);
        if (!isRunning) {
          remainingMs = state.durations[currentMode] * 60 * 1000;
          totalPhaseMs = remainingMs;
        }
        renderAll();
      } else {
        saveState();
      }
    } catch (_) {
      // Static mode — silently stay on localStorage
    }
  }

  /* ------------------------------------------------------------------------
     Toast & Clock Helpers
     ------------------------------------------------------------------------ */

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.add("is-visible");
    window.clearTimeout(toastTimeout);
    toastTimeout = window.setTimeout(() => {
      el.toast.classList.remove("is-visible");
    }, 2400);
  }

  function updateClock() {
    const now = new Date();
    el.liveClock.textContent = now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  /* ------------------------------------------------------------------------
     Theme & Personalization
     ------------------------------------------------------------------------ */

  function applyTheme(themeName) {
    state.theme = themeName;
    el.html.setAttribute("data-theme", themeName);
    el.themeButtons.forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.themeBtn === themeName);
    });
  }

  function applyOwnerName() {
    el.ownerName.textContent = state.ownerName || "Avadhut";
    el.ownerInput.value = state.ownerName || "";
  }

  /* ------------------------------------------------------------------------
     Pomodoro Timer Engine (Drift-Free)
     ------------------------------------------------------------------------ */

  function formatMs(ms) {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function updateTimerDisplay() {
    const formatted = formatMs(remainingMs);
    el.timerDisplay.textContent = formatted;

    const modeLabel =
      currentMode === "focus" ? "Focus" : currentMode === "short" ? "Short Break" : "Long Break";
    document.title = isRunning ? `${formatted} • ${modeLabel} — FocusRoom` : "FocusRoom — Deep Work & Study Space";

    // Update circular SVG ring
    const fraction = totalPhaseMs > 0 ? remainingMs / totalPhaseMs : 0;
    const offset = RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, fraction)));
    el.ringProgress.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
    el.ringProgress.style.strokeDashoffset = `${offset}`;

    // Status pill & button labels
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
        remainingMs < totalPhaseMs ? "Resume" : currentMode === "focus" ? "Start Focus" : "Start Break";
      el.playIcon.classList.remove("hidden");
      el.pauseIcon.classList.add("hidden");
    }
  }

  function switchMode(mode, autoReset = true) {
    pauseTimer();
    currentMode = mode;

    el.modeTabs.forEach((tab) => {
      const active = tab.dataset.mode === mode;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });

    if (autoReset) {
      totalPhaseMs = state.durations[mode] * 60 * 1000;
      remainingMs = totalPhaseMs;
    }
    updateTimerDisplay();
  }

  function startTimer() {
    if (isRunning) return;
    if (remainingMs <= 0) {
      remainingMs = state.durations[currentMode] * 60 * 1000;
      totalPhaseMs = remainingMs;
    }

    isRunning = true;
    endTimestamp = Date.now() + remainingMs;

    timerInterval = window.setInterval(() => {
      remainingMs = Math.max(0, endTimestamp - Date.now());
      updateTimerDisplay();

      if (remainingMs <= 0) {
        completeCurrentPhase();
      }
    }, 200);

    updateTimerDisplay();
  }

  function pauseTimer() {
    if (!isRunning) return;
    remainingMs = Math.max(0, endTimestamp - Date.now());
    isRunning = false;
    window.clearInterval(timerInterval);
    timerInterval = null;
    updateTimerDisplay();
  }

  function resetTimer() {
    pauseTimer();
    totalPhaseMs = state.durations[currentMode] * 60 * 1000;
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
      if (state.stats.lastSessionDate === getYesterdayKey()) {
        state.stats.streak += 1;
      } else {
        state.stats.streak = 1;
      }
      state.stats.lastSessionDate = today;
    }

    saveState();
    renderStats();
  }

  function completeCurrentPhase(skipped = false) {
    pauseTimer();

    if (!skipped) {
      audio.playCompletionChime();
    }

    if (currentMode === "focus") {
      if (!skipped) {
        recordCompletedFocusSession();
        showToast("Focus session complete! Take a breather.");
      }
      const nextBreak =
        state.stats.todaySessions > 0 && state.stats.todaySessions % 4 === 0 ? "long" : "short";
      switchMode(nextBreak, true);
    } else {
      if (!skipped) {
        showToast("Break finished! Ready for another round.");
      }
      switchMode("focus", true);
    }
  }

  function renderStats() {
    const sessions = state.stats.todaySessions || 0;
    const mins = state.stats.todayMinutes || 0;
    const streak = state.stats.streak || 0;
    const goal = state.dailyGoal || 4;

    el.todaySessionsStat.textContent = String(sessions);
    el.todayMinutesStat.textContent = `${mins}m`;
    el.streakStat.textContent = `${streak}d`;
    el.goalLabel.textContent = `${sessions} / ${goal} sessions`;

    const pct = Math.min(100, Math.round((sessions / goal) * 100));
    el.goalFill.style.width = `${pct}%`;
  }

  /* ------------------------------------------------------------------------
     Ambient Sound Mixer UI
     ------------------------------------------------------------------------ */

  function renderSoundGrid() {
    el.soundGrid.innerHTML = "";

    window.SOUND_CHANNELS.forEach((channel) => {
      const chState = state.sounds[channel.id] || { active: false, volume: channel.defaultVol };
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
        const curr = state.sounds[channel.id];
        curr.active = !curr.active;
        if (curr.active && curr.volume <= 0) {
          curr.volume = channel.defaultVol;
        }
        audio.setChannel(channel.id, curr.active, curr.volume);
        saveState();
        renderSoundGrid();
      });

      slider.addEventListener("input", (e) => {
        const val = Number(e.target.value) / 100;
        const curr = state.sounds[channel.id];
        curr.volume = val;
        curr.active = val > 0;
        pctLabel.textContent = curr.active ? `${Math.round(val * 100)}%` : "Off";
        tile.classList.toggle("is-active", curr.active);
        audio.setChannel(channel.id, curr.active, curr.volume);
      });

      slider.addEventListener("change", () => {
        saveState();
      });

      tile.append(top, slider);
      el.soundGrid.appendChild(tile);
    });
  }

  function applySoundPreset(presetKey) {
    const preset = PRESETS[presetKey] || {};
    window.SOUND_CHANNELS.forEach((ch) => {
      if (Object.prototype.hasOwnProperty.call(preset, ch.id)) {
        state.sounds[ch.id] = { active: true, volume: preset[ch.id] };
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

  /* ------------------------------------------------------------------------
     Session Task Manager
     ------------------------------------------------------------------------ */

  function renderActiveTaskCaption() {
    const pinned = state.tasks.find((t) => t.id === state.pinnedTaskId && !t.done);
    if (pinned) {
      el.activeTaskCaption.textContent = `Focusing on: ${pinned.text}`;
    } else {
      el.activeTaskCaption.textContent = "Click a task to pin it here";
    }
  }

  function renderTasks() {
    el.taskList.innerHTML = "";
    const hasTasks = state.tasks.length > 0;
    const hasDone = state.tasks.some((t) => t.done);

    el.taskEmptyState.classList.toggle("hidden", hasTasks);
    el.clearDoneBtn.classList.toggle("hidden", !hasDone);

    state.tasks.forEach((task) => {
      const isPinned = task.id === state.pinnedTaskId && !task.done;
      const li = document.createElement("li");
      li.className = `task-item${task.done ? " is-done" : ""}${isPinned ? " is-pinned" : ""}`;

      const checkBtn = document.createElement("button");
      checkBtn.type = "button";
      checkBtn.className = "task-check";
      checkBtn.setAttribute("aria-label", task.done ? "Mark task incomplete" : "Mark task complete");
      if (task.done) {
        checkBtn.innerHTML =
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" class="w-3 h-3"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>';
      }
      checkBtn.addEventListener("click", () => {
        task.done = !task.done;
        if (task.done && state.pinnedTaskId === task.id) {
          state.pinnedTaskId = null;
        }
        saveState();
        renderTasks();
        renderActiveTaskCaption();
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
        renderActiveTaskCaption();
      });

      li.append(checkBtn, titleBtn);

      if (isPinned) {
        const pinTag = document.createElement("span");
        pinTag.className = "task-pin-tag";
        pinTag.textContent = "Pinned";
        li.appendChild(pinTag);
      }

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "task-del-btn";
      delBtn.setAttribute("aria-label", "Delete task");
      delBtn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-4 h-4"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>';
      delBtn.addEventListener("click", () => {
        state.tasks = state.tasks.filter((t) => t.id !== task.id);
        if (state.pinnedTaskId === task.id) state.pinnedTaskId = null;
        saveState();
        renderTasks();
        renderActiveTaskCaption();
      });

      li.appendChild(delBtn);
      el.taskList.appendChild(li);
    });

    renderActiveTaskCaption();
  }

  /* ------------------------------------------------------------------------
     Event Bindings
     ------------------------------------------------------------------------ */

  function bindEvents() {
    // Theme selector
    el.themeButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        applyTheme(btn.dataset.themeBtn);
        saveState();
      });
    });

    // Master mute
    el.muteAllBtn.addEventListener("click", () => {
      state.muted = !state.muted;
      updateMuteUI();
      saveState();
      showToast(state.muted ? "Sound muted" : "Sound unmuted");
    });

    // Fullscreen Zen Mode
    el.zenBtn.addEventListener("click", () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {
          showToast("Fullscreen unavailable in this window");
        });
      } else {
        document.exitFullscreen().catch(() => {});
      }
    });

    // About Modal
    el.aboutBtn.addEventListener("click", () => {
      el.aboutModal.classList.remove("hidden");
    });
    el.closeAboutBtn.addEventListener("click", () => {
      el.aboutModal.classList.add("hidden");
    });
    el.aboutModal.addEventListener("click", (e) => {
      if (e.target === el.aboutModal) el.aboutModal.classList.add("hidden");
    });

    // Footer Owner Personalization
    el.ownerForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const val = el.ownerInput.value.trim();
      state.ownerName = val || "Avadhut";
      applyOwnerName();
      saveState();
      showToast("Footer name updated");
    });

    // Mode tabs
    el.modeTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        switchMode(tab.dataset.mode, true);
      });
    });

    // Duration customizer
    el.toggleSettingsBtn.addEventListener("click", () => {
      el.focusMinInput.value = String(state.durations.focus);
      el.shortMinInput.value = String(state.durations.short);
      el.longMinInput.value = String(state.durations.long);
      el.durationPanel.classList.toggle("hidden");
    });

    el.durationPanel.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = Math.max(1, Math.min(120, Number(el.focusMinInput.value) || 25));
      const s = Math.max(1, Math.min(45, Number(el.shortMinInput.value) || 5));
      const l = Math.max(1, Math.min(60, Number(el.longMinInput.value) || 15));

      state.durations = { focus: f, short: s, long: l };
      saveState();
      el.durationPanel.classList.add("hidden");
      resetTimer();
      showToast("Timer durations saved");
    });

    // Timer controls
    el.startPauseBtn.addEventListener("click", () => {
      if (isRunning) pauseTimer();
      else startTimer();
    });
    el.resetTimerBtn.addEventListener("click", () => {
      resetTimer();
      showToast("Timer reset");
    });
    el.skipTimerBtn.addEventListener("click", () => {
      completeCurrentPhase(true);
    });

    // Sound mix presets
    el.presetChips.forEach((chip) => {
      chip.addEventListener("click", () => {
        applySoundPreset(chip.dataset.preset);
      });
    });

    // Tasks
    el.taskForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const text = el.taskInput.value.trim();
      if (!text) return;

      const newTask = {
        id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text,
        done: false,
      };
      state.tasks.unshift(newTask);
      if (!state.pinnedTaskId) {
        state.pinnedTaskId = newTask.id;
      }
      el.taskInput.value = "";
      saveState();
      renderTasks();
    });

    el.clearDoneBtn.addEventListener("click", () => {
      state.tasks = state.tasks.filter((t) => !t.done);
      saveState();
      renderTasks();
      showToast("Cleared completed tasks");
    });

    // Keyboard shortcuts (ignored when typing inside an input)
    document.addEventListener("keydown", (e) => {
      const tag = document.activeElement ? document.activeElement.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.key === "Escape" && !el.aboutModal.classList.contains("hidden")) {
        el.aboutModal.classList.add("hidden");
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        if (isRunning) pauseTimer();
        else startTimer();
      } else if (e.key === "r" || e.key === "R") {
        resetTimer();
        showToast("Timer reset");
      } else if (e.key === "m" || e.key === "M") {
        state.muted = !state.muted;
        updateMuteUI();
        saveState();
        showToast(state.muted ? "Sound muted" : "Sound unmuted");
      }
    });
  }

  /* ------------------------------------------------------------------------
     Initial Boot
     ------------------------------------------------------------------------ */

  function renderAll() {
    applyTheme(state.theme);
    applyOwnerName();
    updateMuteUI();
    renderStats();
    renderSoundGrid();
    renderTasks();
    updateTimerDisplay();
  }

  function init() {
    // Note: browsers block Web Audio autoplay until user gesture, so saved
    // sound toggles stay visually off on fresh page reload unless clicked.
    window.SOUND_CHANNELS.forEach((ch) => {
      if (state.sounds[ch.id]) {
        state.sounds[ch.id].active = false;
      }
    });

    renderAll();
    bindEvents();
    updateClock();
    window.setInterval(updateClock, 15000);
    tryConnectPythonBackend();
  }

  init();
})();
