import EventEmitter from './EventEmitter';

/**
 * Container-aware viewport & devicePixelRatio tracker.
 */
export default class Viewport extends EventEmitter {
  constructor(container) {
    super();
    this.container = container;
    this.width = 1;
    this.height = 1;
    this.pixelRatio = 1;
    this.aspect = 1;

    this._measure = this._measure.bind(this);
    this._measure();

    this._resizeObserver = new ResizeObserver(this._measure);
    this._resizeObserver.observe(this.container);
    window.addEventListener('resize', this._measure);
  }

  _measure() {
    const rect = this.container.getBoundingClientRect();
    this.width = Math.max(Math.round(rect.width || window.innerWidth), 1);
    this.height = Math.max(Math.round(rect.height || window.innerHeight), 1);
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.aspect = this.width / this.height;

    this.emit('resize', {
      width: this.width,
      height: this.height,
      pixelRatio: this.pixelRatio,
      aspect: this.aspect,
    });
  }

  destroy() {
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
    window.removeEventListener('resize', this._measure);
    this.clear();
  }
}
