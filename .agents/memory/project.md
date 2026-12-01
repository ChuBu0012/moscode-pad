# Morse Code Pad — Project Memory

## Purpose
เว็บจำลองอุปกรณ์ฝึกเคาะรหัสมอร์ส (Morse Code Binary Tree PCB Pad) ที่เคาะแล้วเปล่งแสงไล่ตามเส้นทางบนผัง Tree พร้อมถอดรหัสข้อความและเสียงตี๊ดแบบเรียลไทม์

## Scope (v1)
- **In-scope:**
  - Single-key timing input (Pointer tap/hold on bottom PCB pad + `Spacebar`)
  - Free Tap (Sandbox) mode with cumulative LED path tracing (Dot = Green circle, Dash = Red rectangle)
  - LEDs turn off immediately after Character Gap expires
  - Minimal external bar: decoded text display, Clear button, 3-level speed selector (Slow / Normal / Fast), Mute/Unmute toggle
  - Live Dot -> Dash threshold indicator while holding
  - Web Audio API sidetone (~650Hz) with smooth envelope
  - Out-of-tree / invalid sequence flashes red warning and resets without polluting decoded text
  - Vanilla HTML + CSS + JavaScript (zero-build static web)
- **Out-of-scope (deferred to v2+):**
  - Guided Practice Drill / Quiz mode / Scoring
  - Dual-paddle (separate Dot/Dash buttons)
  - Digits 0–9 and punctuation outside the 26 A–Z PCB nodes
  - Backend / Leaderboard

## Scope (v2 — Practice & Drills)
- **In-scope (added in v2):**
  - Mode switch (`อิสระ` / `ฝึกเคาะ`) inside compact mobile-first HUD (`100dvh`, zero scroll)
  - 4 Practice Tiers: Tier 1 (1–2 unit basics), Tier 2 (full A–Z), Tier 3 (short words), Random (all A–Z)
  - Strict validation against PCB tree + red flash on wrong tap
  - On-demand Hint button (bulb SVG) + automatic LED path hint after 2 consecutive mistakes
  - Lightweight `localStorage` persistence for Streak, Accuracy %, and Tier unlocks

## Scope (v3 — Minimalist Studio Redesign, Theme Toggle & Playback)
- **In-scope (added in v3):**
  - Minimalist Studio / Monkeytype-style UI redesign with Light (default) & Dark theme toggle (`localStorage` persisted)
  - PCB card keeps classic matte-black & champagne-gold look in both themes
  - 3rd mode: `เล่นข้อความ` (Text-to-Morse Playback) with Play/Stop and live LED + audio + character highlight
  - Tap-to-Preview: clicking/tapping any A–Z node on the PCB (in Free or Play mode) previews its LED path and Morse audio

## Decisions
- **2026-12-01 | Decision (v1):** Single-key timing, Free Tap, cumulative LED path, Web Audio sidetone, 4-level speed meter, Vanilla HTML/CSS/JS, bright light theme, mobile-first `100dvh`.
- **2026-12-01 | Decision (v2):** Add Practice & Drills mode with 4 Tiers, Hint system (button + 2-miss auto-hint), and `localStorage` Streak/Accuracy/Unlock tracking.
- **2026-12-01 | Decision (v3):** Minimalist Studio redesign, Light/Dark theme toggle (default Light, classic dark PCB in both), Text-to-Morse Playback mode, and Tap-to-Preview on PCB nodes.

## Current State
- v3 completed with Minimalist Studio Light/Dark redesign, Desktop 2-column & Mobile `100dvh` layouts, `unslop-ui` cleanup, and root `AGENTS.md` initialized for GitHub.
