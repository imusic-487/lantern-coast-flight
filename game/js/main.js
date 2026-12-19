// Lantern Coast Flight — an island mail run in one sortie.
// Menu, takeoff, rings, a parcel drop, a timed leg and a scored landing,
// flown in chase view over a hand-projected archipelago. No libraries, no network.

import { TOWNS, townHouses, palmTrees, boats, terrainHeightAt } from "./world.js";
import { freshPlane, stepFlight, brakeOnGround } from "./aircraft.js";
import { MISSION_CHAIN, freshSortie, currentObjective, distanceToObjective, bearingToObjective, advanceSortie, gradeLanding, sortieVerdict } from "./missions.js";
import { PALETTES, makeCamera, projectPoint, drawSky, drawTerrainMesh, drawRunwayStrip, drawLighthouse, drawTownAndTrees, drawObjectiveRing, drawDropZone } from "./terrain.js";
import { drawMailPlane } from "./plane.js";
import { drawFlightHud, drawObjectiveMarker } from "./hud.js";
import { startAudio, updateEngineSound, playChime, playThud } from "./audio.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const WIDTH = 1280;
const HEIGHT = 720;

const HOUSES = TOWNS.flatMap((town) => townHouses(town));
const TREES = palmTrees();
const BOATS = boats();

const params = new URLSearchParams(location.search);
const shotMode = params.get("shot");

let plane = freshPlane();
let sortie = freshSortie();
let phase = "menu"; // menu | flying | paused | ended
let elapsed = 0;
let banner = null;
let parcel = null;
let bursts = [];
let cockpitView = false;
let endTimer = 0;
let landingGrade = null;

const keys = new Set();
const mouseSteer = { active: false, roll: 0, pitch: 0 };

function resetSortie() {
  plane = freshPlane();
  sortie = freshSortie();
  elapsed = 0;
  banner = null;
  parcel = null;
  bursts = [];
  landingGrade = null;
  endTimer = 0;
  phase = "flying";
  showBanner("Mail loaded. Throttle up with Shift — the coast is waiting.", 4.2);
}

function showBanner(text, seconds = 3) {
  banner = { text, until: elapsed + seconds };
}

function paletteFor(timeOfDay) {
  if (timeOfDay < 0.45) return PALETTES.noon;
  if (timeOfDay < 0.84) return PALETTES.golden;
  return PALETTES.dusk;
}

function timeOfDayNow() {
  if (shotMode) return SHOT_SCENES[shotMode]?.timeOfDay ?? 0.7;
  return Math.min(0.96, 0.64 + elapsed / 900);
}

function readInput() {
  const roll = (keys.has("ArrowRight") || keys.has("KeyD") ? 1 : 0) - (keys.has("ArrowLeft") || keys.has("KeyA") ? 1 : 0) + mouseSteer.roll;
  const pitch = (keys.has("ArrowUp") || keys.has("KeyW") ? 1 : 0) - (keys.has("ArrowDown") || keys.has("KeyS") ? 1 : 0) + mouseSteer.pitch;
  return {
    roll: Math.max(-1, Math.min(1, roll)),
    pitch: Math.max(-1, Math.min(1, pitch)),
    throttleUp: keys.has("ShiftLeft") || keys.has("ShiftRight") || keys.has("Equal") || keys.has("NumpadAdd"),
    throttleDown: keys.has("ControlLeft") || keys.has("ControlRight") || keys.has("KeyC") || keys.has("Minus") || keys.has("NumpadSubtract"),
  };
}

function completeObjective(note) {
  const objective = currentObjective(sortie);
  const result = advanceSortie(sortie, plane, elapsed, note);
  spawnLanternBurst(objective.x ?? plane.x, (objective.y ?? plane.y) + 10, objective.z ?? plane.z);
  playChime(objective.kind === "ring" ? "ring" : objective.kind === "drop" ? "drop" : "land");
  showBanner(`${objective.title}  +${result.gained}${result.note ? " — " + result.note : ""}`, 3.6);
  if (result.finished) {
    phase = "ended";
  }
}

function spawnLanternBurst(x, y, z) {
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    bursts.push({ x, y, z, vx: Math.cos(a) * 26, vy: 18 + (i % 5) * 7, vz: Math.sin(a) * 26, life: 1.6 });
  }
}

