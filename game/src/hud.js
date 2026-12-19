// Heads-up display: big altitude / speed / heading readouts, compass
// ribbon, objective arrow, minimap, mission panel and end-of-sortie card.
import { ISLANDS, RINGS, WORLD, MISSIONS } from "./world.js";
import { headingDegrees, altitudeFeet, speedKnots, objectiveText, objectivePoint, gradeSummary } from "./flight.js";
import { roundRect } from "./render.js";

const INK = "#eaf7ff";
const DIM = "#a9cfe4";
const GOLD = "#ffd166";

function panel(ctx, x, y, w, h, alpha = 0.62) {
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = `rgba(7,30,48,${alpha})`;
  ctx.fill();
  ctx.strokeStyle = "rgba(159,220,255,0.45)";
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 14, colour = DIM, align = "left", weight = 700) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = align;
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
}

export function drawHud(ctx, state, now) {
  const { width: w, height: h } = ctx.canvas;
  drawCompass(ctx, state);
  drawFlightData(ctx, state);
  drawMissionPanel(ctx, state);
  drawMinimap(ctx, state, now);
  drawObjectiveArrow(ctx, state, now);
  drawBars(ctx, state);
  if (state.banner && state.time < state.bannerUntil && state.mode === "flying") {
    ctx.font = "800 30px 'Trebuchet MS', sans-serif";
    const tw = ctx.measureText(state.banner).width + 44;
    panel(ctx, w / 2 - tw / 2, h * 0.155, tw, 48, 0.72);
    label(ctx, state.banner, w / 2, h * 0.155 + 33, 26, GOLD, "center", 800);
  }
  if (state.stall && state.mode === "flying" && Math.sin(now * 0.012) > -0.2) {
    label(ctx, "STALL — nose down, add throttle", w / 2, h * 0.30, 26, "#ff6b6b", "center", 900);
  }
  if (state.message && state.time < state.messageUntil && state.mode === "flying") {
    label(ctx, state.message, w / 2, h - 26, 17, INK, "center", 700);
  }
}

function drawCompass(ctx, state) {
  const { width: w } = ctx.canvas;
  const cw = 430, x = w / 2 - cw / 2, y = 16;
  panel(ctx, x, y, cw, 52, 0.58);
  const hdg = headingDegrees(state);
  const points = [[0, "N"], [45, "NE"], [90, "E"], [135, "SE"], [180, "S"], [225, "SW"], [270, "W"], [315, "NW"]];
  ctx.save();
  roundRect(ctx, x + 6, y + 4, cw - 12, 44, 10);
  ctx.clip();
  for (let tick = Math.floor((hdg - 70) / 5) * 5; tick <= hdg + 70; tick += 5) {
    const deg = ((tick % 360) + 360) % 360;
    const px = w / 2 + (tick - hdg) * 3.0;
    const major = deg % 45 === 0;
    ctx.strokeStyle = major ? GOLD : "rgba(220,245,255,0.65)";
    ctx.lineWidth = major ? 2.6 : 1.4;
    ctx.beginPath();
    ctx.moveTo(px, y + (major ? 30 : 36));
    ctx.lineTo(px, y + 46);
    ctx.stroke();
    const named = points.find(([p]) => p === deg);
    if (named) label(ctx, named[1], px, y + 25, 17, named[1] === "N" ? GOLD : INK, "center", 900);
    else if (deg % 30 === 0) label(ctx, String(deg / 10).padStart(2, "0"), px, y + 25, 13, DIM, "center", 700);
  }
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, y + 2); ctx.lineTo(w / 2 + 8, y + 2); ctx.lineTo(w / 2, y + 14);
  ctx.closePath(); ctx.fill();
  label(ctx, `HDG ${String(hdg).padStart(3, "0")}°`, w / 2, y + 74, 16, INK, "center", 800);
}

