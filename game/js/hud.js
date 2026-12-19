// Lit instruments over the coast: speed and altitude tapes, a heading compass,
// an artificial horizon, fuel and damage gauges, and the mission card.

const PANEL = "rgba(8,24,40,0.62)";
const INK = "#ffeec4";
const AMBER = "#ffb040";
const CYAN = "#9fe4ff";

function panelBox(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = "rgba(255,214,150,0.5)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill(); ctx.stroke();
}

function label(ctx, text, x, y, size = 13, colour = CYAN, align = "center") {
  ctx.fillStyle = colour;
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
}

export function drawFlightHud(ctx, width, height, plane, sortie, objective, objectiveInfo, elapsedSeconds) {
  drawCompassTape(ctx, width, plane);
  drawSpeedTape(ctx, height, plane);
  drawAltitudeTape(ctx, width, height, plane);
  drawArtificialHorizon(ctx, width, height, plane);
  drawEngineGauges(ctx, height, plane);
  drawMissionCard(ctx, sortie, objective, objectiveInfo, elapsedSeconds);
  drawWarnings(ctx, width, height, plane);
}

function drawCompassTape(ctx, width, plane) {
  const w = 430, x = width / 2 - w / 2, y = 16;
  panelBox(ctx, x, y, w, 58);
  label(ctx, "HEADING", width / 2, y + 17, 11, CYAN);
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 8, y + 20, w - 16, 34); ctx.clip();
  const pxPerDeg = 3.1;
  for (let d = -80; d <= 80; d += 5) {
    const heading = ((Math.round(plane.headingDeg / 5) * 5 + d) % 360 + 360) % 360;
    const offset = ((heading - plane.headingDeg + 540) % 360) - 180;
    const tx = width / 2 + offset * pxPerDeg;
    const major = heading % 30 === 0;
    ctx.strokeStyle = major ? INK : "rgba(255,238,196,0.5)";
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(tx, y + 24); ctx.lineTo(tx, y + (major ? 36 : 31)); ctx.stroke();
    if (major) {
      const names = { 0: "N", 30: "03", 60: "06", 90: "E", 120: "12", 150: "15", 180: "S", 210: "21", 240: "24", 270: "W", 300: "30", 330: "33" };
      label(ctx, names[heading] ?? String(heading / 10), tx, y + 52, 14, heading % 90 === 0 ? AMBER : INK);
    }
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 8, y + 20); ctx.lineTo(width / 2 + 8, y + 20); ctx.lineTo(width / 2, y + 30);
  ctx.closePath(); ctx.fill();
  label(ctx, `${String(Math.round(plane.headingDeg)).padStart(3, "0")}°`, width / 2 + w / 2 - 42, y + 17, 13, AMBER);
}

function drawSpeedTape(ctx, height, plane) {
  const x = 18, y = height * 0.24, w = 104, h = height * 0.46;
  panelBox(ctx, x, y, w, h);
  label(ctx, "SPEED", x + w / 2, y + 22, 12);
  label(ctx, "kt", x + w / 2, y + 38, 11, "rgba(255,238,196,0.75)");
  const midY = y + h / 2 + 12;
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 6, y + 46, w - 12, h - 96); ctx.clip();
  for (let kt = 0; kt <= 200; kt += 10) {
    const ty = midY + (plane.speedKt - kt) * 2.5;
    if (ty < y + 40 || ty > y + h - 44) continue;
    const major = kt % 20 === 0;
    ctx.strokeStyle = kt < 54 ? "#ff7a5c" : major ? INK : "rgba(255,238,196,0.45)";
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(x + 14, ty); ctx.lineTo(x + (major ? 38 : 28), ty); ctx.stroke();
    if (major) label(ctx, String(kt), x + 66, ty + 5, 14, kt < 54 ? "#ff9a7a" : INK);
  }
  // Stall band.
  ctx.fillStyle = "rgba(255,80,50,0.3)";
  const stallY = midY + (plane.speedKt - 54) * 2.5;
  ctx.fillRect(x + 8, stallY, 8, y + h - stallY);
  ctx.restore();
  ctx.fillStyle = "#0d2c46";
  ctx.strokeStyle = AMBER;
  ctx.beginPath(); ctx.roundRect(x + 10, midY - 19, w - 20, 38, 8); ctx.fill(); ctx.stroke();
  label(ctx, String(Math.round(plane.speedKt)), x + w / 2, midY + 8, 24, "#ffffff");
  label(ctx, plane.stalled ? "STALL" : plane.speedKt < 68 && plane.airborne ? "SLOW" : "AIRSPEED", x + w / 2, y + h - 14, 11, plane.stalled ? "#ff7a5c" : CYAN);
}

