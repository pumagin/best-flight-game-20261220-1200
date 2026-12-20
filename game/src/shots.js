// Manta Relay — deterministic scenes for screenshots (?shot=cover etc.).
// Each scene parks the simulation in a photogenic, honest moment of play:
// the same renderer and HUD the pilot sees, no compositing.

export const SHOTS = {
  // Cover: banking toward gate 3 over the lagoon, instruments lit.
  cover: {
    mission: 0, mode: 'flying', objectiveIndex: 2, score: 940,
    elapsed: 74, timeLeft: 226,
    plane: { x: 1450, z: 2350, alt: 232, heading: 1.04, pitch: 0.05, bank: 0.34,
      speed: 112, throttle: 0.78, fuel: 81, hull: 100, gear: false, flaps: false,
      vspeed: 2.4, onGround: false },
    message: 'Gate 3 — over the lagoon shore',
  },
  // Title over the demo circuit, mission cards up.
  title: {
    mission: 0, mode: 'title', demoAngle: 2.35,
    plane: { x: 1560, z: 150, alt: 360, heading: 3.92, pitch: 0.04, bank: 0.42,
      speed: 104, throttle: 0.72, fuel: 90, hull: 100, gear: false, flaps: false,
      vspeed: 0, onGround: false },
  },
  // Beacon rescue at golden hour, low over the shore, cockpit view.
  beacon: {
    mission: 1, mode: 'flying', objectiveIndex: 2, score: 1330,
    elapsed: 128, timeLeft: 232, camera: 'cockpit',
    plane: { x: 820, z: 2960, alt: 205, heading: 1.08, pitch: -0.04, bank: -0.18,
      speed: 88, throttle: 0.55, fuel: 63, hull: 92, gear: false, flaps: true,
      vspeed: -2.1, onGround: false },
    message: 'Beacon B — lagoon point',
  },
  // Stormglass dusk: rain cell ahead, gate lit, charge getting thin.
  storm: {
    mission: 2, mode: 'flying', objectiveIndex: 2, score: 1010,
    elapsed: 96, timeLeft: 234,
    plane: { x: 1850, z: 2320, alt: 218, heading: 1.64, pitch: 0.02, bank: -0.3,
      speed: 121, throttle: 0.86, fuel: 34, hull: 84, gear: false, flaps: false,
      vspeed: 0.8, onGround: false },
    message: 'Gate 3 — skirt the cell',
  },
  // End screen after a clean relay.
  end: {
    mission: 0, mode: 'ended', objectiveIndex: 7, objectivesDone: 7, score: 4210,
    elapsed: 214, timeLeft: 86,
    plane: { x: 6, z: 120, alt: 0, heading: 0.02, pitch: 0, bank: 0,
      speed: 4, throttle: 0, fuel: 57, hull: 100, gear: true, flaps: true,
      vspeed: 0, onGround: true },
    result: { won: true, title: 'Relay complete', bonus: 712, mission: 'Saltflat Circuit',
      detail: 'Every objective flown and the Manta parked on strip 36.' },
  },
};

export function applyShot(state, name, startMission) {
  const shot = SHOTS[name];
  if (!shot) return false;
  startMission(state, shot.mission);
  state.mode = shot.mode;
  if (shot.demoAngle !== undefined) state.demoAngle = shot.demoAngle;
  if (shot.objectiveIndex !== undefined) state.objectiveIndex = shot.objectiveIndex;
  if (shot.objectivesDone !== undefined) state.objectivesDone = shot.objectivesDone;
  if (shot.score !== undefined) state.score = shot.score;
  if (shot.elapsed !== undefined) state.elapsed = shot.elapsed;
  if (shot.timeLeft !== undefined) state.timeLeft = shot.timeLeft;
  if (shot.camera) state.camera = shot.camera;
  if (shot.plane) Object.assign(state.plane, shot.plane);
  if (shot.result) state.result = shot.result;
  if (shot.message) {
    state.message = shot.message;
    state.messageUntil = state.elapsed + 999;
  }
  // Freeze drones mid-circle so frames repeat exactly.
  for (const d of state.drones) {
    d.phase = 1.1;
    d.xNow = d.x + Math.sin(d.phase) * d.r;
    d.zNow = d.z + Math.cos(d.phase) * d.r;
    d.altNow = d.alt;
  }
  return true;
}
