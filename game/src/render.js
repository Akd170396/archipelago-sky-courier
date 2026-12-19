// Chase and cockpit renderer: a hand-rolled perspective painter that
// projects the island world, the ring course and the courier aircraft.
import { ISLANDS, RINGS, WORLD } from "./world.js";

const PALETTES = [
  { sand: "#f2d492", low: "#58b368", mid: "#2f8f57", high: "#1d6b4a", rock: "#8a7a63" },
  { sand: "#f6dc9a", low: "#7cc46a", mid: "#3da35d", high: "#23784d", rock: "#7d7466" },
  { sand: "#e8cfa0", low: "#6aa84f", mid: "#41794a", high: "#5b4a3f", rock: "#4c4038" },
  { sand: "#f7e3ac", low: "#63c7a5", mid: "#2f9e7e", high: "#1f7a63", rock: "#8a7a63" },
];

export function makeCamera(state, width, height) {
  const chase = state.camera !== "cockpit";
  const back = chase ? 46 : 2;
  const up = chase ? 15 : 3;
  const cam = {
    x: state.x - Math.sin(state.heading) * back,
    y: state.y + up,
    z: state.z - Math.cos(state.heading) * back,
    heading: state.heading,
    pitch: state.pitch * 0.55,
    cx: width / 2,
    cy: height * (chase ? 0.46 : 0.44),
    focal: height * 1.02,
    width, height,
  };
  cam.project = (x, y, z) => project(cam, x, y, z);
  // Ground polygons must survive vertices behind the camera: clamp the
  // forward distance and the screen point instead of dropping the shape.
  cam.projectGround = (x, y, z) => {
    const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
    const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
    const fwd = Math.max(24, dx * sin + dz * cos);
    const right = dx * cos - dz * sin;
    const scale = cam.focal / fwd;
    return {
      x: Math.max(-cam.width * 0.6, Math.min(cam.width * 1.6, cam.cx + right * scale)),
      y: Math.max(-cam.height * 0.4, Math.min(cam.height * 1.5, cam.cy - (dy + fwd * cam.pitch) * scale)),
      scale, fwd,
    };
  };
  return cam;
}

function project(cam, x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z;
  const sin = Math.sin(cam.heading), cos = Math.cos(cam.heading);
  const fwd = dx * sin + dz * cos;
  const right = dx * cos - dz * sin;
  if (fwd < 6) return null;
  const scale = cam.focal / fwd;
  return {
    x: cam.cx + right * scale,
    y: cam.cy - (dy + fwd * cam.pitch) * scale,
    scale, fwd,
  };
}

