import * as THREE from 'three';
import CameraControls from 'camera-controls';
import gsap from 'gsap';

CameraControls.install({ THREE });

/**
 * Perspective camera with camera-controls + GSAP cinematic transitions.
 */
export default class Camera {
  constructor({ viewport, domElement }) {
    this.viewport = viewport;
    this.domElement = domElement;
    if (this.domElement) {
      this.domElement.style.touchAction = 'none';
    }
    this.instance = new THREE.PerspectiveCamera(45, viewport.aspect, 0.5, 2000);
    this.instance.position.set(16, 11, 22);

    this.controls = new CameraControls(this.instance, domElement);
    this.controls.smoothTime = 0.28;
    this.controls.draggingSmoothTime = 0.14;
    this.controls.dollySpeed = 0.45;
    this.controls.truckSpeed = 2.0;
    this.controls.dollyToCursor = false;
    this.controls.infinityDolly = false;
    this.controls.mouseButtons.left = CameraControls.ACTION.ROTATE;
    this.controls.mouseButtons.middle = CameraControls.ACTION.DOLLY;
    this.controls.mouseButtons.right = CameraControls.ACTION.TRUCK;
    this.controls.mouseButtons.wheel = CameraControls.ACTION.DOLLY;
    this.controls.touches.one = CameraControls.ACTION.TOUCH_ROTATE;
    this.controls.touches.two = CameraControls.ACTION.TOUCH_DOLLY_TRUCK;
    this.controls.minDistance = 24;
    this.controls.maxDistance = 1150;
    this.controls.maxPolarAngle = Math.PI * 0.46;
    this.controls.setTarget(0, 1.5, 0, false);
    this.defaultDistance = 579.2;

    this._gsapTween = null;
    this._gestureScale = 1;
    this._onControlStart = () => this.cancelTransition();
    this.controls.addEventListener('controlstart', this._onControlStart);

    // Handle laptop trackpad pinch (Ctrl+Wheel) & prevent page scroll/zoom over 3D canvas
    this._onWheel = (e) => {
      e.preventDefault();
      if (e.ctrlKey && this.controls) {
        e.stopPropagation();
        this.cancelTransition();
        const dist = this.getDistance();
        const minD = this.controls.minDistance ?? 24;
        const maxD = this.controls.maxDistance ?? 1150;
        const clampedDelta = Math.max(-60, Math.min(60, e.deltaY));
        const targetDist = Math.max(minD, Math.min(maxD, dist * (1 + clampedDelta * 0.0045)));
        this.controls.dollyTo(targetDist, true);
      }
    };
    this._onGestureStart = (e) => {
      e.preventDefault();
      this._gestureScale = e.scale || 1;
    };
    this._onGestureChange = (e) => {
      e.preventDefault();
      if (!this.controls || !e.scale) return;
      this.cancelTransition();
      const deltaScale = e.scale - this._gestureScale;
      this._gestureScale = e.scale;
      const dist = this.getDistance();
      this.controls.dolly(deltaScale * Math.max(24, dist * 0.65), true);
    };
    if (this.domElement) {
      this.domElement.addEventListener('wheel', this._onWheel, { passive: false, capture: true });
      this.domElement.addEventListener('gesturestart', this._onGestureStart, { passive: false });
      this.domElement.addEventListener('gesturechange', this._onGestureChange, { passive: false });
    }
  }

  getDistance() {
    if (!this.controls) return this.defaultDistance;
    const p = new THREE.Vector3();
    const t = new THREE.Vector3();
    this.controls.getPosition(p);
    this.controls.getTarget(t);
    return p.distanceTo(t);
  }

  zoomBy(factor = 0.8, smooth = true) {
    if (!this.controls) return;
    this.cancelTransition();
    const minD = this.controls.minDistance ?? 12;
    const maxD = this.controls.maxDistance ?? 1400;
    const targetDist = Math.max(minD, Math.min(maxD, this.getDistance() * factor));
    this.controls.dollyTo(targetDist, smooth);
  }

  resetZoom(smooth = true) {
    if (!this.controls) return;
    this.cancelTransition();
    const minD = this.controls.minDistance ?? 12;
    const maxD = this.controls.maxDistance ?? 1400;
    const targetDist = Math.max(minD, Math.min(maxD, this.defaultDistance));
    this.controls.dollyTo(targetDist, smooth);
  }

  cancelTransition() {
    if (this._gsapTween) {
      this._gsapTween.kill();
      this._gsapTween = null;
    }
  }

  flyTo({ position, target, duration = 1.4, ease = 'power3.inOut' }) {
    this.cancelTransition();

    const currentPos = new THREE.Vector3();
    const currentTarget = new THREE.Vector3();
    this.controls.getPosition(currentPos);
    this.controls.getTarget(currentTarget);

    const state = {
      px: currentPos.x,
      py: currentPos.y,
      pz: currentPos.z,
      tx: currentTarget.x,
      ty: currentTarget.y,
      tz: currentTarget.z,
    };

    return new Promise((resolve) => {
      this._gsapTween = gsap.to(state, {
        px: position[0],
        py: position[1],
        pz: position[2],
        tx: target[0],
        ty: target[1],
        tz: target[2],
        duration,
        ease,
        onUpdate: () => {
          this.controls.setLookAt(
            state.px,
            state.py,
            state.pz,
            state.tx,
            state.ty,
            state.tz,
            false
          );
        },
        onComplete: () => {
          this._gsapTween = null;
          resolve();
        },
      });
    });
  }

  resize() {
    this.instance.aspect = this.viewport.aspect;
    this.instance.updateProjectionMatrix();
  }

  update(delta) {
    this.controls.update(delta);
  }

  destroy() {
    this.cancelTransition();
    if (this.domElement) {
      this.domElement.removeEventListener('wheel', this._onWheel, { capture: true });
      this.domElement.removeEventListener('gesturestart', this._onGestureStart);
      this.domElement.removeEventListener('gesturechange', this._onGestureChange);
    }
    if (this.controls) {
      this.controls.removeEventListener('controlstart', this._onControlStart);
      this.controls.dispose();
      this.controls = null;
    }
  }
}
