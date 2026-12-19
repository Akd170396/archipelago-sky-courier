// Entry point: input (keyboard + mouse), the game loop, screen flow and
// deterministic screenshot scenes used for the entry's own screenshots.
import { buildScenery, RINGS } from "./world.js";
import { newSortie, stepFlight, startFlying } from "./flight.js";
import { drawWorld } from "./render.js";
import { drawHud, drawTitle, drawEndCard, drawPause } from "./hud.js";
import { SkyAudio } from "./audio.js";

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const scenery = buildScenery();
const audio = new SkyAudio();
const params = new URLSearchParams(location.search);
const shot = params.get("shot");

let selectedMission = 0;
let state = newSortie(0);
let lastRing = 0;
let lastMode = state.mode;

const keys = new Set();
const mouse = { x: 0, y: 0, active: false, down: false };

function resize() {
  const ratio = 16 / 9;
  const w = Math.min(innerWidth, innerHeight * ratio);
  canvas.width = Math.round(w);
  canvas.height = Math.round(w / ratio);
}
addEventListener("resize", resize);
resize();
canvas.tabIndex = 0;
canvas.focus();

function reset(missionIndex, fly) {
  selectedMission = missionIndex;
  state = newSortie(missionIndex);
  if (!fly) {
    // Scenic attract circuit above the volcano shoulder for the title.
    Object.assign(state, { x: 180, y: 238, z: 620, heading: 0.55, bank: -0.3, speed: 128, throttle: 0.68 });
  }
  lastRing = 0;
  lastMode = state.mode;
  if (fly) startFlying(state);
}

addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  keys.add(key);
  audio.ensure();
  if (state.mode === "title") {
    if (key === "1" || key === "2" || key === "3") reset(Number(key) - 1, false);
    if (key === "enter" || key === " ") reset(selectedMission, true);
  } else if (state.mode === "flying") {
    if (key === "p" || key === "escape") state.mode = "paused";
    if (key === "c") state.camera = state.camera === "chase" ? "cockpit" : "chase";
    if (key === "r") reset(selectedMission, true);
  } else if (state.mode === "paused") {
    if (key === "p" || key === "escape" || key === "enter") state.mode = "flying";
    if (key === "c") state.camera = state.camera === "chase" ? "cockpit" : "chase";
  } else if (state.mode === "landed" || state.mode === "crashed") {
    if (key === "enter" || key === " ") reset(selectedMission, true);
    if (key === "t") reset(selectedMission, false);
  }
  if (key === "m") audio.toggleMute();
});
addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));

canvas.addEventListener("pointermove", (event) => {
  const rect = canvas.getBoundingClientRect();
  mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  mouse.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  mouse.active = true;
});
canvas.addEventListener("pointerdown", (event) => {
  audio.ensure();
  mouse.down = true;
  canvas.focus();
  if (state.mode === "title") {
    const rect = canvas.getBoundingClientRect();
    const fx = (event.clientX - rect.left) / rect.width;
    const fy = (event.clientY - rect.top) / rect.height;
    if (fy > 0.55 && fy < 0.74) {
      const index = Math.min(2, Math.max(0, Math.floor((fx - 0.08) / 0.28)));
      if (index === selectedMission) reset(index, true);
      else reset(index, false);
    } else reset(selectedMission, true);
  } else if (state.mode === "landed" || state.mode === "crashed") {
    reset(selectedMission, true);
  }
});
addEventListener("pointerup", () => { mouse.down = false; });

function readInput() {
  let bank = 0, pitch = 0;
  if (keys.has("a") || keys.has("arrowleft")) bank -= 1;
  if (keys.has("d") || keys.has("arrowright")) bank += 1;
  if (keys.has("arrowup")) pitch -= 1;
  if (keys.has("arrowdown")) pitch += 1;
  if (mouse.active && bank === 0 && pitch === 0) {
    bank = Math.max(-1, Math.min(1, mouse.x * 1.25));
    pitch = Math.max(-1, Math.min(1, -mouse.y * 0.9));
    if (Math.abs(bank) < 0.06) bank = 0;
    if (Math.abs(pitch) < 0.06) pitch = 0;
  }
  return {
    bank, pitch,
    throttleUp: keys.has("w") || keys.has("shift") || mouse.down,
    throttleDown: keys.has("s") || keys.has("control"),
  };
}

