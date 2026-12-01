(function (globalScope) {
  'use strict';

  const morseCore =
    typeof module !== 'undefined' && module.exports
      ? require('./morse.js')
      : globalScope.MorseCore;

  const CHAR_TO_MORSE = morseCore.CHAR_TO_MORSE;

  const PRACTICE_TIERS = Object.freeze({
    tier1: Object.freeze({
      id: 'tier1',
      label: 'Tier 1',
      nextTier: 'tier2',
      passGoal: 6,
      items: ['E', 'T', 'I', 'A', 'N', 'M'],
    }),
    tier2: Object.freeze({
      id: 'tier2',
      label: 'Tier 2',
      nextTier: 'tier3',
      passGoal: 10,
      items: [
        'S', 'O', 'R', 'K', 'D', 'G', 'U', 'W',
        'H', 'V', 'F', 'L', 'P', 'J', 'B', 'X',
        'C', 'Y', 'Z', 'Q',
      ],
    }),
    tier3: Object.freeze({
      id: 'tier3',
      label: 'Tier 3',
      nextTier: null,
      passGoal: 5,
      items: ['SOS', 'HI', 'OK', 'GO', 'YES', 'NO', 'CAT', 'SUN', 'RUN', 'PAD', 'DOT'],
    }),
    random: Object.freeze({
      id: 'random',
      label: 'Random',
      nextTier: null,
      passGoal: null,
      items: Object.keys(CHAR_TO_MORSE),
    }),
  });

  const TIER_ORDER = ['tier1', 'tier2', 'tier3', 'random'];

  class PracticeSession {
    constructor(storage) {
      this.storage = storage || null;
      this.storageKey = 'morsepad.practice.v2';
      this.state = this._loadState();

      this.tierId = this.state.activeTier || 'tier1';
      if (!this.isTierUnlocked(this.tierId)) {
        this.tierId = 'tier1';
      }

      this.currentTarget = '';
      this.charIndex = 0;
      this.consecutiveWrongOnCurrent = 0;
      this.pickNextTarget();
    }

    _defaultState() {
      return {
        activeTier: 'tier1',
        streak: 0,
        bestStreak: 0,
        attempts: 0,
        correctCount: 0,
        unlockedTiers: ['tier1', 'random'],
        tierClearedCount: { tier1: 0, tier2: 0, tier3: 0, random: 0 },
      };
    }

    _loadState() {
      const fallback = this._defaultState();
      if (!this.storage) return fallback;
      try {
        const raw = this.storage.getItem(this.storageKey);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        return {
          ...fallback,
          ...parsed,
          unlockedTiers: Array.isArray(parsed.unlockedTiers)
            ? Array.from(new Set(['tier1', 'random', ...parsed.unlockedTiers]))
            : fallback.unlockedTiers,
          tierClearedCount: {
            ...fallback.tierClearedCount,
            ...(parsed.tierClearedCount || {}),
          },
        };
      } catch {
        return fallback;
      }
    }

    _saveState() {
      if (!this.storage) return;
      try {
        this.storage.setItem(this.storageKey, JSON.stringify(this.state));
      } catch {
        // Ignore storage errors
      }
    }

    isTierUnlocked(tierId) {
      return this.state.unlockedTiers.includes(tierId);
    }

    setTier(tierId) {
      if (!PRACTICE_TIERS[tierId] || !this.isTierUnlocked(tierId)) {
        return false;
      }
      this.tierId = tierId;
      this.state.activeTier = tierId;
      this.consecutiveWrongOnCurrent = 0;
      this.pickNextTarget();
      this._saveState();
      return true;
    }

    pickNextTarget() {
      const tier = PRACTICE_TIERS[this.tierId] || PRACTICE_TIERS.tier1;
      const pool = tier.items;
      let next = pool[Math.floor(Math.random() * pool.length)];
      if (pool.length > 1 && next === this.currentTarget) {
        const idx = (pool.indexOf(next) + 1 + Math.floor(Math.random() * (pool.length - 1))) % pool.length;
        next = pool[idx];
      }
      this.currentTarget = next;
      this.charIndex = 0;
      this.consecutiveWrongOnCurrent = 0;
      return next;
    }

    getExpectedChar() {
      return this.currentTarget[this.charIndex] || '';
    }

    getExpectedMorse() {
      const ch = this.getExpectedChar();
      return CHAR_TO_MORSE[ch] || '';
    }

    getAccuracyPercent() {
      if (this.state.attempts === 0) return 100;
      return Math.round((this.state.correctCount / this.state.attempts) * 100);
    }

    /**
     * Evaluates a decoded character (or null if out-of-tree invalid tap).
     */
    submitCharacter(decodedChar) {
      const expected = this.getExpectedChar();
      if (!expected) {
        return { status: 'idle' };
      }

      if (decodedChar === expected) {
        this.charIndex += 1;
        this.consecutiveWrongOnCurrent = 0;

        if (this.charIndex >= this.currentTarget.length) {
          // Completed full letter or word
          this.state.streak += 1;
          if (this.state.streak > this.state.bestStreak) {
            this.state.bestStreak = this.state.streak;
          }
          this.state.attempts += 1;
          this.state.correctCount += 1;

          const tier = PRACTICE_TIERS[this.tierId];
          this.state.tierClearedCount[this.tierId] = (this.state.tierClearedCount[this.tierId] || 0) + 1;

          let unlockedNextTier = null;
          if (
            tier &&
            tier.nextTier &&
            tier.passGoal &&
            this.state.tierClearedCount[this.tierId] >= tier.passGoal &&
            !this.isTierUnlocked(tier.nextTier)
          ) {
            this.state.unlockedTiers.push(tier.nextTier);
            unlockedNextTier = tier.nextTier;
          }

          const completedTarget = this.currentTarget;
          this.pickNextTarget();
          this._saveState();

          return {
            status: 'completed',
            completedTarget,
            unlockedNextTier,
          };
        }

        // Mid-word character matched
        return {
          status: 'char_ok',
          matchedChar: decodedChar,
        };
      }

      // Wrong character or out-of-tree error
      this.state.streak = 0;
      this.state.attempts += 1;
      this.consecutiveWrongOnCurrent += 1;
      this._saveState();

      return {
        status: 'wrong',
        expectedChar: expected,
        shouldAutoHint: this.consecutiveWrongOnCurrent >= 2,
      };
    }

    resetStats() {
      this.state = this._defaultState();
      this.tierId = 'tier1';
      this.pickNextTarget();
      this._saveState();
    }
  }

  const api = {
    CHAR_TO_MORSE,
    PRACTICE_TIERS,
    TIER_ORDER,
    PracticeSession,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    globalScope.MorsePractice = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