function dropParcel() {
  const objective = currentObjective(sortie);
  if (objective.kind !== "drop" || parcel || !plane.airborne) return;
  parcel = { x: plane.x, y: plane.y - 6, z: plane.z, vy: 0, judged: false };
  showBanner("Parcel away — watch it fall…", 2);
}

function stepParcel(dt) {
  if (!parcel) return;
  parcel.vy -= 26 * dt;
  parcel.y += parcel.vy * dt;
  const ground = Math.max(terrainHeightAt(parcel.x, parcel.z), 0);
  if (parcel.y <= ground + 3 && !parcel.judged) {
    parcel.judged = true;
    const objective = currentObjective(sortie);
    const miss = Math.hypot(objective.x - parcel.x, objective.z - parcel.z);
    if (miss <= objective.radius) {
      parcel = null;
      completeObjective(miss < 120 ? "Right on the village green" : "Delivered, a short walk from the door");
    } else {
      showBanner(`Parcel missed by ${Math.round(miss)} m — spare sack aboard, circle back and try again.`, 3.6);
      parcel = null;
    }
  }
}

function checkObjectives(event) {
  const objective = currentObjective(sortie);
  if (objective.kind === "takeoff" && plane.airborne && plane.y > 130) {
    completeObjective("Airborne over Harbour Isle");
    return;
  }
  if (event === "landed-runway" && objective.kind === "land") {
    landingGrade = gradeLanding(plane.sinkAtTouchdown, plane.speedKt, plane.x);
    completeObjective(`${landingGrade.word} — ${landingGrade.total}/100`);
    return;
  }
  if (!plane.airborne) return;
  const dist = distanceToObjective(plane, objective);
  if (objective.kind === "ring" && dist < objective.radius * 0.98) completeObjective("Clean through the lanterns");
  else if (objective.kind === "timed" && dist < objective.radius) completeObjective();
}

function stepGame(dt) {
  if (phase !== "flying") return;
  elapsed += dt;
  const input = readInput();
  if (keys.has("KeyB")) brakeOnGround(plane, dt);
  const event = stepFlight(plane, input, dt);
  if (event === "takeoff") showBanner("Airborne! Climb gently — speed is life.", 2.6);
  if (event === "landed-water") { playThud(); showBanner("Down on the water. Throttle up and pitch up to fly again.", 3.4); }
  if (event === "landed-runway" && currentObjective(sortie).kind !== "land") { playThud(); showBanner("Touchdown. Roll out, then take off again when ready.", 3.2); }
  if (event === "crashed") {
    playThud();
    showBanner("That arrival bent more than the mail. Sortie over.", 4);
    endTimer = 1.4;
  }
  if (plane.damage >= 100 && !plane.crashed) {
    plane.crashed = true;
    endTimer = 1.2;
    showBanner("The airframe gives up. Sortie over.", 4);
  }
  stepParcel(dt);
  checkObjectives(event);
  for (const burst of bursts) {
    burst.life -= dt;
    burst.x += burst.vx * dt; burst.y += burst.vy * dt; burst.z += burst.vz * dt;
    burst.vy -= 9 * dt;
  }
  bursts = bursts.filter((b) => b.life > 0);
  if (endTimer > 0) {
    endTimer -= dt;
    if (endTimer <= 0) phase = "ended";
  }
  updateEngineSound(plane.throttle, plane.speedKt, plane.airborne);
}

