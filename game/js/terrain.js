// Software-3D renderer: sky, sea, island terrain, towns, lighthouse, runway and rings.
// A pinhole camera sits behind the mail plane; every polygon is projected by hand on
// Canvas 2D, so the whole coast is drawn from the height field in world.js.

import { terrainHeightAt, RUNWAY, LIGHTHOUSE, seededRandom } from "./world.js";
import { headingVector, rightVector } from "./aircraft.js";

export const PALETTES = {
  noon:   { skyTop: "#2f7fc4", skyMid: "#7fc3e8", horizon: "#dff2f7", sun: "#fff6d8", fog: [214, 238, 245], sea: [26, 110, 150], seaDeep: [16, 78, 118], sand: [232, 211, 160], grass: [86, 156, 84], forest: [44, 112, 66], rock: [128, 118, 106], snow: [245, 248, 250], ambient: 1.0, lamp: 0.25 },
  golden: { skyTop: "#3a6ea8", skyMid: "#e8a56b", horizon: "#ffd9a0", sun: "#ffdf9e", fog: [246, 205, 155], sea: [36, 104, 138], seaDeep: [22, 72, 104], sand: [238, 205, 150], grass: [96, 150, 76], forest: [48, 104, 60], rock: [138, 112, 96], snow: [252, 240, 224], ambient: 0.92, lamp: 0.7 },
  dusk:   { skyTop: "#1d2c56", skyMid: "#7a4a72", horizon: "#f29a6b", sun: "#ffb37a", fog: [150, 104, 116], sea: [24, 62, 96], seaDeep: [14, 42, 72], sand: [196, 164, 128], grass: [62, 108, 66], forest: [34, 80, 54], rock: [104, 92, 92], snow: [226, 220, 232], ambient: 0.72, lamp: 1.0 },
};

export function makeCamera(plane, width, height) {
  const back = headingVector(plane.headingDeg);
  const right = rightVector(plane.headingDeg);
  const cam = {
    x: plane.x - back.x * 52,
    y: plane.y + 16 - plane.pitchDeg * 0.22,
    z: plane.z - back.z * 52,
    width, height,
    focal: height * 0.92,
    cx: width / 2,
    cy: height * 0.46,
  };
  const pitchRad = (plane.pitchDeg * 0.5 - 3) * Math.PI / 180;
  const rollRad = -plane.rollDeg * 0.5 * Math.PI / 180;
  const fwd = { x: back.x * Math.cos(pitchRad), y: Math.sin(pitchRad), z: back.z * Math.cos(pitchRad) };
  let rgt = { x: right.x, y: 0, z: right.z };
  let up = { x: -back.x * Math.sin(pitchRad), y: Math.cos(pitchRad), z: -back.z * Math.sin(pitchRad) };
  const cosR = Math.cos(rollRad), sinR = Math.sin(rollRad);
  cam.forward = fwd;
  cam.right = { x: rgt.x * cosR + up.x * sinR, y: rgt.y * cosR + up.y * sinR, z: rgt.z * cosR + up.z * sinR };
  cam.up = { x: up.x * cosR - rgt.x * sinR, y: up.y * cosR - rgt.y * sinR, z: up.z * cosR - rgt.z * sinR };
  cam.groundForward = back;
  cam.groundRight = right;
  return cam;
}

export function projectPoint(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const cz = dx * cam.forward.x + dy * cam.forward.y + dz * cam.forward.z;
  if (cz < 6) return null;
  const cx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
  const cy = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
  return { x: cam.cx + cam.focal * cx / cz, y: cam.cy - cam.focal * cy / cz, depth: cz, scale: cam.focal / cz };
}

function mixColour(a, b, t) {
  return `rgb(${Math.round(a[0] + (b[0] - a[0]) * t)},${Math.round(a[1] + (b[1] - a[1]) * t)},${Math.round(a[2] + (b[2] - a[2]) * t)})`;
}

function shade(colour, factor) {
  return [Math.min(255, colour[0] * factor), Math.min(255, colour[1] * factor), Math.min(255, colour[2] * factor)];
}