// Screenshot scenes: the real game posed at its best moments, frozen so
// the maker's screenshots are honest renders of this exact code.
function poseShot(which) {
  reset(0, false);
  const ring = RINGS[0];
  if (which === "1") {
    // Cover: chase view, first golden ring dead ahead over Home Island.
    Object.assign(state, {
      mode: "flying", x: 6, y: 148, z: -120, heading: 0.03, bank: -0.16,
      pitch: 0.03, speed: 132, throttle: 0.72, ring: 0, score: 0, time: 18,
      banner: "Harbour Gate ahead — thread the ring", bannerUntil: 99,
    });
    void ring;
  } else if (which === "2") {
    // Cockpit on final approach: runway, tower and windsock ahead.
    Object.assign(state, {
      mode: "flying", camera: "cockpit", x: -8, y: 74, z: -980, heading: 0.01,
      bank: 0.05, pitch: -0.05, speed: 96, throttle: 0.38, ring: 8, score: 6120,
      time: 196, fuel: 41, banner: "Final approach — Home runway", bannerUntil: 99,
    });
  } else if (which === "3") {
    // Title over a scenic bank above the volcano shoulder.
    Object.assign(state, {
      mode: "title", x: 120, y: 252, z: 700, heading: 0.5, bank: -0.26,
      pitch: 0.02, speed: 138, throttle: 0.7, ring: 4, score: 3480, time: 96,
    });
    selectedMission = 0;
  } else if (which === "4") {
    // Delivery complete card over the runway at golden light.
    reset(2, false);
    Object.assign(state, {
      mode: "landed", x: 0, y: 16, z: -300, heading: 0, bank: 0, pitch: 0,
      speed: 24, throttle: 0.08, ring: 8, score: 8740, time: 188, fuel: 38,
      hull: 96, bestRingStreak: 8, landedGrade: "Butter landing",
    });
  }
  state.trail = [];
  for (let i = 0; i < 30; i++) {
    state.trail.push({
      x: state.x - Math.sin(state.heading) * i * 9,
      y: state.y - 2 - i * 0.35,
      z: state.z - Math.cos(state.heading) * i * 9,
    });
  }
  state.trail.reverse();
}
reset(0, false);
if (shot) poseShot(shot);

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  if (!shot) {
    if (state.mode === "title") {
      // Attract flight behind the title: a slow scenic circuit.
      state.time += dt;
      state.heading += dt * 0.055;
      state.bank = -0.30;
      state.x += Math.sin(state.heading) * 92 * dt;
      state.z += Math.cos(state.heading) * 92 * dt;
      state.y = 215 + Math.sin(state.time * 0.24) * 26;
      state.trail.push({ x: state.x, y: state.y - 2, z: state.z });
      if (state.trail.length > 40) state.trail.shift();
    } else {
      stepFlight(state, readInput(), dt);
    }
    if (state.ring > lastRing) { audio.chime(); lastRing = state.ring; }
    if (state.mode !== lastMode && (state.mode === "landed" || state.mode === "crashed")) audio.thud();
    lastMode = state.mode;
    audio.update(state);
  }
  const renderNow = shot ? 42000 : now;
  drawWorld(ctx, state, scenery, renderNow);
  if (state.mode === "title") drawTitle(ctx, state, selectedMission);
  else {
    drawHud(ctx, state, renderNow);
    if (state.mode === "paused") drawPause(ctx);
    if (state.mode === "landed" || state.mode === "crashed") drawEndCard(ctx, state);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
