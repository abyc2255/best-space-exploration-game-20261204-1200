// render.js — the canvas renderer for Starlight Salvage.
// Draws the star map, the ship, the sites, and every screen: title, HUD,
// ship log, compass, pause, win and lose. All art is drawn in code —
// gradients, circles and polygons — no image files anywhere.

import { WORLD_W, WORLD_H, VIEW_W, VIEW_H, SCAN_RING, DOCK_RADIUS, CACHE_RADIUS, COLORS } from './config.js';
import { currentTarget } from './world.js';

/** Camera that follows the ship and stays inside the map. */
export function cameraFor(world) {
  const x = Math.max(0, Math.min(WORLD_W - VIEW_W, world.ship.x - VIEW_W / 2));
  const y = Math.max(0, Math.min(WORLD_H - VIEW_H, world.ship.y - VIEW_H / 2));
  return { x, y };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  roundRect(ctx, x, y, w, h, 4);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, frac))), h - 2, 3);
  ctx.fill();
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${label} ${value}`, x + 6, y + h / 2 + 0.5);
}

function drawPlanet(ctx, site, cam, time) {
  const x = site.x - cam.x;
  const y = site.y - cam.y;
  const g = ctx.createRadialGradient(x - site.radius * 0.35, y - site.radius * 0.4, site.radius * 0.15, x, y, site.radius);
  g.addColorStop(0, site.color);
  g.addColorStop(1, '#0a0d1e');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, site.radius, 0, Math.PI * 2);
  ctx.fill();

  if (site.kind === 'planet') {
    // Bands and craters so each world reads as a place, not a ball.
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, site.radius, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(x - site.radius, y - site.radius * 0.45, site.radius * 2, site.radius * 0.22);
    ctx.fillRect(x - site.radius, y + site.radius * 0.2, site.radius * 2, site.radius * 0.16);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    for (let i = 0; i < 5; i++) {
      const a = site.seed + i * 977;
      const cx = x + Math.sin(a) * site.radius * 0.55;
      const cy = y + Math.cos(a * 0.7) * site.radius * 0.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 5 + (a % 9), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Thin ring for the ringed world.
    if (site.name === 'Vesper Reef') {
      ctx.strokeStyle = 'rgba(160, 220, 255, 0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y, site.radius * 1.45, site.radius * 0.32, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (site.kind === 'moon') {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (let i = 0; i < 6; i++) {
      const a = site.seed + i * 431;
      ctx.beginPath();
      ctx.arc(x + Math.sin(a) * site.radius * 0.6, y + Math.cos(a * 1.3) * site.radius * 0.55, 4 + (a % 7), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (site.kind === 'wreck') {
    // The derelict freighter: a broken hull with a torn spine.
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.5 + Math.sin(time * 0.1) * 0.02);
    ctx.fillStyle = '#8a6a4a';
    ctx.fillRect(-46, -10, 92, 20);
    ctx.fillStyle = '#a8845c';
    ctx.fillRect(-58, -6, 26, 12);
    ctx.fillStyle = '#5e4630';
    ctx.fillRect(18, -16, 22, 32);
    ctx.fillStyle = '#ffd27a';
    ctx.fillRect(-30, -4, 6, 3);
    ctx.fillRect(-14, -4, 6, 3);
    ctx.restore();
  } else if (site.kind === 'relay') {
    // The ancient relay: a spire with slow blinking lights.
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = site.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 34);
    ctx.lineTo(0, -34);
    ctx.moveTo(-26, 10);
    ctx.lineTo(0, -10);
    ctx.moveTo(26, 10);
    ctx.lineTo(0, -10);
    ctx.stroke();
    const blink = 0.5 + 0.5 * Math.sin(time * 2.2);
    ctx.fillStyle = `rgba(200, 170, 255, ${0.35 + 0.65 * blink})`;
    ctx.beginPath();
    ctx.arc(0, -38, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Scan ring: dashed while uncharted, solid green once surveyed.
  ctx.save();
  ctx.strokeStyle = site.surveyed ? 'rgba(141, 255, 158, 0.55)' : 'rgba(95, 212, 255, 0.45)';
  ctx.lineWidth = site.surveyed ? 2 : 1.5;
  if (!site.surveyed) ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.arc(x, y, SCAN_RING, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Survey progress arc.
  if (!site.surveyed && site.scan > 0) {
    ctx.strokeStyle = COLORS.salvage;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(x, y, SCAN_RING + 9, -Math.PI / 2, -Math.PI / 2 + site.scan * Math.PI * 2);
    ctx.stroke();
  }

  // Label.
  ctx.fillStyle = site.surveyed ? 'rgba(141,255,158,0.9)' : COLORS.hudText;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const mark = site.surveyed ? '✓ ' : '';
  ctx.fillText(`${mark}${site.name}`, x, y + site.radius + 10);
}

function drawHome(ctx, world, cam, time) {
  const x = world.home.x - cam.x;
  const y = world.home.y - cam.y;
  const pulse = 0.5 + 0.5 * Math.sin(time * 1.6);
  ctx.strokeStyle = `rgba(255, 196, 107, ${0.4 + 0.35 * pulse})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.arc(x, y, DOCK_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = COLORS.amber;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, world.home.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 196, 107, 0.16)';
  ctx.beginPath();
  ctx.arc(x, y, world.home.radius, 0, Math.PI * 2);
  ctx.fill();
  // Docking arms.
  ctx.strokeStyle = COLORS.amber;
  ctx.lineWidth = 5;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * world.home.radius, y + Math.sin(a) * world.home.radius);
    ctx.lineTo(x + Math.cos(a) * (world.home.radius + 22), y + Math.sin(a) * (world.home.radius + 22));
    ctx.stroke();
  }
  ctx.fillStyle = '#1a2b4a';
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.amber;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('MERIDIAN HOME', x, y + world.home.radius + 10);
}

