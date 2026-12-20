// Manta Relay — chase/cockpit renderer. Everything is drawn in code on a
// 2D canvas: sky, salt pans, lagoon, spires, gates, beacons and the Manta.
import { MISSIONS, THEMES } from './config.js';
import { clamp, currentObjective, isWater, lerp } from './world.js';

function hash2(x, z) {
  let h = (x * 374761393 + z * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function makeCamera(state, w, h) {
  const p = state.plane;
  const back = state.camera === 'cockpit' ? 6 : 118;
  const up = state.camera === 'cockpit' ? 9 : 40;
  const fx = Math.sin(p.heading), fz = Math.cos(p.heading);
  const rx = fz, rz = -fx;
  const cam = {
    x: p.x - fx * back, z: p.z - fz * back,
    alt: p.alt + up - Math.sin(p.pitch) * back * 0.55,
    fx, fz, rx, rz,
    focal: h * 1.05,
    cx: w / 2, cy: h * 0.52 + p.pitch * h * 0.55,
    w, h,
  };
  cam.project = (x, alt, z) => {
    const dx = x - cam.x, dz = z - cam.z;
    const cz = dx * fx + dz * fz;
    if (cz < 14) return null;
    const cxr = dx * rx + dz * rz;
    return {
      x: cam.cx + (cxr / cz) * cam.focal,
      y: cam.cy - ((alt - cam.alt) / cz) * cam.focal,
      z: cz,
      s: cam.focal / cz,
    };
  };
  return cam;
}

function poly(ctx, pts, fill) {
  if (pts.some((q) => !q)) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawSky(ctx, w, h, state, theme) {
  const p = state.plane;
  const horizon = h * 0.52 + p.pitch * h * 0.55;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, theme.skyTop);
  g.addColorStop(0.45, theme.skyMid);
  g.addColorStop(Math.min(0.98, Math.max(0.5, horizon / h)), theme.skyLow);
  g.addColorStop(1, theme.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(-w * 0.3, -h * 0.3, w * 1.6, h * 1.6);
  // Sun with a soft halo, fixed to the chart so turns feel real.
  const sunBearing = 2.25;
  let rel = sunBearing - p.heading;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  if (Math.abs(rel) < 1.25) {
    const sx = w / 2 + Math.tan(rel) * h * 1.05;
    const sy = horizon - h * (0.34 - theme.sunY * 0.4);
    const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, h * 0.42);
    halo.addColorStop(0, 'rgba(255,244,200,0.95)');
    halo.addColorStop(0.12, 'rgba(255,226,160,0.55)');
    halo.addColorStop(1, 'rgba(255,226,160,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sx - h * 0.45, sy - h * 0.45, h * 0.9, h * 0.9);
    ctx.fillStyle = theme.sun;
    ctx.beginPath(); ctx.arc(sx, sy, h * 0.035, 0, 7); ctx.fill();
  }
  // Two ridge silhouettes that slide with heading.
  for (const [amp, base, color, par] of [
    [0.055, 0.012, theme.ridgeFar, 0.55],
    [0.085, 0.03, theme.ridge, 1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, horizon + h * 0.06);
    for (let x = -w * 0.3; x <= w * 1.3; x += w / 36) {
      const a = p.heading * par + x / w * 2.4;
      const y = horizon - h * base -
        h * amp * (0.55 + 0.45 * Math.sin(a * 3.1 + par * 7) * Math.sin(a * 1.3));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w * 1.3, horizon + h * 0.06);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.75;
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

const PAN_COLORS = ['#e9e0c8', '#dfd3ae', '#efe6cf', '#e3d7ba'];
const SCRUB_COLORS = ['#9aa860', '#8b9a55', '#a8b06a', '#7f9153'];
const FIELD_COLORS = ['#7fae56', '#93b95e', '#6f9e4e', '#a9bd63'];

function groundColor(x, z) {
  const r = hash2(Math.round(x / 400), Math.round(z / 400));
  if (isWater(x, z)) return r < 0.5 ? '#2e8fa3' : '#35a0b2';
  if (x > 300 && x < 1250 && Math.abs(z) < 3200) return PAN_COLORS[(r * 4) | 0]; // salt pans
  if (Math.abs(x) < 1500 && Math.abs(z) < 2600) return FIELD_COLORS[(r * 4) | 0];
  if (x < -1900) return r < 0.5 ? '#c9b183' : '#bfa678';                        // dry west
  return SCRUB_COLORS[(r * 4) | 0];
}

function drawGround(ctx, state, cam) {
  const p = state.plane;
  // Base wash so the near field never shows sky through gaps.
  ctx.fillStyle = '#a9ad6d';
  ctx.fillRect(-cam.w * 0.35, cam.cy, cam.w * 1.7, cam.h * 0.85);
  const step = 400, R = 11;
  const gx = Math.round(p.x / step), gz = Math.round(p.z / step);
  const cells = [];
  for (let i = -R; i <= R; i++) {
    for (let j = -R; j <= R; j++) {
      const x0 = (gx + i) * step, z0 = (gz + j) * step;
      const cx = x0 + step / 2, cz = z0 + step / 2;
      const ahead = (cx - cam.x) * cam.fx + (cz - cam.z) * cam.fz;
      if (ahead < -step) continue;
      cells.push({ x0, z0, ahead });
    }
  }
  cells.sort((a, b) => b.ahead - a.ahead);
  for (const c of cells) {
    const pts = [
      cam.project(c.x0, 0, c.z0), cam.project(c.x0 + step, 0, c.z0),
      cam.project(c.x0 + step, 0, c.z0 + step), cam.project(c.x0, 0, c.z0 + step),
    ];
    if (pts.some((q) => !q)) continue;
    poly(ctx, pts, groundColor(c.x0 + step / 2, c.z0 + step / 2));
    // Salt-pan sparkle / field rows: one inner line per cell, cheap texture.
    if (c.ahead < 2600 && hash2(c.x0 / step, c.z0 / step) > 0.45) {
      const a = cam.project(c.x0 + 30, 0, c.z0 + step / 2);
      const b = cam.project(c.x0 + step - 30, 0, c.z0 + step / 2);
      if (a && b) {
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = Math.max(1, a.s * 3);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
  }
}

function drawRunway(ctx, state, cam, time) {
  const hw = 46, hl = 720;
  poly(ctx, [cam.project(-hw, 0, -hl), cam.project(hw, 0, -hl),
             cam.project(hw, 0, hl), cam.project(-hw, 0, hl)], '#3c4148');
  // Centreline dashes and thresholds.
  ctx.fillStyle = '#f4f1e4';
  for (let z = -hl + 60; z < hl - 40; z += 120) {
    poly(ctx, [cam.project(-3.4, 0, z), cam.project(3.4, 0, z),
               cam.project(3.4, 0, z + 58), cam.project(-3.4, 0, z + 58)], '#f4f1e4');
  }
  for (const end of [-hl + 26, hl - 90]) {
    for (let i = -3; i <= 3; i++) {
      if (i === 0) continue;
      poly(ctx, [cam.project(i * 11 - 3, 0, end), cam.project(i * 11 + 3, 0, end),
                 cam.project(i * 11 + 3, 0, end + 64), cam.project(i * 11 - 3, 0, end + 64)], '#f4f1e4');
    }
  }
  // Edge lights, pulsing gently; the strip reads from far off.
  for (let z = -hl; z <= hl; z += 120) {
    for (const side of [-hw - 8, hw + 8]) {
      const q = cam.project(side, 3, z);
      if (!q) continue;
      const r = clamp(q.s * 5, 1, 6);
      ctx.fillStyle = Math.sin(time * 3 + z * 0.02) > 0 ? '#ffe9a3' : '#c9a94e';
      ctx.beginPath(); ctx.arc(q.x, q.y, r, 0, 7); ctx.fill();
    }
  }
  // Strip number painted at the south threshold.
  const num = cam.project(0, 0, -hl + 190);
  if (num && num.z < 2400) {
    ctx.fillStyle = 'rgba(244,241,228,0.92)';
    ctx.font = `700 ${clamp(num.s * 64, 8, 72)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('36', num.x, num.y);
  }
}

function drawMesa(ctx, cam, m) {
  const base = [], top = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    base.push(cam.project(m.x + Math.sin(a) * m.r, 0, m.z + Math.cos(a) * m.r));
    top.push(cam.project(m.x + Math.sin(a) * m.r * 0.52, m.h, m.z + Math.cos(a) * m.r * 0.52));
  }
  if (base.some((q) => !q) || top.some((q) => !q)) return;
  for (let i = 0; i < 9; i++) {
    const j = (i + 1) % 9;
    poly(ctx, [base[i], base[j], top[j], top[i]], i % 2 ? '#a97d55' : '#bb8c5f');
  }
  poly(ctx, top, '#c79a68');
}

function drawSpire(ctx, cam, s) {
  const tip = cam.project(s.x, s.h, s.z);
  const l = cam.project(s.x - s.r, 0, s.z);
  const r = cam.project(s.x + s.r, 0, s.z);
  const mid = cam.project(s.x, s.h * 0.45, s.z);
  if (!tip || !l || !r || !mid) return;
  poly(ctx, [l, tip, mid], '#8a6a52');
  poly(ctx, [mid, tip, r], '#77593f');
}

function drawPine(ctx, cam, t) {
  const base = cam.project(t.x, 0, t.z);
  const tip = cam.project(t.x, 46 * t.s, t.z);
  if (!base || !tip || base.z > 5200) return;
  const wdt = clamp(base.s * 15 * t.s, 1, 26);
  ctx.fillStyle = '#3f6b3a';
  ctx.beginPath();
  ctx.moveTo(base.x - wdt, base.y);
  ctx.lineTo(tip.x, tip.y);
  ctx.lineTo(base.x + wdt, base.y);
  ctx.closePath(); ctx.fill();
}

function drawHouse(ctx, cam, hs) {
  const c = Math.cos(hs.rot), s = Math.sin(hs.rot);
  const corner = (dx, dz, alt) => cam.project(hs.x + dx * c - dz * s, alt, hs.z + dx * s + dz * c);
  const w2 = hs.w / 2;
  poly(ctx, [corner(-w2, -w2, 0), corner(w2, -w2, 0), corner(w2, -w2, hs.h), corner(-w2, -w2, hs.h)], '#efe8da');
  poly(ctx, [corner(w2, -w2, 0), corner(w2, w2, 0), corner(w2, w2, hs.h), corner(w2, -w2, hs.h)], '#ddd2bc');
  poly(ctx, [corner(-w2 - 4, -w2 - 4, hs.h), corner(w2 + 4, -w2 - 4, hs.h),
             corner(w2 + 4, w2 + 4, hs.h), corner(-w2 - 4, w2 + 4, hs.h)], '#b4653f');
}

function drawCloud(ctx, cam, cl, time) {
  const q = cam.project(cl.x + Math.sin(time * 0.02 + cl.z) * 60, cl.alt, cl.z);
  if (!q || q.z < 850 || q.z > 14000) return;
  const r = Math.min(cl.s * q.s, 300);
  if (r < 4) return;
  ctx.fillStyle = cl.dark ? 'rgba(84,92,120,0.78)' : 'rgba(255,255,255,0.8)';
  for (const [ox, oy, rr] of [[-0.55, 0.08, 0.55], [0, -0.12, 0.78], [0.55, 0.1, 0.58], [0.15, 0.22, 0.62]]) {
    ctx.beginPath();
    ctx.ellipse(q.x + ox * r, q.y + oy * r * 0.42, rr * r, rr * r * 0.4, 0, 0, 7);
    ctx.fill();
  }
}

function drawRing(ctx, cam, obj, active, time) {
  const q = cam.project(obj.x, obj.alt, obj.z);
  if (!q) return;
  const r = 118 * q.s;
  if (r < 3) return;
  const pulse = active ? 1 + Math.sin(time * 4) * 0.045 : 1;
  ctx.save();
  ctx.shadowColor = active ? '#ffd75e' : 'rgba(255,255,255,0.4)';
  ctx.shadowBlur = active ? 26 : 6;
  ctx.strokeStyle = active ? '#ffd75e' : 'rgba(235,242,248,0.55)';
  ctx.lineWidth = clamp(r * 0.09, 2, 15);
  ctx.beginPath(); ctx.arc(q.x, q.y, r * pulse, 0, 7); ctx.stroke();
  ctx.strokeStyle = active ? '#fff6d8' : 'rgba(235,242,248,0.3)';
  ctx.lineWidth = clamp(r * 0.03, 1, 5);
  ctx.beginPath(); ctx.arc(q.x, q.y, r * 0.86 * pulse, 0, 7); ctx.stroke();
  ctx.restore();
  // Guide posts down to the ground so altitude reads at a glance.
  const foot = cam.project(obj.x, 0, obj.z);
  if (foot && active) {
    ctx.strokeStyle = 'rgba(255,215,94,0.35)';
    ctx.setLineDash([6, 9]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(q.x, q.y + r); ctx.lineTo(foot.x, foot.y); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawBeacon(ctx, cam, obj, active, time) {
  const base = cam.project(obj.x, 0, obj.z);
  const top = cam.project(obj.x, 120, obj.z);
  if (!base || !top) return;
  const wdt = clamp(base.s * 13, 1.5, 22);
  ctx.fillStyle = '#e8e2d2';
  ctx.fillRect(top.x - wdt / 2, top.y, wdt, base.y - top.y);
  ctx.fillStyle = '#c94f3d';
  ctx.fillRect(top.x - wdt / 2, top.y + (base.y - top.y) * 0.32, wdt, (base.y - top.y) * 0.16);
  ctx.fillRect(top.x - wdt / 2, top.y + (base.y - top.y) * 0.66, wdt, (base.y - top.y) * 0.16);
  const lit = active ? Math.sin(time * 5) > -0.2 : false;
  ctx.save();
  ctx.shadowColor = '#7df0ff'; ctx.shadowBlur = lit ? 30 : 4;
  ctx.fillStyle = lit ? '#bffcff' : '#5d7d88';
  ctx.beginPath(); ctx.arc(top.x, top.y - wdt * 0.4, clamp(wdt * 0.55, 2, 13), 0, 7); ctx.fill();
  ctx.restore();
  if (active) {
    // Low-pass bubble on the ground.
    ctx.strokeStyle = 'rgba(125,240,255,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(base.x, base.y, 300 * base.s, 300 * base.s * 0.24, 0, 0, 7);
    ctx.stroke();
  }
}

function drawFlareTarget(ctx, cam, obj, time) {
  const q = cam.project(obj.x, 0, obj.z);
  if (!q) return;
  // The raft: a little orange hull with a mast light.
  const wdt = clamp(q.s * 60, 3, 90);
  ctx.fillStyle = '#e07840';
  ctx.beginPath();
  ctx.moveTo(q.x - wdt, q.y);
  ctx.lineTo(q.x + wdt, q.y);
  ctx.lineTo(q.x + wdt * 0.7, q.y + wdt * 0.22);
  ctx.lineTo(q.x - wdt * 0.7, q.y + wdt * 0.22);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,160,80,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(q.x, q.y, 210 * q.s * (1 + Math.sin(time * 3) * 0.05), 210 * q.s * 0.22, 0, 0, 7);
  ctx.stroke();
}

function drawPickup(ctx, cam, pk, time) {
  const bob = Math.sin(time * 2.4 + pk.x * 0.01) * 9;
  const q = cam.project(pk.x, pk.alt + bob, pk.z);
  if (!q) return;
  const r = clamp(q.s * 30, 3, 44);
  ctx.save();
  ctx.shadowBlur = 22;
  if (pk.type === 'cell') {
    ctx.shadowColor = '#ffe27a';
    ctx.fillStyle = '#ffd75e';
    ctx.beginPath(); ctx.arc(q.x, q.y, r * 0.62, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = Math.max(2, r * 0.14);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + time * 0.8;
      ctx.beginPath();
      ctx.moveTo(q.x + Math.cos(a) * r * 0.8, q.y + Math.sin(a) * r * 0.8);
      ctx.lineTo(q.x + Math.cos(a) * r * 1.15, q.y + Math.sin(a) * r * 1.15);
      ctx.stroke();
    }
    ctx.fillStyle = '#7a5410';
    ctx.font = `800 ${r * 0.85}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('F', q.x, q.y + 1);
  } else {
    ctx.shadowColor = '#8df0a8';
    ctx.fillStyle = '#2e9e5b';
    ctx.beginPath(); ctx.arc(q.x, q.y, r * 0.66, 0, 7); ctx.fill();
    ctx.fillStyle = '#eaffef';
    const t = r * 0.24;
    ctx.fillRect(q.x - t / 2, q.y - r * 0.42, t, r * 0.84);
    ctx.fillRect(q.x - r * 0.42, q.y - t / 2, r * 0.84, t);
  }
  ctx.restore();
}

function drawStorm(ctx, cam, s, time) {
  const q = cam.project(s.x, s.alt + 130, s.z);
  if (!q) return;
  const r = s.r * q.s;
  ctx.fillStyle = 'rgba(52,58,86,0.88)';
  for (const [ox, oy, rr] of [[-0.5, 0.05, 0.55], [0, -0.18, 0.75], [0.52, 0.08, 0.58], [0.1, 0.2, 0.66]]) {
    ctx.beginPath();
    ctx.ellipse(q.x + ox * r, q.y + oy * r * 0.4, rr * r, rr * r * 0.42, 0, 0, 7);
    ctx.fill();
  }
  // Rain sheet under the cell.
  const foot = cam.project(s.x, 0, s.z);
  if (foot) {
    ctx.strokeStyle = 'rgba(170,195,230,0.3)';
    ctx.lineWidth = 2;
    for (let i = -14; i <= 14; i++) {
      const x = q.x + i * r * 0.05 + Math.sin(time * 9 + i) * 3;
      ctx.beginPath();
      ctx.moveTo(x, q.y + r * 0.22);
      ctx.lineTo(x - r * 0.06, foot.y);
      ctx.stroke();
    }
  }
  if (Math.sin(time * 1.7 + s.x) > 0.93) {
    ctx.strokeStyle = '#fff7ae';
    ctx.lineWidth = 3;
    ctx.beginPath();
    let x = q.x, y = q.y + r * 0.15;
    ctx.moveTo(x, y);
    for (let i = 0; i < 5; i++) { x += (hash2(i, s.x | 0) - 0.5) * r * 0.2; y += r * 0.16; ctx.lineTo(x, y); }
    ctx.stroke();
  }
}

function drawDrone(ctx, cam, d, time) {
  if (d.xNow === undefined) return;
  const q = cam.project(d.xNow, d.altNow, d.zNow);
  if (!q || q.z > 6000) return;
  const r = clamp(q.s * 17, 2, 28);
  ctx.fillStyle = '#39424e';
  ctx.beginPath(); ctx.ellipse(q.x, q.y, r * 1.25, r * 0.42, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(220,230,240,0.65)';
  ctx.lineWidth = Math.max(1.5, r * 0.12);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(q.x + side * r * 1.45, q.y - r * 0.32, r * 0.62, r * 0.16, 0, 0, 7);
    ctx.stroke();
  }
  ctx.fillStyle = Math.sin(time * 6 + d.phase) > 0 ? '#ff5e4d' : '#7a2a22';
  ctx.beginPath(); ctx.arc(q.x, q.y + r * 0.3, Math.max(1.5, r * 0.2), 0, 7); ctx.fill();
}

// The Manta herself, seen from behind-above: swept solar wing, twin fins,
// ducted fan, glass canopy, gear and flaps that move when you move them.
export function drawAircraft(ctx, state, w, h, time) {
  const p = state.plane;
  if (state.camera === 'cockpit') return drawCockpitFrame(ctx, state, w, h);
  const cx = w / 2 + Math.sin(time * 31) * state.shake * 5;
  const cy = h * 0.60 + p.pitch * h * 0.10 + Math.sin(time * 27) * state.shake * 4;
  const S = Math.min(w, h) / 720;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(p.bank * 0.82);
  ctx.scale(S, S);
  // Shadow-side wing underside first, then the sunlit top.
  const wing = (fill, dy) => {
    ctx.beginPath();
    ctx.moveTo(0, -58 + dy);
    ctx.bezierCurveTo(-120, -66 + dy, -268, -18 + dy, -332, 52 + dy);
    ctx.bezierCurveTo(-240, 34 + dy, -120, 40 + dy, -34, 58 + dy);
    ctx.lineTo(34, 58 + dy);
    ctx.bezierCurveTo(120, 40 + dy, 240, 34 + dy, 332, 52 + dy);
    ctx.bezierCurveTo(268, -18 + dy, 120, -66 + dy, 0, -58 + dy);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  wing('#7d4a63', 13);
  const grad = ctx.createLinearGradient(-330, 0, 330, 0);
  grad.addColorStop(0, '#e8b4c8');
  grad.addColorStop(0.5, '#f7e3ec');
  grad.addColorStop(1, '#d98fb4');
  wing(grad, 0);
  // Solar cells across the wing.
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(70,90,160,0.5)';
  ctx.lineWidth = 2;
  for (let x = -300; x <= 300; x += 42) {
    ctx.beginPath(); ctx.moveTo(x, -80); ctx.lineTo(x * 1.06, 70); ctx.stroke();
  }
  for (let y = -44; y <= 44; y += 22) {
    ctx.beginPath(); ctx.moveTo(-340, y); ctx.lineTo(340, y); ctx.stroke();
  }
  ctx.fillStyle = 'rgba(90,120,200,0.20)';
  ctx.fillRect(-340, -80, 680, 150);
  ctx.restore();
  // Flaps: trailing-edge panels that droop on command.
  if (p.flaps) {
    ctx.fillStyle = '#b96f92';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(side * 70, 52);
      ctx.lineTo(side * 235, 40);
      ctx.lineTo(side * 235, 66);
      ctx.lineTo(side * 70, 80);
      ctx.closePath(); ctx.fill();
    }
  }
  // Fuselage pod and canopy.
  const body = ctx.createLinearGradient(0, -95, 0, 85);
  body.addColorStop(0, '#fdf4f8');
  body.addColorStop(1, '#d9a7bf');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.ellipse(0, -6, 44, 96, 0, 0, 7);
  ctx.fill();
  const glass = ctx.createLinearGradient(-30, -80, 30, -10);
  glass.addColorStop(0, '#bfe6f5');
  glass.addColorStop(0.55, '#3d7ea6');
  glass.addColorStop(1, '#1d4e6e');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(0, -98);
  ctx.bezierCurveTo(24, -82, 27, -44, 18, -16);
  ctx.bezierCurveTo(10, 2, -10, 2, -18, -16);
  ctx.bezierCurveTo(-27, -44, -24, -82, 0, -98);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath();
  ctx.ellipse(-9, -66, 6, 24, -0.22, 0, 7);
  ctx.fill();
  // Twin tail fins with the relay stripe.
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#c97ba1';
    ctx.beginPath();
    ctx.moveTo(side * 30, 58);
    ctx.lineTo(side * 74, 18);
    ctx.lineTo(side * 84, 66);
    ctx.lineTo(side * 40, 84);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd75e';
    ctx.fillRect(side * 52 - 4, 44, 8, 30);
  }
  // Ducted fan at the tail, spinning with throttle.
  ctx.fillStyle = '#4a3550';
  ctx.beginPath(); ctx.arc(0, 82, 27, 0, 7); ctx.fill();
  ctx.strokeStyle = '#e8c9d8';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(0, 82, 27, 0, 7); ctx.stroke();
  ctx.save();
  ctx.translate(0, 82);
  ctx.rotate(p.propPhase);
  ctx.fillStyle = 'rgba(240,230,238,0.85)';
  for (let i = 0; i < 5; i++) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.beginPath();
    ctx.ellipse(0, -14, 5.5, 14, 0.4, 0, 7);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#2e2138';
  ctx.beginPath(); ctx.arc(0, 82, 6, 0, 7); ctx.fill();
  // Nav lights and gear.
  ctx.fillStyle = '#ff5e4d';
  ctx.beginPath(); ctx.arc(-330, 50, 6, 0, 7); ctx.fill();
  ctx.fillStyle = '#4dff88';
  ctx.beginPath(); ctx.arc(330, 50, 6, 0, 7); ctx.fill();
  if (p.gear) {
    ctx.strokeStyle = '#3c3444';
    ctx.lineWidth = 7;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 58, 52); ctx.lineTo(side * 66, 96); ctx.stroke();
      ctx.fillStyle = '#221c2a';
      ctx.beginPath(); ctx.ellipse(side * 66, 104, 11, 15, 0, 0, 7); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(0, -66); ctx.lineTo(0, -34); ctx.stroke();
  }
  ctx.restore();
}

function drawCockpitFrame(ctx, state, w, h) {
  const p = state.plane;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(p.bank * 0.35);
  ctx.translate(-w / 2, -h / 2);
  // Nose and wing roots.
  ctx.fillStyle = '#e9c3d4';
  ctx.beginPath();
  ctx.moveTo(w * 0.36, h);
  ctx.quadraticCurveTo(w * 0.5, h * 0.66, w * 0.64, h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d98fb4';
  ctx.beginPath();
  ctx.moveTo(0, h); ctx.lineTo(w * 0.34, h * 0.86); ctx.lineTo(w * 0.4, h); ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, h); ctx.lineTo(w * 0.66, h * 0.86); ctx.lineTo(w * 0.6, h); ctx.closePath(); ctx.fill();
  // Canopy frame pillars.
  ctx.strokeStyle = '#3a2c40';
  ctx.lineWidth = Math.max(8, w * 0.012);
  ctx.beginPath();
  ctx.moveTo(w * 0.06, h); ctx.quadraticCurveTo(w * 0.16, h * 0.3, w * 0.34, -h * 0.04);
  ctx.moveTo(w * 0.94, h); ctx.quadraticCurveTo(w * 0.84, h * 0.3, w * 0.66, -h * 0.04);
  ctx.stroke();
  ctx.restore();
}

function drawShadow(ctx, state, cam) {
  const p = state.plane;
  if (p.alt > 700) return;
  const q = cam.project(p.x + 60, 0, p.z + 40);
  if (!q) return;
  const r = clamp(150 * q.s, 6, 220) * clamp(1 - p.alt / 900, 0.25, 1);
  ctx.fillStyle = 'rgba(30,40,30,0.30)';
  ctx.beginPath();
  ctx.ellipse(q.x, q.y, r, r * 0.26, -p.bank * 0.4, 0, 7);
  ctx.fill();
}

export function drawScene(ctx, w, h, state, time) {
  const mission = MISSIONS[state.missionIndex];
  const theme = THEMES[mission.theme];
  const p = state.plane;
  const cam = makeCamera(state, w, h);
  ctx.save();
  // Roll the whole world against the bank; HUD stays level.
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-p.bank * 0.55);
  ctx.translate(-w / 2, -h / 2);
  if (state.shake > 0.02) {
    ctx.translate((Math.random() - 0.5) * state.shake * 14, (Math.random() - 0.5) * state.shake * 11);
  }
  drawSky(ctx, w, h, state, theme);
  drawGround(ctx, state, cam);
  drawRunway(ctx, state, cam, time);
  // Far-to-near scenery and actors.
  const drawables = [];
  const add = (x, z, fn) => {
    const ahead = (x - cam.x) * cam.fx + (z - cam.z) * cam.fz;
    if (ahead > -300 && ahead < 13000) drawables.push({ ahead, fn });
  };
  for (const m of state.scenery.mesas) add(m.x, m.z, () => drawMesa(ctx, cam, m));
  for (const s of state.scenery.spires) add(s.x, s.z, () => drawSpire(ctx, cam, s));
  for (const hs of state.scenery.houses) add(hs.x, hs.z, () => drawHouse(ctx, cam, hs));
  for (const t of state.scenery.pines) add(t.x, t.z, () => drawPine(ctx, cam, t));
  for (const b of state.scenery.buoys) add(b.x, b.z, () => {
    const q = cam.project(b.x, 4, b.z);
    if (!q) return;
    ctx.fillStyle = '#e07840';
    ctx.beginPath(); ctx.arc(q.x, q.y, clamp(q.s * 7, 1, 8), 0, 7); ctx.fill();
  });
  const obj = currentObjective(state);
  mission.objectives.forEach((o, i) => {
    if (i < state.objectiveIndex) return;
    const active = i === state.objectiveIndex;
    if (o.type === 'ring') add(o.x, o.z, () => drawRing(ctx, cam, o, active, time));
    else if (o.type === 'beacon') add(o.x, o.z, () => drawBeacon(ctx, cam, o, active, time));
    else if (o.type === 'flare' && active) add(o.x, o.z, () => drawFlareTarget(ctx, cam, o, time));
  });
  for (const pk of state.pickups) if (!pk.taken) add(pk.x, pk.z, () => drawPickup(ctx, cam, pk, time));
  for (const s of state.storms) add(s.x, s.z, () => drawStorm(ctx, cam, s, time));
  for (const d of state.drones) if (d.xNow !== undefined) add(d.xNow, d.zNow, () => drawDrone(ctx, cam, d, time));
  for (const f of state.flaresInFlight) add(f.x, f.z, () => {
    const q = cam.project(f.x, f.alt, f.z);
    if (!q) return;
    ctx.save();
    ctx.shadowColor = '#ffcf6e'; ctx.shadowBlur = 24;
    ctx.fillStyle = '#ffe9a3';
    ctx.beginPath(); ctx.arc(q.x, q.y, clamp(q.s * 9, 2, 12), 0, 7); ctx.fill();
    ctx.restore();
  });
  drawables.sort((a, b) => b.ahead - a.ahead);
  for (const d of drawables) d.fn();
  // Clouds last among scenery, they live above it.
  const clouds = state.scenery.clouds
    .map((cl) => ({ cl, ahead: (cl.x - cam.x) * cam.fx + (cl.z - cam.z) * cam.fz }))
    .filter((c) => c.ahead > 200 && c.ahead < 15000)
    .sort((a, b) => b.ahead - a.ahead);
  for (const c of clouds) drawCloud(ctx, cam, c.cl, time);
  // Particles.
  for (const pt of state.particles) {
    const q = cam.project(pt.x, pt.alt, pt.z);
    if (!q) continue;
    ctx.globalAlpha = clamp(pt.life, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(q.x, q.y, clamp(pt.size * q.s * 2.2, 1, 9), 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawShadow(ctx, state, cam);
  // Objective guide arrow at screen edge is HUD work; a beacon of light
  // over the active objective helps from any heading.
  if (obj && state.mode === 'flying') {
    const q = cam.project(obj.x, Math.max(obj.alt, 60), obj.z);
    if (q) {
      const grad = ctx.createLinearGradient(q.x, q.y - h * 0.3, q.x, q.y);
      grad.addColorStop(0, 'rgba(255,215,94,0)');
      grad.addColorStop(1, 'rgba(255,215,94,0.4)');
      ctx.fillStyle = grad;
      const bw = clamp(q.s * 26, 3, 34);
      ctx.fillRect(q.x - bw / 2, q.y - h * 0.3, bw, h * 0.3);
    }
  }
  ctx.restore();
  // Haze at the horizon line for depth.
  const haze = ctx.createLinearGradient(0, h * 0.34, 0, h * 0.62);
  haze.addColorStop(0, 'rgba(255,255,255,0)');
  haze.addColorStop(0.55, theme.fog);
  haze.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, h * 0.34, w, h * 0.28);
  drawAircraft(ctx, state, w, h, time);
  // Vignette.
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.max(w, h) * 0.78);
  vg.addColorStop(0, 'rgba(10,14,30,0)');
  vg.addColorStop(1, 'rgba(10,14,30,0.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);
}

export { lerp };
