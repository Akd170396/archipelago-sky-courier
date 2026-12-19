// Flight model and sortie rules: throttle, bank, pitch, stall, wind,
// fuel, hull, ring scoring and the landing judgement.
import { RINGS, WORLD, MISSIONS, terrainHeight, onRunway } from "./world.js";

export function newSortie(missionIndex = 0) {
  const mission = MISSIONS[missionIndex] || MISSIONS[0];
  return {
    mission, missionIndex,
    mode: "title", // title | flying | paused | landed | crashed
    x: 0, y: 150, z: -560,
    heading: 0, pitch: 0.02, bank: 0,
    speed: 118, throttle: 0.62,
    fuel: mission.fuel, hull: 100,
    ring: 0, score: 0, time: 0,
    message: "", messageUntil: 0,
    banner: "", bannerUntil: 0,
    windPhase: 0, shake: 0, stall: false,
    landedGrade: "", bestRingStreak: 0, streak: 0,
    camera: "chase", // chase | cockpit
    trail: [],
  };
}

export function headingDegrees(state) {
  const deg = Math.round(((state.heading * 180) / Math.PI) % 360);
  return (deg + 360) % 360;
}

export function altitudeFeet(state) {
  return Math.max(0, Math.round(state.y * 10));
}

export function speedKnots(state) {
  return Math.round(state.speed * 1.55);
}

function say(state, text, seconds = 2.6) {
  state.banner = text;
  state.bannerUntil = state.time + seconds;
}

export function startFlying(state) {
  state.mode = "flying";
  say(state, "Clear for take-off — follow the golden ring", 3.2);
}

export function stepFlight(state, input, dt) {
  if (state.mode !== "flying") return;
  state.time += dt;
  state.windPhase += dt;

  // Throttle: W/S or Shift/Ctrl, with a gentle return toward cruise.
  if (input.throttleUp) state.throttle = Math.min(1, state.throttle + dt * 0.55);
  if (input.throttleDown) state.throttle = Math.max(0, state.throttle - dt * 0.55);
  const targetSpeed = 42 + state.throttle * 165 - Math.max(0, state.pitch) * 55 + Math.max(0, -state.pitch) * 40;
  state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 0.55);
  state.stall = state.speed < 62 && state.y > terrainHeight(state.x, state.z) + 24;

  // Bank from keys or mouse; bank is what actually turns the aircraft.
  const bankTarget = input.bank * 0.95 + (state.stall ? Math.sin(state.time * 7) * 0.18 : 0);
  state.bank += (bankTarget - state.bank) * Math.min(1, dt * 3.2);
  const turnRate = Math.tan(state.bank) * (state.speed / 620);
  state.heading += turnRate * dt * 2.4;

  // Pitch from keys or mouse, softened at low speed so stalls bite.
  const authority = Math.min(1, state.speed / 110);
  const pitchTarget = input.pitch * 0.42 * authority + (state.stall ? -0.22 : 0);
  state.pitch += (pitchTarget - state.pitch) * Math.min(1, dt * 2.6);

  const wind = state.mission.wind * Math.sin(state.windPhase * 0.35) * 7;
  const climb = Math.sin(state.pitch) * state.speed * 0.62 - (state.stall ? 16 : 0);
  state.x += (Math.sin(state.heading) * state.speed + wind) * dt;
  state.z += Math.cos(state.heading) * state.speed * dt;
  state.y += climb * dt;
  state.y = Math.min(WORLD.ceiling, state.y);

  state.fuel = Math.max(0, state.fuel - dt * (0.22 + state.throttle * 0.5));
  if (state.fuel <= 0) {
    state.throttle = Math.max(0, state.throttle - dt * 0.4);
    if (state.time > state.messageUntil) {
      state.message = "Fuel empty — glide to the runway";
      state.messageUntil = state.time + 4;
    }
  }
  state.shake = Math.max(0, state.shake - dt * 2.2);

  // Contrail history for the renderer.
  state.trail.push({ x: state.x, y: state.y - 2, z: state.z });
  if (state.trail.length > 46) state.trail.shift();

  checkRing(state);
  checkGround(state, climb);
}

