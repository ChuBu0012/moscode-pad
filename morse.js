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
   * Timing presets (in milliseconds):
   * - dotThresholdMs: holds shorter than this are '.', longer/equal are '-'
   * - charGapMs: pause after release to commit current letter & turn off LEDs
   * - wordGapMs: total pause after release to insert a space between words
   */
  const SPEED_PRESETS = Object.freeze({
    slow: Object.freeze({ dotThresholdMs: 260, charGapMs: 780, wordGapMs: 1750 }),
    normal: Object.freeze({ dotThresholdMs: 185, charGapMs: 560, wordGapMs: 1300 }),
    fast: Object.freeze({ dotThresholdMs: 130, charGapMs: 400, wordGapMs: 950 }),
    turbo: Object.freeze({ dotThresholdMs: 95, charGapMs: 230, wordGapMs: 580 }),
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
    const dotMs = Math.max(45, Math.round(t.dotThresholdMs * 0.58));
    const dashMs = Math.max(120, Math.round(t.dotThresholdMs * 1.65));
    const intraGapMs = Math.max(40, Math.round(t.dotThresholdMs * 0.55));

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
