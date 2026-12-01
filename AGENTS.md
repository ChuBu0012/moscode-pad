# AGENTS.md — morsepad

## Overview
**morsepad** is a zero-build, static web application simulating an interactive Morse Code Binary Tree PCB pad. It supports desktop (2-column studio layout with keyboard shortcuts) and mobile (`100dvh` no-scroll layout with touch-safe pointer events).

## Tech Stack
- **Frontend:** Vanilla HTML5, CSS3 (CSS Custom Properties, Light/Dark themes), JavaScript (ES6+, IIFE/UMD modules).
- **Audio:** Web Audio API (`AudioContext` sine oscillator sidetone).
- **Persistence:** Browser `localStorage` (`morsepad.mode`, `morsepad.speed`, `morsepad.muted`, `morsepad.theme`, `morsepad.practice.v2`).
- **Build / Dependencies:** None (zero-build static site).

## File Map
- `index.html` — App shell, 3-mode workspace (`free`, `practice`, `play`), and inline 26-node A–Z SVG PCB (`circle` = Dot/Green, `rect` = Dash/Red).
- `styles.css` — Minimalist Studio styling, Light/Dark theme tokens (`[data-theme="dark"]`), LED glow/hint/error states, responsive mobile (`100dvh`) & desktop (`>= 860px`) layouts.
- `morse.js` — Pure Morse data & timing (`MORSE_TREE`, `CHAR_TO_MORSE`, `SPEED_PRESETS`, `lookupMorsePath`, `buildPlaybackTimeline`). Exports to `window.MorseCore` and CommonJS (`module.exports`).
- `practice.js` — Drill tiers (`tier1`, `tier2`, `tier3`, `random`) and `PracticeSession` state machine (streak, accuracy, tier unlocks, 2-miss auto-hint). Exports to `window.MorsePractice` and CommonJS (`module.exports`).
- `audio.js` — `MorseAudio` Web Audio API sidetone generator with click-free attack/release ramps.
- `app.js` — UI controller, pointer/Spacebar input, keyboard shortcuts (`Space`, `Backspace`, `1`–`4`, `H`, `M`, `Esc`), Text-to-Morse playback loop, and node tap-to-preview.
- `.agents/memory/` — Project context (`project.md`) and rules (`rules.md`).

## Verification Commands
Run syntax check across all JS modules:
```bash
node --check morse.js && node --check practice.js && node --check audio.js && node --check app.js
```

Run a quick local static server for browser testing:
```bash
python3 -m http.server 8080
```

## Conventions & Guardrails
- **Zero-build constraint:** Do not introduce frameworks, npm dependencies, or build tools unless explicitly requested.
- **Testability:** Keep `morse.js` and `practice.js` pure and CommonJS-compatible (`module.exports`) so unit checks can run directly via `node`.
- **PCB fidelity:** Preserve all 26 `data-char="A".."Z"` SVG nodes, their Dot (circle/green) vs Dash (rect/red) shapes, and the classic dark PCB aesthetic across both themes.
- **Mobile & Touch safety:** Keep `touch-action: none` on `#tap-pad`, `touch-action: manipulation` on `body`, and fit the app within `100dvh` without vertical scrolling on mobile.
- **UI cleanliness:** Keep copy minimal and free of decorative badges, botsplaining, or off-scale spacing; ensure every `getElementById` in `app.js` matches `index.html`.
