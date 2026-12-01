(function () {
  'use strict';

  const { SPEED_PRESETS, lookupMorsePath, buildPlaybackTimeline } = window.MorseCore;
  const { PracticeSession } = window.MorsePractice;
  const audio = new window.MorseAudio();
  const practice = new PracticeSession(typeof localStorage !== 'undefined' ? localStorage : null);

  const STORAGE_KEYS = {
    mode: 'morsepad.mode',
    speed: 'morsepad.speed',
    muted: 'morsepad.muted',
    theme: 'morsepad.theme',
  };

  // DOM Elements
  const tapPad = document.getElementById('tap-pad');
  const tapPadLabel = document.getElementById('tap-pad-label');
  const freePanel = document.getElementById('free-panel');
  const practicePanel = document.getElementById('practice-panel');
  const playPanel = document.getElementById('play-panel');
  const practicePromptBox = document.querySelector('.practice-prompt-box');
  const decodedTextEl = document.getElementById('decoded-text');
  const liveMorseEl = document.getElementById('live-morse');
  const practiceLiveMorseEl = document.getElementById('practice-live-morse');
  const playLiveMorseEl = document.getElementById('play-live-morse');
  const practiceTargetEl = document.getElementById('practice-target');
  const statStreakEl = document.getElementById('stat-streak');
  const statAccuracyEl = document.getElementById('stat-accuracy');
  const soundToggleBtn = document.getElementById('sound-toggle');
  const themeToggleBtn = document.getElementById('theme-toggle');
  const backspaceBtn = document.getElementById('backspace-btn');
  const copyBtn = document.getElementById('copy-btn');
  const copyLabelEl = document.getElementById('copy-label');
  const clearBtn = document.getElementById('clear-btn');
  const hintBtn = document.getElementById('hint-btn');
  const playInput = document.getElementById('play-input');
  const playBtn = document.getElementById('play-btn');
  const playBtnLabel = document.getElementById('play-btn-label');
  const playProgressEl = document.getElementById('play-progress');
  const speedLabelEl = document.getElementById('speed-label');
  const speedButtons = Array.from(document.querySelectorAll('.speed-btn'));
  const modeButtons = Array.from(document.querySelectorAll('.mode-btn'));
  const tierButtons = Array.from(document.querySelectorAll('.tier-btn'));

  const SPEED_ORDER = ['slow', 'normal', 'fast', 'turbo'];
  const SPEED_NAMES = {
    slow: 'ช้า',
    normal: 'กลาง',
    fast: 'เร็ว',
    turbo: 'เร็วมาก',
  };

  // Map node letter -> SVG <g> element
  const nodeElements = new Map();
  document.querySelectorAll('.pcb-nodes .node').forEach((el) => {
    const ch = el.getAttribute('data-char');
    if (ch) nodeElements.set(ch, el);
  });

  // State
  let activeMode = loadSavedMode();
  let speedKey = loadSavedSpeed();
  let isMuted = loadSavedMuted();
  let activeTheme = loadSavedTheme();
  let isPressing = false;
  let activePointerId = null;
  let pressStartTime = 0;
  let currentSequence = '';
  let decodedText = '';

  // Timers & Playback state
  let dashPreviewTimer = null;
  let charGapTimer = null;
  let wordGapTimer = null;
  let errorResetTimer = null;
  let hintTimer = null;
  let autoHintTimer = null;
  let promptFeedbackTimer = null;
  let playbackToken = 0;
  let isPlayingBack = false;

  function loadSavedMode() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.mode);
      return saved === 'practice' || saved === 'play' ? saved : 'free';
    } catch {
      return 'free';
    }
  }

  function loadSavedSpeed() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.speed);
      return saved && SPEED_PRESETS[saved] ? saved : 'normal';
    } catch {
      return 'normal';
    }
  }

  function loadSavedMuted() {
    try {
      return localStorage.getItem(STORAGE_KEYS.muted) === 'true';
    } catch {
      return false;
    }
  }

  function loadSavedTheme() {
    try {
      return localStorage.getItem(STORAGE_KEYS.theme) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  }

  function vibrate(pattern) {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on unsupported devices
      }
    }
  }

  function getTiming() {
    return SPEED_PRESETS[speedKey] || SPEED_PRESETS.normal;
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function clearAllTimers() {
    clearTimeout(dashPreviewTimer);
    clearTimeout(charGapTimer);
    clearTimeout(wordGapTimer);
    clearTimeout(hintTimer);
    clearTimeout(autoHintTimer);
    dashPreviewTimer = null;
    charGapTimer = null;
    wordGapTimer = null;
    hintTimer = null;
    autoHintTimer = null;
  }

  function resetActiveTapState() {
    clearAllTimers();
    currentSequence = '';
    clearLitNodes();
    clearHintNodes();
  }

  function clearLitNodes() {
    nodeElements.forEach((el) => {
      el.classList.remove('is-lit');
    });
  }

  function clearHintNodes() {
    clearTimeout(hintTimer);
    hintTimer = null;
    nodeElements.forEach((el) => {
      el.classList.remove('is-hint');
    });
  }

  function lightPath(path) {
    clearHintNodes();
    clearLitNodes();
    path.forEach((ch) => {
      const el = nodeElements.get(ch);
      if (el) el.classList.add('is-lit');
    });
  }

  function showHint(durationMs = 1400) {
    const morse = practice.getExpectedMorse();
    if (!morse) return;
    const lookup = lookupMorsePath(morse);
    if (!lookup.valid) return;

    clearLitNodes();
    clearHintNodes();
    lookup.path.forEach((ch) => {
      const el = nodeElements.get(ch);
      if (el) el.classList.add('is-hint');
    });

    hintTimer = setTimeout(() => {
      clearHintNodes();
    }, durationMs);
  }

  function flashError(path) {
    clearHintNodes();
    clearLitNodes();
    const targets = path.length > 0 ? path : [];
    targets.forEach((ch) => {
      const el = nodeElements.get(ch);
      if (el) {
        el.classList.remove('is-error');
        void el.getBoundingClientRect();
        el.classList.add('is-error');
      }
    });
    tapPad.classList.add('is-error');
    vibrate([24, 24, 24]);

    clearTimeout(errorResetTimer);
    errorResetTimer = setTimeout(() => {
      targets.forEach((ch) => {
        const el = nodeElements.get(ch);
        if (el) el.classList.remove('is-error');
      });
      tapPad.classList.remove('is-error');
    }, 340);
  }

  function flashPromptBox(className) {
    if (!practicePromptBox) return;
    practicePromptBox.classList.remove('is-success', 'is-wrong');
    void practicePromptBox.getBoundingClientRect();
    practicePromptBox.classList.add(className);
    clearTimeout(promptFeedbackTimer);
    promptFeedbackTimer = setTimeout(() => {
      practicePromptBox.classList.remove('is-success', 'is-wrong');
    }, 360);
  }

  function formatMorseDisplay(seq) {
    return (seq || '').replace(/\./g, '·').replace(/-/g, '−');
  }

  function renderOutput() {
    const formattedMorse = formatMorseDisplay(currentSequence);
    decodedTextEl.textContent = decodedText;
    liveMorseEl.textContent = formattedMorse;
    if (practiceLiveMorseEl) {
      practiceLiveMorseEl.textContent = formattedMorse;
    }
  }

  function renderPracticeUI() {
    practiceTargetEl.innerHTML = '';
    const target = practice.currentTarget;
    for (let i = 0; i < target.length; i += 1) {
      const span = document.createElement('span');
      span.className = 'target-char';
      if (i < practice.charIndex) {
        span.classList.add('is-done');
      } else if (i === practice.charIndex) {
        span.classList.add('is-current');
      }
      span.textContent = target[i];
      practiceTargetEl.appendChild(span);
    }

    statStreakEl.textContent = String(practice.state.streak);
    statAccuracyEl.textContent = `${practice.getAccuracyPercent()}%`;

    tierButtons.forEach((btn) => {
      const tid = btn.dataset.tier;
      const unlocked = practice.isTierUnlocked(tid);
      btn.classList.toggle('active', tid === practice.tierId);
      btn.classList.toggle('is-locked', !unlocked);
      btn.disabled = !unlocked;
    });
  }

  // Text-to-Morse Playback Engine
  function stopPlayback() {
    playbackToken += 1;
    if (isPlayingBack) {
      isPlayingBack = false;
      audio.stop();
      clearLitNodes();
    }
    if (playBtn) playBtn.classList.remove('is-playing');
    if (playBtnLabel) playBtnLabel.textContent = 'เล่น';
    if (playLiveMorseEl) playLiveMorseEl.textContent = '';
    if (playProgressEl) {
      playProgressEl.querySelectorAll('.play-chip').forEach((chip) => {
        chip.classList.remove('is-active');
      });
    }
  }

  function renderPlaybackChips(timeline, activeIdx) {
    if (!playProgressEl) return;
    playProgressEl.innerHTML = '';
    timeline.forEach((item, idx) => {
      if (item.type === 'space') {
        const spacer = document.createElement('span');
        spacer.textContent = ' ';
        spacer.style.width = '6px';
        playProgressEl.appendChild(spacer);
        return;
      }
      const chip = document.createElement('span');
      chip.className = 'play-chip';
      if (idx < activeIdx) chip.classList.add('is-done');
      if (idx === activeIdx) chip.classList.add('is-active');
      chip.textContent = item.char;
      playProgressEl.appendChild(chip);
    });
  }

  async function startPlayback(text) {
    const timeline = buildPlaybackTimeline(text, getTiming());
    if (timeline.length === 0) return;

    stopPlayback();
    const token = ++playbackToken;
    isPlayingBack = true;
    playBtn.classList.add('is-playing');
    if (playBtnLabel) playBtnLabel.textContent = 'หยุด';

    for (let i = 0; i < timeline.length; i += 1) {
      if (token !== playbackToken) return;
      const item = timeline[i];
      renderPlaybackChips(timeline, i);

      if (item.type === 'space') {
        clearLitNodes();
        if (playLiveMorseEl) playLiveMorseEl.textContent = '';
        await sleep(item.gapMs);
        continue;
      }

      let builtCode = '';
      for (let s = 0; s < item.signals.length; s += 1) {
        if (token !== playbackToken) return;
        const sig = item.signals[s];
        builtCode += sig.symbol;
        const formatted = formatMorseDisplay(builtCode);
        if (activeMode === 'play' && playLiveMorseEl) {
          playLiveMorseEl.textContent = formatted;
        } else if (activeMode === 'free' && liveMorseEl) {
          liveMorseEl.textContent = formatted;
        }
        lightPath(sig.prefixPath);
        audio.start();
        await sleep(sig.toneMs);
        audio.stop();
        if (token !== playbackToken) return;
        if (s < item.signals.length - 1) {
          await sleep(item.intraGapMs);
        }
      }

      await sleep(item.charGapMs);
      if (token !== playbackToken) return;
      clearLitNodes();
      if (activeMode === 'free' && liveMorseEl) {
        liveMorseEl.textContent = '';
      }
    }

    if (token === playbackToken) {
      if (activeMode === 'play') {
        renderPlaybackChips(timeline, timeline.length);
      }
      stopPlayback();
    }
  }

  function applyModeUI() {
    stopPlayback();
    freePanel.hidden = activeMode !== 'free';
    practicePanel.hidden = activeMode !== 'practice';
    playPanel.hidden = activeMode !== 'play';
    document.body.setAttribute('data-mode', activeMode);

    modeButtons.forEach((btn) => {
      const selected = btn.dataset.mode === activeMode;
      btn.classList.toggle('active', selected);
      btn.setAttribute('aria-selected', String(selected));
    });

    resetActiveTapState();
    renderOutput();
    if (activeMode === 'practice') {
      renderPracticeUI();
    }
  }

  function applyThemeUI() {
    document.documentElement.setAttribute('data-theme', activeTheme);
    if (themeToggleBtn) {
      themeToggleBtn.setAttribute(
        'aria-label',
        activeTheme === 'dark' ? 'สลับเป็น Light Theme' : 'สลับเป็น Dark Theme'
      );
    }
  }

  function updatePadHoldVisual(mode) {
    tapPad.classList.remove('is-pressing-dot', 'is-pressing-dash');
    if (mode === 'dot') {
      tapPad.classList.add('is-pressing-dot');
      tapPadLabel.textContent = 'DOT';
    } else if (mode === 'dash') {
      tapPad.classList.add('is-pressing-dash');
      tapPadLabel.textContent = 'DASH';
    } else {
      tapPadLabel.textContent = 'TAP / SPACE';
    }
  }

  function startPress() {
    if (isPressing) return;
    if (isPlayingBack) stopPlayback();

    isPressing = true;
    pressStartTime = performance.now();

    clearHintNodes();
    clearTimeout(autoHintTimer);
    autoHintTimer = null;
    clearTimeout(charGapTimer);
    clearTimeout(wordGapTimer);
    charGapTimer = null;
    wordGapTimer = null;

    audio.start();
    vibrate(10);
    updatePadHoldVisual('dot');

    const { dotThresholdMs } = getTiming();
    clearTimeout(dashPreviewTimer);
    dashPreviewTimer = setTimeout(() => {
      if (isPressing) {
        updatePadHoldVisual('dash');
      }
    }, dotThresholdMs);
  }

  function endPress() {
    if (!isPressing) return;
    isPressing = false;

    clearTimeout(dashPreviewTimer);
    dashPreviewTimer = null;
    audio.stop();
    updatePadHoldVisual(null);

    const duration = performance.now() - pressStartTime;
    const timing = getTiming();
    const symbol = duration >= timing.dotThresholdMs ? '-' : '.';

    currentSequence += symbol;
    const lookup = lookupMorsePath(currentSequence);

    if (!lookup.valid) {
      flashError(lookup.path);
      currentSequence = '';
      renderOutput();

      if (activeMode === 'practice') {
        const res = practice.submitCharacter(null);
        flashPromptBox('is-wrong');
        renderPracticeUI();
        if (res.shouldAutoHint) {
          clearTimeout(autoHintTimer);
          autoHintTimer = setTimeout(() => showHint(1600), 360);
        }
      }
      return;
    }

    lightPath(lookup.path);
    renderOutput();

    charGapTimer = setTimeout(() => {
      commitCurrentCharacter();
    }, timing.charGapMs);

    if (activeMode === 'free') {
      wordGapTimer = setTimeout(() => {
        if (decodedText.length > 0 && !decodedText.endsWith(' ')) {
          decodedText += ' ';
          renderOutput();
        }
      }, timing.wordGapMs);
    }
  }

  function commitCurrentCharacter() {
    if (!currentSequence) return;
    const lookup = lookupMorsePath(currentSequence);
    const decodedChar = lookup.valid ? lookup.char : null;

    currentSequence = '';
    clearLitNodes();

    if (activeMode === 'free') {
      if (decodedChar) {
        decodedText += decodedChar;
      }
      renderOutput();
      return;
    }

    if (activeMode === 'play') {
      renderOutput();
      return;
    }

    const result = practice.submitCharacter(decodedChar);
    if (result.status === 'completed') {
      flashPromptBox('is-success');
      vibrate([12, 20, 18]);
    } else if (result.status === 'char_ok') {
      flashPromptBox('is-success');
    } else if (result.status === 'wrong') {
      flashError(lookup.path);
      flashPromptBox('is-wrong');
      if (result.shouldAutoHint) {
        clearTimeout(autoHintTimer);
        autoHintTimer = setTimeout(() => showHint(1600), 360);
      }
    }

    renderOutput();
    renderPracticeUI();
  }

  // Tap-to-Preview directly on PCB Nodes (Free & Play modes)
  nodeElements.forEach((el, ch) => {
    el.addEventListener('click', () => {
      if (activeMode === 'practice') return;
      resetActiveTapState();
      renderOutput();
      startPlayback(ch);
    });
  });

  // Pointer Events on Tap Pad
  tapPad.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.preventDefault();
    activePointerId = e.pointerId;
    try {
      tapPad.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported
    }
    startPress();
  });

  function handlePointerEnd(e) {
    if (activePointerId !== null && e.pointerId !== activePointerId) return;
    activePointerId = null;
    endPress();
  }

  tapPad.addEventListener('pointerup', handlePointerEnd);
  tapPad.addEventListener('pointercancel', handlePointerEnd);
  tapPad.addEventListener('lostpointercapture', handlePointerEnd);
  tapPad.addEventListener('contextmenu', (e) => e.preventDefault());

  function deleteLastChar() {
    if (currentSequence.length > 0) {
      resetActiveTapState();
      renderOutput();
      return;
    }
    if (decodedText.length > 0) {
      decodedText = decodedText.slice(0, -1);
      renderOutput();
    }
  }

  let copyFeedbackTimer = null;
  function copyDecodedText() {
    if (!decodedText) return;
    const onCopied = () => {
      if (!copyLabelEl) return;
      copyLabelEl.textContent = 'คัดลอกแล้ว';
      clearTimeout(copyFeedbackTimer);
      copyFeedbackTimer = setTimeout(() => {
        copyLabelEl.textContent = 'คัดลอก';
      }, 1200);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(decodedText).then(onCopied).catch(() => {});
    }
  }

  function selectSpeed(next) {
    if (!next || !SPEED_PRESETS[next]) return;
    speedKey = next;
    applySpeedUI();
    try {
      localStorage.setItem(STORAGE_KEYS.speed, speedKey);
    } catch {
      // Ignore storage errors
    }
  }

  // Keyboard Support & Desktop Shortcuts (skip when typing inside playInput)
  window.addEventListener('keydown', (e) => {
    if (document.activeElement === playInput) {
      if (e.code === 'Enter') {
        e.preventDefault();
        if (isPlayingBack) {
          stopPlayback();
        } else {
          startPlayback(playInput.value);
        }
      } else if (e.code === 'Escape') {
        stopPlayback();
        playInput.blur();
      }
      return;
    }

    if (e.metaKey || e.ctrlKey || e.altKey) return;

    if (e.code === 'Space') {
      e.preventDefault();
      if (e.repeat) return;
      startPress();
      return;
    }

    if (e.code === 'Backspace' && activeMode === 'free') {
      e.preventDefault();
      deleteLastChar();
      return;
    }

    if (e.code === 'Escape') {
      e.preventDefault();
      if (isPlayingBack) {
        stopPlayback();
      } else if (activeMode === 'free') {
        resetActiveTapState();
        decodedText = '';
        renderOutput();
      }
      return;
    }

    if (e.code === 'KeyH' && activeMode === 'practice') {
      e.preventDefault();
      showHint(1600);
      return;
    }

    if (e.code === 'KeyM') {
      e.preventDefault();
      isMuted = !isMuted;
      applySoundUI();
      try {
        localStorage.setItem(STORAGE_KEYS.muted, String(isMuted));
      } catch {
        // Ignore storage errors
      }
      return;
    }

    const digitIndex = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }[e.code];
    if (digitIndex !== undefined) {
      e.preventDefault();
      selectSpeed(SPEED_ORDER[digitIndex]);
    }
  });

  window.addEventListener('keyup', (e) => {
    if (document.activeElement === playInput) return;
    if (e.code === 'Space') {
      e.preventDefault();
      endPress();
    }
  });

  window.addEventListener('blur', () => {
    activePointerId = null;
    endPress();
  });

  // Play / Stop Button
  if (playBtn) {
    playBtn.addEventListener('click', () => {
      if (isPlayingBack) {
        stopPlayback();
      } else {
        startPlayback(playInput.value);
      }
    });
  }

  // Mode Switch
  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = btn.dataset.mode;
      if (nextMode !== 'free' && nextMode !== 'practice' && nextMode !== 'play') return;
      if (nextMode === activeMode) return;
      activeMode = nextMode;
      applyModeUI();
      try {
        localStorage.setItem(STORAGE_KEYS.mode, activeMode);
      } catch {
        // Ignore storage errors
      }
    });
  });

  // Theme Toggle
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      activeTheme = activeTheme === 'dark' ? 'light' : 'dark';
      applyThemeUI();
      try {
        localStorage.setItem(STORAGE_KEYS.theme, activeTheme);
      } catch {
        // Ignore storage errors
      }
    });
  }

  // Tier Buttons
  tierButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const tid = btn.dataset.tier;
      if (practice.setTier(tid)) {
        resetActiveTapState();
        renderOutput();
        renderPracticeUI();
      }
    });
  });

  // Hint Button
  if (hintBtn) {
    hintBtn.addEventListener('click', () => {
      showHint(1600);
    });
  }

  // Speed Controls
  function applySpeedUI() {
    const activeIdx = SPEED_ORDER.indexOf(speedKey);
    speedButtons.forEach((btn) => {
      const idx = SPEED_ORDER.indexOf(btn.dataset.speed);
      btn.classList.toggle('active', idx === activeIdx);
      btn.classList.toggle('is-filled', idx !== -1 && idx <= activeIdx);
    });
    if (speedLabelEl) {
      speedLabelEl.textContent = SPEED_NAMES[speedKey] || 'กลาง';
    }
  }

  speedButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      selectSpeed(btn.dataset.speed);
    });
  });

  if (backspaceBtn) {
    backspaceBtn.addEventListener('click', deleteLastChar);
  }

  if (copyBtn) {
    copyBtn.addEventListener('click', copyDecodedText);
  }

  // Sound Toggle
  function applySoundUI() {
    audio.setMuted(isMuted);
    soundToggleBtn.setAttribute('aria-pressed', String(!isMuted));
    soundToggleBtn.setAttribute('aria-label', isMuted ? 'ปิดเสียงอยู่ (กดเพื่อเปิด)' : 'เปิดเสียงอยู่ (กดเพื่อปิด)');
  }

  soundToggleBtn.addEventListener('click', () => {
    isMuted = !isMuted;
    applySoundUI();
    try {
      localStorage.setItem(STORAGE_KEYS.muted, String(isMuted));
    } catch {
      // Ignore storage errors
    }
  });

  // Clear Button (Free Mode)
  clearBtn.addEventListener('click', () => {
    stopPlayback();
    resetActiveTapState();
    decodedText = '';
    renderOutput();
  });

  // Initialize UI
  applyThemeUI();
  applySpeedUI();
  applySoundUI();
  applyModeUI();
})();