export function drawSky(ctx, cam, palette, timeOfDay, plane) {
  const grad = ctx.createLinearGradient(0, 0, 0, cam.height * 0.72);
  grad.addColorStop(0, palette.skyTop);
  grad.addColorStop(0.55, palette.skyMid);
  grad.addColorStop(1, palette.horizon);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, cam.width, cam.height);
  // Sun placed at a fixed compass bearing so turns swing it across the sky.
  const sunAzimuth = 248 - timeOfDay * 40;
  const sunHeight = 0.62 - timeOfDay * 0.5;
  const dir = headingVector(sunAzimuth);
  const sun = projectPoint(cam, cam.x + dir.x * 8000, cam.y + sunHeight * 5200, cam.z + dir.z * 8000);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 190);
    glow.addColorStop(0, palette.sun);
    glow.addColorStop(0.18, "rgba(255,226,160,0.75)");
    glow.addColorStop(1, "rgba(255,226,160,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(sun.x - 200, sun.y - 200, 400, 400);
    ctx.fillStyle = palette.sun;
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 30, 0, Math.PI * 2); ctx.fill();
  }
  if (timeOfDay > 0.8) drawStars(ctx, cam);
  drawCloudLayer(ctx, cam, palette, plane);
}

function drawStars(ctx, cam) {
  const rnd = seededRandom(777);
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  for (let i = 0; i < 130; i++) {
    const x = rnd() * cam.width;
    const y = rnd() * cam.height * 0.42;
    ctx.globalAlpha = 0.25 + rnd() * 0.7;
    ctx.fillRect(x, y, rnd() > 0.85 ? 2.4 : 1.3, rnd() > 0.85 ? 2.4 : 1.3);
  }
  ctx.globalAlpha = 1;
}

const CLOUDS = (() => {
  const rnd = seededRandom(20261219);
  const list = [];
  for (let i = 0; i < 42; i++) {
    list.push({ x: (rnd() - 0.5) * 13000, y: 780 + rnd() * 620, z: -6500 + rnd() * 9000, size: 260 + rnd() * 520, puff: rnd() });
  }
  return list;
})();

