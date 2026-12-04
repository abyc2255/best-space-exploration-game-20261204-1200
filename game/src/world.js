// world.js — the simulation for Starlight Salvage.
// Pure logic: no DOM, no canvas, no audio. Node can import this file to run
// the autopilot headlessly, and the browser game steps the same world.
//
// The mission: survey all five charted sites, then fly home. Fuel burns when
// you thrust; asteroids dent the hull; a survey needs the ship holding still
// inside a site's scan ring for SCAN_TIME seconds.

import {
  WORLD_W, WORLD_H, SHIP_ACCEL, SHIP_MAX_SPEED, SHIP_TURN, SHIP_BRAKE,
  SHIP_DRAG, SHIP_RADIUS, FUEL_MAX, FUEL_BURN, FUEL_REFILL_RATE,
  HULL_MAX, ASTEROID_DAMAGE, PLANET_DAMAGE, INVULN_TIME, SCAN_RING,
  SCAN_HOLD_SPEED, SCAN_TIME, DOCK_RADIUS, CACHE_RADIUS,
  ASTEROID_COUNT, CACHE_COUNT, STAR_LAYERS, NEBULA_COUNT,
} from './config.js';
import { mulberry32, range, rangeInt, pick } from './random.js';

// The five charted sites. Positions are the charted anchors; each seed jitters
// them a little so no two maps are identical, but the route stays the same shape.
const SITE_CHART = [
  { name: 'Vesper Reef', kind: 'planet', x: 1050, y: 620, radius: 86, color: '#3fae8a', salvage: 48,
    flavor: 'Algae seas under a cracked ice shelf. The reef sings back on sonar.' },
  { name: 'Kestrel Moon', kind: 'moon', x: 1750, y: 1480, radius: 58, color: '#b8c4d4', salvage: 36,
    flavor: 'A dead moon, pocked with old impact glass. Something glints in the dust.' },
  { name: "Freighter 'Halcyon'", kind: 'wreck', x: 2380, y: 700, radius: 70, color: '#c98a4b', salvage: 72,
    flavor: 'A derelict hauler, holds still sealed. Her manifest lists cargo nobody claimed.' },
  { name: 'Ancient Relay', kind: 'relay', x: 2960, y: 1520, radius: 62, color: '#9a7fe0', salvage: 64,
    flavor: 'Older than any chart. It answers the scan with a pulse, patient as stone.' },
  { name: 'Ember V', kind: 'planet', x: 3060, y: 520, radius: 92, color: '#e0643c', salvage: 58,
    flavor: 'A ember world, volcanoes breathing through the dark. Rich ground, hot temper.' },
];

const CACHE_SPOTS = [
  { x: 1420, y: 1080 },
  { x: 2620, y: 1080 },
  { x: 2080, y: 1860 },
];

const NEBULA_COLORS = ['#173a6e', '#3d1f5e', '#0e4d4a', '#5e2a3d', '#274a7a'];

/** Build a fresh world from a seed string or number. */
export function createWorld(seed) {
  const seedNum = typeof seed === 'number' ? seed >>> 0 : parseInt(String(seed), 10) || 1;
  const rng = mulberry32(seedNum);

  const stars = STAR_LAYERS.map((layer) => {
    const points = [];
    for (let i = 0; i < layer.count; i++) {
      points.push({
        x: rng() * WORLD_W, y: rng() * WORLD_H,
        r: layer.size * (0.6 + rng() * 0.8),
        twinkle: rng() * Math.PI * 2,
        bright: rng() < 0.12,
      });
    }
    return { ...layer, points };
  });

  const nebulae = [];
  for (let i = 0; i < NEBULA_COUNT; i++) {
    nebulae.push({
      x: range(rng, 200, WORLD_W - 200), y: range(rng, 200, WORLD_H - 200),
      r: range(rng, 260, 520), color: pick(rng, NEBULA_COLORS),
    });
  }

  const sites = SITE_CHART.map((s) => ({
    ...s,
    x: s.x + range(rng, -110, 110),
    y: s.y + range(rng, -90, 90),
    surveyed: false,
    scan: 0, // 0..1 survey progress
    seed: rangeInt(rng, 0, 999999),
  }));

  const caches = CACHE_SPOTS.map((c) => ({
    x: c.x + range(rng, -80, 80), y: c.y + range(rng, -80, 80),
    used: false,
  }));

  const asteroids = [];
  for (let i = 0; i < ASTEROID_COUNT; i++) {
    let x = range(rng, 80, WORLD_W - 80);
    let y = range(rng, 80, WORLD_H - 80);
    // Keep the launch lane and the sites clear so the first seconds are fair.
    if (Math.hypot(x - 320, y - 1100) < 260) { x += 420; }
    for (const s of sites) {
      if (Math.hypot(x - s.x, y - s.y) < s.radius + 160) { x = (x + 700) % (WORLD_W - 160) + 80; }
    }
    const verts = [];
    const n = rangeInt(rng, 7, 10);
    for (let v = 0; v < n; v++) verts.push(range(rng, 0.7, 1.15));
    asteroids.push({
      x, y, radius: range(rng, 13, 30),
      vx: range(rng, -26, 26), vy: range(rng, -26, 26),
      rot: rng() * Math.PI * 2, spin: range(rng, -0.4, 0.4), verts,
    });
  }

  return {
    seed: seedNum,
    time: 0,
    state: 'title', // title | play | pause | win | lose
    loseReason: '',
    ship: {
      x: 320, y: 1100, angle: 0, vx: 0, vy: 0,
      fuel: FUEL_MAX, hull: HULL_MAX, salvage: 0,
      thrusting: false, invuln: 0,
    },
    home: { x: 320, y: 1100, radius: 74 },
    sites, caches, asteroids, stars, nebulae,
    surveyedCount: 0,
    log: [{ t: 0, text: 'Launch from Meridian Home. Five sites charted — survey them all, then come back.' }],
    events: [], // one-frame sound cues for the renderer/audio layer
  };
}

