// main.js — boot and game loop for Starlight Salvage.
// Wires the world, the renderer, input and audio together. States:
// title -> play <-> pause -> win / lose, with R restarting from anywhere.
// In ?shot= mode the world is staged once and frozen for the screenshot.

import { createWorld, stepWorld, autopilotInput } from './world.js';
import { drawWorld } from './render.js';
import { bindInput, controlState, wasPressed, wasClicked, endFrame } from './input.js';
import { setHum, toggleMute, playSurvey, playImpact, playRefuel, playWin, playLose } from './audio.js';
import { stageShot, shotParams } from './shots.js';
import { VIEW_W, VIEW_H } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();
bindInput(canvas);

const params = shotParams();
const SHOT_MODE = params.shot === 'start' || params.shot === 'play' || params.shot === 'end';

let world;
if (SHOT_MODE) {
  world = stageShot(params.seed, params.shot);
} else {
  world = createWorld(params.seed);
}

function restart() {
  world = createWorld(params.seed);
  world.state = 'play';
}

function playEventSounds() {
  for (const e of world.events) {
    if (e === 'survey') playSurvey();
    else if (e === 'impact') playImpact();
    else if (e === 'refuel') playRefuel();
    else if (e === 'win') playWin();
    else if (e === 'lose') playLose();
  }
}

let last = performance.now();

function frame(now) {
  const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
  last = now;

  if (!SHOT_MODE) {
    // Global keys.
    if (wasPressed('KeyM')) toggleMute();
    if (wasPressed('KeyR')) restart();

    if (world.state === 'title') {
      world.time += dt;
      if (wasPressed('Enter') || wasPressed('Space') || wasClicked()) {
        world.state = 'play';
      }
    } else if (world.state === 'play') {
      if (wasPressed('KeyP')) {
        world.state = 'pause';
        setHum(false);
      } else {
        stepWorld(world, controlState(), dt);
        playEventSounds();
        setHum(world.ship.thrusting);
      }
    } else if (world.state === 'pause') {
      if (wasPressed('KeyP')) world.state = 'play';
    } else if (world.state === 'win' || world.state === 'lose') {
      setHum(false);
    }
  } else {
    // Staged shot: the world is frozen; only the star twinkle moves.
    if (world.state === 'title') world.time += dt;
  }

  drawWorld(ctx, world);
  endFrame();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);

// Signal to screenshot tooling that the staged frame is ready to capture.
if (SHOT_MODE) window.__shotReady = true;
