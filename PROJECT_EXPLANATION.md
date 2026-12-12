# FocusRoom — Full Project & Viva Explanation (SYBCA)

## 1. What FocusRoom Is
**FocusRoom** is an aesthetic deep-work & study website built with **HTML5, CSS3, Tailwind CSS, Vanilla JavaScript, and Python**. It combines:
- A **drift-free Pomodoro timer** with a live SVG circular progress ring
- A **real-time Web Audio ambient sound mixer** (6 layerable soundscapes synthesized in-browser)
- A **session task list** where any task can be pinned directly onto the timer
- **Daily focus statistics & streak tracking**
- **4 curated visual themes** (`Midnight`, `Matcha`, `Sunset`, `Paper Light`)
- **Dual storage**: instant browser `localStorage` + Python JSON backend (`server.py`)

---

## 2. Folder Structure
```text
focusroom/
├── index.html               # Semantic HTML structure, Tailwind utilities & modals
├── css/
│   └── styles.css           # Theme CSS variables, glassmorphism, ring & responsive grid
├── js/
│   ├── audio.js             # AmbientAudioEngine (Web Audio API synthesizer)
│   └── app.js               # Timer, tasks, stats, themes, shortcuts & API sync
├── server.py                # Python 3 HTTP + JSON persistence server (/api/state)
└── PROJECT_EXPLANATION.md   # This study & viva guide
```

---

## 3. How to Run It
### Option A — With Python Server (Recommended, enables Python Sync)
```bash
cd focusroom
python server.py
```
Then open **http://127.0.0.1:8000** in your browser. The badge next to the logo will automatically turn into **`Python Sync`**, and your tasks/streaks will save into `focusroom/data/focusroom_data.json`.

### Option B — Pure Static Website
Double-click `index.html` or deploy the `focusroom/` folder directly to **GitHub Pages, Netlify, or Vercel**. It automatically runs in `Local` mode using `localStorage` with zero errors.

---

## 4. Technical Concepts (Great for Viva / Interviews)

### A. Why the Timer Doesn't Drift (`js/app.js`)
If you only subtract `1` second inside `setInterval(fn, 1000)`, browsers throttle background tabs and the clock falls behind.  
Instead, FocusRoom computes an exact target timestamp:
- `endTimestamp = Date.now() + remainingMs`
- Every `200ms`, it calculates `remainingMs = Math.max(0, endTimestamp - Date.now())`
This keeps the countdown accurate to the real system clock even if the user switches tabs.

### B. Circular Progress Ring Math (`index.html` + `js/app.js`)
The SVG `<circle>` has radius `r = 114`, so its circumference is:
`C = 2 * π * 114 ≈ 716.28`
- Setting `stroke-dasharray = C` makes one solid stroke equal the full circle.
- Setting `stroke-dashoffset = C * (1 - remainingFraction)` smoothly reveals or shrinks the arc as time passes.

### C. Synthesizing Ambient Sounds Without MP3s (`js/audio.js`)
Instead of relying on external audio links (which break or cause CORS issues), `AmbientAudioEngine` uses the browser's **Web Audio API**:
- **Soft Rain & Cafe Hum:** Pink noise buffer shaped with `BiquadFilterNode` (`bandpass`).
- **Brown Noise:** Pink noise routed through a `230 Hz` `lowpass` filter for deep warmth.
- **Fireplace:** Low rumble (`180 Hz` lowpass) layered with a sparse random crackle buffer (`2400 Hz` bandpass).
- **Lo-Fi Pad:** Four oscillators forming a `Cmaj9` chord (`261.63`, `329.63`, `392.0`, `493.88` Hz) modulated by a slow `0.14 Hz` LFO filter sweep.
- **Night Breeze:** Bandpass-filtered noise with an LFO sweeping frequency to mimic wind gusts.

### D. Security & Clean DOM Handling (`js/app.js`)
User-entered tasks are rendered using `document.createElement()` and `.textContent` instead of raw `innerHTML` string interpolation. This prevents **XSS (Cross-Site Scripting)** even if someone types `<script>` into a task box.

### E. Python Standard-Library Backend (`server.py`)
Uses Python's built-in `ThreadingHTTPServer` and `SimpleHTTPRequestHandler` (zero `pip install` needed):
- `GET /api/state` returns the saved JSON object from `data/focusroom_data.json`.
- `POST /api/state` validates payload size (`<= 256 KB`) and JSON structure before persisting to disk.
