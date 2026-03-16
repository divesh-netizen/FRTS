class InterpolationEngine {
  constructor() {
    this.targets = new Map();
    this.positions = new Map();

    this.isPlaying = false;
    this.playbackSpeed = 1;

    this.frameStartTime = 0;
    this.durationMs = 1000;

    this.rafId = null;

    this.baseAlpha = 0.5; // Increase for more responsiveness
    this.maxAlpha = 0.75; // Higher for fast movements
    this.minAlpha = 0.25; // For very smooth tiny adjustments
  }

  updatePlaybackState({ isPlaying, playbackSpeed }) {
    this.isPlaying = isPlaying;
    this.playbackSpeed = playbackSpeed || 1;
    this.durationMs = 1000 / this.playbackSpeed;
  }

  setTargets(motions) {
    const now = performance.now();
    this.frameStartTime = now;

    const nextTargets = new Map();

    for (const m of motions) {
      const { derivedId, start, end, classification, confidence, distance } = m;

      if (classification === 'static' || classification === 'new' || confidence === 'new') {
        this.positions.set(derivedId, { x: end.x, y: end.y });
        continue;
      }

      const prevPos = this.positions.get(derivedId);
      const trueStart = prevPos ?? { x: start.x, y: start.y };

      // Calculate movement distance
      const dx = end.x - trueStart.x;
      const dy = end.y - trueStart.y;
      const moveDist = Math.sqrt(dx * dx + dy * dy);

      // Very small movements snap instantly
      if (moveDist < 1) {
        this.positions.set(derivedId, { x: end.x, y: end.y });
        continue;
      }

      nextTargets.set(derivedId, {
        start: trueStart,
        end,
        distance: moveDist,
        originalDistance: distance || moveDist
      });

      this.positions.set(derivedId, { ...trueStart });
    }

    this.targets = nextTargets;
  }

  start() {
    if (this.rafId) return;
    this.rafId = requestAnimationFrame(this._tick);
  }

  pause() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  reset() {
    this.pause();
    this.targets.clear();
    this.positions.clear();
    this.frameStartTime = 0;
  }

  getPositions() {
    return this.positions;
  }

  _easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  _easeOutQuad(t) {
    return 1 - (1 - t) * (1 - t);
  }
  
  _linear(t) {
    return t;
  }

  _tick = (now) => {
    if (!this.isPlaying) {
      this.rafId = null;
      return;
    }

    if (this.targets.size === 0) {
      this.rafId = requestAnimationFrame(this._tick);
      return;
    }

    const elapsed = now - this.frameStartTime;
    const rawT = Math.min(elapsed / this.durationMs, 1);

    for (const [id, motion] of this.targets.entries()) {
      const { start, end, distance, originalDistance } = motion;

      const prev = this.positions.get(id) ?? start;

      // Choose easing based on movement distance
      let t;
      if (originalDistance <= 5) {
        // Tiny movements
        t = this._easeOutCubic(rawT);
      } else if (originalDistance <= 15) {
        // Small movements
        t = this._easeOutQuad(rawT);
      } else {
        t = this._linear(rawT * 0.6 + 0.4);
      }

      // Linear interpolation with easing
      const targetX = start.x + (end.x - start.x) * t;
      const targetY = start.y + (end.y - start.y) * t;

      const dx = targetX - prev.x;
      const dy = targetY - prev.y;
      const speed = Math.sqrt(dx * dx + dy * dy);

      // Adaptive smoothing based on movement characteristics
      let alpha;
      
      if (originalDistance <= 5) {
        // Very small movements - smooth but responsive
        alpha = Math.min(this.maxAlpha * 0.6, this.baseAlpha + speed * 0.02);
      } else if (originalDistance <= 15) {
        // Small-medium movements - balanced
        alpha = Math.min(this.maxAlpha * 0.75, this.baseAlpha + speed * 0.015);
      } else if (originalDistance > 40) {
        // Large movements - very responsive, trust the data
        alpha = Math.min(this.maxAlpha, this.baseAlpha + speed * 0.008);
      } else {
        // Medium movements - standard responsiveness
        alpha = Math.min(this.maxAlpha * 0.85, this.baseAlpha + speed * 0.01);
      }

      // Apply smoothing
      const smoothX = prev.x + (targetX - prev.x) * alpha;
      const smoothY = prev.y + (targetY - prev.y) * alpha;

      this.positions.set(id, {
        x: smoothX,
        y: smoothY
      });
    }

    if (rawT >= 1) {
      // Snap to final positions
      for (const [id, motion] of this.targets.entries()) {
        this.positions.set(id, { ...motion.end });
      }
      this.targets.clear();
      this.rafId = null;
      return;
    }

    this.rafId = requestAnimationFrame(this._tick);
  };
}

const interpolationEngine = new InterpolationEngine();
export default interpolationEngine;