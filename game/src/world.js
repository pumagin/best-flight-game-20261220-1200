// Manta Relay — flight model, objectives, hazards and landing rules.
// Pure simulation: no canvas, no DOM, so node can test it headlessly.
import { MISSIONS, TUNING } from './config.js';

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

// Deterministic scenery so every pilot flies the same chart.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildScenery() {
  const rnd = seeded(20261220);
  const mesas = [], spires = [], pines = [], houses = [], clouds = [], buoys = [];
  const objectivePoints = MISSIONS.flatMap((m) => m.objectives);
  const clearOfObjectives = (x, z, margin) =>
    objectivePoints.every((o) => dist2d(x, z, o.x, o.z) > margin) &&
    !(Math.abs(x) < 700 && Math.abs(z) < 1600);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, d = 3200 + rnd() * 5200;
    const x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (!clearOfObjectives(x, z, 1250)) continue;
    mesas.push({ x, z, r: 380 + rnd() * 620, h: 130 + rnd() * 260 });
  }
  for (let i = 0; i < 44; i++) {
    const x = 900 + rnd() * 3400, z = -2600 + rnd() * 6800;
    if (!clearOfObjectives(x, z, 330) || isWater(x, z)) continue;
    spires.push({ x, z, h: 80 + rnd() * 150, r: 66 + rnd() * 62 });
  }
  for (let i = 0; i < 240; i++) {
    const x = -5200 + rnd() * 10400, z = -5200 + rnd() * 10400;
    if (Math.abs(x) < 260 && Math.abs(z) < 1100) continue;
    if (isWater(x, z)) continue;
    pines.push({ x, z, s: 0.7 + rnd() * 0.9 });
  }
  // Salt village west of the strip: white cubes, terracotta roofs.
  for (let i = 0; i < 34; i++) {
    houses.push({ x: -1750 + rnd() * 700, z: -1050 + rnd() * 900, w: 46 + rnd() * 60, h: 26 + rnd() * 44, rot: rnd() * 0.8 - 0.4 });
  }
  for (let i = 0; i < 70; i++) {
    clouds.push({ x: -8000 + rnd() * 16000, z: -8000 + rnd() * 16000, alt: 700 + rnd() * 520, s: 170 + rnd() * 300, dark: rnd() < 0.22 });
  }
  for (let i = 0; i < 26; i++) {
    const z = -4200 + i * 340;
    buoys.push({ x: channelCenter(z) + (rnd() - 0.5) * 500, z });
  }
  return { mesas, spires, pines, houses, clouds, buoys };
}

export function channelCenter(z) {
  return 1750 + Math.sin(z / 1500) * 750;
}
export function isWater(x, z) {
  return Math.abs(x - channelCenter(z)) < 560;
}
export function terrainHeight(scenery, x, z) {
  let h = 0;
  for (const m of scenery.mesas) {
    const d = dist2d(x, z, m.x, m.z);
    if (d < m.r) h = Math.max(h, m.h * (1 - d / m.r) ** 1.4);
  }
  for (const s of scenery.spires) {
    const d = dist2d(x, z, s.x, s.z);
    if (d < s.r) h = Math.max(h, s.h * (1 - d / s.r));
  }
  return h;
}
export function onRunway(x, z) {
  return Math.abs(x) <= TUNING.runwayHalfWidth + 14 && Math.abs(z) <= TUNING.runwayHalfLength + 30;
}

export function createState() {
  return {
    mode: 'title',           // title | flying | paused | ended
    selectedMission: 0,
    missionIndex: 0,
    scenery: buildScenery(),
    plane: null,
    objectiveIndex: 0,
    objectivesDone: 0,
    pickups: [], storms: [], drones: [], flaresInFlight: [], particles: [],
    score: 0, elapsed: 0, timeLeft: 0, flaresLeft: 0,
    message: '', messageUntil: 0, events: [],
    camera: 'chase', shake: 0, windNow: { x: 0, z: 0 },
    result: null, best: [0, 0, 0], demoAngle: 0,
  };
}

