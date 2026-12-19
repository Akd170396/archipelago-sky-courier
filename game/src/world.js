// The island world: terrain shapes, the ring course, the home runway and
// every scattered tree, house, boat and cloud the renderer paints.
export const WORLD = {
  seaLevel: 0,
  ceiling: 420,
  runway: { x: 0, z: -420, heading: 0, length: 560, width: 54, elevation: 8 },
};

export const ISLANDS = [
  { name: "Home Island", x: 0, z: -180, rx: 620, rz: 760, height: 46, hue: 0 },
  { name: "Terrace Island", x: -780, z: 520, rx: 560, rz: 470, height: 88, hue: 1 },
  { name: "Volcano Isle", x: 760, z: 980, rx: 640, rz: 560, height: 210, hue: 2 },
  { name: "Coral Cay", x: -420, z: 1560, rx: 520, rz: 420, height: 58, hue: 3 },
  { name: "Palm Atoll", x: 620, z: 2050, rx: 700, rz: 460, height: 42, hue: 1 },
  { name: "North Ridge", x: -80, z: 2680, rx: 820, rz: 560, height: 150, hue: 0 },
];

// The courier route: eight gates that teach climb, bank, descent and a
// final low pass, then the runway itself is the ninth objective.
export const RINGS = [
  { x: 0, y: 150, z: 260, r: 58, label: "Harbour Gate" },
  { x: -430, y: 190, z: 700, r: 56, label: "Terrace Turn" },
  { x: -760, y: 250, z: 1120, r: 54, label: "Cloud Shelf" },
  { x: -120, y: 300, z: 1420, r: 54, label: "Crosswind Arch" },
  { x: 560, y: 270, z: 1320, r: 52, label: "Volcano Shoulder" },
  { x: 820, y: 200, z: 1820, r: 52, label: "Lava Light" },
  { x: 240, y: 160, z: 2240, r: 50, label: "Atoll Sweep" },
  { x: -260, y: 120, z: 2620, r: 50, label: "North Ridge Gate" },
];

export const MISSIONS = [
  { id: "courier", name: "Island Courier", brief: "Thread all 8 rings, then land on Home runway.", fuel: 100, wind: 0.35, par: 210 },
  { id: "storm", name: "Monsoon Run", brief: "Same route, stronger crosswind and less fuel.", fuel: 78, wind: 1.0, par: 195 },
  { id: "dawn", name: "Dawn Patrol", brief: "A calm golden-hour sortie for a clean score.", fuel: 110, wind: 0.15, par: 240 },
];

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function terrainHeight(x, z) {
  let h = 0;
  for (const isl of ISLANDS) {
    const dx = (x - isl.x) / isl.rx;
    const dz = (z - isl.z) / isl.rz;
    const d = dx * dx + dz * dz;
    if (d < 1) h = Math.max(h, isl.height * Math.pow(1 - d, 1.35));
  }
  const r = WORLD.runway;
  if (Math.abs(x - r.x) < r.width * 1.7 && z > r.z - r.length / 2 - 60 && z < r.z + r.length / 2 + 60) {
    h = Math.min(h, r.elevation);
  }
  return h;
}

export function buildScenery() {
  const rnd = seeded(20261219);
  const trees = [], houses = [], boats = [], clouds = [], rocks = [];
  for (const isl of ISLANDS) {
    const treeCount = Math.round(isl.rx / 9);
    for (let i = 0; i < treeCount; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.sqrt(rnd()) * 0.86;
      const x = isl.x + Math.cos(a) * isl.rx * d;
      const z = isl.z + Math.sin(a) * isl.rz * d;
      if (Math.abs(x) < 90 && z > -780 && z < 60) continue;
      const ty = terrainHeight(x, z);
      if (ty < 3) continue;
      trees.push({ x, z, y: ty, s: 0.7 + rnd() * 0.9, palm: rnd() > 0.55, tone: rnd() });
    }
    const houseCount = isl.name === "Home Island" ? 26 : 12;
    for (let i = 0; i < houseCount; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 0.35 + rnd() * 0.5;
      const x = isl.x + Math.cos(a) * isl.rx * d;
      const z = isl.z + Math.sin(a) * isl.rz * d;
      if (Math.abs(x) < 110 && z > -800 && z < 80) continue;
      const hy = terrainHeight(x, z);
      if (hy < 3) continue;
      houses.push({ x, z, y: hy, s: 0.8 + rnd() * 0.7, roof: Math.floor(rnd() * 4), turn: rnd() * Math.PI });
    }
    for (let i = 0; i < 10; i++) {
      const a = rnd() * Math.PI * 2;
      rocks.push({ x: isl.x + Math.cos(a) * isl.rx * (0.95 + rnd() * 0.15), z: isl.z + Math.sin(a) * isl.rz * (0.95 + rnd() * 0.15), s: 0.6 + rnd() });
    }
  }
  for (let i = 0; i < 22; i++) {
    boats.push({ x: -1500 + rnd() * 3000, z: -500 + rnd() * 3600, heading: rnd() * Math.PI * 2, s: 0.8 + rnd(), sail: rnd() > 0.4 });
  }
  for (let i = 0; i < 70; i++) {
    clouds.push({ x: -2200 + rnd() * 4400, y: 300 + rnd() * 220, z: -900 + rnd() * 4600, s: 0.7 + rnd() * 1.8, drift: 0.6 + rnd() });
  }
  return { trees, houses, boats, clouds, rocks };
}

export function ringHeading(index) {
  const a = RINGS[Math.max(0, index - 1)] || { x: 0, z: -420 };
  const b = RINGS[index];
  return Math.atan2(b.x - a.x, b.z - a.z);
}

export function distanceToRunway(x, z) {
  const r = WORLD.runway;
  return Math.hypot(x - r.x, z - r.z);
}

export function onRunway(x, z) {
  const r = WORLD.runway;
  return Math.abs(x - r.x) <= r.width / 2 && z >= r.z - r.length / 2 && z <= r.z + r.length / 2;
}
