import assert from 'node:assert/strict';
import {
  AIRPLANE_RUNWAY,
  advanceAirplaneLanding,
  createAirplaneLandingState,
} from '../src/worlds/aboutMeWorld/airplaneLanding.js';

const state = createAirplaneLandingState();
assert.ok(state.x < AIRPLANE_RUNWAY.thresholdX);
assert.ok(state.y > AIRPLANE_RUNWAY.surfaceY);
assert.equal(state.z, AIRPLANE_RUNWAY.centerZ);
assert.equal(state.heading, AIRPLANE_RUNWAY.heading);

let touchedDown = false;
let previousX = state.x;
let previousY = state.y;
for (let frame = 0; frame < 60 * 90 && state.phase !== 'Arrived'; frame += 1) {
  advanceAirplaneLanding(state, 1 / 60);
  assert.ok(state.x >= previousX, 'Airplane must progress toward the runway');
  assert.ok(state.y >= AIRPLANE_RUNWAY.surfaceY, 'Airplane must not pass below runway level');
  assert.ok(state.y <= previousY, 'Airplane must descend toward runway level');
  assert.equal(state.z, AIRPLANE_RUNWAY.centerZ, 'Airplane must remain aligned with the runway');
  if (state.phase === 'Landing Roll') touchedDown = true;
  previousX = state.x;
  previousY = state.y;
}

assert.ok(touchedDown, 'Airplane must touch down before it stops');
assert.equal(state.phase, 'Arrived');
assert.equal(state.speed, 0);
assert.ok(state.x >= AIRPLANE_RUNWAY.thresholdX && state.x <= AIRPLANE_RUNWAY.stopX);
assert.equal(state.y, AIRPLANE_RUNWAY.surfaceY);

const landedPose = { ...state };
advanceAirplaneLanding(state, 1);
assert.deepEqual(state, landedPose, 'Airplane must remain stopped at the runway after landing');

console.log(
  `Airplane landing check passed: aligned approach, touchdown, rollout, and stable stop at local runway x=${state.x.toFixed(2)}, z=${state.z.toFixed(2)}.`
);