export function startMission(state, index) {
  const m = MISSIONS[index];
  state.missionIndex = index;
  state.selectedMission = index;
  state.mode = 'flying';
  state.plane = {
    x: 0, z: -560, alt: 0, heading: 0, pitch: 0, bank: 0,
    speed: 0, throttle: 0, fuel: m.fuel, hull: 100,
    gear: true, flaps: false, brake: false,
    vspeed: 0, onGround: true, stalled: false, deadStick: false,
    propPhase: 0, hitCooldown: 0, landedOnce: false,
  };
  state.objectiveIndex = 0;
  state.objectivesDone = 0;
  state.pickups = m.pickups.map((p) => ({ ...p, taken: false }));
  state.storms = m.storms.map((s) => ({ ...s }));
  state.drones = m.drones.map((d) => ({ ...d, phase: Math.random() * 6.28 }));
  state.flaresInFlight = [];
  state.particles = [];
  state.score = 0;
  state.elapsed = 0;
  state.timeLeft = m.timeLimit;
  state.flaresLeft = m.flares;
  state.result = null;
  state.shake = 0;
  say(state, m.name + ' — throttle up with W, rotate past 60 kt', 5);
  state.events.push('start');
}

export function currentObjective(state) {
  return MISSIONS[state.missionIndex].objectives[state.objectiveIndex] || null;
}

export function say(state, text, seconds = 3.2) {
  state.message = text;
  state.messageUntil = state.elapsed + seconds;
}

function burst(state, x, alt, z, color, n = 26, spread = 60) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x, alt, z,
      vx: (Math.random() - 0.5) * spread, vz: (Math.random() - 0.5) * spread,
      va: (Math.random() - 0.3) * spread * 0.7,
      life: 0.9 + Math.random() * 0.9, color, size: 2 + Math.random() * 4,
    });
  }
}

function completeObjective(state, points, note) {
  const obj = currentObjective(state);
  state.score += points;
  state.objectivesDone += 1;
  state.objectiveIndex += 1;
  state.events.push('objective');
  if (obj) burst(state, obj.x, Math.max(obj.alt, 40), obj.z, '#ffd75e', 34, 90);
  const next = currentObjective(state);
  say(state, note + (next ? '  Next: ' + next.label : ''), 4.2);
}

function endRun(state, won, title, detail) {
  if (state.mode === 'ended') return;
  state.mode = 'ended';
  const m = MISSIONS[state.missionIndex];
  let bonus = 0;
  if (won) {
    bonus = Math.round(state.timeLeft * 2 + state.plane.fuel * 4 + state.plane.hull * 3);
    state.score += bonus;
  }
  state.best[state.missionIndex] = Math.max(state.best[state.missionIndex], state.score);
  state.result = { won, title, detail, bonus, mission: m.name };
  state.events.push(won ? 'win' : 'lose');
}

export function dropFlare(state) {
  const p = state.plane;
  if (!p || p.onGround) return;
  if (state.flaresLeft <= 0) { say(state, 'No flares left — the raft will have to wait', 2.4); return; }
  state.flaresLeft -= 1;
  state.flaresInFlight.push({
    x: p.x, z: p.z, alt: p.alt,
    vx: Math.sin(p.heading) * p.speed * 0.55,
    vz: Math.cos(p.heading) * p.speed * 0.55,
    va: -6,
  });
  state.events.push('flare');
  say(state, 'Flare away — watch the drift', 2);
}

