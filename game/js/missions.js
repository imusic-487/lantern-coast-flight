// The mail-run sortie: a chain of jobs that turns one flight into decisions.
// Rings reward a steady line, the parcel drop rewards a slow low pass, the timed
// leg rewards throttle discipline, and the final landing is scored on gentleness.

export const MISSION_CHAIN = [
  { kind: "takeoff", title: "Take off from Harbour Isle", hint: "Throttle up with Shift, climb with W / Up past 62 kt" },
  { kind: "ring", title: "Thread the harbour ring", x: 620, y: 300, z: -1750, radius: 95, points: 300 },
  { kind: "ring", title: "Thread the Palm Cay ring", x: -1650, y: 380, z: -2450, radius: 95, points: 300 },
  { kind: "ring", title: "Thread the Lantern ring", x: 1650, y: 460, z: -3000, radius: 90, points: 350 },
  { kind: "drop", title: "Drop the mail parcel at Lantern Village", x: 2150, y: 150, z: -3050, radius: 330, points: 500, hint: "Fly low and slow over the village, press Space to drop" },
  { kind: "timed", title: "Beat the Gullmarket deadline", x: 3400, y: 420, z: -760, radius: 420, points: 450, parSeconds: 95, hint: "Full throttle burns fuel fast — pick your line" },
  { kind: "land", title: "Land back on the home runway", x: 0, y: 40, z: -900, radius: 700, points: 600, hint: "Slow below 85 kt, sink gently, stay on the centreline" },
];

export function freshSortie() {
  return {
    index: 0,
    score: 0,
    startedAt: 0,
    legStartedAt: 0,
    log: [],
    parcelDropped: false,
    finished: false,
  };
}

export function currentObjective(sortie) {
  return MISSION_CHAIN[Math.min(sortie.index, MISSION_CHAIN.length - 1)];
}

export function distanceToObjective(plane, objective) {
  const dx = objective.x - plane.x;
  const dy = (objective.y ?? plane.y) - plane.y;
  const dz = objective.z - plane.z;
  return Math.hypot(dx, dy, dz);
}

export function bearingToObjective(plane, objective) {
  const dx = objective.x - plane.x;
  const dz = objective.z - plane.z;
  let deg = Math.atan2(dx, -dz) * 180 / Math.PI;
  if (deg < 0) deg += 360;
  return deg;
}

export function advanceSortie(sortie, plane, nowSeconds, note) {
  const objective = currentObjective(sortie);
  let gained = objective.points ?? 150;
  if (objective.kind === "timed") {
    const leg = nowSeconds - sortie.legStartedAt;
    gained = leg <= objective.parSeconds ? objective.points + Math.round((objective.parSeconds - leg) * 4) : Math.round(objective.points * 0.4);
    note = leg <= objective.parSeconds ? `Deadline beaten by ${Math.round(objective.parSeconds - leg)}s` : "Deadline missed — partial pay";
  }
  sortie.score += gained;
  sortie.log.push({ title: objective.title, gained, note: note ?? "" });
  sortie.index += 1;
  sortie.legStartedAt = nowSeconds;
  if (sortie.index >= MISSION_CHAIN.length) sortie.finished = true;
  return { gained, note, finished: sortie.finished };
}

export function gradeLanding(sinkRateMs, speedKt, centrelineMetres) {
  const softness = Math.max(0, 1 - Math.abs(sinkRateMs) / 4.5);
  const speedScore = Math.max(0, 1 - Math.max(0, speedKt - 58) / 45);
  const lineScore = Math.max(0, 1 - Math.abs(centrelineMetres) / 46);
  const total = Math.round((softness * 0.5 + speedScore * 0.3 + lineScore * 0.2) * 100);
  const word = total >= 88 ? "Silk landing" : total >= 70 ? "Smooth arrival" : total >= 48 ? "Firm but fair" : total >= 26 ? "Heavy thump" : "Bounced it in";
  return { total, word };
}

export function sortieVerdict(sortie, plane) {
  if (plane.crashed) return "The mail is wet, the lanterns are lit, and the harbour master is unimpressed.";
  if (sortie.finished) return "Every parcel delivered before the lamps came on. The coast owes you a hot supper.";
  return "The sortie ended early — the remaining mail rides tomorrow's tide.";
}