function drawCloudLayer(ctx, cam, palette, plane) {
  const sorted = CLOUDS.map((c) => ({ c, p: projectPoint(cam, c.x, c.y, c.z) })).filter((e) => e.p && e.p.depth < 11000);
  sorted.sort((a, b) => b.p.depth - a.p.depth);
  for (const { c, p } of sorted) {
    const w = c.size * p.scale;
    if (w < 8 || p.x < -w || p.x > cam.width + w) continue;
    ctx.fillStyle = palette.ambient < 0.8 ? "rgba(238,190,190,0.5)" : "rgba(255,252,246,0.82)";
    for (let i = 0; i < 5; i++) {
      const ox = (i - 2) * w * 0.22;
      const oy = Math.sin(c.puff * 9 + i * 1.7) * w * 0.045;
      ctx.beginPath();
      ctx.ellipse(p.x + ox, p.y + oy, w * (0.3 - Math.abs(i - 2) * 0.045), w * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(120,140,170,0.28)";
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + w * 0.07, w * 0.42, w * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function terrainColour(palette, height, slope, checker, depth) {
  let base;
  if (height < 1.5) base = checker ? palette.sea : palette.seaDeep;
  else if (height < 9) base = palette.sand;
  else if (height < 95) base = checker ? palette.grass : shade(palette.grass, 0.88);
  else if (height < 300) base = checker ? palette.forest : shade(palette.forest, 1.12);
  else if (height < 560) base = palette.rock;
  else base = palette.snow;
  const lit = shade(base, palette.ambient * (1 - Math.min(0.34, slope * 0.5)));
  const fogT = Math.min(0.86, Math.max(0, (depth - 900) / 7200));
  return mixColour(lit, palette.fog, fogT);
}

export function drawTerrainMesh(ctx, cam, palette) {
  const rows = [];
  let dist = 24;
  while (dist < 9800) { rows.push(dist); dist *= 1.125; }
  const cols = 46;
  const grid = rows.map((d) => {
    const extent = d * 1.55 + 160;
    const line = [];
    for (let i = 0; i <= cols; i++) {
      const lat = -extent + (2 * extent * i) / cols;
      const wx = cam.x + cam.groundForward.x * d + cam.groundRight.x * lat;
      const wz = cam.z + cam.groundForward.z * d + cam.groundRight.z * lat;
      const h = terrainHeightAt(wx, wz);
      const y = Math.max(h, 0);
      line.push({ wx, wz, h, y, p: projectPoint(cam, wx, y, wz), d });
    }
    return line;
  });
  for (let r = grid.length - 2; r >= 0; r--) {
    for (let i = 0; i < cols; i++) {
      const a = grid[r][i], b = grid[r][i + 1], c = grid[r + 1][i + 1], d = grid[r + 1][i];
      if (!a.p || !b.p || !c.p || !d.p) continue;
      const avgH = (a.h + b.h + c.h + d.h) / 4;
      const slope = Math.abs(a.h - c.h) / Math.max(40, c.d - a.d);
      const checker = ((Math.floor(a.wx / 170) + Math.floor(a.wz / 170)) & 1) === 0;
      ctx.fillStyle = terrainColour(palette, avgH, slope, checker, a.d);
      ctx.beginPath();
      ctx.moveTo(a.p.x, a.p.y); ctx.lineTo(b.p.x, b.p.y); ctx.lineTo(c.p.x, c.p.y); ctx.lineTo(d.p.x, d.p.y);
      ctx.closePath(); ctx.fill();
    }
  }
  drawSeaSparkle(ctx, cam, palette);
}

function drawSeaSparkle(ctx, cam, palette) {
  ctx.strokeStyle = `rgba(255,255,255,${0.1 + palette.lamp * 0.14})`;
  ctx.lineWidth = 1.4;
  const rnd = seededRandom(99);
  for (let i = 0; i < 90; i++) {
    const d = 120 + rnd() * 2600;
    const lat = (rnd() - 0.5) * d * 2.2;
    const wx = cam.x + cam.groundForward.x * d + cam.groundRight.x * lat;
    const wz = cam.z + cam.groundForward.z * d + cam.groundRight.z * lat;
    if (terrainHeightAt(wx, wz) > 2) continue;
    const p = projectPoint(cam, wx, 1, wz);
    if (!p) continue;
    const len = Math.max(3, 26 * p.scale);
    ctx.beginPath(); ctx.moveTo(p.x - len / 2, p.y); ctx.lineTo(p.x + len / 2, p.y); ctx.stroke();
  }
}

export function drawRunwayStrip(ctx, cam, palette) {
  const hw = RUNWAY.width / 2;
  const corners = [
    [RUNWAY.x - hw, RUNWAY.zNear], [RUNWAY.x + hw, RUNWAY.zNear],
    [RUNWAY.x + hw, RUNWAY.zFar], [RUNWAY.x - hw, RUNWAY.zFar],
  ].map(([x, z]) => projectPoint(cam, x, RUNWAY.elevation + 1.2, z));
  if (corners.some((p) => !p)) return;
  ctx.fillStyle = "#3c4148";
  ctx.beginPath();
  corners.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = Math.max(1, corners[0].scale * 1.6);
  ctx.stroke();
  // Threshold piano keys and centreline dashes.
  ctx.fillStyle = "rgba(255,255,255,0.92)";
  for (let i = -2; i <= 2; i++) {
    const a = projectPoint(cam, RUNWAY.x + i * 16 - 4, RUNWAY.elevation + 1.6, RUNWAY.zNear - 26);
    const b = projectPoint(cam, RUNWAY.x + i * 16 + 4, RUNWAY.elevation + 1.6, RUNWAY.zNear - 26);
    const c = projectPoint(cam, RUNWAY.x + i * 16 + 4, RUNWAY.elevation + 1.6, RUNWAY.zNear - 96);
    const d = projectPoint(cam, RUNWAY.x + i * 16 - 4, RUNWAY.elevation + 1.6, RUNWAY.zNear - 96);
    if (!a || !b || !c || !d) continue;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
  }
  for (let z = RUNWAY.zNear - 190; z > RUNWAY.zFar + 120; z -= 150) {
    const a = projectPoint(cam, RUNWAY.x - 3, RUNWAY.elevation + 1.6, z);
    const b = projectPoint(cam, RUNWAY.x + 3, RUNWAY.elevation + 1.6, z);
    const c = projectPoint(cam, RUNWAY.x + 3, RUNWAY.elevation + 1.6, z - 74);
    const d = projectPoint(cam, RUNWAY.x - 3, RUNWAY.elevation + 1.6, z - 74);
    if (!a || !b || !c || !d) continue;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
  }
  // Amber edge lanterns — the coast's signature.
  for (let z = RUNWAY.zNear; z >= RUNWAY.zFar; z -= 160) {
    for (const side of [-1, 1]) {
      const p = projectPoint(cam, RUNWAY.x + side * (hw + 9), RUNWAY.elevation + 5, z);
      if (!p) continue;
      const r = Math.max(1.6, 3.4 * p.scale);
      ctx.fillStyle = `rgba(255,190,90,${0.45 + palette.lamp * 0.55})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function drawLighthouse(ctx, cam, palette, nowMs) {
  const ground = Math.max(terrainHeightAt(LIGHTHOUSE.x, LIGHTHOUSE.z), 4);
  const base = projectPoint(cam, LIGHTHOUSE.x, ground, LIGHTHOUSE.z);
  const top = projectPoint(cam, LIGHTHOUSE.x, ground + LIGHTHOUSE.height, LIGHTHOUSE.z);
  if (!base || !top || base.depth > 9000) return;
  const wBase = Math.max(2, 17 * base.scale);
  const wTop = Math.max(1.4, 10 * top.scale);
  const bands = 5;
  for (let i = 0; i < bands; i++) {
    const t0 = i / bands, t1 = (i + 1) / bands;
    const y0 = base.y + (top.y - base.y) * t0;
    const y1 = base.y + (top.y - base.y) * t1;
    const w0 = wBase + (wTop - wBase) * t0;
    const w1 = wBase + (wTop - wBase) * t1;
    ctx.fillStyle = i % 2 ? "#c8402e" : "#f6efe2";
    ctx.beginPath();
    ctx.moveTo(base.x - w0, y0); ctx.lineTo(base.x + w0, y0); ctx.lineTo(top.x + w1, y1); ctx.lineTo(top.x - w1, y1);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#26313d";
  ctx.fillRect(top.x - wTop * 1.25, top.y - Math.max(3, 10 * top.scale), wTop * 2.5, Math.max(3, 9 * top.scale));
  const lampR = Math.max(2.4, 7 * top.scale);
  const pulse = 0.72 + 0.28 * Math.sin(nowMs * 0.0022);
  const glow = ctx.createRadialGradient(top.x, top.y - lampR, 1, top.x, top.y - lampR, lampR * 7);
  glow.addColorStop(0, `rgba(255,224,150,${0.95 * palette.lamp * pulse})`);
  glow.addColorStop(1, "rgba(255,224,150,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(top.x - lampR * 7, top.y - lampR * 8, lampR * 14, lampR * 14);
  ctx.fillStyle = "#ffe9a8";
  ctx.beginPath(); ctx.arc(top.x, top.y - lampR * 0.7, lampR * 0.62, 0, Math.PI * 2); ctx.fill();
}

export function drawTownAndTrees(ctx, cam, palette, houses, trees, boatList) {
  const items = [];
  for (const h of houses) { const p = projectPoint(cam, h.x, h.ground, h.z); if (p && p.depth < 6500) items.push({ kind: "house", h, p }); }
  for (const t of trees) { const p = projectPoint(cam, t.x, t.ground, t.z); if (p && p.depth < 4200) items.push({ kind: "tree", t, p }); }
  for (const b of boatList) { const p = projectPoint(cam, b.x, 2, b.z); if (p && p.depth < 6500) items.push({ kind: "boat", b, p }); }
  items.sort((a, b) => b.p.depth - a.p.depth);
  for (const item of items) {
    if (item.kind === "house") drawHouse(ctx, item.h, item.p, palette);
    else if (item.kind === "tree") drawPalm(ctx, item.t, item.p);
    else drawBoat(ctx, item.b, item.p);
  }
}

function drawHouse(ctx, house, p, palette) {
  const w = Math.max(2, house.w * p.scale);
  const h = Math.max(2, house.h * p.scale);
  if (w < 2.2) return;
  const wall = house.hue > 0.66 ? "#e8dcc4" : house.hue > 0.33 ? "#d9b48f" : "#c9d4d8";
  ctx.fillStyle = wall;
  ctx.fillRect(p.x - w / 2, p.y - h, w, h);
  ctx.fillStyle = house.hue > 0.5 ? "#a84a34" : "#7a4a3a";
  ctx.beginPath();
  ctx.moveTo(p.x - w * 0.62, p.y - h); ctx.lineTo(p.x, p.y - h - w * 0.42); ctx.lineTo(p.x + w * 0.62, p.y - h);
  ctx.closePath(); ctx.fill();
  if (palette.lamp > 0.4 && house.lit > 0.35) {
    ctx.fillStyle = `rgba(255,205,110,${palette.lamp})`;
    const ww = Math.max(1.2, w * 0.16);
    ctx.fillRect(p.x - w * 0.28, p.y - h * 0.62, ww, ww * 1.3);
    ctx.fillRect(p.x + w * 0.14, p.y - h * 0.62, ww, ww * 1.3);
  }
}

function drawPalm(ctx, tree, p) {
  const h = Math.max(3, 34 * tree.size * p.scale);
  if (h < 4) return;
  ctx.strokeStyle = "#6b4a2f";
  ctx.lineWidth = Math.max(1, h * 0.05);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.quadraticCurveTo(p.x + tree.lean * h * 0.4, p.y - h * 0.6, p.x + tree.lean * h * 0.8, p.y - h);
  ctx.stroke();
  ctx.strokeStyle = "#2e7d4f";
  ctx.lineWidth = Math.max(1, h * 0.045);
  const topX = p.x + tree.lean * h * 0.8;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(topX, p.y - h);
    ctx.quadraticCurveTo(topX + Math.cos(a) * h * 0.34, p.y - h - Math.abs(Math.sin(a)) * h * 0.16, topX + Math.cos(a) * h * 0.5, p.y - h + h * 0.16);
    ctx.stroke();
  }
}

function drawBoat(ctx, boat, p) {
  const w = Math.max(3, 54 * p.scale);
  if (w < 4) return;
  ctx.fillStyle = "#5a3d2a";
  ctx.beginPath();
  ctx.moveTo(p.x - w / 2, p.y); ctx.lineTo(p.x + w / 2, p.y); ctx.lineTo(p.x + w * 0.32, p.y + w * 0.16); ctx.lineTo(p.x - w * 0.32, p.y + w * 0.16);
  ctx.closePath(); ctx.fill();
  if (boat.sail) {
    ctx.fillStyle = "rgba(250,246,235,0.95)";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - w * 0.95); ctx.lineTo(p.x, p.y - w * 0.08); ctx.lineTo(p.x + w * 0.42, p.y - w * 0.08);
    ctx.closePath(); ctx.fill();
  }
}

export function drawObjectiveRing(ctx, cam, objective, nowMs, isActive) {
  const centre = projectPoint(cam, objective.x, objective.y, objective.z);
  if (!centre) return null;
  const radiusPx = objective.radius * centre.scale;
  const pulse = 1 + Math.sin(nowMs * 0.004) * 0.025;
  ctx.save();
  ctx.translate(centre.x, centre.y);
  ctx.rotate(Math.sin(nowMs * 0.0006) * 0.05);
  ctx.strokeStyle = isActive ? "rgba(255,176,64,0.28)" : "rgba(160,220,255,0.18)";
  ctx.lineWidth = Math.max(3, radiusPx * 0.16);
  ctx.beginPath(); ctx.arc(0, 0, radiusPx * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = isActive ? "#ffb040" : "#9fd8f2";
  ctx.lineWidth = Math.max(2, radiusPx * 0.07);
  ctx.beginPath(); ctx.arc(0, 0, radiusPx * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.92)";
  ctx.lineWidth = Math.max(1.4, radiusPx * 0.028);
  ctx.setLineDash([radiusPx * 0.32, radiusPx * 0.2]);
  ctx.lineDashOffset = -nowMs * 0.05;
  ctx.beginPath(); ctx.arc(0, 0, radiusPx * 0.9 * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  // Four lanterns ride the rim, marking the gate from any angle.
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + nowMs * 0.00045;
    const lx = Math.cos(a) * radiusPx * pulse;
    const ly = Math.sin(a) * radiusPx * pulse;
    ctx.fillStyle = "#ffe2a0";
    ctx.beginPath(); ctx.arc(lx, ly, Math.max(2.2, radiusPx * 0.055), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  return centre;
}

export function drawDropZone(ctx, cam, objective, nowMs) {
  const centre = projectPoint(cam, objective.x, Math.max(terrainHeightAt(objective.x, objective.z), 6) + 4, objective.z);
  if (!centre) return null;
  const r = objective.radius * centre.scale;
  ctx.strokeStyle = "rgba(255,176,64,0.95)";
  ctx.lineWidth = Math.max(2, r * 0.03);
  ctx.setLineDash([14, 10]);
  ctx.lineDashOffset = -nowMs * 0.03;
  ctx.beginPath(); ctx.ellipse(centre.x, centre.y, r, r * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = "rgba(255,190,90,0.16)";
  ctx.beginPath(); ctx.ellipse(centre.x, centre.y, r, r * 0.34, 0, 0, Math.PI * 2); ctx.fill();
  return centre;
}
