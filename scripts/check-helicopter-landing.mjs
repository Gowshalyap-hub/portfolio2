import assert from 'node:assert/strict';
import {
  advanceHelicopterLanding,
  createHelicopterLandingState,
  HELICOPTER_LANDING,
} from '../src/worlds/aboutMeWorld/helicopterLanding.js';

const state = createHelicopterLandingState({ y: 36, speed: 26 }, 14);
assert.equal(state.z, HELICOPTER_LANDING.approachStartZ);
assert.equal(state.y, 22);
assert.ok(state.speed > 0);

const phases = new Set([state.phase]);
let previousZ = state.z;
let previousY = state.y;
for (let frame = 0; frame < 60 * 90 && state.phase !== 'Arrived'; frame += 1) {
  advanceHelicopterLanding(state, 1 / 60);
  phases.add(state.phase);
  assert.ok(state.z <= previousZ, 'Helicopter must approach the helipad');
  assert.ok(state.y <= previousY + 1e-8, 'Helicopter must descend toward the helipad');
  assert.ok(state.y >= HELICOPTER_LANDING.surfaceY, 'Helicopter must not descend below the pad');
  previousZ = state.z;
  previousY = state.y;
}

assert.deepEqual(
  [...phases],
  ['Approach', 'Final Hover', 'Vertical Landing', 'Arrived'],
  'Helicopter must transition through approach, hover, vertical descent, and touchdown'
);
assert.equal(state.phase, 'Arrived');
assert.equal(state.x, 0);
assert.equal(state.z, 0);
assert.equal(state.y, HELICOPTER_LANDING.surfaceY);
assert.equal(state.speed, 0);

const landedPose = { ...state };
for (let frame = 0; frame < 60; frame += 1) advanceHelicopterLanding(state, 1 / 60);
assert.equal(state.x, landedPose.x);
assert.equal(state.y, landedPose.y);
assert.equal(state.z, landedPose.z);
assert.equal(state.speed, landedPose.speed);
assert.ok(state.rotorRpm < landedPose.rotorRpm, 'Rotor RPM must spool down after touchdown');

console.log(
  `Helicopter landing check passed: approach, final hover, vertical touchdown, and stable stop at local helipad x=${state.x.toFixed(2)}, z=${state.z.toFixed(2)}.`
);
