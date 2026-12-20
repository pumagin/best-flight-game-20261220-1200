// Manta Relay — instruments, objective card, minimap and menu screens.
import { CONTROLS, MISSIONS } from './config.js';
import { clamp, currentObjective, dist2d } from './world.js';

const INK = '#f4f7fb';
const DIM = 'rgba(226,236,248,0.78)';
const PANEL = 'rgba(16,24,42,0.62)';
const GOLD = '#ffd75e';

function panel(ctx, x, y, w, h, r = 12) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function headingDeg(p) {
  return ((p.heading * 180 / Math.PI) % 360 + 360) % 360;
}
const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

function drawCompass(ctx, w, state) {
  const p = state.plane;
  const cw = Math.min(460, w * 0.44), x = w / 2 - cw / 2, y = 14;
  panel(ctx, x, y, cw, 44);
  const deg = headingDeg(p);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, cw, 44, 12); ctx.clip();
  for (let d = -70; d <= 70; d += 5) {
    const hd = Math.round((deg + d) / 5) * 5;
    const px = w / 2 + (hd - deg) * (cw / 130);
    const norm = ((hd % 360) + 360) % 360;
    if (norm % 45 === 0) {
      text(ctx, COMPASS[norm / 45], px, y + 17, 17, norm === 0 ? GOLD : INK, 'center', 800);
    } else if (norm % 30 === 0) {
      text(ctx, String(norm / 10).padStart(2, '0'), px, y + 17, 12, DIM, 'center', 600);
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.moveTo(px, y + 34); ctx.lineTo(px, y + (norm % 15 === 0 ? 27 : 31)); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 7, y + 44); ctx.lineTo(w / 2 + 7, y + 44); ctx.lineTo(w / 2, y + 54);
  ctx.closePath(); ctx.fill();
  text(ctx, String(Math.round(deg)).padStart(3, '0') + '°', w / 2, y + 66, 15, GOLD, 'center', 800);
  // Objective bearing bug.
  const obj = currentObjective(state);
  if (obj) {
    const bearing = Math.atan2(obj.x - p.x, obj.z - p.z) * 180 / Math.PI;
    let rel = bearing - deg;
    while (rel > 180) rel -= 360;
    while (rel < -180) rel += 360;
    const px = w / 2 + clamp(rel, -62, 62) * (cw / 130);
    ctx.fillStyle = '#7df0ff';
    ctx.beginPath();
    ctx.moveTo(px, y + 58); ctx.lineTo(px - 6, y + 48); ctx.lineTo(px + 6, y + 48);
    ctx.closePath(); ctx.fill();
  }
}

function drawTape(ctx, x, y, hgt, value, step, label, unit, dangerBelow = null, flip = false) {
  panel(ctx, x, y, 86, hgt);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, 86, hgt, 12); ctx.clip();
  const mid = y + hgt / 2;
  const base = Math.round(value / step) * step;
  for (let v = base - step * 5; v <= base + step * 5; v += step) {
    if (v < 0) continue;
    const py = mid - (v - value) * (hgt / (step * 7));
    if (py < y + 30 || py > y + hgt - 10) continue;
    text(ctx, String(v), x + 40, py, 15, dangerBelow !== null && v <= dangerBelow ? '#ff8a7a' : DIM, 'center', 700);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    const tx = flip ? x + 8 : x + 66;
    ctx.beginPath(); ctx.moveTo(tx, py); ctx.lineTo(tx + 12, py); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  if (flip) {
    ctx.moveTo(x, mid - 9); ctx.lineTo(x, mid + 9); ctx.lineTo(x + 12, mid);
  } else {
    ctx.moveTo(x + 86, mid - 9); ctx.lineTo(x + 86, mid + 9); ctx.lineTo(x + 74, mid);
  }
  ctx.closePath(); ctx.fill();
  panel(ctx, x + 8, mid - 17, 70, 34, 8);
  text(ctx, String(Math.round(value)), x + 43, mid, 22, INK, 'center', 800);
  text(ctx, label + ' ' + unit, x + 43, y + 16, 11, DIM, 'center', 700);
}

function drawAttitude(ctx, cx, cy, r, state) {
  const p = state.plane;
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-p.bank);
  const pitchPx = p.pitch * r * 1.5;
  ctx.fillStyle = '#4d8fc4';
  ctx.fillRect(-r * 1.6, -r * 1.6 + pitchPx, r * 3.2, r * 1.6);
  ctx.fillStyle = '#9a7c4f';
  ctx.fillRect(-r * 1.6, pitchPx, r * 3.2, r * 1.6);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, pitchPx); ctx.lineTo(r * 1.6, pitchPx); ctx.stroke();
  for (const a of [-20, -10, 10, 20]) {
    const yy = pitchPx - a * r * 0.026;
    ctx.beginPath(); ctx.moveTo(-r * 0.32, yy); ctx.lineTo(r * 0.32, yy); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.62, cy); ctx.lineTo(cx - r * 0.2, cy); ctx.lineTo(cx, cy + r * 0.16);
  ctx.lineTo(cx + r * 0.2, cy); ctx.lineTo(cx + r * 0.62, cy);
  ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(cx, cy, 3.5, 0, 7); ctx.fill();
}

