import EventEmitter from './EventEmitter';

/**
 * Fixed-capped requestAnimationFrame loop manager.
 */
export default class Time extends EventEmitter {
  constructor() {
    super();
    this.startTimestamp = performance.now();
    this.current = this.startTimestamp;
    this.elapsed = 0;
    this.delta = 1 / 60;
    this._rafId = null;
    this._running = false;
    this._tick = this._tick.bind(this);
  }

  start() {
    if (this._running) return;
    this._running = true;
    this.current = performance.now();
    this._rafId = window.requestAnimationFrame(this._tick);
  }

  stop() {
    this._running = false;
    if (this._rafId !== null) {
      window.cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  _tick(now) {
    if (!this._running) return;
    const rawDelta = (now - this.current) / 1000;
    this.current = now;
    this.delta = Math.min(Math.max(rawDelta, 0.0001), 0.05);
    this.elapsed = (now - this.startTimestamp) / 1000;

    this.emit('tick', { delta: this.delta, elapsed: this.elapsed });
    this._rafId = window.requestAnimationFrame(this._tick);
  }

  destroy() {
    this.stop();
    this.clear();
  }
}
