export const AIRPLANE_RUNWAY = Object.freeze({
  thresholdX: -108,
  startX: -320,
  stopX: 117.5,
  centerZ: -24,
  surfaceY: 0.45,
  heading: 0,
  glideAngle: (3 * Math.PI) / 180,
  brakingDeceleration: 2.8,
});

function damp(current, target, lambda, delta) {
  return target + (current - target) * Math.exp(-lambda * delta);
}

export function createAirplaneLandingState() {
  return {
    x: AIRPLANE_RUNWAY.startX,
    y:
      AIRPLANE_RUNWAY.surfaceY +
      Math.tan(AIRPLANE_RUNWAY.glideAngle) *
        (AIRPLANE_RUNWAY.thresholdX - AIRPLANE_RUNWAY.startX),
    z: AIRPLANE_RUNWAY.centerZ,
    speed: 85,
    heading: AIRPLANE_RUNWAY.heading,
    pitch: -AIRPLANE_RUNWAY.glideAngle,
    roll: 0,
    phase: 'Approach',
    elapsed: 0,
  };
}

export function advanceAirplaneLanding(state, delta, reducedMotion = false) {
  if (state.phase === 'Arrived') return state;

  const dt = Math.min(delta, 0.05) * (reducedMotion ? 2 : 1);
  state.elapsed += dt;

  if (state.phase === 'Approach') {
    const distanceToThreshold = Math.max(0, AIRPLANE_RUNWAY.thresholdX - state.x);
    const targetSpeed = 48 + 37 * Math.min(distanceToThreshold / 650, 1);
    state.speed = damp(state.speed, targetSpeed, 1.8, dt);

    const nextX = state.x + state.speed * dt;
    if (nextX >= AIRPLANE_RUNWAY.thresholdX) {
      state.x = AIRPLANE_RUNWAY.thresholdX;
      state.y = AIRPLANE_RUNWAY.surfaceY;
      state.speed = Math.max(state.speed, 28);
      state.pitch = 0.018;
      state.phase = 'Landing Roll';
    } else {
      state.x = nextX;
      const flare = Math.min(distanceToThreshold / 55, 1);
      state.y =
        AIRPLANE_RUNWAY.surfaceY +
        Math.tan(AIRPLANE_RUNWAY.glideAngle) * distanceToThreshold * flare;
      state.pitch = distanceToThreshold < 55 ? 0.018 * (1 - flare) : -AIRPLANE_RUNWAY.glideAngle;
    }
  } else {
    state.speed = Math.max(0, state.speed - AIRPLANE_RUNWAY.brakingDeceleration * dt);
    state.x = Math.min(AIRPLANE_RUNWAY.stopX, state.x + state.speed * dt);
    state.y = AIRPLANE_RUNWAY.surfaceY;
    state.pitch = 0;

    if (state.speed <= 0.2 || state.x >= AIRPLANE_RUNWAY.stopX) {
      state.speed = 0;
      state.phase = 'Arrived';
    }
  }

  return state;
}
