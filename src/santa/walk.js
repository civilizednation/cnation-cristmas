import { getSantaParts } from './createSanta.js';

// Slow, toy-like waddle for a Santa built by createSanta().
//
// Feet move linearly backwards while planted and arc forwards while lifted, so
// as long as the root travels at `groundSpeed` the boots never slide.

const STRIDE = 0.17; // half of the step length, in model units
const LIFT = 0.13;
const CYCLE = 1.6; // seconds per full left+right step at cadence 1

export function createWalkAnimator(santa, { cadence = 1, phase: startPhase = 0 } = {}) {
  const { body, head, leftArm, rightArm, leftFoot, rightFoot } = getSantaParts(santa);
  let phase = startPhase % (Math.PI * 2);
  let time = 0;
  let amount = 0; // 0 = standing, 1 = walking

  function placeFoot(foot, s, k) {
    const rest = foot.userData.restPosition;
    let z;
    let y = 0;
    let pitch = 0;
    if (s < Math.PI) {
      // Planted: slide back at exactly the walking speed.
      z = STRIDE * (1 - (2 * s) / Math.PI);
    } else {
      // Swinging: lift and arc forward, toe up a little.
      const w = s - Math.PI;
      z = -STRIDE * Math.cos(w);
      y = LIFT * Math.sin(w);
      pitch = -0.28 * Math.sin(w);
    }
    foot.position.set(rest[0], rest[1] + y * k, rest[2] + z * k);
    foot.rotation.x = pitch * k;
  }

  return {
    cadence,

    /** Speed of the root, in model units per second, when fully walking. */
    get groundSpeed() {
      return (4 * STRIDE) / (CYCLE / this.cadence);
    },

    /** Current walk blend (0 = idle, 1 = walking). */
    get amount() {
      return amount;
    },

    /**
     * Advance the animation.
     * @param {number} dt seconds since the last frame
     * @param {number} target 1 to walk, 0 to stand still
     * @returns {number} distance travelled this frame, in model units
     */
    update(dt, target = 1) {
      dt = Math.min(dt, 0.1);
      time += dt;
      amount += (target - amount) * Math.min(1, dt * 5);
      if (Math.abs(target - amount) < 0.002) amount = target;

      const k = amount;
      if (k > 0) phase = (phase + (dt * Math.PI * 2 * this.cadence) / CYCLE) % (Math.PI * 2);

      placeFoot(leftFoot, phase, k);
      placeFoot(rightFoot, (phase + Math.PI) % (Math.PI * 2), k);

      // Body: rises over each planted foot and rocks towards it.
      const bob = 0.05 * (1 - Math.cos(2 * phase)) * 0.5;
      const roll = 0.075 * Math.sin(phase);
      const breathe = Math.sin(time * 2.1);
      const bodyRest = body.userData.restPosition;
      body.position.y = bodyRest[1] + bob * k + 0.008 * breathe * (1 - k);
      body.rotation.z = roll * k;
      body.rotation.y = 0.06 * Math.cos(phase) * k;
      body.rotation.x = 0.045 * k;

      // Arms swing against the legs on the same side.
      const swing = 0.42 * Math.cos(phase) * k;
      leftArm.rotation.x = swing;
      rightArm.rotation.x = -swing;
      leftArm.rotation.z = -0.04 * breathe * (1 - k);
      rightArm.rotation.z = 0.04 * breathe * (1 - k);

      // Head stays level-ish and nods a little with each step.
      head.rotation.z = -roll * 0.55 * k + 0.025 * Math.sin(time * 0.9) * (1 - k);
      head.rotation.x = (0.035 * Math.sin(2 * phase + 0.6) - 0.03) * k;
      head.rotation.y = -0.05 * Math.cos(phase) * k;

      return this.groundSpeed * k * dt;
    },
  };
}
