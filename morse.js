(function (globalScope) {
  'use strict';

  const MORSE_TREE = Object.freeze({
    '.': 'E',
    '..': 'I',
    '...': 'S',
    '....': 'H',
    '..-': 'U',
    '..-.': 'F',
    '...-': 'V',
    '.-': 'A',
    '.-.': 'R',
    '.-..': 'L',
    '.--': 'W',
    '.--.': 'P',
    '.---': 'J',
    '-': 'T',
    '--': 'M',
    '---': 'O',
    '--.': 'G',
    '--.-': 'Q',
    '--..': 'Z',
    '-.': 'N',
    '-.-': 'K',
    '-.--': 'Y',
    '-.-.': 'C',
    '-..': 'D',
    '-..-': 'X',
    '-...': 'B',
  });

  /**
   * Standard PARIS Morse timing helper: 1 unit (dit) = 1200 / wpm (ms).
   * - dit = 1u, dah = 3u, intra-char gap = 1u, char gap = 3u, word gap = 7u
   * - dotThresholdMs = 2u (exact midpoint between 1u dit and 3u dah)
   */
  function createSpeedPreset(wpm) {
    const unitMs = Math.round(1200 / wpm);
    return Object.freeze({
      wpm,
      unitMs,
      dotThresholdMs: unitMs * 2,
      charGapMs: unitMs * 3,
      wordGapMs: unitMs * 7,
    });
  }

  const SPEED_PRESETS = Object.freeze({
    slow: createSpeedPreset(8),
    normal: createSpeedPreset(12),
    fast: createSpeedPreset(16),
    turbo: createSpeedPreset(20),
  });

  /**
   * Traces a Morse sequence along the A-Z binary tree.
   * Returns { valid, char, path } where `path` is the ordered list of node letters.
   */
  function lookupMorsePath(sequence) {
    if (!sequence || typeof sequence !== 'string') {
      return { valid: false, char: null, path: [] };
    }

    const path = [];
    for (let i = 1; i <= sequence.length; i += 1) {
      const prefix = sequence.slice(0, i);
      const letter = MORSE_TREE[prefix];
      if (!letter) {
        return { valid: false, char: null, path };
      }
      path.push(letter);
    }

    return {
      valid: true,
      char: path[path.length - 1],
      path,
    };
  }

  const CHAR_TO_MORSE = Object.freeze(
    Object.fromEntries(Object.entries(MORSE_TREE).map(([code, ch]) => [ch, code]))
  );

  /**
   * Builds a character-by-character playback timeline for Text-to-Morse playback.
   * Ignores characters outside A-Z and collapses consecutive spaces.
   */
  function buildPlaybackTimeline(text, timing) {
    if (!text || typeof text !== 'string') return [];
    const t = timing || SPEED_PRESETS.normal;
    const unitMs = t.unitMs || Math.round(t.dotThresholdMs / 2);
    const dotMs = unitMs;
    const dashMs = unitMs * 3;
    const intraGapMs = unitMs;

    const upper = text.toUpperCase().trim().replace(/\s+/g, ' ');
    const items = [];

    for (let i = 0; i < upper.length; i += 1) {
      const ch = upper[i];
      if (ch === ' ') {
        items.push({ type: 'space', char: ' ', gapMs: t.wordGapMs });
        continue;
      }
      const code = CHAR_TO_MORSE[ch];
      if (!code) continue;

      const signals = code.split('').map((sym, idx) => ({
        symbol: sym,
        toneMs: sym === '-' ? dashMs : dotMs,
        prefixPath: lookupMorsePath(code.slice(0, idx + 1)).path,
      }));

      items.push({
        type: 'char',
        char: ch,
        code,
        signals,
        intraGapMs,
        charGapMs: t.charGapMs,
      });
    }

    return items;
  }

  const api = {
    MORSE_TREE,
    CHAR_TO_MORSE,
    SPEED_PRESETS,
    lookupMorsePath,
    buildPlaybackTimeline,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.MorseCore = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