function checkRing(state) {
  if (state.ring >= RINGS.length) return;
  const ring = RINGS[state.ring];
  const dx = state.x - ring.x, dy = state.y - ring.y, dz = state.z - ring.z;
  const dist = Math.hypot(dx, dy, dz);
  if (dist < ring.r * 0.92) {
    const centred = 1 - dist / ring.r;
    const gained = 400 + Math.round(centred * 600) + state.streak * 50;
    state.score += gained;
    state.streak += 1;
    state.bestRingStreak = Math.max(state.bestRingStreak, state.streak);
    state.ring += 1;
    state.fuel = Math.min(state.mission.fuel, state.fuel + 4);
    if (state.ring >= RINGS.length) say(state, "All rings clear — bring her home to the runway", 4);
    else say(state, `${ring.label}  +${gained}`, 2.4);
  } else if (dist < ring.r * 1.7 && state.time > state.messageUntil) {
    state.message = `Ring ${state.ring + 1}: ${ring.label} — ${Math.round(dist * 3)} m`;
    state.messageUntil = state.time + 1.2;
  }
}

function checkGround(state, climb) {
  const ground = terrainHeight(state.x, state.z);
  const runway = onRunway(state.x, state.z);
  const floor = runway ? WORLD.runway.elevation + 4 : ground + 4;
  if (state.y > floor) return;
  state.y = floor;
  const gentle = climb > -13 && Math.abs(state.bank) < 0.28;
  const aligned = Math.abs(((state.heading % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI) < 0.35
    || Math.abs(Math.sin(state.heading)) < 0.34;
  if (runway && gentle && state.speed < 150) {
    state.mode = "landed";
    const ringsDone = state.ring >= RINGS.length;
    const timeBonus = Math.max(0, Math.round((state.mission.par - state.time) * 6));
    state.score += (ringsDone ? 1500 : state.ring * 120) + timeBonus + Math.round(state.fuel * 8) + Math.round(state.hull * 4);
    state.landedGrade = !ringsDone ? "Home early" : state.hull > 92 && aligned ? "Butter landing" : state.hull > 70 ? "Firm but fair" : "Rough arrival";
    say(state, state.landedGrade, 5);
  } else if (gentle && state.speed < 95 && ground < 30) {
    state.hull -= 18;
    state.shake = 0.7;
    state.speed *= 0.72;
    state.y = floor + 16;
    state.streak = 0;
    say(state, "Scraped the terrain — hull damaged", 2.6);
    if (state.hull <= 0) crash(state, "The airframe gave up");
  } else {
    crash(state, runway ? "Too fast or too steep for the runway" : "Terrain impact");
  }
}

function crash(state, reason) {
  state.mode = "crashed";
  state.hull = 0;
  state.shake = 1;
  state.landedGrade = reason;
  say(state, reason, 5);
}

export function objectiveText(state) {
  if (state.ring < RINGS.length) return `Ring ${state.ring + 1} of ${RINGS.length} — ${RINGS[state.ring].label}`;
  return "Final approach — land on Home runway";
}

export function objectivePoint(state) {
  if (state.ring < RINGS.length) return RINGS[state.ring];
  return { x: WORLD.runway.x, y: 30, z: WORLD.runway.z };
}

export function gradeSummary(state) {
  const mins = Math.floor(state.time / 60);
  const secs = Math.round(state.time % 60).toString().padStart(2, "0");
  return [
    ["Score", state.score.toLocaleString("en-US")],
    ["Rings", `${state.ring} / ${RINGS.length}`],
    ["Time", `${mins}:${secs}`],
    ["Fuel left", `${Math.round(state.fuel)}%`],
    ["Hull", `${Math.max(0, Math.round(state.hull))}%`],
    ["Best streak", String(state.bestRingStreak)],
  ];
}