function bar(ctx, x, y, w, frac, color, label, valueText) {
  text(ctx, label, x, y, 12, DIM, 'left', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath(); ctx.roundRect(x + 62, y - 7, w, 14, 7); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) {
    ctx.beginPath(); ctx.roundRect(x + 62, y - 7, w * clamp(frac, 0, 1), 14, 7); ctx.fill();
  }
  text(ctx, valueText, x + 70 + w, y, 13, INK, 'left', 800);
}

function drawMinimap(ctx, w, h, state) {
  const size = Math.min(168, h * 0.24);
  const x = w - size - 18, y = h - size - 18;
  panel(ctx, x, y, size, size, 14);
  const scale = size / 11500;
  const px = (wx) => x + size / 2 + wx * scale;
  const py = (wz) => y + size / 2 - wz * scale;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, size, size, 14); ctx.clip();
  ctx.fillStyle = 'rgba(64,84,58,0.85)';
  ctx.fillRect(x, y, size, size);
  // Lagoon channel.
  ctx.strokeStyle = '#35a0b2';
  ctx.lineWidth = 1120 * scale;
  ctx.beginPath();
  for (let z = -5600; z <= 5600; z += 400) {
    const cx = 1750 + Math.sin(z / 1500) * 750;
    if (z === -5600) ctx.moveTo(px(cx), py(z)); else ctx.lineTo(px(cx), py(z));
  }
  ctx.stroke();
  // Salt pans.
  ctx.fillStyle = 'rgba(233,224,200,0.75)';
  ctx.fillRect(px(300), py(3200), 950 * scale, 6400 * scale);
  // Runway.
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(px(-30), py(720), 60 * scale, 1440 * scale);
  // Objectives.
  const mission = MISSIONS[state.missionIndex];
  mission.objectives.forEach((o, i) => {
    if (i < state.objectiveIndex) return;
    const active = i === state.objectiveIndex;
    ctx.fillStyle = active ? GOLD : 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(px(o.x), py(o.z), active ? 6 : 3.5, 0, 7); ctx.fill();
    if (active) {
      ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(px(o.x), py(o.z), 10 + Math.sin(performance.now() / 240) * 2.5, 0, 7); ctx.stroke();
    }
  });
  for (const s of state.storms) {
    ctx.fillStyle = 'rgba(60,66,96,0.65)';
    ctx.beginPath(); ctx.arc(px(s.x), py(s.z), s.r * scale, 0, 7); ctx.fill();
  }
  // The Manta.
  const p = state.plane;
  ctx.save();
  ctx.translate(px(p.x), py(p.z));
  ctx.rotate(p.heading);
  ctx.fillStyle = '#ff7eb0';
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.restore();
  text(ctx, 'N', x + size / 2, y + 13, 12, GOLD, 'center', 800);
}