function drawFlightData(ctx, state) {
  const { height: h } = ctx.canvas;
  // Left stack: speed tape. Right stack: altitude tape. Both huge.
  panel(ctx, 18, h * 0.30, 148, 196, 0.60);
  label(ctx, "SPEED", 92, h * 0.30 + 32, 15, DIM, "center", 800);
  label(ctx, String(speedKnots(state)), 92, h * 0.30 + 86, 52, INK, "center", 900);
  label(ctx, "knots", 92, h * 0.30 + 112, 15, DIM, "center", 700);
  const spdFrac = Math.min(1, state.speed / 230);
  roundRect(ctx, 40, h * 0.30 + 128, 104, 14, 7);
  ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.fill();
  roundRect(ctx, 40, h * 0.30 + 128, 104 * spdFrac, 14, 7);
  ctx.fillStyle = state.stall ? "#ff6b6b" : "#57c8f2"; ctx.fill();
  label(ctx, `THR ${Math.round(state.throttle * 100)}%`, 92, h * 0.30 + 172, 17, GOLD, "center", 800);

  const { width: w } = ctx.canvas;
  panel(ctx, w - 166, h * 0.30, 148, 196, 0.60);
  label(ctx, "ALTITUDE", w - 92, h * 0.30 + 32, 15, DIM, "center", 800);
  label(ctx, altitudeFeet(state).toLocaleString("en-US"), w - 92, h * 0.30 + 86, 44, INK, "center", 900);
  label(ctx, "feet", w - 92, h * 0.30 + 112, 15, DIM, "center", 700);
  const altFrac = Math.min(1, state.y / WORLD.ceiling);
  roundRect(ctx, w - 144, h * 0.30 + 128, 104, 14, 7);
  ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.fill();
  roundRect(ctx, w - 144, h * 0.30 + 128, 104 * altFrac, 14, 7);
  ctx.fillStyle = "#7ae0a3"; ctx.fill();
  const vs = Math.round(Math.sin(state.pitch) * state.speed * 9.3);
  label(ctx, `${vs >= 0 ? "▲" : "▼"} ${Math.abs(vs)} fpm`, w - 92, h * 0.30 + 172, 17, vs >= 0 ? "#7ae0a3" : "#ffb35c", "center", 800);
}

function drawMissionPanel(ctx, state) {
  panel(ctx, 18, 16, 300, 142, 0.62);
  label(ctx, "ARCHIPELAGO SKY COURIER", 34, 44, 16, GOLD, "left", 900);
  label(ctx, objectiveText(state), 34, 72, 17, INK, "left", 800);
  const mins = Math.floor(state.time / 60);
  const secs = Math.round(state.time % 60).toString().padStart(2, "0");
  label(ctx, `Score ${state.score.toLocaleString("en-US")}   ·   ${mins}:${secs}`, 34, 100, 15, DIM, "left", 700);
  const windKt = Math.round(Math.abs(Math.sin(state.windPhase * 0.35)) * state.mission.wind * 22);
  const windDir = Math.sin(state.windPhase * 0.35) >= 0 ? "→" : "←";
  label(ctx, `Wind ${windDir} ${windKt} kt`, 302, 100, 14, windKt > 14 ? "#ffb35c" : DIM, "right", 800);
  // Ring pips.
  RINGS.forEach((ring, i) => {
    const x = 44 + i * 30, y = 132;
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < state.ring ? "#7ae0a3" : i === state.ring ? GOLD : "rgba(255,255,255,0.22)";
    ctx.fill();
    label(ctx, String(i + 1), x, y + 4, 11, "#0b2436", "center", 900);
    void ring;
  });
}

function drawBars(ctx, state) {
  const { height: h } = ctx.canvas;
  const rows = [
    ["FUEL", state.fuel / state.mission.fuel, state.fuel < 20 ? "#ff6b6b" : "#7ae0a3", `${Math.round(state.fuel)}%`],
    ["HULL", state.hull / 100, state.hull < 35 ? "#ff6b6b" : "#57c8f2", `${Math.max(0, Math.round(state.hull))}%`],
  ];
  rows.forEach(([name, frac, colour, value], i) => {
    const y = h - 92 + i * 34;
    panel(ctx, 18, y - 20, 252, 30, 0.55);
    label(ctx, name, 32, y + 1, 14, DIM, "left", 800);
    roundRect(ctx, 84, y - 11, 128, 13, 6);
    ctx.fillStyle = "rgba(255,255,255,0.16)"; ctx.fill();
    roundRect(ctx, 84, y - 11, 128 * Math.max(0, Math.min(1, frac)), 13, 6);
    ctx.fillStyle = colour; ctx.fill();
    label(ctx, value, 222, y + 1, 14, INK, "left", 800);
  });
}