function drawAltitudeTape(ctx, width, height, plane) {
  const w = 116, x = width - w - 18, y = height * 0.24, h = height * 0.46;
  panelBox(ctx, x, y, w, h);
  label(ctx, "ALTITUDE", x + w / 2, y + 22, 12);
  label(ctx, "feet", x + w / 2, y + 38, 11, "rgba(255,238,196,0.75)");
  const altFt = plane.y * 3.28084;
  const midY = y + h / 2 + 12;
  ctx.save();
  ctx.beginPath(); ctx.rect(x + 6, y + 46, w - 12, h - 96); ctx.clip();
  const base = Math.round(altFt / 100) * 100;
  for (let ft = base - 700; ft <= base + 700; ft += 100) {
    if (ft < 0) continue;
    const ty = midY + (altFt - ft) * 0.21;
    if (ty < y + 40 || ty > y + h - 44) continue;
    const major = ft % 500 === 0;
    ctx.strokeStyle = major ? INK : "rgba(255,238,196,0.45)";
    ctx.lineWidth = major ? 2 : 1;
    ctx.beginPath(); ctx.moveTo(x + w - 14, ty); ctx.lineTo(x + w - (major ? 38 : 28), ty); ctx.stroke();
    label(ctx, String(ft), x + 42, ty + 5, 13, INK);
  }
  ctx.restore();
  ctx.fillStyle = "#0d2c46";
  ctx.strokeStyle = AMBER;
  ctx.beginPath(); ctx.roundRect(x + 10, midY - 19, w - 20, 38, 8); ctx.fill(); ctx.stroke();
  label(ctx, String(Math.round(altFt / 10) * 10), x + w / 2, midY + 8, 23, "#ffffff");
  const vsi = Math.round(plane.verticalMs * 196.85);
  label(ctx, `V/S ${vsi >= 0 ? "+" : ""}${vsi}`, x + w / 2, y + h - 14, 11, Math.abs(vsi) > 900 ? "#ff9a7a" : CYAN);
}

function drawArtificialHorizon(ctx, width, height, plane) {
  const cx = width / 2, cy = height - 86, r = 58;
  panelBox(ctx, cx - 76, cy - 72, 152, 140, 16);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy - 6, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy - 6);
  ctx.rotate(-plane.rollDeg * Math.PI / 180);
  const pitchPx = plane.pitchDeg * 2.1;
  ctx.fillStyle = "#3d84c2";
  ctx.fillRect(-r - 20, -r - 30 + pitchPx, (r + 20) * 2, r + 30);
  ctx.fillStyle = "#8a5f36";
  ctx.fillRect(-r - 20, pitchPx, (r + 20) * 2, r + 30);
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-r - 20, pitchPx); ctx.lineTo(r + 20, pitchPx); ctx.stroke();
  ctx.lineWidth = 1.6;
  for (const deg of [-20, -10, 10, 20]) {
    const ly = pitchPx - deg * 2.1;
    ctx.beginPath(); ctx.moveTo(-20, ly); ctx.lineTo(20, ly); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = AMBER;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 34, cy - 6); ctx.lineTo(cx - 10, cy - 6); ctx.lineTo(cx, cy + 3); ctx.lineTo(cx + 10, cy - 6); ctx.lineTo(cx + 34, cy - 6);
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.arc(cx, cy - 6, 3.4, 0, Math.PI * 2); ctx.fill();
  label(ctx, `${plane.gLoad.toFixed(1)} G`, cx, cy + 62, 12, plane.gLoad > 3 ? "#ff9a7a" : CYAN);
}

function gaugeBar(ctx, x, y, w, fraction, colour, warnAt, invertWarn) {
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.beginPath(); ctx.roundRect(x, y, w, 13, 6); ctx.fill();
  const danger = invertWarn ? fraction > warnAt : fraction < warnAt;
  ctx.fillStyle = danger ? "#ff6a4a" : colour;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(8, w * Math.min(1, fraction)), 13, 6); ctx.fill();
}

