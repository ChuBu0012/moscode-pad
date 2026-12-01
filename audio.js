(function (globalScope) {
  'use strict';

  /**
   * Web Audio API sidetone generator for Morse key presses.
   * Uses a short attack/release ramp to avoid audible clicks.
   */
  class MorseAudio {
    constructor() {
      this.ctx = null;
      this.osc = null;
      this.gain = null;
      this.muted = false;
      this.frequency = 650;
      this.volume = 0.14;
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.muted) {
        this.stop();
      }
    }

    _ensureContext() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return this.ctx;
      }

      const AudioCtx = globalScope.AudioContext || globalScope.webkitAudioContext;
      if (!AudioCtx) {
        return null;
      }

      this.ctx = new AudioCtx();
      return this.ctx;
    }

    start() {
      if (this.muted) return;
      const ctx = this._ensureContext();
      if (!ctx) return;

      this.stop();

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(this.frequency, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(this.volume, now + 0.008);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);

      this.osc = osc;
      this.gain = gain;
    }

    stop() {
      if (!this.ctx || !this.osc || !this.gain) return;

      const ctx = this.ctx;
      const now = ctx.currentTime;
      const osc = this.osc;
      const gain = this.gain;

      this.osc = null;
      this.gain = null;

      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.012);
        osc.stop(now + 0.015);
      } catch {
        // Ignore if oscillator already stopped
      }
    }
  }

  globalScope.MorseAudio = MorseAudio;
})(typeof window !== 'undefined' ? window : globalThis);