function drawMinimap(ctx, state, now) {
  const { width: w, height: h } = ctx.canvas;
  const mw = 196, mh = 196, x = w - mw - 18, y = h - mh - 18;
  panel(ctx, x, y, mw, mh, 0.66);
  const mapX = (wx) => x + ((wx + 1700) / 3400) * mw;
  const mapY = (wz) => y + mh - ((wz + 900) / 3900) * mh;
  ctx.save();
  roundRect(ctx, x + 4, y + 4, mw - 8, mh - 8, 11);
  ctx.clip();
  ctx.fillStyle = "rgba(18,92,140,0.85)";
  ctx.fillRect(x, y, mw, mh);
  for (const isl of ISLANDS) {
    ctx.beginPath();
    ctx.ellipse(mapX(isl.x), mapY(isl.z), (isl.rx / 3400) * mw, (isl.rz / 3900) * mh, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#3da35d"; ctx.fill();
    ctx.strokeStyle = "#f2d492"; ctx.lineWidth = 2; ctx.stroke();
  }
  // Route line through the rings to the runway.
  ctx.strokeStyle = "rgba(255,209,102,0.75)";
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(mapX(WORLD.runway.x), mapY(WORLD.runway.z));
  for (const ring of RINGS) ctx.lineTo(mapX(ring.x), mapY(ring.z));
  ctx.lineTo(mapX(WORLD.runway.x), mapY(WORLD.runway.z));
  ctx.stroke();
  ctx.setLineDash([]);
  RINGS.forEach((ring, i) => {
    ctx.beginPath(); ctx.arc(mapX(ring.x), mapY(ring.z), i === state.ring ? 7 + Math.sin(now * 0.008) * 1.6 : 5, 0, Math.PI * 2);
    ctx.fillStyle = i < state.ring ? "#7ae0a3" : i === state.ring ? GOLD : "#dff4fb";
    ctx.fill();
  });
  // Runway tick.
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(mapX(WORLD.runway.x) - 2, mapY(WORLD.runway.z + 200), 4, mapY(WORLD.runway.z - 200) - mapY(WORLD.runway.z + 200));
  // Aircraft arrow.
  const ax = mapX(state.x), ay = mapY(state.z);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(state.heading);
  ctx.beginPath();
  ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fillStyle = "#ffffff"; ctx.fill();
  ctx.strokeStyle = "#ff7a33"; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  ctx.restore();
  label(ctx, "CHART", x + 14, y + 22, 13, GOLD, "left", 900);
  label(ctx, "N ↑", x + mw - 34, y + 22, 13, INK, "left", 900);
}

function drawObjectiveArrow(ctx, state, now) {
  if (state.mode !== "flying") return;
  const { width: w, height: h } = ctx.canvas;
  const target = objectivePoint(state);
  const bearing = Math.atan2(target.x - state.x, target.z - state.z);
  let rel = bearing - state.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  const dist = Math.round(Math.hypot(target.x - state.x, target.z - state.z) * 3);
  const cx = w / 2, cy = h * 0.40;
  // Flight-path marker with the objective chevron orbiting it.
  ctx.strokeStyle = "rgba(234,247,255,0.9)";
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy); ctx.lineTo(cx - 20, cy);
  ctx.moveTo(cx + 20, cy); ctx.lineTo(cx + 42, cy);
  ctx.moveTo(cx, cy - 30); ctx.lineTo(cx, cy - 20);
  ctx.stroke();
  const ax = cx + Math.sin(rel) * 92;
  const ay = cy - Math.cos(rel) * 58 + Math.sin(now * 0.006) * 3;
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(rel);
  ctx.beginPath();
  ctx.moveTo(0, -16); ctx.lineTo(12, 10); ctx.lineTo(0, 4); ctx.lineTo(-12, 10);
  ctx.closePath();
  ctx.fillStyle = GOLD; ctx.fill();
  ctx.strokeStyle = "#8a5a12"; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
  label(ctx, `${dist} m`, ax, ay + 30, 15, GOLD, "center", 900);
}

