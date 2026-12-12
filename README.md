# FocusRoom — Aesthetic Study & Deep-Work Workspace

A distraction-free study and deep-work web application built with **HTML5, CSS3, Tailwind CSS, Vanilla JavaScript, and Python**.

## Features
- **Drift-Free Pomodoro Timer:** Focus (`25m`), Short Break (`5m`), Long Break (`15m`), and custom durations powered by `Date.now()` timestamps and a live SVG circular progress ring.
- **Web Audio Ambient Soundscape:** Real-time synthesized **Soft Rain**, **Brown Noise**, **Fireplace**, **Lo-Fi Pad**, **Cafe Hum**, and **Night Breeze** with individual volume sliders and quick presets—zero external MP3 dependencies.
- **Session Tasks & Pinning:** Add tasks, mark them complete, and pin any active task directly onto the timer display.
- **Daily Stats & Streaks:** Tracks daily completed sessions, total focus minutes, active day streak, and daily goal progress.
- **4 Curated Themes:** `Midnight`, `Matcha`, `Sunset`, and `Paper Light`.
- **Keyboard Shortcuts:** `Space` (Start/Pause), `R` (Reset), `M` (Mute/Unmute).
- **Dual Storage:** Saves immediately in `localStorage` and syncs automatically to `data/focusroom_data.json` when served via Python.

## Quick Start

### With Python Server (Local + JSON Sync)
```bash
python server.py
```
Open **http://127.0.0.1:8000** in your browser.

### Static Mode
Open `index.html` directly in any modern browser or deploy the folder to **GitHub Pages**, **Netlify**, or **Vercel**.

## Architecture & Viva Guide
See [PROJECT_EXPLANATION.md](PROJECT_EXPLANATION.md) for a full breakdown of the timer math, SVG geometry, Web Audio synthesis, and Python backend.