/** The next objective: the nearest unsurveyed site, else home. */
export function currentTarget(world) {
  const unsurveyed = world.sites.filter((s) => !s.surveyed);
  if (unsurveyed.length === 0) return { kind: 'home', x: world.home.x, y: world.home.y, name: 'Meridian Home' };
  let best = unsurveyed[0];
  let bestD = Infinity;
  for (const s of unsurveyed) {
    const d = Math.hypot(s.x - world.ship.x, s.y - world.ship.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return { kind: 'site', x: best.x, y: best.y, name: best.name, site: best };
}

function addLog(world, text) {
  world.log.push({ t: world.time, text });
  if (world.log.length > 8) world.log.shift();
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * One simulation step. input: { thrust, left, right, brake } booleans.
 * The world only advances while state is 'play'; title/win/lose freeze it.
 */
export function stepWorld(world, input, dt) {
  if (world.state !== 'play') return;
  const ship = world.ship;
  world.time += dt;
  world.events.length = 0;

  // Steering.
  if (input.left) ship.angle -= SHIP_TURN * dt;
  if (input.right) ship.angle += SHIP_TURN * dt;

  // Thrust burns fuel; braking kills velocity fast.
  const speed = Math.hypot(ship.vx, ship.vy);
  ship.thrusting = false;
  if (input.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP_ACCEL * dt;
    ship.vy += Math.sin(ship.angle) * SHIP_ACCEL * dt;
    ship.fuel = Math.max(0, ship.fuel - FUEL_BURN * dt);
    ship.thrusting = true;
  }
  if (input.brake) {
    const s = Math.hypot(ship.vx, ship.vy);
    if (s > 0) {
      const cut = Math.min(s, SHIP_BRAKE * dt);
      ship.vx -= (ship.vx / s) * cut;
      ship.vy -= (ship.vy / s) * cut;
    }
  }

  // Gentle drag, then clamp to top speed.
  const drag = Math.max(0, 1 - SHIP_DRAG * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const sp = Math.hypot(ship.vx, ship.vy);
  if (sp > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / sp) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / sp) * SHIP_MAX_SPEED;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // World edges bounce.
  if (ship.x < SHIP_RADIUS) { ship.x = SHIP_RADIUS; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD_W - SHIP_RADIUS) { ship.x = WORLD_W - SHIP_RADIUS; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < SHIP_RADIUS) { ship.y = SHIP_RADIUS; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD_H - SHIP_RADIUS) { ship.y = WORLD_H - SHIP_RADIUS; ship.vy = -Math.abs(ship.vy) * 0.5; }

  if (ship.invuln > 0) ship.invuln -= dt;

  // Asteroids drift and wrap; a hit dents the hull and bounces the ship off.
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.spin * dt;
    if (a.x < -40) a.x = WORLD_W + 40;
    if (a.x > WORLD_W + 40) a.x = -40;
    if (a.y < -40) a.y = WORLD_H + 40;
    if (a.y > WORLD_H + 40) a.y = -40;
    const dx = ship.x - a.x;
    const dy = ship.y - a.y;
    const dist = Math.hypot(dx, dy);
    const minD = a.radius + SHIP_RADIUS;
    if (dist < minD && dist > 0.01 && ship.invuln <= 0) {
      const nx = dx / dist;
      const ny = dy / dist;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.8 * into * nx;
        ship.vy -= 1.8 * into * ny;
      }
      ship.x = a.x + nx * minD;
      ship.y = a.y + ny * minD;
      ship.hull = Math.max(0, ship.hull - ASTEROID_DAMAGE);
      ship.invuln = INVULN_TIME;
      world.events.push('impact');
      addLog(world, `Hull breach — asteroid impact, −${ASTEROID_DAMAGE} hull.`);
      if (ship.hull <= 0) {
        world.state = 'lose';
        world.loseReason = 'destroyed';
        world.events.push('lose');
        return;
      }
    }
  }

  // Planets and the relay are solid: bounce off, no damage.
  for (const s of world.sites) {
    const dx = ship.x - s.x;
    const dy = ship.y - s.y;
    const dist = Math.hypot(dx, dy);
    const minD = s.radius + SHIP_RADIUS;
    if (dist < minD && dist > 0.01) {
      const nx = dx / dist;
      const ny = dy / dist;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.7 * into * nx;
        ship.vy -= 1.7 * into * ny;
        if (PLANET_DAMAGE > 0) ship.hull = Math.max(0, ship.hull - PLANET_DAMAGE);
      }
      ship.x = s.x + nx * minD;
      ship.y = s.y + ny * minD;
    }
  }

  // Refuel at home or at a cache.
  const homeD = Math.hypot(ship.x - world.home.x, ship.y - world.home.y);
  let refuelling = false;
  if (homeD < DOCK_RADIUS) refuelling = true;
  for (const c of world.caches) {
    if (Math.hypot(ship.x - c.x, ship.y - c.y) < CACHE_RADIUS) refuelling = true;
  }
  if (refuelling && ship.fuel < FUEL_MAX) {
    const before = ship.fuel;
    ship.fuel = Math.min(FUEL_MAX, ship.fuel + FUEL_REFILL_RATE * dt);
    if (before < FUEL_MAX - 1 && ship.fuel >= FUEL_MAX - 1) {
      addLog(world, 'Tanks full. Fuel reserves restored.');
      world.events.push('refuel');
    }
  }

  // Surveying: hold still inside a site's ring and the scan fills.
  for (const s of world.sites) {
    if (s.surveyed) continue;
    const d = Math.hypot(ship.x - s.x, ship.y - s.y);
    const curSpeed = Math.hypot(ship.vx, ship.vy);
    if (d < SCAN_RING && curSpeed < SCAN_HOLD_SPEED) {
      s.scan = Math.min(1, s.scan + dt / SCAN_TIME);
      if (s.scan >= 1) {
        s.surveyed = true;
        world.surveyedCount++;
        ship.salvage += s.salvage;
        world.events.push('survey');
        addLog(world, `Surveyed ${s.name}: +${s.salvage} salvage. ${s.flavor}`);
      }
    } else if (d >= SCAN_RING) {
      s.scan = Math.max(0, s.scan - dt / SCAN_TIME);
    }
  }

  // Win: every site surveyed and back inside the home dock.
  if (world.surveyedCount === world.sites.length && homeD < DOCK_RADIUS) {
    world.state = 'win';
    world.events.push('win');
    addLog(world, `All five sites charted. Mission complete — ${ship.salvage} salvage brought home.`);
    return;
  }

  // Lose: out of fuel while nowhere to refuel.
  if (ship.fuel <= 0 && !refuelling) {
    world.state = 'lose';
    world.loseReason = 'adrift';
    world.events.push('lose');
  }
}