function poly(ctx, points, fill) {
  if (points.length < 3 || points.some((p) => !p)) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function ellipseRing(cam, isl, shrink, lift) {
  const pts = [];
  for (let i = 0; i <= 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    pts.push(cam.projectGround(
      isl.x + Math.cos(a) * isl.rx * shrink,
      lift,
      isl.z + Math.sin(a) * isl.rz * shrink,
    ));
  }
  return pts;
}

export function drawWorld(ctx, state, scenery, now) {
  const { width: w, height: h } = ctx.canvas;
  const cam = makeCamera(state, w, h);
  const shakeX = state.shake ? (Math.random() - 0.5) * state.shake * 14 : 0;
  const shakeY = state.shake ? (Math.random() - 0.5) * state.shake * 10 : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  drawSky(ctx, state, now);
  drawSea(ctx, cam, state, now);
  const sortedIslands = [...ISLANDS].sort((a, b) =>
    Math.hypot(b.x - state.x, b.z - state.z) - Math.hypot(a.x - state.x, a.z - state.z));
  for (const isl of sortedIslands) drawIsland(ctx, cam, isl, now);
  drawRunway(ctx, cam, now);
  drawScenery(ctx, cam, state, scenery, now);
  drawRings(ctx, cam, state, now);
  drawTrail(ctx, cam, state);
  ctx.restore();
  if (state.camera === "cockpit") drawCockpit(ctx, state, now);
  else drawAircraft(ctx, state, now);
  return cam;
}

function drawSky(ctx, state, now) {
  const { width: w, height: h } = ctx.canvas;
  const dawn = state.missionIndex === 2;
  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.72);
  if (dawn) {
    grad.addColorStop(0, "#2c4a7c"); grad.addColorStop(0.45, "#e88ca0");
    grad.addColorStop(0.78, "#ffc98a"); grad.addColorStop(1, "#ffe3ae");
  } else {
    grad.addColorStop(0, "#1b6fc4"); grad.addColorStop(0.42, "#4db2e8");
    grad.addColorStop(0.75, "#a8dcf2"); grad.addColorStop(1, "#dff4fb");
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  // Sun with a warm halo, fixed to the north-east sky.
  const sunX = w * 0.78 - Math.sin(state.heading) * w * 0.16;
  const sunY = h * (dawn ? 0.34 : 0.16);
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
  halo.addColorStop(0, "rgba(255,244,190,0.95)");
  halo.addColorStop(0.18, "rgba(255,214,120,0.55)");
  halo.addColorStop(1, "rgba(255,214,120,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
  ctx.fillStyle = "#fff3c4"; ctx.fill();
  // Far mountain silhouettes on the horizon.
  ctx.beginPath();
  ctx.moveTo(0, h * 0.52);
  for (let x = 0; x <= w; x += 64) {
    const peak = Math.sin((x + state.heading * 320) * 0.008) * 34 + Math.sin(x * 0.021) * 16;
    ctx.lineTo(x, h * 0.52 - 26 - Math.abs(peak));
  }
  ctx.lineTo(w, h * 0.56); ctx.lineTo(0, h * 0.56); ctx.closePath();
  ctx.fillStyle = dawn ? "rgba(92,74,116,0.5)" : "rgba(70,116,150,0.42)";
  ctx.fill();
  void now;
}

function drawSea(ctx, cam, state, now) {
  const { width: w, height: h } = ctx.canvas;
  const grad = ctx.createLinearGradient(0, h * 0.42, 0, h);
  grad.addColorStop(0, "#57b8d8"); grad.addColorStop(0.35, "#1f86b8");
  grad.addColorStop(1, "#0b4f7e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, h * 0.42, w, h * 0.58);
  // Perspective wave grid scrolling under the aircraft.
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) {
    const dist = 90 + i * i * 4.2;
    const y = cam.cy + (cam.y / dist) * cam.focal * 0.92;
    if (y > h + 30) continue;
    ctx.strokeStyle = `rgba(220,245,255,${Math.max(0.05, 0.34 - i * 0.012)})`;
    ctx.beginPath();
    for (let x = -40; x <= w + 40; x += 56) {
      const wave = Math.sin(x * 0.02 + now * 0.0016 + i * 1.7) * (2 + i * 0.14);
      if (x === -40) ctx.moveTo(x, y + wave); else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }
  // Sun glitter path.
  ctx.fillStyle = "rgba(255,236,170,0.20)";
  ctx.beginPath();
  ctx.moveTo(w * 0.70, h * 0.46); ctx.lineTo(w * 0.86, h * 0.46);
  ctx.lineTo(w * 0.98, h); ctx.lineTo(w * 0.56, h); ctx.closePath();
  ctx.fill();
  void state;
}

function drawIsland(ctx, cam, isl, now) {
  const pal = PALETTES[isl.hue % PALETTES.length];
  // Foaming shoreline, then contour terraces rising to the summit.
  poly(ctx, ellipseRing(cam, isl, 1.07, 0.6), "rgba(240,252,255,0.75)");
  poly(ctx, ellipseRing(cam, isl, 1.0, 1.6), pal.sand);
  const layers = [
    [0.93, 0.10, pal.low], [0.80, 0.30, pal.mid], [0.64, 0.52, pal.mid],
    [0.47, 0.72, pal.high], [0.30, 0.88, pal.high], [0.15, 1.0, pal.rock],
  ];
  for (const [shrink, lift, colour] of layers) {
    poly(ctx, ellipseRing(cam, isl, shrink, isl.height * lift), colour);
  }
  // Rice-terrace arcs on the green islands.
  if (isl.hue === 1) {
    ctx.strokeStyle = "rgba(214,242,150,0.65)";
    ctx.lineWidth = 2;
    for (const shrink of [0.86, 0.73, 0.58, 0.42]) {
      const pts = ellipseRing(cam, isl, shrink, isl.height * (1.05 - shrink));
      ctx.beginPath();
      let started = false;
      for (const p of pts) {
        if (!p) continue;
        if (!started) { ctx.moveTo(p.x, p.y); started = true; } else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
  }
  // Volcano crater with a glowing heart and drifting smoke.
  if (isl.name === "Volcano Isle") {
    const crater = cam.project(isl.x, isl.height + 4, isl.z);
    if (crater) {
      const r = Math.max(5, 52 * crater.scale);
      ctx.beginPath(); ctx.ellipse(crater.x, crater.y, r, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#3a2c26"; ctx.fill();
      ctx.beginPath(); ctx.ellipse(crater.x, crater.y, r * 0.55, r * 0.18, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#ff7a33"; ctx.fill();
      for (let i = 0; i < 5; i++) {
        const puff = (now * 0.00022 + i * 0.2) % 1;
        ctx.beginPath();
        ctx.arc(crater.x + puff * 90 * crater.scale, crater.y - puff * 150 * crater.scale,
          (14 + puff * 42) * crater.scale, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(245,248,250,${0.5 - puff * 0.38})`;
        ctx.fill();
      }
    }
  }
}

function drawRunway(ctx, cam, now) {
  const r = WORLD.runway;
  const hw = r.width / 2, hl = r.length / 2, y = r.elevation + 1;
  const corners = [
    cam.projectGround(r.x - hw, y, r.z - hl), cam.projectGround(r.x + hw, y, r.z - hl),
    cam.projectGround(r.x + hw, y, r.z + hl), cam.projectGround(r.x - hw, y, r.z + hl),
  ];
  poly(ctx, corners, "#33404d");
  // Edge stripes and centreline dashes.
  for (const side of [-1, 1]) {
    const a = cam.project(r.x + side * (hw - 2), y + 0.4, r.z - hl);
    const b = cam.project(r.x + side * (hw - 2), y + 0.4, r.z + hl);
    if (a && b) {
      ctx.strokeStyle = "#f4f7f9"; ctx.lineWidth = Math.max(1.5, 3.4 * a.scale);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  for (let z = -hl + 26; z < hl - 10; z += 52) {
    const a = cam.project(r.x, y + 0.5, r.z + z);
    const b = cam.project(r.x, y + 0.5, r.z + z + 26);
    if (a && b) {
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1.5, 4.4 * a.scale);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  // Threshold piano keys, approach lights and a windsock.
  for (let i = -3; i <= 3; i++) {
    const a = cam.project(r.x + i * 6.4, y + 0.5, r.z - hl + 6);
    const b = cam.project(r.x + i * 6.4, y + 0.5, r.z - hl + 42);
    if (a && b) {
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1.4, 3.6 * a.scale);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
  for (let i = 0; i < 6; i++) {
    const p = cam.project(r.x, y + 1, r.z - hl - 30 - i * 42);
    if (!p) continue;
    const blink = Math.sin(now * 0.006 - i) > 0;
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.6, 3.4 * p.scale), 0, Math.PI * 2);
    ctx.fillStyle = blink ? "#ffe27a" : "#b98a2e"; ctx.fill();
  }
  const sockBase = cam.project(r.x + hw + 26, y, r.z - hl + 90);
  const sockTop = cam.project(r.x + hw + 26, y + 30, r.z - hl + 90);
  if (sockBase && sockTop) {
    ctx.strokeStyle = "#e8eef2"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sockTop.x, sockTop.y); ctx.stroke();
    const flutter = Math.sin(now * 0.01) * 4;
    ctx.beginPath();
    ctx.moveTo(sockTop.x, sockTop.y);
    ctx.lineTo(sockTop.x + 34 * sockTop.scale, sockTop.y + 5 * sockTop.scale + flutter * 0.2);
    ctx.lineTo(sockTop.x, sockTop.y + 11 * sockTop.scale);
    ctx.closePath(); ctx.fillStyle = "#ff7a33"; ctx.fill();
  }
  // Control tower beside the apron.
  const tower = cam.project(r.x + hw + 78, y, r.z + 40);
  if (tower) {
    const s = tower.scale;
    ctx.fillStyle = "#e9e2d2";
    ctx.fillRect(tower.x - 9 * s, tower.y - 74 * s, 18 * s, 74 * s);
    ctx.fillStyle = "#1d4e6e";
    ctx.fillRect(tower.x - 15 * s, tower.y - 92 * s, 30 * s, 20 * s);
    ctx.fillStyle = "#9fdcff";
    ctx.fillRect(tower.x - 12 * s, tower.y - 88 * s, 24 * s, 10 * s);
    ctx.fillStyle = "#c94f38";
    ctx.beginPath();
    ctx.moveTo(tower.x - 17 * s, tower.y - 92 * s);
    ctx.lineTo(tower.x, tower.y - 106 * s);
    ctx.lineTo(tower.x + 17 * s, tower.y - 92 * s);
    ctx.closePath(); ctx.fill();
  }
}

function drawScenery(ctx, cam, state, scenery, now) {
  const items = [];
  const add = (kind, o) => {
    const d = Math.hypot(o.x - state.x, o.z - state.z);
    if (d < 2600) items.push({ kind, o, d });
  };
  scenery.boats.forEach((o) => add("boat", o));
  scenery.rocks.forEach((o) => add("rock", o));
  scenery.houses.forEach((o) => add("house", o));
  scenery.trees.forEach((o) => add("tree", o));
  items.sort((a, b) => b.d - a.d);
  for (const item of items) {
    if (item.kind === "tree") drawTree(ctx, cam, item.o);
    else if (item.kind === "house") drawHouse(ctx, cam, item.o);
    else if (item.kind === "boat") drawBoat(ctx, cam, item.o, now);
    else drawRock(ctx, cam, item.o);
  }
  // Clouds last so they float over the terrain.
  const clouds = scenery.clouds
    .map((c) => ({ c, d: Math.hypot(c.x - state.x, c.z - state.z) }))
    .filter((e) => e.d < 3400 && e.d > 260)
    .sort((a, b) => b.d - a.d);
  for (const { c } of clouds) {
    const drift = ((now * 0.004 * c.drift) % 600) - 300;
    const p = cam.project(c.x + drift, c.y, c.z);
    if (!p) continue;
    const s = c.s * p.scale;
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    for (const [ox, oy, r] of [[-46, 6, 30], [-16, -8, 42], [22, -4, 38], [54, 8, 26]]) {
      ctx.beginPath();
      ctx.ellipse(p.x + ox * s, p.y + oy * s, r * s, r * 0.52 * s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(190,216,235,0.5)";
    ctx.beginPath();
    ctx.ellipse(p.x + 4 * s, p.y + 14 * s, 62 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTree(ctx, cam, tree) {
  const base = cam.project(tree.x, tree.y, tree.z);
  if (!base || base.scale < 0.02) return;
  const s = tree.s * base.scale;
  ctx.strokeStyle = "#6b4a2f";
  ctx.lineWidth = Math.max(1, 3.2 * s);
  ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - 22 * s); ctx.stroke();
  if (tree.palm) {
    ctx.strokeStyle = tree.tone > 0.5 ? "#2e9e5b" : "#37b06a";
    ctx.lineWidth = Math.max(1, 3.6 * s);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(base.x, base.y - 24 * s);
      ctx.quadraticCurveTo(base.x + Math.cos(a) * 20 * s, base.y - (34 + Math.sin(a) * 5) * s,
        base.x + Math.cos(a) * 30 * s, base.y - 20 * s);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = tree.tone > 0.5 ? "#1f7a46" : "#2b9455";
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - 52 * s);
    ctx.lineTo(base.x - 15 * s, base.y - 14 * s);
    ctx.lineTo(base.x + 15 * s, base.y - 14 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - 52 * s);
    ctx.lineTo(base.x, base.y - 14 * s);
    ctx.lineTo(base.x + 15 * s, base.y - 14 * s);
    ctx.closePath(); ctx.fill();
  }
}

function drawHouse(ctx, cam, house) {
  const p = cam.project(house.x, house.y, house.z);
  if (!p || p.scale < 0.03) return;
  const s = house.s * p.scale;
  const roofs = ["#c94f38", "#a85b2a", "#7a4a8f", "#2e7d8f"];
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.beginPath(); ctx.ellipse(p.x + 6 * s, p.y + 2 * s, 24 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#f3ead8";
  ctx.fillRect(p.x - 17 * s, p.y - 20 * s, 34 * s, 20 * s);
  ctx.fillStyle = roofs[house.roof % roofs.length];
  ctx.beginPath();
  ctx.moveTo(p.x - 22 * s, p.y - 20 * s);
  ctx.lineTo(p.x, p.y - 38 * s);
  ctx.lineTo(p.x + 22 * s, p.y - 20 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(p.x - 11 * s, p.y - 14 * s, 6 * s, 6 * s);
  ctx.fillRect(p.x + 5 * s, p.y - 14 * s, 6 * s, 6 * s);
  ctx.fillStyle = "#6b4a2f";
  ctx.fillRect(p.x - 3 * s, p.y - 12 * s, 6 * s, 12 * s);
}

function drawBoat(ctx, cam, boat, now) {
  const bob = Math.sin(now * 0.0016 + boat.x) * 1.4;
  const p = cam.project(boat.x, 2 + bob, boat.z);
  if (!p || p.scale < 0.03) return;
  const s = boat.s * p.scale;
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 4 * s, 30 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#8a4b2d";
  ctx.beginPath();
  ctx.moveTo(p.x - 24 * s, p.y); ctx.lineTo(p.x + 24 * s, p.y);
  ctx.lineTo(p.x + 15 * s, p.y + 9 * s); ctx.lineTo(p.x - 15 * s, p.y + 9 * s);
  ctx.closePath(); ctx.fill();
  if (boat.sail) {
    ctx.strokeStyle = "#5b4632"; ctx.lineWidth = Math.max(1, 2.4 * s);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - 40 * s); ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(p.x + 2 * s, p.y - 39 * s);
    ctx.lineTo(p.x + 22 * s, p.y - 3 * s);
    ctx.lineTo(p.x + 2 * s, p.y - 3 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(p.x - 2 * s, p.y - 34 * s);
    ctx.lineTo(p.x - 17 * s, p.y - 3 * s);
    ctx.lineTo(p.x - 2 * s, p.y - 3 * s);
    ctx.closePath(); ctx.fill();
  }
}

function drawRock(ctx, cam, rock) {
  const p = cam.project(rock.x, 1, rock.z);
  if (!p || p.scale < 0.03) return;
  const s = rock.s * p.scale;
  ctx.fillStyle = "#6f7a80";
  ctx.beginPath();
  ctx.moveTo(p.x - 16 * s, p.y + 3 * s);
  ctx.lineTo(p.x - 6 * s, p.y - 13 * s);
  ctx.lineTo(p.x + 7 * s, p.y - 17 * s);
  ctx.lineTo(p.x + 17 * s, p.y + 3 * s);
  ctx.closePath(); ctx.fill();
}

export function drawRings(ctx, cam, state, now) {
  const order = RINGS.map((ring, i) => ({ ring, i, d: Math.hypot(ring.x - state.x, ring.z - state.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { ring, i } of order) {
    const p = cam.project(ring.x, ring.y, ring.z);
    if (!p) continue;
    const active = i === state.ring;
    const done = i < state.ring;
    const pulse = active ? 1 + Math.sin(now * 0.005) * 0.045 : 1;
    const r = ring.r * p.scale * pulse;
    if (r < 3) continue;
    if (active) {
      const glow = ctx.createRadialGradient(p.x, p.y, r * 0.4, p.x, p.y, r * 1.7);
      glow.addColorStop(0, "rgba(255,209,102,0.30)");
      glow.addColorStop(1, "rgba(255,209,102,0)");
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.7, 0, Math.PI * 2); ctx.fill();
      // Beacon pillar so the next gate reads from anywhere.
      ctx.fillStyle = "rgba(255,209,102,0.16)";
      ctx.fillRect(p.x - r * 0.09, p.y - r * 3.4, r * 0.18, r * 3.4);
    }
    ctx.lineWidth = Math.max(2, r * 0.11);
    ctx.strokeStyle = done ? "rgba(120,230,170,0.55)" : active ? "#ffd166" : "rgba(190,225,245,0.75)";
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = Math.max(1, r * 0.045);
    ctx.strokeStyle = done ? "rgba(230,255,240,0.6)" : active ? "#fff3c4" : "rgba(255,255,255,0.65)";
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.9, 0, Math.PI * 2); ctx.stroke();
    // Segment lights around the hoop.
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2 + (active ? now * 0.0012 : 0);
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, Math.max(1.4, r * 0.05), 0, Math.PI * 2);
      ctx.fillStyle = active ? "#ffffff" : "rgba(255,255,255,0.7)";
      ctx.fill();
    }
    if (active && r > 26) {
      ctx.font = `700 ${Math.max(13, r * 0.30)}px "Trebuchet MS", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(8,34,54,0.72)";
      const label = `${i + 1} · ${ring.label}`;
      const wdt = ctx.measureText(label).width + 22;
      roundRect(ctx, p.x - wdt / 2, p.y - r - 40, wdt, 30, 9); ctx.fill();
      ctx.fillStyle = "#ffe9a8";
      ctx.fillText(label, p.x, p.y - r - 18);
    }
  }
}

function drawTrail(ctx, cam, state) {
  if (state.trail.length < 3) return;
  ctx.lineCap = "round";
  for (const side of [-13, 13]) {
    ctx.beginPath();
    let started = false;
    state.trail.forEach((pt, i) => {
      const p = cam.project(pt.x + Math.cos(state.heading) * side, pt.y, pt.z - Math.sin(state.heading) * side);
      if (!p) return;
      if (!started) { ctx.moveTo(p.x, p.y); started = true; }
      else ctx.lineTo(p.x, p.y);
      void i;
    });
    ctx.strokeStyle = "rgba(255,255,255,0.4)";
    ctx.lineWidth = 4.5;
    ctx.stroke();
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// The courier aircraft from behind: swept wings, twin glowing engines,
// striped tail, lit canopy and navigation lights, banking with the pilot.
export function drawAircraft(ctx, state, now) {
  const { width: w, height: h } = ctx.canvas;
  const cx = w / 2;
  const cy = h * 0.735 + Math.sin(now * 0.0022) * 4 - state.pitch * 46;
  const s = Math.min(w, h) / 620;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.bank * 0.82);
  ctx.scale(s, s);
  // Soft shadow of the wings on the air below.
  ctx.fillStyle = "rgba(6,30,50,0.18)";
  ctx.beginPath(); ctx.ellipse(0, 92, 300, 26, 0, 0, Math.PI * 2); ctx.fill();
  // Main wings with orange tips and aileron lines.
  for (const side of [-1, 1]) {
    const wing = ctx.createLinearGradient(0, 0, side * 330, 0);
    wing.addColorStop(0, "#e8f1f6"); wing.addColorStop(0.7, "#b9cfdd"); wing.addColorStop(1, "#7fa3ba");
    ctx.fillStyle = wing;
    ctx.beginPath();
    ctx.moveTo(side * 34, -6);
    ctx.lineTo(side * 322, 44);
    ctx.lineTo(side * 338, 66);
    ctx.lineTo(side * 300, 78);
    ctx.lineTo(side * 40, 44);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ff7a33";
    ctx.beginPath();
    ctx.moveTo(side * 288, 38); ctx.lineTo(side * 322, 44);
    ctx.lineTo(side * 338, 66); ctx.lineTo(side * 300, 78);
    ctx.lineTo(side * 272, 70);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(40,70,95,0.45)"; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(side * 70, 22); ctx.lineTo(side * 286, 60); ctx.stroke();
    // Winglet and navigation light.
    ctx.fillStyle = "#ff7a33";
    ctx.beginPath();
    ctx.moveTo(side * 322, 44); ctx.lineTo(side * 344, 6); ctx.lineTo(side * 352, 8);
    ctx.lineTo(side * 338, 66); ctx.closePath(); ctx.fill();
    const blink = Math.sin(now * 0.008) > 0.2;
    ctx.beginPath(); ctx.arc(side * 336, 58, 6, 0, Math.PI * 2);
    ctx.fillStyle = side < 0 ? (blink ? "#ff4d4d" : "#a83232") : (blink ? "#3dff7a" : "#1f9e4d");
    ctx.fill();
  }
  // Twin engine nacelles with glowing exhausts.
  for (const side of [-1, 1]) {
    const nac = ctx.createLinearGradient(side * 118, 0, side * 168, 0);
    nac.addColorStop(0, "#d7e5ee"); nac.addColorStop(1, "#8fb0c4");
    ctx.fillStyle = nac;
    ctx.beginPath(); ctx.ellipse(side * 142, 40, 27, 34, 0, 0, Math.PI * 2); ctx.fill();
    const glow = ctx.createRadialGradient(side * 142, 52, 2, side * 142, 52, 30);
    glow.addColorStop(0, "#ffffff"); glow.addColorStop(0.35, "#ffd166");
    glow.addColorStop(0.75, "rgba(255,122,51,0.75)"); glow.addColorStop(1, "rgba(255,122,51,0)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.ellipse(side * 142, 54, 21, 24 + state.throttle * 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(side * 142, 50, 13, 15, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#22384a"; ctx.fill();
    ctx.beginPath(); ctx.ellipse(side * 142, 50, 7, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#ffe9a8"; ctx.fill();
  }
  // Fuselage, spine stripe and tail fin.
  const body = ctx.createLinearGradient(-52, 0, 52, 0);
  body.addColorStop(0, "#9dbccd"); body.addColorStop(0.42, "#f4f9fc");
  body.addColorStop(0.58, "#eef5fa"); body.addColorStop(1, "#87a9bf");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -118);
  ctx.bezierCurveTo(40, -96, 52, -30, 48, 38);
  ctx.bezierCurveTo(45, 82, 26, 104, 0, 106);
  ctx.bezierCurveTo(-26, 104, -45, 82, -48, 38);
  ctx.bezierCurveTo(-52, -30, -40, -96, 0, -118);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ff7a33";
  ctx.beginPath();
  ctx.moveTo(-7, -104); ctx.lineTo(7, -104); ctx.lineTo(10, 92); ctx.lineTo(-10, 92);
  ctx.closePath(); ctx.fill();
  // Horizontal stabilisers.
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#c7d9e6";
    ctx.beginPath();
    ctx.moveTo(side * 18, 74); ctx.lineTo(side * 128, 104);
    ctx.lineTo(side * 132, 118); ctx.lineTo(side * 22, 98);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ff7a33";
    ctx.beginPath();
    ctx.moveTo(side * 104, 98); ctx.lineTo(side * 128, 104);
    ctx.lineTo(side * 132, 118); ctx.lineTo(side * 104, 112);
    ctx.closePath(); ctx.fill();
  }
  // Vertical fin with the courier sun emblem.
  ctx.fillStyle = "#1d6fa8";
  ctx.beginPath();
  ctx.moveTo(-6, 34); ctx.lineTo(0, -34); ctx.lineTo(10, 34);
  ctx.bezierCurveTo(4, 48, -2, 48, -6, 34);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(1, 4, 11, 0, Math.PI * 2);
  ctx.fillStyle = "#ffd166"; ctx.fill();
  ctx.strokeStyle = "#ff7a33"; ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(1 + Math.cos(a) * 13, 4 + Math.sin(a) * 13);
    ctx.lineTo(1 + Math.cos(a) * 18, 4 + Math.sin(a) * 18);
    ctx.stroke();
  }
  // Lit canopy with the pilot silhouette.
  const canopy = ctx.createLinearGradient(0, -118, 0, -52);
  canopy.addColorStop(0, "#bfeaff"); canopy.addColorStop(0.55, "#3d8fc4"); canopy.addColorStop(1, "#174a73");
  ctx.fillStyle = canopy;
  ctx.beginPath();
  ctx.moveTo(0, -116);
  ctx.bezierCurveTo(27, -104, 33, -72, 26, -50);
  ctx.bezierCurveTo(12, -40, -12, -40, -26, -50);
  ctx.bezierCurveTo(-33, -72, -27, -104, 0, -116);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(10,34,54,0.85)";
  ctx.beginPath(); ctx.arc(0, -72, 11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -50, 15, 10, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.75)"; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.moveTo(-17, -102); ctx.quadraticCurveTo(-24, -76, -15, -56); ctx.stroke();
  // Cargo pod under the belly.
  ctx.fillStyle = "#ffd166";
  roundRect(ctx, -30, 66, 60, 30, 13); ctx.fill();
  ctx.fillStyle = "#b97a1e";
  ctx.font = "800 15px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("MAIL", 0, 87);
  ctx.restore();
}

// Cockpit view: nose, glareshield and a lit instrument panel.
export function drawCockpit(ctx, state, now) {
  const { width: w, height: h } = ctx.canvas;
  ctx.save();
  ctx.translate(w / 2, h);
  ctx.rotate(state.bank * 0.35);
  ctx.translate(-w / 2, -h);
  // Nose cone.
  const nose = ctx.createLinearGradient(w / 2 - 90, 0, w / 2 + 90, 0);
  nose.addColorStop(0, "#8fb0c4"); nose.addColorStop(0.5, "#f4f9fc"); nose.addColorStop(1, "#7fa3ba");
  ctx.fillStyle = nose;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 96, h);
  ctx.quadraticCurveTo(w / 2 - 42, h * 0.70, w / 2, h * 0.665);
  ctx.quadraticCurveTo(w / 2 + 42, h * 0.70, w / 2 + 96, h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ff7a33";
  ctx.fillRect(w / 2 - 7, h * 0.675, 14, h * 0.325);
  // Wing roots sweeping out of frame.
  for (const side of [-1, 1]) {
    ctx.fillStyle = "#b9cfdd";
    ctx.beginPath();
    ctx.moveTo(w / 2 + side * 70, h);
    ctx.lineTo(side < 0 ? -30 : w + 30, h * 0.84);
    ctx.lineTo(side < 0 ? -30 : w + 30, h);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#ff7a33";
    ctx.beginPath();
    ctx.moveTo(side < 0 ? 60 : w - 60, h * 0.865);
    ctx.lineTo(side < 0 ? -30 : w + 30, h * 0.84);
    ctx.lineTo(side < 0 ? -30 : w + 30, h * 0.90);
    ctx.lineTo(side < 0 ? 60 : w - 60, h * 0.925);
    ctx.closePath(); ctx.fill();
  }
  // Glareshield and panel.
  const panel = ctx.createLinearGradient(0, h * 0.78, 0, h);
  panel.addColorStop(0, "#24384a"); panel.addColorStop(1, "#0d1c2a");
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(w * 0.16, h);
  ctx.quadraticCurveTo(w * 0.20, h * 0.795, w * 0.36, h * 0.775);
  ctx.lineTo(w * 0.64, h * 0.775);
  ctx.quadraticCurveTo(w * 0.80, h * 0.795, w * 0.84, h);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(159,220,255,0.5)"; ctx.lineWidth = 2;
  ctx.stroke();
  drawPanelGauges(ctx, state, now);
  ctx.restore();
}

function gauge(ctx, x, y, r, frac, label, colour) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = "#0a1826"; ctx.fill();
  ctx.strokeStyle = "#9fdcff"; ctx.lineWidth = 2.4; ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.78, y + Math.sin(a) * r * 0.78);
    ctx.lineTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
    ctx.strokeStyle = "rgba(220,245,255,0.8)"; ctx.lineWidth = 1.8; ctx.stroke();
  }
  const needle = Math.PI * 0.75 + Math.max(0, Math.min(1, frac)) * Math.PI * 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + Math.cos(needle) * r * 0.74, y + Math.sin(needle) * r * 0.74);
  ctx.strokeStyle = colour; ctx.lineWidth = 3.6; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fillStyle = "#eaf7ff"; ctx.fill();
  ctx.font = "700 13px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center"; ctx.fillStyle = "#bfe9ff";
  ctx.fillText(label, x, y + r + 17);
}

function drawPanelGauges(ctx, state, now) {
  const { width: w, height: h } = ctx.canvas;
  const y = h * 0.885;
  gauge(ctx, w * 0.335, y, 46, state.speed / 230, "SPEED", "#ffd166");
  gauge(ctx, w * 0.425, y, 46, state.y / 420, "ALTITUDE", "#7ae0a3");
  // Artificial horizon in the middle.
  const hx = w * 0.5, hy = y, hr = 52;
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); ctx.clip();
  ctx.translate(hx, hy); ctx.rotate(-state.bank);
  ctx.fillStyle = "#3d9bd6"; ctx.fillRect(-hr, -hr + state.pitch * 90, hr * 2, hr);
  ctx.fillStyle = "#8a6238"; ctx.fillRect(-hr, state.pitch * 90, hr * 2, hr);
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-hr, state.pitch * 90); ctx.lineTo(hr, state.pitch * 90); ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2);
  ctx.strokeStyle = "#9fdcff"; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.strokeStyle = "#ffd166"; ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(hx - 30, hy); ctx.lineTo(hx - 10, hy); ctx.lineTo(hx, hy + 7);
  ctx.lineTo(hx + 10, hy); ctx.lineTo(hx + 30, hy);
  ctx.stroke();
  ctx.font = "700 13px 'Trebuchet MS', sans-serif";
  ctx.textAlign = "center"; ctx.fillStyle = "#bfe9ff";
  ctx.fillText("HORIZON", hx, hy + hr + 17);
  gauge(ctx, w * 0.575, y, 46, state.throttle, "THROTTLE", "#ff9a5c");
  gauge(ctx, w * 0.665, y, 46, state.fuel / 110, "FUEL", state.fuel < 20 ? "#ff6b6b" : "#7ae0a3");
  // Warning lamps.
  const lamps = [
    ["STALL", state.stall, "#ff4d4d"],
    ["GEAR", state.y < 70, "#7ae0a3"],
    ["RING", Math.sin(now * 0.006) > 0, "#ffd166"],
  ];
  lamps.forEach(([label, lit, colour], i) => {
    const x = w * 0.462 + i * w * 0.038;
    roundRect(ctx, x - 24, h * 0.792, 48, 20, 5);
    ctx.fillStyle = lit ? colour : "rgba(70,95,115,0.65)";
    ctx.fill();
    ctx.font = "800 11px 'Trebuchet MS', sans-serif";
    ctx.fillStyle = lit ? "#10222f" : "#9db8c9";
    ctx.fillText(label, x, h * 0.792 + 14);
  });
}