export function drawHud(ctx, w, h, state) {
  const p = state.plane;
  const mission = MISSIONS[state.missionIndex];
  drawCompass(ctx, w, state);
  const tapeH = Math.min(260, h * 0.38);
  drawTape(ctx, 16, h / 2 - tapeH / 2, tapeH, p.speed, 10, 'SPEED', 'kt', 50);
  drawTape(ctx, w - 102, h / 2 - tapeH / 2, tapeH, Math.max(0, p.alt), 100, 'ALT', 'm', null, true);
  // Vertical speed readout under altitude.
  panel(ctx, w - 118, h / 2 + tapeH / 2 + 8, 102, 36);
  const vs = p.vspeed;
  text(ctx, (vs >= 0 ? '▲ ' : '▼ ') + Math.abs(vs).toFixed(1) + ' m/s',
    w - 67, h / 2 + tapeH / 2 + 26, 15, vs < -6 ? '#ff8a7a' : INK, 'center', 800);

  // Objective card, top-left under nothing else.
  const obj = currentObjective(state);
  panel(ctx, 16, 14, Math.min(360, w * 0.36), 92);
  text(ctx, mission.name.toUpperCase(), 32, 34, 13, GOLD, 'left', 800);
  if (obj) {
    text(ctx, `Objective ${state.objectiveIndex + 1}/${mission.objectives.length}`,
      32, 56, 15, DIM, 'left', 700);
    wrapText(ctx, obj.label, 32, 78, Math.min(330, w * 0.36 - 30), 16, INK);
    const d = Math.round(dist2d(p.x, p.z, obj.x, obj.z));
    text(ctx, d + ' m', Math.min(360, w * 0.36) - 2, 34, 16, '#7df0ff', 'right', 800);
  } else {
    text(ctx, 'Sortie complete — well flown', 32, 62, 16, INK, 'left', 700);
  }
  // Score / clock, top-right.
  panel(ctx, w - 226, 14, 210, 92);
  text(ctx, 'SCORE', w - 210, 34, 12, DIM, 'left', 700);
  text(ctx, String(state.score), w - 32, 36, 26, INK, 'right', 800);
  const t = Math.max(0, state.timeLeft);
  const mm = Math.floor(t / 60), ss = String(Math.floor(t % 60)).padStart(2, '0');
  text(ctx, 'LIGHT LEFT', w - 210, 64, 12, DIM, 'left', 700);
  text(ctx, mm + ':' + ss, w - 32, 64, 20, t < 45 ? '#ff8a7a' : GOLD, 'right', 800);
  text(ctx, 'FLARES ' + state.flaresLeft, w - 210, 88, 12, DIM, 'left', 700);
  text(ctx, p.gear ? 'GEAR ▼' : 'GEAR ▲', w - 32, 88, 13, p.gear ? '#8df0a8' : DIM, 'right', 800);
  if (p.flaps) text(ctx, 'FLAPS', w - 110, 88, 13, GOLD, 'center', 800);

  // Bottom-left: attitude + bars.
  const ar = Math.min(62, h * 0.095);
  drawAttitude(ctx, 16 + ar + 8, h - ar - 26, ar, state);
  const bx = 16 + ar * 2 + 34, by = h - 104;
  panel(ctx, bx - 14, by - 26, 330, 118);
  bar(ctx, bx, by, 170, p.throttle, '#7dd7ff', 'THRUST', Math.round(p.throttle * 100) + '%');
  bar(ctx, bx, by + 32, 170, p.fuel / 100, p.fuel < 18 ? '#ff8a7a' : GOLD, 'CHARGE', Math.round(p.fuel) + '%');
  bar(ctx, bx, by + 64, 170, p.hull / 100, p.hull < 35 ? '#ff8a7a' : '#8df0a8', 'HULL', Math.round(p.hull) + '%');

  drawMinimap(ctx, w, h, state);

  // Centre messages and warnings.
  if (state.message && state.elapsed < state.messageUntil) {
    const label = state.message;
    ctx.font = '700 19px system-ui, sans-serif';
    const tw = ctx.measureText(label).width + 44;
    panel(ctx, w / 2 - tw / 2, h * 0.16, tw, 42, 21);
    text(ctx, label, w / 2, h * 0.16 + 21, 19, INK, 'center', 700);
  }
  const warnings = [];
  if (p.stalled) warnings.push('STALL — nose down, add thrust');
  if (p.deadStick && !p.onGround) warnings.push('CELLS EMPTY — glide her home');
  else if (p.fuel < 15 && !p.onGround) warnings.push('LOW CHARGE');
  if (!p.gear && !p.onGround && p.alt < 130 && p.speed < 105) warnings.push('GEAR UP — press G');
  warnings.forEach((warn, i) => {
    if (Math.sin(performance.now() / 160) > -0.35 || i > 0) {
      panel(ctx, w / 2 - 190, h * 0.24 + i * 46, 380, 40, 10);
      text(ctx, '⚠ ' + warn, w / 2, h * 0.24 + i * 46 + 20, 18, '#ffb35e', 'center', 800);
    }
  });
  // Objective edge arrow when it is behind or far off-axis.
  if (obj && state.mode === 'flying') {
    const bearing = Math.atan2(obj.x - p.x, obj.z - p.z);
    let rel = bearing - p.heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    if (Math.abs(rel) > 0.62) {
      const ax = w / 2 + Math.sin(rel) * w * 0.34;
      const ay = h * 0.4 - Math.cos(rel) * h * 0.1;
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(rel);
      ctx.fillStyle = GOLD;
      ctx.beginPath();
      ctx.moveTo(0, -22); ctx.lineTo(15, 14); ctx.lineTo(0, 6); ctx.lineTo(-15, 14);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      text(ctx, Math.round(dist2d(p.x, p.z, obj.x, obj.z)) + ' m', ax, ay + 34, 15, GOLD, 'center', 800);
    }
  }
}

function wrapText(ctx, str, x, y, maxW, size, color) {
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) {
      text(ctx, line.trim(), x, yy, size, color, 'left', 700);
      line = ''; yy += size + 4;
    }
    line += word + ' ';
  }
  if (line.trim()) text(ctx, line.trim(), x, yy, size, color, 'left', 700);
  return yy;
}

