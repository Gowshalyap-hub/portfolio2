/**
 * Lightweight, leak-free event emitter for engine subsystems.
 */
export default class EventEmitter {
  constructor() {
    this._listeners = new Map();
  }

  on(event, callback) {
    if (!this._listeners.has(event)) {
      this._listeners.set(event, new Set());
    }
    this._listeners.get(event).add(callback);
    return () => this.off(event, callback);
  }

  off(event, callback) {
    const set = this._listeners.get(event);
    if (!set) return;
    set.delete(callback);
    if (set.size === 0) {
      this._listeners.delete(event);
    }
  }

  emit(event, payload) {
    const set = this._listeners.get(event);
    if (!set) return;
    set.forEach((cb) => cb(payload));
  }

  clear() {
    this._listeners.clear();
  }
}
