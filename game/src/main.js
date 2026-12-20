// Manta Relay — boot, screens and the frame loop.
import { MISSIONS } from './config.js';
import { createState, dropFlare, say, startMission, updateDemo, updateFlight } from './world.js';
import { drawScene } from './render.js';
import { drawEnd, drawHud, drawPause, drawTitle } from './hud.js';
import { createInput } from './input.js';
import { SoundBank } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const state = createState();
const sound = new SoundBank();
let viewW = 1280, viewH = 720;
let stallBeepAt = 0;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function toTitle() {
  state.mode = 'title';
  startMission(state, state.selectedMission);
  state.mode = 'title';
  sound.setFlight(0, 0, false);
}

function launch(index) {
  sound.ensure();
  startMission(state, index);
  status.textContent = MISSIONS[index].name + ' — throttle up with W, rotate past 60 knots.';
}

function onAction(action) {
  sound.ensure();
  const p = state.plane;
  if (action.startsWith('mission')) {
    const i = Number(action.slice(7));
    if (state.mode === 'title') {
      state.selectedMission = i;
      startMission(state, i);
      state.mode = 'title';
    }
    return;
  }
  switch (action) {
    case 'confirm':
      if (state.mode === 'title') launch(state.selectedMission);
      else if (state.mode === 'ended') {
        const next = state.result && state.result.won && state.missionIndex < MISSIONS.length - 1
          ? state.missionIndex + 1 : state.missionIndex;
        launch(next);
      }
      break;
    case 'restart':
      if (state.mode !== 'title') launch(state.missionIndex);
      break;
    case 'title':
      if (state.mode !== 'title') toTitle();
      break;
    case 'pause':
      if (state.mode === 'flying') { state.mode = 'paused'; sound.setFlight(0, 0, false); }
      else if (state.mode === 'paused') state.mode = 'flying';
      break;
    case 'flare':
      if (state.mode === 'flying') dropFlare(state);
      break;
    case 'flaps':
      if (state.mode === 'flying' && p) {
        p.flaps = !p.flaps;
        say(state, p.flaps ? 'Flaps down — stall speed 39 kt' : 'Flaps up', 1.8);
      }
      break;
    case 'gear':
      if (state.mode === 'flying' && p && !p.onGround) {
        p.gear = !p.gear;
        say(state, p.gear ? 'Gear down' : 'Gear up', 1.6);
      }
      break;
    case 'brake':
      if (state.mode === 'flying' && p) {
        p.brake = !p.brake;
        say(state, p.brake ? 'Brake on' : 'Brake off', 1.4);
      }
      break;
    case 'camera':
      state.camera = state.camera === 'chase' ? 'cockpit' : 'chase';
      if (state.mode === 'flying') say(state, state.camera === 'chase' ? 'Chase camera' : 'Cockpit camera', 1.4);
      break;
    case 'mute':
      sound.setMuted(!sound.muted);
      if (state.mode === 'flying') say(state, sound.muted ? 'Sound off' : 'Sound on', 1.4);
      break;
    default:
      break;
  }
}

const input = createInput(canvas, onAction);

// Screenshot scenes freeze the simulation on one honest frame of play.
const shotName = new URLSearchParams(window.location.search).get('shot');
const frozen = shotName ? applyShot(state, shotName, startMission) : false;
if (!frozen) toTitle();

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const time = now / 1000;
  if (!frozen) {
    if (state.mode === 'title') {
      updateDemo(state, dt);
    } else if (state.mode === 'flying') {
      updateFlight(state, input.read(), dt);
      sound.setFlight(state.plane.throttle, state.plane.speed, true);
      if (state.plane.stalled && now > stallBeepAt) {
        sound.cue('stall');
        stallBeepAt = now + 620;
      }
    }
    for (const ev of state.events.splice(0)) {
      sound.cue(ev);
      if (ev === 'win') status.textContent = 'Relay complete. Score ' + state.score;
      if (ev === 'lose') status.textContent = 'Sortie lost. ' + (state.result ? state.result.detail : '');
    }
  }
  drawScene(ctx, viewW, viewH, state, frozen ? 12.5 : time);
  if (state.mode === 'title') drawTitle(ctx, viewW, viewH, state);
  else {
    drawHud(ctx, viewW, viewH, state);
    if (state.mode === 'paused') drawPause(ctx, viewW, viewH);
    if (state.mode === 'ended' && state.result) drawEnd(ctx, viewW, viewH, state);
  }
}
requestAnimationFrame(frame);