function drawCache(ctx, cache, cam, time) {
  const x = cache.x - cam.x;
  const y = cache.y - cam.y;
  const pulse = 0.5 + 0.5 * Math.sin(time * 2 + cache.x);
  ctx.fillStyle = 'rgba(95, 212, 255, 0.2)';
  ctx.beginPath();
  ctx.arc(x, y, CACHE_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(95, 212, 255, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 5]);
  ctx.beginPath();
  ctx.arc(x, y, CACHE_RADIUS, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = `rgba(95, 212, 255, ${0.55 + 0.45 * pulse})`;
  roundRect(ctx, x - 11, y - 14, 22, 28, 4);
  ctx.fill();
  ctx.fillStyle = '#06233a';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('F', x, y + 0.5);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '11px monospace';
  ctx.textBaseline = 'top';
  ctx.fillText('FUEL CACHE', x, y + 18);
}

function drawShip(ctx, world, cam) {
  const ship = world.ship;
  const x = ship.x - cam.x;
  const y = ship.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  // Engine flame while thrusting.
  if (ship.thrusting) {
    const flick = 14 + 8 * Math.abs(Math.sin(world.time * 31));
    const g = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
    g.addColorStop(0, 'rgba(255, 200, 90, 0.95)');
    g.addColorStop(1, 'rgba(255, 90, 40, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - flick, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a salvage tug silhouette — nose, wings, tail fins.
  const blink = ship.invuln > 0 && Math.floor(world.time * 12) % 2 === 0;
  ctx.fillStyle = blink ? 'rgba(230, 240, 255, 0.35)' : '#dfe9f5';
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-6, -11);
  ctx.lineTo(-14, -6);
  ctx.lineTo(-14, 6);
  ctx.lineTo(-6, 11);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2b6cb0';
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-2, -6);
  ctx.lineTo(-2, 6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#0e2a4a';
  ctx.beginPath();
  ctx.arc(4, 0, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCompass(ctx, world) {
  const target = currentTarget(world);
  const cx = VIEW_W / 2;
  const top = 12;
  const ship = world.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.round(Math.hypot(dx, dy));
  const ang = Math.atan2(dy, dx);
  // A strip: tick marks, a needle pointing at the objective, distance readout.
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, cx - 190, top, 380, 30, 6);
  ctx.fill();
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1;
  roundRect(ctx, cx - 190, top, 380, 30, 6);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(207, 233, 255, 0.4)';
  ctx.beginPath();
  ctx.moveTo(cx - 170, top + 15);
  ctx.lineTo(cx + 170, top + 15);
  ctx.stroke();
  for (let i = -8; i <= 8; i++) {
    const tx = cx + i * 20;
    ctx.beginPath();
    ctx.moveTo(tx, top + 10);
    ctx.lineTo(tx, top + 20);
    ctx.stroke();
  }
  const nx = cx + Math.cos(ang) * 150;
  const ny = top + 15 + Math.sin(ang) * 0;
  ctx.fillStyle = target.kind === 'home' ? COLORS.amber : COLORS.accent;
  ctx.beginPath();
  ctx.moveTo(nx, top + 6);
  ctx.lineTo(nx + 6, top + 15);
  ctx.lineTo(nx, top + 24);
  ctx.lineTo(nx - 6, top + 15);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${target.kind === 'home' ? '◈ RETURN HOME' : '◆ ' + target.name.toUpperCase()}  ·  ${dist} km`, cx, top + 44);
}

/** Wrap one log line to the panel width; returns the wrapped lines. */
function wrapLogLine(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [''];
  for (const word of words) {
    const trial = lines[lines.length - 1] === '' ? word : `${lines[lines.length - 1]} ${word}`;
    if (ctx.measureText(trial).width <= maxWidth) lines[lines.length - 1] = trial;
    else lines.push(word);
  }
  return lines;
}

function drawHud(ctx, world) {
  const ship = world.ship;
  // Left cluster: fuel, hull, salvage, sites.
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, 12, 12, 252, 108, 8);
  ctx.fill();
  ctx.strokeStyle = COLORS.hudBorder;
  ctx.lineWidth = 1;
  roundRect(ctx, 12, 12, 252, 108, 8);
  ctx.stroke();
  drawBar(ctx, 22, 22, 232, 18, ship.fuel / 100, COLORS.fuel, 'FUEL', `${Math.round(ship.fuel)}`);
  drawBar(ctx, 22, 46, 232, 18, ship.hull / 100, COLORS.hull, 'HULL', `${Math.round(ship.hull)}`);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`SALVAGE  ${ship.salvage}`, 22, 88);
  ctx.fillStyle = COLORS.salvage;
  ctx.fillText(`SITES  ${world.surveyedCount}/5`, 160, 88);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '11px monospace';
  ctx.fillText(`TIME ${Math.floor(world.time / 60)}:${String(Math.floor(world.time % 60)).padStart(2, '0')}`, 22, 110);

  drawCompass(ctx, world);

  // Ship log, bottom right. Long entries wrap onto a second line.
  const lw = 420;
  const logLines = [];
  ctx.font = '12px monospace';
  for (const entry of world.log.slice(-4)) {
    const t = `${Math.floor(entry.t / 60)}:${String(Math.floor(entry.t % 60)).padStart(2, '0')}`;
    logLines.push(...wrapLogLine(ctx, `${t}  ${entry.text}`, lw - 24));
  }
  const lh = 30 + logLines.length * 17;
  const lx = VIEW_W - lw - 12;
  const ly = VIEW_H - lh - 12;
  ctx.fillStyle = COLORS.hudPanel;
  roundRect(ctx, lx, ly, lw, lh, 8);
  ctx.fill();
  ctx.strokeStyle = COLORS.hudBorder;
  roundRect(ctx, lx, ly, lw, lh, 8);
  ctx.stroke();
  ctx.fillStyle = COLORS.amber;
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('SHIP LOG', lx + 12, ly + 18);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '12px monospace';
  logLines.forEach((line, i) => {
    ctx.fillText(line, lx + 12, ly + 38 + i * 17);
  });

  // Bottom-left hints.
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '11px monospace';
  ctx.fillText('W thrust · A D steer · S brake · R restart · P pause · M mute', 14, VIEW_H - 16);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(3, 6, 18, 0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.accent;
  ctx.font = 'bold 64px monospace';
  ctx.fillText('STARLIGHT', VIEW_W / 2, 150);
  ctx.fillStyle = COLORS.amber;
  ctx.font = 'bold 64px monospace';
  ctx.fillText('SALVAGE', VIEW_W / 2, 218);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '18px monospace';
  ctx.fillText('Survey five charted sites. Bring the salvage home.', VIEW_W / 2, 262);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '14px monospace';
  ctx.fillText('W thrust · A D steer · S brake to hold still inside a scan ring', VIEW_W / 2, 300);
  ctx.fillText('Fuel burns when you thrust — refuel at Meridian Home or a cache', VIEW_W / 2, 324);
  const blink = 0.5 + 0.5 * Math.sin(world.time * 3);
  ctx.fillStyle = `rgba(207, 233, 255, ${0.55 + 0.45 * blink})`;
  ctx.font = 'bold 16px monospace';
  ctx.fillText('CLICK OR PRESS ENTER TO LAUNCH', VIEW_W / 2, 372);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '12px monospace';
  ctx.fillText('A seeded star map · every ?seed=N builds the same run', VIEW_W / 2, 408);
}

function drawEnd(ctx, world, won) {
  ctx.fillStyle = won ? 'rgba(4, 20, 10, 0.72)' : 'rgba(24, 4, 8, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? COLORS.salvage : COLORS.danger;
  ctx.font = 'bold 52px monospace';
  ctx.fillText(won ? 'MISSION COMPLETE' : 'MISSION LOST', VIEW_W / 2, 140);
  ctx.fillStyle = COLORS.hudText;
  ctx.font = '18px monospace';
  if (won) {
    ctx.fillText(`All five sites charted. ${world.ship.salvage} salvage brought home to Meridian.`, VIEW_W / 2, 190);
  } else if (world.loseReason === 'adrift') {
    ctx.fillText('Out of fuel, adrift between the stars. The salvage never made it home.', VIEW_W / 2, 190);
  } else {
    ctx.fillText('Hull zero — the ship came apart on an asteroid. The salvage is scattered.', VIEW_W / 2, 190);
  }
  ctx.fillStyle = COLORS.amber;
  ctx.font = 'bold 16px monospace';
  ctx.fillText(`SALVAGE ${world.ship.salvage}   ·   SITES ${world.surveyedCount}/5   ·   TIME ${Math.floor(world.time / 60)}:${String(Math.floor(world.time % 60)).padStart(2, '0')}`, VIEW_W / 2, 236);
  ctx.fillStyle = COLORS.hudDim;
  ctx.font = '14px monospace';
  ctx.fillText('Press R to fly again', VIEW_W / 2, 286);
}

/** Draw one frame of the game. */
export function drawWorld(ctx, world) {
  // Backdrop.
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, COLORS.spaceEdge);
  bg.addColorStop(1, COLORS.space);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const cam = cameraFor(world);

  // Nebulae, far behind everything.
  for (const n of world.nebulae) {
    const x = n.x - cam.x * 0.55;
    const y = n.y - cam.y * 0.55;
    const g = ctx.createRadialGradient(x, y, 0, x, y, n.r);
    g.addColorStop(0, n.color + '55');
    g.addColorStop(1, n.color + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Parallax starfield.
  for (const layer of world.stars) {
    for (const s of layer.points) {
      const x = s.x - cam.x * layer.parallax;
      const y = s.y - cam.y * layer.parallax;
      if (x < -4 || x > VIEW_W + 4 || y < -4 || y > VIEW_H + 4) continue;
      const tw = 0.75 + 0.25 * Math.sin(world.time * 1.5 + s.twinkle);
      ctx.globalAlpha = layer.alpha * tw;
      ctx.fillStyle = s.bright ? '#fff6d8' : '#cfe4ff';
      ctx.beginPath();
      ctx.arc(x, y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // World objects.
  for (const c of world.caches) drawCache(ctx, c, cam, world.time);
  drawHome(ctx, world, cam, world.time);
  for (const s of world.sites) drawPlanet(ctx, s, cam, world.time);

  // Asteroids.
  for (const a of world.asteroids) {
    const x = a.x - cam.x;
    const y = a.y - cam.y;
    if (x < -50 || x > VIEW_W + 50 || y < -50 || y > VIEW_H + 50) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a.rot);
    ctx.fillStyle = '#5a6274';
    ctx.beginPath();
    for (let i = 0; i < a.verts.length; i++) {
      const ang = (i / a.verts.length) * Math.PI * 2;
      const r = a.radius * a.verts[i];
      if (i === 0) ctx.moveTo(Math.cos(ang) * r, Math.sin(ang) * r);
      else ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.arc(-a.radius * 0.25, -a.radius * 0.2, a.radius * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawShip(ctx, world, cam);

  if (world.state === 'play' || world.state === 'pause') drawHud(ctx, world);
  if (world.state === 'pause') {
    ctx.fillStyle = 'rgba(3, 6, 18, 0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = COLORS.hudText;
    ctx.font = 'bold 40px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 8);
    ctx.font = '15px monospace';
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText('Press P to resume · R to restart', VIEW_W / 2, VIEW_H / 2 + 26);
  }
  if (world.state === 'title') drawTitle(ctx, world);
  if (world.state === 'win') { drawHud(ctx, world); drawEnd(ctx, world, true); }
  if (world.state === 'lose') { drawHud(ctx, world); drawEnd(ctx, world, false); }
}
