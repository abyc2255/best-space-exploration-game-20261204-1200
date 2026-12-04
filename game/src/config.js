// config.js — every tuning number for Starlight Salvage in one place.
// The map is 3400x2200; the ship crosses it in under a minute at full burn,
// and a careful pilot finishes a survey run with fuel to spare.

export const WORLD_W = 3400;
export const WORLD_H = 2200;
export const VIEW_W = 1280;
export const VIEW_H = 480;

// Ship handling.
export const SHIP_ACCEL = 420; // px/s^2 while thrusting
export const SHIP_MAX_SPEED = 480; // px/s
export const SHIP_TURN = 3.6; // rad/s
export const SHIP_BRAKE = 620; // px/s^2 while braking
export const SHIP_DRAG = 0.12; // gentle velocity damping per second
export const SHIP_RADIUS = 13;

// Resources.
export const FUEL_MAX = 100;
export const FUEL_BURN = 0.5; // per second of thrust
export const FUEL_REFILL_RATE = 45; // per second while docked / at a cache
export const HULL_MAX = 100;
export const ASTEROID_DAMAGE = 8;
export const PLANET_DAMAGE = 0; // planets bounce the ship, they do not hurt it
export const INVULN_TIME = 1.0; // seconds of grace after a hit

// Surveying: hold still inside a site's ring and the scan fills up.
export const SCAN_RING = 175; // px from a site's centre
export const SCAN_HOLD_SPEED = 45; // px/s — slower than this counts as holding still
export const SCAN_TIME = 2.5; // seconds of holding still to complete a survey

// Docking / winning.
export const DOCK_RADIUS = 150; // px from the home station to refuel / finish
export const CACHE_RADIUS = 110; // px from a fuel cache to refuel

// World dressing.
export const ASTEROID_COUNT = 26;
export const CACHE_COUNT = 3;
export const STAR_LAYERS = [
  { count: 170, parallax: 0.18, size: 1.1, alpha: 0.55 },
  { count: 120, parallax: 0.38, size: 1.6, alpha: 0.8 },
  { count: 60, parallax: 0.62, size: 2.3, alpha: 1.0 },
];
export const NEBULA_COUNT = 7;

// Colours for the fiction.
export const COLORS = {
  space: '#04081a',
  spaceEdge: '#0a1030',
  hudPanel: 'rgba(6, 14, 34, 0.78)',
  hudBorder: 'rgba(120, 200, 255, 0.35)',
  hudText: '#cfe9ff',
  hudDim: '#7fa8c9',
  accent: '#5fd4ff',
  amber: '#ffc46b',
  salvage: '#8dff9e',
  danger: '#ff6b6b',
  fuel: '#ffb347',
  hull: '#6bff9e',
};