export function drawTitle(ctx, w, h, state) {
  const grad = ctx.createLinearGradient(0, h * 0.3, 0, h);
  grad.addColorStop(0, 'rgba(12,20,40,0)');
  grad.addColorStop(1, 'rgba(12,20,40,0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  text(ctx, 'MANTA RELAY', w / 2, h * 0.13, Math.min(84, w * 0.075), INK, 'center', 900);
  text(ctx, 'a solar-wing relay over the salt pans and the lagoon',
    w / 2, h * 0.13 + Math.min(52, w * 0.045), 20, '#ffe9c9', 'center', 600);
  // Mission cards.
  const cardW = Math.min(340, w * 0.3), cardH = 168;
  const totalW = cardW * 3 + 36;
  MISSIONS.forEach((m, i) => {
    const x = w / 2 - totalW / 2 + i * (cardW + 18);
    const y = h - cardH - 118;
    const selected = i === state.selectedMission;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 16);
    ctx.fillStyle = selected ? 'rgba(24,36,64,0.88)' : 'rgba(16,24,42,0.62)';
    ctx.fill();
    ctx.strokeStyle = selected ? GOLD : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.stroke();
    text(ctx, (i + 1) + ' · ' + m.tag.toUpperCase(), x + 20, y + 26, 12, GOLD, 'left', 800);
    text(ctx, m.name, x + 20, y + 54, 24, INK, 'left', 800);
    wrapText(ctx, m.briefing, x + 20, y + 84, cardW - 40, 14.5, DIM);
    if (state.best[i] > 0) text(ctx, 'BEST ' + state.best[i], x + 20, y + cardH - 20, 13, GOLD, 'left', 800);
  });
  const sel = MISSIONS[state.selectedMission];
  text(ctx, 'ENTER — fly ' + sel.name + '      1 2 3 — choose sortie',
    w / 2, h - 78, 20, GOLD, 'center', 800);
  const line1 = CONTROLS.slice(0, 4).map(([k, v]) => k + ' ' + v).join('   ·   ');
  const line2 = CONTROLS.slice(4).map(([k, v]) => k + ' ' + v).join('   ·   ');
  text(ctx, line1, w / 2, h - 46, 14.5, DIM, 'center', 600);
  text(ctx, line2, w / 2, h - 22, 14.5, DIM, 'center', 600);
}

export function drawEnd(ctx, w, h, state) {
  const r = state.result;
  ctx.fillStyle = 'rgba(10,16,34,0.55)';
  ctx.fillRect(0, 0, w, h);
  const bw = Math.min(620, w * 0.86), bh = 432;
  const x = w / 2 - bw / 2, y = h / 2 - bh / 2;
  panel(ctx, x, y, bw, bh, 22);
  text(ctx, r.won ? '✦ RELAY COMPLETE' : '✦ SORTIE LOST', w / 2, y + 58, 40,
    r.won ? GOLD : '#ff9a7a', 'center', 900);
  text(ctx, r.mission, w / 2, y + 100, 19, DIM, 'center', 700);
  wrapText(ctx, r.detail, w / 2 - bw / 2 + 60, y + 136, bw - 120, 17, INK);
  const mission = MISSIONS[state.missionIndex];
  const rows = [
    ['Objectives', state.objectivesDone + ' / ' + mission.objectives.length],
    ['Time', Math.floor(state.elapsed / 60) + ':' + String(Math.floor(state.elapsed % 60)).padStart(2, '0')],
    ['Charge left', Math.round(state.plane.fuel) + '%'],
    ['Hull', Math.round(state.plane.hull) + '%'],
    ...(r.won ? [['Completion bonus', '+' + r.bonus]] : []),
    ['SCORE', String(state.score)],
  ];
  rows.forEach(([k, v], i) => {
    const yy = y + 196 + i * 30;
    text(ctx, k, x + 70, yy, 16, DIM, 'left', 700);
    text(ctx, v, x + bw - 70, yy, 17, k === 'SCORE' ? GOLD : INK, 'right', 800);
  });
  const next = state.missionIndex < MISSIONS.length - 1;
  text(ctx, r.won && next ? 'ENTER — next sortie      R — fly it again      T — title'
    : 'ENTER / R — fly again      T — title',
    w / 2, y + bh - 30, 17, GOLD, 'center', 800);
}

export function drawPause(ctx, w, h) {
  ctx.fillStyle = 'rgba(10,16,34,0.5)';
  ctx.fillRect(0, 0, w, h);
  text(ctx, 'PAUSED', w / 2, h * 0.4, 52, INK, 'center', 900);
  text(ctx, 'P — resume      R — restart sortie      T — title', w / 2, h * 0.4 + 52, 18, GOLD, 'center', 700);
  const controls = CONTROLS.map(([k, v]) => k + ' ' + v).join('   ·   ');
  text(ctx, controls, w / 2, h * 0.4 + 96, 15, DIM, 'center', 600);
}