function drawScene(nowMs) {
  const timeOfDay = timeOfDayNow();
  const palette = paletteFor(timeOfDay);
  const cam = makeCamera(plane, WIDTH, HEIGHT);
  drawSky(ctx, cam, palette, timeOfDay, plane);
  drawTerrainMesh(ctx, cam, palette);
  drawRunwayStrip(ctx, cam, palette);
  drawTownAndTrees(ctx, cam, palette, HOUSES, TREES, BOATS);
  drawLighthouse(ctx, cam, palette, nowMs);

  const objective = currentObjective(sortie);
  let markerPoint = null;
  if (phase !== "menu") {
    for (const mission of MISSION_CHAIN) {
      if (mission.kind === "ring" && mission !== objective) drawObjectiveRing(ctx, cam, mission, nowMs, false);
    }
    if (objective.kind === "ring") markerPoint = drawObjectiveRing(ctx, cam, objective, nowMs, true);
    else if (objective.kind === "drop") markerPoint = drawDropZone(ctx, cam, objective, nowMs);
    else if (objective.x !== undefined) markerPoint = projectPoint(cam, objective.x, objective.y ?? plane.y, objective.z);
  }
  if (parcel) {
    const p = projectPoint(cam, parcel.x, parcel.y, parcel.z);
    if (p) {
      const s = Math.max(4, 15 * p.scale);
      ctx.fillStyle = "#a8743c";
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s * 0.8);
      ctx.strokeStyle = "#f6e8c8";
      ctx.beginPath(); ctx.moveTo(p.x - s / 2, p.y); ctx.lineTo(p.x + s / 2, p.y); ctx.stroke();
    }
  }
  for (const burst of bursts) {
    const p = projectPoint(cam, burst.x, burst.y, burst.z);
    if (!p) continue;
    ctx.fillStyle = `rgba(255,196,92,${Math.min(1, burst.life)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(2, 6 * p.scale), 0, Math.PI * 2); ctx.fill();
  }

  if (cockpitView && phase !== "menu") drawCockpitFrame(nowMs);
  else drawMailPlane(ctx, WIDTH, HEIGHT, plane, nowMs);

  if (phase === "menu") drawMenuOverlay();
  else {
    const info = {
      distanceM: objective.x !== undefined ? distanceToObjective(plane, objective) : 0,
      bearingDeg: objective.x !== undefined ? bearingToObjective(plane, objective) : plane.headingDeg,
    };
    drawFlightHud(ctx, WIDTH, HEIGHT, plane, sortie, objective, info, elapsed);
    if (objective.x !== undefined) drawObjectiveMarker(ctx, WIDTH, HEIGHT, markerPoint, info, objective);
    if (banner && elapsed < banner.until) drawBanner(banner.text);
    if (phase === "paused") drawPausedOverlay();
    if (phase === "ended") drawEndOverlay();
  }
}

function drawBanner(text) {
  ctx.font = "700 19px system-ui, sans-serif";
  const w = Math.min(WIDTH - 240, ctx.measureText(text).width + 52);
  ctx.fillStyle = "rgba(8,24,40,0.78)";
  ctx.strokeStyle = "rgba(255,200,110,0.85)";
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(WIDTH / 2 - w / 2, HEIGHT - 218, w, 44, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#ffeec4";
  ctx.textAlign = "center";
  ctx.fillText(text, WIDTH / 2, HEIGHT - 190);
}

function drawCockpitFrame(nowMs) {
  ctx.fillStyle = "#24313f";
  ctx.beginPath();
  ctx.moveTo(0, HEIGHT); ctx.lineTo(0, HEIGHT - 150);
  ctx.quadraticCurveTo(WIDTH / 2, HEIGHT - 235, WIDTH, HEIGHT - 150);
  ctx.lineTo(WIDTH, HEIGHT); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#c8402a";
  ctx.beginPath(); ctx.ellipse(WIDTH / 2, HEIGHT - 168, 150, 42, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "rgba(40,36,32,0.35)";
  ctx.beginPath(); ctx.ellipse(WIDTH / 2, HEIGHT - 196, 190, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#141c26";
  ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(70, HEIGHT); ctx.lineTo(240, HEIGHT - 330); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(WIDTH - 70, HEIGHT); ctx.lineTo(WIDTH - 240, HEIGHT - 330); ctx.stroke();
}

function overlayPanel(x, y, w, h) {
  ctx.fillStyle = "rgba(7,22,38,0.86)";
  ctx.strokeStyle = "rgba(255,200,110,0.8)";
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.fill(); ctx.stroke();
}

function drawMenuOverlay() {
  overlayPanel(WIDTH / 2 - 390, 86, 780, 548);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffb040";
  ctx.font = "800 54px Georgia, serif";
  ctx.fillText("Lantern Coast Flight", WIDTH / 2, 168);
  ctx.fillStyle = "#ffeec4";
  ctx.font = "italic 20px Georgia, serif";
  ctx.fillText("One mail plane, seven jobs, and the lamps coming on.", WIDTH / 2, 202);
  ctx.font = "600 17px system-ui, sans-serif";
  ctx.fillStyle = "#cfeaf7";
  const lines = [
    "Thread the lantern rings, drop the parcel at Lantern Village,",
    "beat the Gullmarket deadline, and land her gently back home.",
    "Fuel and damage make every detour a decision.",
  ];
  lines.forEach((line, i) => ctx.fillText(line, WIDTH / 2, 246 + i * 26));
  ctx.textAlign = "left";
  ctx.font = "600 16.5px system-ui, sans-serif";
  ctx.fillStyle = "#ffeec4";
  const controls = [
    ["Shift / Ctrl", "throttle up / down  (+ / − works too)"],
    ["← →  or  A D", "bank and turn"],
    ["↑ ↓  or  W S", "climb / descend  (drag the mouse to steer)"],
    ["Space", "drop the mail parcel"],
    ["B", "wheel brake on the ground"],
    ["V", "cockpit / chase view      P pause      R restart"],
  ];
  controls.forEach(([key, what], i) => {
    ctx.fillStyle = "#ffb040";
    ctx.fillText(key, WIDTH / 2 - 320, 352 + i * 30);
    ctx.fillStyle = "#e8f4fa";
    ctx.fillText(what, WIDTH / 2 - 92, 352 + i * 30);
  });
  ctx.textAlign = "center";
  ctx.fillStyle = "#57d98a";
  ctx.font = "800 23px system-ui, sans-serif";
  ctx.fillText("Press Enter or click to start the mail run", WIDTH / 2, 578);
  ctx.fillStyle = "rgba(207,234,247,0.8)";
  ctx.font = "600 14px system-ui, sans-serif";
  ctx.fillText("Watch the speed tape: below 54 kt she stalls. Hard turns bend the airframe.", WIDTH / 2, 606);
}

function drawPausedOverlay() {
  overlayPanel(WIDTH / 2 - 230, HEIGHT / 2 - 90, 460, 180);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffeec4";
  ctx.font = "800 38px Georgia, serif";
  ctx.fillText("Paused", WIDTH / 2, HEIGHT / 2 - 16);
  ctx.font = "600 17px system-ui, sans-serif";
  ctx.fillStyle = "#cfeaf7";
  ctx.fillText("P to fly on — the mail will keep.", WIDTH / 2, HEIGHT / 2 + 28);
}

function drawEndOverlay() {
  overlayPanel(WIDTH / 2 - 360, 92, 720, 536);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffb040";
  ctx.font = "800 42px Georgia, serif";
  ctx.fillText(plane.crashed ? "Sortie Over" : "Mail Delivered", WIDTH / 2, 164);
  ctx.fillStyle = "#ffeec4";
  ctx.font = "italic 18px Georgia, serif";
  ctx.fillText(sortieVerdict(sortie, plane), WIDTH / 2, 198);
  ctx.textAlign = "left";
  ctx.font = "600 16px system-ui, sans-serif";
  sortie.log.forEach((entry, i) => {
    ctx.fillStyle = "#e8f4fa";
    ctx.fillText(entry.title, WIDTH / 2 - 310, 248 + i * 32);
    ctx.fillStyle = "#ffb040";
    ctx.textAlign = "right";
    ctx.fillText(`+${entry.gained}`, WIDTH / 2 + 310, 248 + i * 32);
    ctx.textAlign = "left";
  });
  const y = 248 + Math.max(sortie.log.length, 1) * 32 + 26;
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 26px system-ui, sans-serif";
  ctx.fillText(`Final score  ${sortie.score}`, WIDTH / 2 - 310, y);
  ctx.font = "600 16px system-ui, sans-serif";
  ctx.fillStyle = "#cfeaf7";
  ctx.fillText(`Fuel left ${Math.round(plane.fuel)}%   ·   Damage ${Math.round(plane.damage)}%${landingGrade ? `   ·   Landing ${landingGrade.total}/100` : ""}`, WIDTH / 2 - 310, y + 34);
  ctx.textAlign = "center";
  ctx.fillStyle = "#57d98a";
  ctx.font = "800 21px system-ui, sans-serif";
  ctx.fillText("Press R or Enter to fly the run again", WIDTH / 2, 592);
}

// Preset scenes for screenshots: the same renderer, parked mid-sortie.
const SHOT_SCENES = {
  "1": { timeOfDay: 0.72, index: 3, score: 750, elapsed: 132, plane: { x: 1080, y: 372, z: -2280, headingDeg: 33, pitchDeg: 2, rollDeg: -13, speedKt: 126, throttle: 0.78, fuel: 82, damage: 4, verticalMs: 2.4 } },
  "2": { timeOfDay: 0.3, index: 2, score: 450, elapsed: 84, plane: { x: -1000, y: 322, z: -1900, headingDeg: 314, pitchDeg: 3, rollDeg: 16, speedKt: 118, throttle: 0.7, fuel: 88, damage: 0, verticalMs: 2.8 } },
  "3": { timeOfDay: 0.93, index: 4, score: 1250, elapsed: 238, plane: { x: 1280, y: 315, z: -2180, headingDeg: 45, pitchDeg: -3, rollDeg: 9, speedKt: 84, throttle: 0.42, fuel: 63, damage: 9, verticalMs: -2.1 } },
  "4": { timeOfDay: 0.68, index: 6, score: 2150, elapsed: 402, plane: { x: 680, y: 265, z: -60, headingDeg: 306, pitchDeg: -4, rollDeg: -14, speedKt: 78, throttle: 0.34, fuel: 41, damage: 12, verticalMs: -2.6 } },
};

function applyShotScene(name) {
  const scene = SHOT_SCENES[name] ?? SHOT_SCENES["1"];
  plane = { ...freshPlane(), ...scene.plane, airborne: true, gLoad: 1.2, propAngle: 0.7 };
  sortie = freshSortie();
  sortie.index = scene.index;
  sortie.score = scene.score;
  elapsed = scene.elapsed;
  phase = "flying";
  banner = null;
}

window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if (shotMode) return;
  startAudio();
  if (phase === "menu" && (event.code === "Enter" || event.code === "Space")) resetSortie();
  else if (phase === "ended" && (event.code === "KeyR" || event.code === "Enter")) resetSortie();
  else if (phase === "flying" && event.code === "Space") dropParcel();
  else if (event.code === "KeyP" && (phase === "flying" || phase === "paused")) phase = phase === "flying" ? "paused" : "flying";
  else if (event.code === "KeyV") cockpitView = !cockpitView;
  else if (event.code === "KeyR" && phase === "flying") resetSortie();
});
window.addEventListener("keyup", (event) => keys.delete(event.code));
canvas.addEventListener("pointerdown", (event) => {
  if (shotMode) return;
  startAudio();
  if (phase === "menu" || phase === "ended") { resetSortie(); return; }
  mouseSteer.active = true;
  mouseSteer.startX = event.clientX;
  mouseSteer.startY = event.clientY;
});
window.addEventListener("pointermove", (event) => {
  if (!mouseSteer.active) return;
  mouseSteer.roll = Math.max(-1, Math.min(1, (event.clientX - mouseSteer.startX) / 190));
  mouseSteer.pitch = Math.max(-1, Math.min(1, (mouseSteer.startY - event.clientY) / 170));
});
window.addEventListener("pointerup", () => { mouseSteer.active = false; mouseSteer.roll = 0; mouseSteer.pitch = 0; });
canvas.addEventListener("wheel", (event) => {
  if (phase !== "flying") return;
  plane.throttle = Math.max(0, Math.min(1, plane.throttle - Math.sign(event.deltaY) * 0.07));
}, { passive: true });
for (const button of document.querySelectorAll("#touch-controls button")) {
  const code = button.dataset.key === "Shift" ? "ShiftLeft" : button.dataset.key;
  button.addEventListener("pointerdown", () => keys.add(code));
  button.addEventListener("pointerup", () => keys.delete(code));
  button.addEventListener("pointerleave", () => keys.delete(code));
}

if (shotMode) applyShotScene(shotMode);
else { plane = { ...freshPlane(), y: 210, z: 420, speedKt: 96, throttle: 0.55, airborne: true, pitchDeg: 1, rollDeg: -8, propAngle: 0.7 }; }

let lastMs = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
  lastMs = nowMs;
  if (!shotMode) stepGame(dt);
  drawScene(shotMode ? 12000 : nowMs);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