/**
 * Autopilot: a velocity PD controller that flies the mission on its own.
 * Used for the staged screenshots (?shot=play / ?shot=end) and for headless
 * testing. It steers toward the current target, brakes into the scan ring,
 * holds still for the survey, then moves on — and comes home at the end.
 */
export function autopilotInput(world) {
  const ship = world.ship;
  const target = currentTarget(world);
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const input = { thrust: false, left: false, right: false, brake: false };
  if (world.state !== 'play') return input;

  const speed = Math.hypot(ship.vx, ship.vy);
  const insideRing = target.kind === 'site' && dist < SCAN_RING - 25;

  // Inside a survey ring and slow enough: hold still, let the scan run.
  if (insideRing && speed < SCAN_HOLD_SPEED) {
    if (speed > 12) input.brake = true;
    return input;
  }

  // Desired velocity: fast when far, easing to a stop at the target.
  const wantSpeed = target.kind === 'site'
    ? Math.min(SHIP_MAX_SPEED, Math.max(0, (dist - SCAN_RING * 0.55) * 1.35))
    : Math.min(SHIP_MAX_SPEED, Math.max(0, (dist - 60) * 1.35));
  const wantVx = dist > 1 ? (dx / dist) * wantSpeed : 0;
  const wantVy = dist > 1 ? (dy / dist) * wantSpeed : 0;

  // Steer the nose toward the desired velocity (or the target if stopped).
  const aimX = (wantVx - ship.vx) + dx * 0.02;
  const aimY = (wantVy - ship.vy) + dy * 0.02;
  const aimAngle = Math.atan2(aimY, aimX);
  const diff = wrapAngle(aimAngle - ship.angle);
  if (diff > 0.12) input.right = true;
  else if (diff < -0.12) input.left = true;

  const along = ship.vx * Math.cos(ship.angle) + ship.vy * Math.sin(ship.angle);
  const wantAlong = wantVx * Math.cos(ship.angle) + wantVy * Math.sin(ship.angle);
  if (Math.abs(diff) < 0.7 && wantAlong > along + 12) input.thrust = true;
  if (wantAlong < along - 55) input.brake = true;
  // Overshooting the ring while fast: brake hard instead of orbiting.
  if (target.kind === 'site' && dist < SCAN_RING + 60 && speed > 130) input.brake = true;
  return input;
}
