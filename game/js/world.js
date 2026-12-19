// The Lantern Coast archipelago: island shapes, the home runway, towns and landmarks.
// World units are metres. x grows east, z grows south, y is altitude above the sea.
// Heading 0 flies north (toward -z); heading grows clockwise seen from above.

export const SEA_LEVEL = 0;
export const RUNWAY = { x: 0, zNear: -260, zFar: -1560, width: 96, elevation: 34, headingDeg: 0 };

export const ISLANDS = [
  { name: "Harbour Isle",   x: 0,     z: -900,  rx: 1050, rz: 1250, peak: 210, seed: 11 },
  { name: "Lantern Isle",   x: 2350,  z: -3350, rx: 760,  rz: 900,  peak: 330, seed: 23 },
  { name: "Palm Cay",       x: -2500, z: -2750, rx: 880,  rz: 700,  peak: 150, seed: 37 },
  { name: "Cinder Peak",    x: 700,   z: -5850, rx: 1500, rz: 1300, peak: 780, seed: 41 },
  { name: "Gullmarket",     x: 3650,  z: -900,  rx: 1150, rz: 950,  peak: 260, seed: 53 },
  { name: "South Shoal",    x: -1700, z: 1500,  rx: 950,  rz: 800,  peak: 120, seed: 67 },
  { name: "Eastwatch",      x: 4300,  z: -4200, rx: 900,  rz: 1100, peak: 420, seed: 71 },
  { name: "Westmere",       x: -4300, z: -4800, rx: 1250, rz: 1050, peak: 520, seed: 83 },
];

export const TOWNS = [
  { name: "Harbour Town", x: 430,  z: -980,  houses: 46, spread: 330, seed: 5 },
  { name: "Lantern Village", x: 2150, z: -3050, houses: 30, spread: 240, seed: 9 },
  { name: "Gullmarket Port", x: 3400, z: -760, houses: 54, spread: 380, seed: 13 },
  { name: "Palm Cay Huts", x: -2380, z: -2620, houses: 22, spread: 210, seed: 17 },
];

export const LIGHTHOUSE = { x: 2680, z: -3720, height: 118 };
export const HARBOUR = { x: 720, z: -420 };

function hashNoise(x, z, seed) {
  const s = Math.sin(x * 0.0016 + seed * 12.9898) * Math.cos(z * 0.0019 - seed * 4.1414);
  const t = Math.sin((x + z) * 0.0007 + seed * 2.7);
  return 0.72 + 0.28 * s + 0.16 * t;
}

export function islandHeightAt(island, x, z) {
  const dx = (x - island.x) / island.rx;
  const dz = (z - island.z) / island.rz;
  const d2 = dx * dx + dz * dz;
  if (d2 > 2.6) return -40;
  const dome = Math.exp(-d2 * 1.55);
  const ridge = Math.exp(-((dx * 0.7 + dz) ** 2) * 2.4) * 0.35;
  return (dome + ridge * dome) * island.peak * hashNoise(x, z, island.seed) - 26;
}

export function terrainHeightAt(x, z) {
  let h = -34 + 6 * Math.sin(x * 0.0009) * Math.cos(z * 0.0011);
  for (const island of ISLANDS) h = Math.max(h, islandHeightAt(island, x, z));
  // Flatten a shelf for the home runway so takeoffs and landings read cleanly.
  const inStrip = Math.abs(x - RUNWAY.x) < RUNWAY.width * 1.7 && z < RUNWAY.zNear + 260 && z > RUNWAY.zFar - 260;
  if (inStrip) {
    const edge = Math.min(1, Math.max(0, (RUNWAY.width * 1.7 - Math.abs(x - RUNWAY.x)) / (RUNWAY.width * 0.9)));
    h = h * (1 - edge) + RUNWAY.elevation * edge;
  }
  return h;
}

export function isOverRunway(x, z) {
  return Math.abs(x - RUNWAY.x) < RUNWAY.width / 2 && z < RUNWAY.zNear && z > RUNWAY.zFar;
}

export function seededRandom(seed) {
  let s = seed * 2654435761 % 4294967296;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function townHouses(town) {
  const rnd = seededRandom(town.seed * 977 + 31);
  const houses = [];
  for (let i = 0; i < town.houses; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * town.spread;
    const x = town.x + Math.cos(a) * r;
    const z = town.z + Math.sin(a) * r * 0.78;
    const ground = terrainHeightAt(x, z);
    if (ground < 4) continue;
    houses.push({ x, z, ground, w: 26 + rnd() * 30, h: 20 + rnd() * 42, hue: rnd(), lit: rnd() });
  }
  return houses;
}

export function palmTrees() {
  const rnd = seededRandom(4242);
  const trees = [];
  for (const island of ISLANDS) {
    for (let i = 0; i < 90; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 0.35 + rnd() * 0.62;
      const x = island.x + Math.cos(a) * island.rx * r;
      const z = island.z + Math.sin(a) * island.rz * r;
      const ground = terrainHeightAt(x, z);
      if (ground > 6 && ground < island.peak * 0.55) trees.push({ x, z, ground, lean: rnd() - 0.5, size: 0.7 + rnd() * 0.8 });
    }
  }
  return trees;
}

export function boats() {
  return [
    { x: 980, z: -180, heading: 0.7, sail: true },
    { x: 1500, z: -1900, heading: -0.4, sail: true },
    { x: -1250, z: -1350, heading: 1.9, sail: false },
    { x: 2850, z: -2150, heading: 2.6, sail: true },
    { x: -3100, z: -900, heading: 0.2, sail: false },
  ];
}
