// The mail plane itself, drawn in chase view: cream fuselage, vermilion wings,
// spinning propeller, glass canopy and a lantern roundel on each wing.

export function drawMailPlane(ctx, width, height, plane, nowMs) {
  const cx = width / 2;
  const cy = height * 0.605 + Math.sin(nowMs * 0.0021) * 2.2;
  const scale = Math.min(width, height) / 795;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(plane.rollDeg * Math.PI / 180 * 0.82);
  ctx.scale(scale, scale);
  drawPlaneShadowGlow(ctx, plane);
  drawWing(ctx, plane, -1);
  drawWing(ctx, plane, 1);
  drawTailUnit(ctx, plane);
  drawFuselage(ctx, plane);
  drawCanopy(ctx, plane);
  drawPropeller(ctx, plane);
  drawLandingGear(ctx, plane);
  ctx.restore();
}

function drawPlaneShadowGlow(ctx, plane) {
  ctx.fillStyle = "rgba(10,30,50,0.18)";
  ctx.beginPath();
  ctx.ellipse(0, 74, 215, 26, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawWing(ctx, plane, side) {
  const flex = Math.sin(plane.propAngle * 0.14) * 2 + Math.abs(plane.rollDeg) * 0.06;
  const tipY = -16 - flex;
  const grad = ctx.createLinearGradient(0, -34, 0, 26);
  grad.addColorStop(0, "#e0583a");
  grad.addColorStop(0.55, "#c8402a");
  grad.addColorStop(1, "#93301f");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(side * 26, -20);
  ctx.lineTo(side * 248, tipY);
  ctx.quadraticCurveTo(side * 268, tipY + 4, side * 262, tipY + 22);
  ctx.lineTo(side * 34, 24);
  ctx.quadraticCurveTo(side * 20, 4, side * 26, -20);
  ctx.closePath(); ctx.fill();
  // Cream leading-edge stripe and the lantern roundel near each tip.
  ctx.strokeStyle = "#f6e8c8";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(side * 34, -17);
  ctx.lineTo(side * 244, tipY + 3);
  ctx.stroke();
  ctx.fillStyle = "#f6e8c8";
  ctx.beginPath(); ctx.arc(side * 196, tipY + 13, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffb040";
  ctx.beginPath(); ctx.arc(side * 196, tipY + 13, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#7a3b1e";
  ctx.fillRect(side * 196 - 2, tipY + 1, 4, 5);
  // Aileron hinge line.
  ctx.strokeStyle = "rgba(90,26,16,0.55)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(side * 120, 2);
  ctx.lineTo(side * 250, tipY + 19);
  ctx.stroke();
  // Navigation lantern: red to port, green to starboard.
  ctx.fillStyle = side < 0 ? "#ff4a3a" : "#38e08a";
  ctx.beginPath(); ctx.arc(side * 260, tipY + 12, 5.5, 0, Math.PI * 2); ctx.fill();
}

function drawTailUnit(ctx, plane) {
  ctx.fillStyle = "#c8402a";
  ctx.beginPath();
  ctx.moveTo(-92, 52); ctx.lineTo(-16, 38); ctx.lineTo(16, 38); ctx.lineTo(92, 52);
  ctx.lineTo(84, 66); ctx.lineTo(-84, 66);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#e0583a";
  ctx.beginPath();
  ctx.moveTo(-7, 58); ctx.lineTo(0, -2); ctx.lineTo(9, 58);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#f6e8c8";
  ctx.beginPath(); ctx.arc(0, 30, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#ffb040";
  ctx.beginPath(); ctx.arc(0, 30, 4.6, 0, Math.PI * 2); ctx.fill();
}

function drawFuselage(ctx, plane) {
  const grad = ctx.createLinearGradient(-46, 0, 46, 0);
  grad.addColorStop(0, "#d9c9a4");
  grad.addColorStop(0.32, "#f8eed2");
  grad.addColorStop(0.62, "#f2e2ba");
  grad.addColorStop(1, "#c9b184");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-30, -66);
  ctx.quadraticCurveTo(0, -84, 30, -66);
  ctx.quadraticCurveTo(46, -18, 38, 34);
  ctx.quadraticCurveTo(28, 74, 0, 78);
  ctx.quadraticCurveTo(-28, 74, -38, 34);
  ctx.quadraticCurveTo(-46, -18, -30, -66);
  ctx.closePath(); ctx.fill();
  // Vermilion cheatline running the length of the hull.
  ctx.strokeStyle = "#c8402a";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-37, 8); ctx.quadraticCurveTo(0, 20, 37, 8);
  ctx.stroke();
  ctx.fillStyle = "#31435a";
  ctx.font = "700 13px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("MAIL", 0, 52);
}

function drawCanopy(ctx, plane) {
  const grad = ctx.createLinearGradient(-24, -64, 24, -8);
  grad.addColorStop(0, "#bfe6f4");
  grad.addColorStop(0.5, "#5d93b8");
  grad.addColorStop(1, "#2e5878");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-23, -14);
  ctx.quadraticCurveTo(-24, -58, 0, -66);
  ctx.quadraticCurveTo(24, -58, 23, -14);
  ctx.quadraticCurveTo(0, -4, -23, -14);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-14, -52); ctx.quadraticCurveTo(-6, -34, -10, -18);
  ctx.stroke();
  // The pilot's cap and scarf, seen from behind.
  ctx.fillStyle = "#7a4a2a";
  ctx.beginPath(); ctx.arc(0, -34, 10, Math.PI, 0); ctx.fill();
  ctx.strokeStyle = "#ffb040";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(4, -26);
  ctx.quadraticCurveTo(20 + Math.sin(plane.propAngle * 0.3) * 5, -16, 16, -4);
  ctx.stroke();
}

function drawPropeller(ctx, plane) {
  const blur = Math.min(0.5, 0.12 + plane.throttle * 0.42);
  ctx.fillStyle = `rgba(40,36,32,${blur})`;
  ctx.beginPath(); ctx.ellipse(0, -78, 96, 15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.translate(0, -78);
  ctx.rotate(plane.propAngle);
  ctx.fillStyle = "rgba(58,42,30,0.92)";
  for (const dir of [0, Math.PI]) {
    ctx.save(); ctx.rotate(dir);
    ctx.beginPath();
    ctx.moveTo(-5, 0); ctx.lineTo(-8, -88); ctx.quadraticCurveTo(0, -98, 8, -88); ctx.lineTo(5, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f6e8c8";
    ctx.fillRect(-7, -92, 14, 12);
    ctx.restore();
  }
  ctx.restore();
  ctx.fillStyle = "#c8402a";
  ctx.beginPath(); ctx.arc(0, -78, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f6e8c8";
  ctx.beginPath(); ctx.arc(0, -78, 4.5, 0, Math.PI * 2); ctx.fill();
}

function drawLandingGear(ctx, plane) {
  ctx.strokeStyle = "#3a4149";
  ctx.lineWidth = 6;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 24, 52); ctx.lineTo(side * 58, 88);
    ctx.stroke();
    ctx.fillStyle = "#22262c";
    ctx.beginPath(); ctx.ellipse(side * 62, 96, 13, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#c9cfd6";
    ctx.beginPath(); ctx.arc(side * 62, 96, 5.5, 0, Math.PI * 2); ctx.fill();
  }
  if (plane.damage > 55) {
    ctx.strokeStyle = "rgba(60,60,60,0.55)";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(14, -58);
    ctx.quadraticCurveTo(40, -110, 26, -168);
    ctx.stroke();
  }
}