export function drawTitle(ctx, state, selectedMission) {
  const { width: w, height: h } = ctx.canvas;
  const shade = ctx.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, "rgba(4,22,38,0.42)");
  shade.addColorStop(0.55, "rgba(4,22,38,0.10)");
  shade.addColorStop(1, "rgba(4,22,38,0.55)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
  label(ctx, "ARCHIPELAGO", w / 2, h * 0.145, 64, "#ffffff", "center", 900);
  label(ctx, "SKY COURIER", w / 2, h * 0.145 + 62, 64, GOLD, "center", 900);
  label(ctx, "Thread the golden rings over the islands, then bring the mail home.", w / 2, h * 0.145 + 102, 20, INK, "center", 700);
  // Mission cards.
  MISSIONS.forEach((mission, i) => {
    const cw = 330, ch = 118;
    const x = w / 2 - cw * 1.5 - 16 + i * (cw + 16);
    const y = h * 0.565;
    const selected = i === selectedMission;
    panel(ctx, x, y, cw, ch, selected ? 0.88 : 0.66);
    if (selected) {
      roundRect(ctx, x, y, cw, ch, 14);
      ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4; ctx.stroke();
    }
    label(ctx, `${i + 1}`, x + 26, y + 40, 30, selected ? GOLD : DIM, "left", 900);
    label(ctx, mission.name, x + 58, y + 40, 23, INK, "left", 900);
    wrapText(ctx, mission.brief, x + 26, y + 70, cw - 48, 20, 16, DIM);
    label(ctx, `Fuel ${mission.fuel}% · Wind ${mission.wind < 0.3 ? "calm" : mission.wind < 0.7 ? "fresh" : "monsoon"}`, x + 26, y + ch - 16, 14, GOLD, "left", 800);
  });
  label(ctx, "Press 1–3 to choose · ENTER to fly", w / 2, h * 0.565 + 152, 21, "#ffffff", "center", 900);
  label(ctx, "Mouse steers · W/S throttle · Arrows pitch & bank · C cockpit · P pause · M mute", w / 2, h - 30, 16, DIM, "center", 700);
  void state;
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, size, colour) {
  ctx.font = `700 ${size}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = "left";
  ctx.fillStyle = colour;
  const words = text.split(" ");
  let line = "", yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, yy);
      line = word; yy += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, yy);
}

export function drawEndCard(ctx, state) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = "rgba(4,22,38,0.45)";
  ctx.fillRect(0, 0, w, h);
  const cw = 520, ch = 430;
  const x = w / 2 - cw / 2, y = h / 2 - ch / 2;
  panel(ctx, x, y, cw, ch, 0.92);
  roundRect(ctx, x, y, cw, ch, 14);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 3; ctx.stroke();
  const landed = state.mode === "landed";
  label(ctx, landed ? "DELIVERY COMPLETE" : "SORTIE LOST", w / 2, y + 62, 36, landed ? "#7ae0a3" : "#ff8a7a", "center", 900);
  label(ctx, state.landedGrade || state.mission.name, w / 2, y + 100, 21, INK, "center", 800);
  gradeSummary(state).forEach(([name, value], i) => {
    const yy = y + 152 + i * 38;
    label(ctx, name, x + 70, yy, 19, DIM, "left", 700);
    label(ctx, value, x + cw - 70, yy, 21, INK, "right", 900);
  });
  label(ctx, "ENTER — fly again      T — title", w / 2, y + ch - 34, 18, GOLD, "center", 900);
}

export function drawPause(ctx) {
  const { width: w, height: h } = ctx.canvas;
  ctx.fillStyle = "rgba(4,22,38,0.5)";
  ctx.fillRect(0, 0, w, h);
  label(ctx, "PAUSED", w / 2, h / 2 - 10, 54, "#ffffff", "center", 900);
  label(ctx, "P or ESC to resume · C cockpit · M mute", w / 2, h / 2 + 36, 19, DIM, "center", 700);
}