function drawEngineGauges(ctx, height, plane) {
  const x = 18, y = height - 148, w = 212;
  panelBox(ctx, x, y, w, 132);
  label(ctx, "THROTTLE", x + 14, y + 24, 11, CYAN, "left");
  label(ctx, `${Math.round(plane.throttle * 100)}%`, x + w - 14, y + 24, 12, INK, "right");
  gaugeBar(ctx, x + 14, y + 31, w - 28, plane.throttle, AMBER, 0, false);
  label(ctx, "FUEL", x + 14, y + 66, 11, CYAN, "left");
  label(ctx, `${Math.round(plane.fuel)}%`, x + w - 14, y + 66, 12, plane.fuel < 22 ? "#ff9a7a" : INK, "right");
  gaugeBar(ctx, x + 14, y + 73, w - 28, plane.fuel / 100, "#57d98a", 0.22, false);
  label(ctx, "DAMAGE", x + 14, y + 108, 11, CYAN, "left");
  label(ctx, `${Math.round(plane.damage)}%`, x + w - 14, y + 108, 12, plane.damage > 55 ? "#ff9a7a" : INK, "right");
  gaugeBar(ctx, x + 14, y + 115, w - 28, plane.damage / 100, "#e0a24a", 0.55, true);
}

function drawMissionCard(ctx, sortie, objective, info, elapsedSeconds) {
  const x = 18, y = 16, w = 348;
  panelBox(ctx, x, y, w, 112);
  label(ctx, `MAIL RUN  ${Math.min(sortie.index + 1, 7)} / 7`, x + 16, y + 26, 11, AMBER, "left");
  label(ctx, `SCORE ${sortie.score}`, x + w - 16, y + 26, 12, INK, "right");
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 17px system-ui, sans-serif";
  ctx.textAlign = "left";
  wrapText(ctx, objective.title, x + 16, y + 52, w - 32, 20, 2);
  const mins = Math.floor(elapsedSeconds / 60);
  const secs = Math.floor(elapsedSeconds % 60);
  const distText = info.distanceM > 950 ? `${(info.distanceM / 1000).toFixed(1)} km` : `${Math.round(info.distanceM)} m`;
  label(ctx, `◈ ${distText}   BRG ${String(Math.round(info.bearingDeg)).padStart(3, "0")}°   ${mins}:${String(secs).padStart(2, "0")}`, x + 16, y + 98, 13, CYAN, "left");
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
  const words = text.split(" ");
  let line = "";
  let drawn = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + drawn * lineHeight);
      drawn += 1;
      line = word;
      if (drawn >= maxLines) return;
    } else line = trial;
  }
  if (line && drawn < maxLines) ctx.fillText(line, x, y + drawn * lineHeight);
}

function drawWarnings(ctx, width, height, plane) {
  const warnings = [];
  if (plane.stalled) warnings.push("STALL — NOSE DOWN, ADD POWER");
  else if (plane.airborne && plane.speedKt < 64) warnings.push("LOW SPEED");
  if (plane.fuel < 18) warnings.push("LOW FUEL");
  if (plane.gLoad > 3.2) warnings.push("OVER-G — EASE THE TURN");
  if (plane.damage > 70) warnings.push("AIRFRAME CRITICAL");
  warnings.slice(0, 2).forEach((text, i) => {
    const y = height * 0.2 + i * 40;
    ctx.fillStyle = "rgba(140,26,12,0.78)";
    ctx.strokeStyle = "#ffb09a";
    ctx.beginPath(); ctx.roundRect(width / 2 - 190, y - 24, 380, 34, 9); ctx.fill(); ctx.stroke();
    label(ctx, text, width / 2, y, 15, "#ffe2d8");
  });
}

export function drawObjectiveMarker(ctx, width, height, screenPoint, info, objective) {
  if (!screenPoint) return;
  const margin = 70;
  const x = Math.max(margin, Math.min(width - margin, screenPoint.x));
  const y = Math.max(110, Math.min(height - 190, screenPoint.y));
  const offscreen = x !== screenPoint.x || y !== screenPoint.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = "rgba(255,176,64,0.92)";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  const s = offscreen ? 13 : 10;
  ctx.beginPath(); ctx.rect(-s, -s, s * 2, s * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
  const distText = info.distanceM > 950 ? `${(info.distanceM / 1000).toFixed(1)} km` : `${Math.round(info.distanceM)} m`;
  ctx.fillStyle = "rgba(8,24,40,0.72)";
  ctx.beginPath(); ctx.roundRect(x - 52, y + 20, 104, 26, 8); ctx.fill();
  label(ctx, distText, x, y + 38, 14, INK);
}