// input: {throttleUp, throttleDown, bank (-1..1), pitch (-1..1), wheel}
export function updateFlight(state, input, dt) {
  const p = state.plane;
  const m = MISSIONS[state.missionIndex];
  state.elapsed += dt;
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    endRun(state, false, 'Out of light', 'The relay window closed with the job unfinished.');
    return;
  }
  p.hitCooldown = Math.max(0, p.hitCooldown - dt);

  // Wind with gusts; storm cells add their own shove below.
  const gust = Math.sin(state.elapsed * 0.7) + Math.sin(state.elapsed * 1.9) * 0.5;
  state.windNow = {
    x: m.wind.x + gust * m.wind.gust,
    z: m.wind.z + Math.cos(state.elapsed * 0.53) * m.wind.gust * 0.6,
  };

  // Throttle and charge.
  if (input.throttleUp) p.throttle = clamp(p.throttle + dt * 0.55, 0, 1);
  if (input.throttleDown) p.throttle = clamp(p.throttle - dt * 0.55, 0, 1);
  if (input.wheel) p.throttle = clamp(p.throttle - input.wheel * 0.08, 0, 1);
  const powered = p.fuel > 0 ? p.throttle : 0;
  p.deadStick = p.fuel <= 0;
  if (!p.onGround || p.speed > 4) p.fuel = clamp(p.fuel - powered * dt * 0.42, 0, 100);

  // Attitude: bank and pitch chase the pilot's hands, slower when slow.
  const authority = clamp(p.speed / 85, 0.25, 1.15);
  const bankTarget = p.onGround ? 0 : input.bank * 0.95;
  p.bank = lerp(p.bank, bankTarget, 1 - Math.exp(-dt * 3.2 * authority));
  const pitchTarget = input.pitch * 0.42;
  p.pitch = lerp(p.pitch, pitchTarget, 1 - Math.exp(-dt * 2.6 * authority));
  if (!p.onGround) {
    const turn = Math.tan(p.bank) * 9.81 / Math.max(p.speed * 0.514, 22);
    p.heading += turn * dt * 0.92;
  } else if (p.speed > 8) {
    p.heading += input.bank * dt * 0.16 * clamp(p.speed / 40, 0, 1);
  }

  // Speed: thrust against drag, gravity along the flight path.
  const stallAt = p.flaps ? TUNING.stallSpeedFlaps : TUNING.stallSpeed;
  let accel = powered * 26 - 0.145 * p.speed - Math.sin(p.pitch) * 21;
  if (p.flaps) accel -= 1.6;
  if (p.gear && !p.onGround) accel -= 1.1;
  if (p.onGround) {
    accel -= 2.2;                                   // rolling resistance
    if (p.brake) accel -= 36;
    if (p.speed <= 0.4 && powered < 0.08) accel = Math.min(accel, 0);
  }
  p.speed = clamp(p.speed + accel * dt, 0, TUNING.maxSpeed);
  p.propPhase += dt * (4 + powered * 46 + p.speed * 0.05);

  // Stall: buffet, nose drops, sink — recover with nose down and power.
  p.stalled = !p.onGround && p.speed < stallAt;
  let vs = Math.sin(p.pitch) * p.speed * 0.514;
  if (p.stalled) {
    vs -= (stallAt - p.speed) * 0.55 + 4;
    p.pitch = lerp(p.pitch, -0.16, dt * 1.4);
    state.shake = Math.max(state.shake, 0.35);
  }
  if (!p.onGround && p.speed < stallAt + 14) vs -= (stallAt + 14 - p.speed) * 0.16;
  p.vspeed = p.onGround ? 0 : vs;

  // Move.
  const groundSpeed = p.speed * 0.92;
  p.x += (Math.sin(p.heading) * groundSpeed + (p.onGround ? 0 : state.windNow.x)) * dt;
  p.z += (Math.cos(p.heading) * groundSpeed + (p.onGround ? 0 : state.windNow.z)) * dt;
  if (!p.onGround) p.alt += vs * dt;

  // Leaving the chart: warn and gently fence.
  const range = Math.hypot(p.x, p.z);
  if (range > TUNING.worldRadius) {
    const s = TUNING.worldRadius / range;
    p.x *= s; p.z *= s;
    say(state, 'Edge of the chart — turn back to the flats', 2.2);
  }

  // Takeoff: rotate once the wing is flying.
  if (p.onGround && p.speed > stallAt + 9 && input.pitch > 0.25) {
    p.onGround = false;
    p.touchedRunway = false;
    p.alt = Math.max(p.alt, 2);
    p.vspeed = 3;
    say(state, 'Airborne — gear up with G when ready', 2.6);
    state.events.push('takeoff');
  }

  // Ground contact.
  const ground = terrainHeight(state.scenery, p.x, p.z);
  if (!p.onGround && p.alt <= ground + 1) {
    const aligned = Math.abs(Math.sin(p.heading)) < 0.34;
    const gentle = p.vspeed > -7.5;
    if (onRunway(p.x, p.z) && p.gear && aligned && gentle && p.speed < 102 && Math.abs(p.bank) < 0.3) {
      p.alt = 0; p.onGround = true; p.pitch = 0; p.bank = 0;
      p.touchedRunway = true;
      const greased = p.vspeed > -2.6 && Math.abs(p.x) < 20;
      state.score += greased ? 220 : 90;
      p.landedOnce = true;
      say(state, greased ? 'Greased it — centreline, +220' : 'Down safe — brake with B', 3);
      state.events.push('land');
      burst(state, p.x, 4, p.z, '#e8e2d2', 18, 40);
    } else if (p.gear && gentle && p.speed < 74 && ground < 4 && !isWater(p.x, p.z)) {
      p.alt = ground; p.onGround = true; p.pitch = 0; p.bank = 0;
      p.hull = clamp(p.hull - 16, 0, 100);
      say(state, 'Rough-field landing — hull −16. Take off again when ready', 3.4);
      state.events.push('thud');
      state.shake = Math.max(state.shake, 0.6);
    } else {
      const why = isWater(p.x, p.z) ? 'The lagoon took the Manta.'
        : !p.gear ? 'Belly-first into the flats — gear was up.'
        : p.vspeed <= -7.5 ? 'Too steep a descent to walk away from.'
        : 'The wing folded on touchdown.';
      burst(state, p.x, Math.max(p.alt, 6), p.z, '#ff9a5e', 60, 130);
      state.shake = 1;
      endRun(state, false, 'Down hard', why);
      return;
    }
  }
  if (p.onGround && p.speed < 12) {
    const obj = currentObjective(state);
    const parked = onRunway(p.x, p.z) ||
      (p.touchedRunway && Math.abs(p.x) < 95 && Math.abs(p.z) < 980);
    if (obj && obj.type === 'land' && parked) {
      completeObjective(state, 300, 'Home and stopped, +300.');
      endRun(state, true, 'Relay complete', 'Every objective flown and the Manta parked on strip 36.');
      return;
    }
  }

  // Storm cells: turbulence, hull wear, a shove sideways.
  for (const s of state.storms) {
    const d = Math.hypot(p.x - s.x, p.z - s.z, (p.alt - s.alt) * 0.8);
    if (!p.onGround && d < s.r) {
      const k = 1 - d / s.r;
      p.bank += Math.sin(state.elapsed * 7.3) * dt * 1.5 * k;
      p.alt += Math.sin(state.elapsed * 5.1) * dt * 26 * k;
      p.hull = clamp(p.hull - dt * 3.2 * k, 0, 100);
      state.shake = Math.max(state.shake, 0.25 + k * 0.55);
      if (Math.random() < dt * 2) say(state, 'Storm cell — the wing is taking a beating', 1.6);
    }
  }
  // Survey drones on lazy circles: solid, unforgiving.
  for (const d of state.drones) {
    d.phase += dt * d.speed;
    d.xNow = d.x + Math.sin(d.phase) * d.r;
    d.zNow = d.z + Math.cos(d.phase) * d.r;
    d.altNow = d.alt + Math.sin(d.phase * 2.3) * 26;
    if (!p.onGround && p.hitCooldown <= 0 &&
        Math.hypot(p.x - d.xNow, p.z - d.zNow, p.alt - d.altNow) < 58) {
      p.hull = clamp(p.hull - 18, 0, 100);
      p.hitCooldown = 1.6;
      p.bank += p.x < d.xNow ? -0.5 : 0.5;
      state.shake = 0.9;
      burst(state, p.x, p.alt, p.z, '#ffb35e', 30, 90);
      say(state, 'Clipped a survey drone — hull −18', 2.6);
      state.events.push('thud');
    }
  }
  if (p.hull <= 0) {
    endRun(state, false, 'Wing gone', 'The Manta came apart under the strain.');
    return;
  }

  // Flares fall with drift; a close one marks the raft.
  for (const f of state.flaresInFlight) {
    f.va -= dt * 7;
    f.vx = lerp(f.vx, state.windNow.x * 2.2, dt * 0.7);
    f.vz = lerp(f.vz, state.windNow.z * 2.2, dt * 0.7);
    f.x += f.vx * dt; f.z += f.vz * dt; f.alt += f.va * dt;
    if (Math.random() < 0.8) {
      state.particles.push({ x: f.x, alt: f.alt, z: f.z, vx: 0, vz: 0, va: 2, life: 0.7, color: '#ffcf6e', size: 3 });
    }
    if (f.alt <= 2 && !f.done) {
      f.done = true;
      const obj = currentObjective(state);
      if (obj && obj.type === 'flare') {
        const miss = dist2d(f.x, f.z, obj.x, obj.z);
        if (miss < TUNING.flareRadius) {
          completeObjective(state, Math.round(420 - miss), 'Raft marked, ' + Math.round(miss) + ' m off.');
        } else {
          say(state, 'Flare ' + Math.round(miss) + ' m from the raft — lead the drift', 3);
          state.events.push('miss');
        }
      }
    }
  }
  state.flaresInFlight = state.flaresInFlight.filter((f) => !f.done);

  // Pickups.
  for (const pk of state.pickups) {
    if (pk.taken || p.onGround) continue;
    if (Math.hypot(p.x - pk.x, p.z - pk.z, p.alt - pk.alt) < 105) {
      pk.taken = true;
      if (pk.type === 'cell') {
        p.fuel = clamp(p.fuel + 34, 0, 100);
        say(state, 'Sun-cell caught — charge +34', 2.4);
      } else {
        p.hull = clamp(p.hull + 30, 0, 100);
        say(state, 'Repair kit caught — hull +30', 2.4);
      }
      state.score += 60;
      state.events.push('pickup');
      burst(state, pk.x, pk.alt, pk.z, pk.type === 'cell' ? '#ffe27a' : '#8df0a8', 24, 70);
    }
  }

  // Objective checks.
  const obj = currentObjective(state);
  if (obj && !p.onGround) {
    if (obj.type === 'ring') {
      const d = Math.hypot(p.x - obj.x, p.z - obj.z, p.alt - obj.alt);
      if (d < TUNING.ringRadius) {
        const pts = Math.round(500 - d * 2.2);
        completeObjective(state, pts, 'Gate threaded, +' + pts + (d < 34 ? ' — dead centre!' : '.'));
      }
    } else if (obj.type === 'beacon') {
      if (dist2d(p.x, p.z, obj.x, obj.z) < TUNING.beaconRadius && p.alt < 270) {
        completeObjective(state, 380, 'Beacon lit, +380.');
      }
    }
  }

  // Particles.
  for (const pt of state.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.z += pt.vz * dt; pt.alt += pt.va * dt;
    pt.va -= dt * 22;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  state.shake = Math.max(0, state.shake - dt * 1.6);
}

// Title-screen demo: the Manta circles the lagoon on its own.
export function updateDemo(state, dt) {
  state.demoAngle += dt * 0.055;
  if (!state.plane) startMission(state, state.selectedMission);
  const p = state.plane;
  const a = state.demoAngle;
  p.x = Math.sin(a) * 1500 + 500;
  p.z = Math.cos(a) * 1500 + 900;
  p.alt = 340 + Math.sin(a * 3) * 50;
  p.heading = a + Math.PI / 2;
  p.bank = 0.42;
  p.pitch = 0.04;
  p.speed = 104;
  p.throttle = 0.72;
  p.onGround = false;
  p.gear = false;
  p.propPhase += dt * 30;
  for (const d of state.drones) {
    d.phase += dt * d.speed;
    d.xNow = d.x + Math.sin(d.phase) * d.r;
    d.zNow = d.z + Math.cos(d.phase) * d.r;
    d.altNow = d.alt;
  }
}
