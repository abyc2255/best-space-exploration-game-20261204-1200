// shots.js — deterministic staged scenes for screenshots.
// ?shot=start  the title screen over the live map.
// ?shot=play   mid-mission: the autopilot flies 30 seconds of the mission.
// ?shot=end    mission complete: the autopilot flies the whole mission home.
// Staging fast-forwards the pure simulation in a tight loop (no rendering),
// then freezes the world so the frame the browser screenshots is exactly
// the staged one. ?seed=N fixes the map; seed 1 is the default.

import { createWorld, stepWorld, autopilotInput } from './world.js';

export function shotParams() {
  const q = new URLSearchParams(window.location.search);
  return {
    seed: q.get('seed') || '1',
    shot: q.get('shot') || '',
  };
}

const DT = 1 / 60;

/** Run the autopilot forward until `stop(world)` is true or time runs out. */
function fastForward(world, stop, maxSeconds) {
  const steps = Math.floor(maxSeconds / DT);
  for (let i = 0; i < steps; i++) {
    if (stop(world)) break;
    stepWorld(world, autopilotInput(world), DT);
  }
}

/**
 * Stage a shot scene on a fresh world. Returns the world ready to render,
 * frozen so the live loop only draws it.
 */
export function stageShot(seed, shot) {
  const world = createWorld(seed);
  world.state = 'play';
  if (shot === 'start') {
    world.state = 'title';
    // Let the title screen breathe: a little star twinkle time, no flying.
    world.time = 3.2;
    return world;
  }
  if (shot === 'play') {
    fastForward(world, (w) => w.time >= 30, 30);
    return world;
  }
  if (shot === 'end') {
    fastForward(world, (w) => w.state === 'win' || w.state === 'lose', 240);
    return world;
  }
  return world;
}
