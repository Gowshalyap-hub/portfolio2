export const HELICOPTER_LANDING = Object.freeze({
  approachStartZ: 140,
  approachHoverZ: 4,
  approachHeightMin: 15,
  approachHeightMax: 28,
  hoverHeight: 3.5,
  surfaceY: 0.45,
  brakingDeceleration: 2.4,
  descentRate: 4.5,
});

function damp(current, target, lambda, delta) {
  return target + (current - target) * Math.exp(-lambda * delta);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function createHelicopterLandingState(startingPose = {}, padElevation = 14) {
  const startingAltitude = clamp(
    (startingPose.y ?? padElevation + 22) - padElevation,
    HELICOPTER_LANDING.approachHeightMin,
    HELICOPTER_LANDING.approachHeightMax
  );

  return {
    x: clamp(startingPose.x ?? 0, -14, 14),
    y: startingAltitude,
    approachStartHeight: startingAltitude,
    z: HELICOPTER_LANDING.approachStartZ,
    speed: clamp(startingPose.speed ?? 42, 20, 48),
    heading: clamp(startingPose.heading ?? 0, -0.25, 0.25),
    pitch: startingPose.pitch ?? -0.08,
    roll: startingPose.roll ?? 0,
    rotorRpm: clamp(startingPose.rotorRpm ?? 1, 0, 1),
    phase: 'Approach',
    elapsed: 0,
    arrivalNotified: false,
  };
}

export function advanceHelicopterLanding(state, delta, reducedMotion = false) {
  const dt = Math.min(delta, 0.05) * (reducedMotion ? 2 : 1);
  state.elapsed += dt;

  if (state.phase === 'Arrived') {
    state.x = 0;
    state.z = 0;
    state.y = HELICOPTER_LANDING.surfaceY;
    state.speed = 0;
    state.pitch = 0;
    state.roll = 0;
    state.heading = 0;
    state.rotorRpm = damp(state.rotorRpm, 0.08, 1.5, dt);
    return state;
  }

  state.rotorRpm = damp(state.rotorRpm, 1, 3.6, dt);
  state.x = damp(state.x, 0, 2.4, dt);
  state.heading = damp(state.heading, 0, 2.8, dt);
  state.roll = damp(state.roll, 0, 3.2, dt);

  if (state.phase === 'Approach') {
    const distanceToHover = Math.max(0, state.z - HELICOPTER_LANDING.approachHoverZ);
    const targetSpeed = clamp(distanceToHover * 0.35, 2.5, 44);
    state.speed = damp(state.speed, targetSpeed, HELICOPTER_LANDING.brakingDeceleration, dt);
    state.z = Math.max(
      HELICOPTER_LANDING.approachHoverZ,
      state.z - state.speed * dt
    );

    const altitudeProgress = clamp(
      (state.z - HELICOPTER_LANDING.approachHoverZ) /
        (HELICOPTER_LANDING.approachStartZ - HELICOPTER_LANDING.approachHoverZ),
      0,
      1
    );
    const targetHeight =
      HELICOPTER_LANDING.hoverHeight +
      (state.approachStartHeight - HELICOPTER_LANDING.hoverHeight) * altitudeProgress;
    state.y = damp(state.y, targetHeight, 1.8, dt);
    state.pitch = damp(state.pitch, -0.06 * altitudeProgress, 2.8, dt);

    if (state.z <= HELICOPTER_LANDING.approachHoverZ) {
      state.speed = 0;
      state.phase = 'Vertical Landing';
    }
  } else if (state.phase === 'Final Hover') {
    state.speed = damp(state.speed, Math.min(3.2, state.z * 0.3), 2.2, dt);
    state.z = Math.max(0, state.z - state.speed * dt);
    state.y = damp(state.y, HELICOPTER_LANDING.hoverHeight, 2.4, dt);
    state.pitch = damp(state.pitch, 0, 3.5, dt);

    if (state.z <= 0.01 && state.speed <= 0.2 && state.y <= HELICOPTER_LANDING.hoverHeight + 0.2) {
      state.x = 0;
      state.z = 0;
      state.speed = 0;
      state.phase = 'Vertical Landing';
    }
  } else if (state.phase === 'Vertical Landing') {
    state.speed = 0;
    state.x = damp(state.x, 0, 4.5, dt);
    state.z = damp(state.z, 0, 4.5, dt);
    state.pitch = damp(state.pitch, 0, 4.5, dt);
    state.y = Math.max(HELICOPTER_LANDING.surfaceY, state.y - HELICOPTER_LANDING.descentRate * dt);

    if (state.y <= HELICOPTER_LANDING.surfaceY) {
      state.y = HELICOPTER_LANDING.surfaceY;
      state.phase = 'Arrived';
    }
  }

  return state;
}
