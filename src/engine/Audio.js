import { Howl, Howler } from 'howler';

/**
 * Howler.js audio subsystem for sound loading, playback, volume & mute control.
 */
export default class Audio {
  constructor() {
    this.sounds = new Map();
    this.muted = false;
    this.masterVolume = 0.7;
    Howler.volume(this.masterVolume);
  }

  load(key, { src, loop = false, volume = 1.0, html5 = false }) {
    if (this.sounds.has(key)) return this.sounds.get(key);
    const howl = new Howl({
      src: Array.isArray(src) ? src : [src],
      loop,
      volume,
      html5,
    });
    this.sounds.set(key, howl);
    return howl;
  }

  play(key) {
    const sound = this.sounds.get(key);
    if (!sound) return null;
    return sound.play();
  }

  stop(key) {
    const sound = this.sounds.get(key);
    if (sound) sound.stop();
  }

  unload(key) {
    const sound = this.sounds.get(key);
    if (!sound) return;
    sound.stop();
    sound.unload();
    this.sounds.delete(key);
  }

  setVolume(volume) {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    Howler.volume(this.masterVolume);
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    Howler.mute(this.muted);
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  destroy() {
    this.sounds.forEach((sound) => {
      sound.stop();
      sound.unload();
    });
    this.sounds.clear();
  }
}
