// main.js — Snowline ISO GP bootstrap: game loop, isometric rendering,
// race phases (title, 3-2-1-GO countdown, racing, finish) and the
// deterministic screenshot poses.
import { ROAD_HALF, TRACK, TRACK_LENGTH, TREES, isoOffset, nearestOnTrack, pointAt } from './track.js';
import { MAX_SPEED, createPlayerCar, drawCar, toScreen, updatePlayer } from './car.js';
import { createRivals, playerPosition, updateRivals } from './rivals.js';
import { drawMinimap, formatTime, hideCountdown, showCountdown, showFinish, updateHud } from './hud.js';
import { createInput } from './input.js';
import { applyShot, shotName } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const ZOOM = 1.2;

const els = {
  lap: document.getElementById('hud-lap'),
  speed: document.getElementById('hud-speed'),
  time: document.getElementById('hud-time'),
  pos: document.getElementById('hud-pos'),
  warn: document.getElementById('hud-warn'),
  minimap: document.getElementById('minimap'),
  countdown: document.getElementById('countdown'),
  titleScreen: document.getElementById('screen-title'),
  finishScreen: document.getElementById('screen-finish'),
  finishHead: document.getElementById('finish-head'),
  finishPos: document.getElementById('finish-pos'),
  finishDetail: document.getElementById('finish-detail'),
  btnStart: document.getElementById('btn-start'),
  btnNext: document.getElementById('btn-next'),
  btnLeft: document.getElementById('btn-left'),
  btnRight: document.getElementById('btn-right'),
  btnUp: document.getElementById('btn-up'),
  btnDown: document.getElementById('btn-down')
};

const state = {
  phase: 'title',
  player: createPlayerCar(),
  rivals: createRivals(),
  time: 0,
  snowTime: 0,
  frozen: false,
  cam: { x: 0, z: 0 },
  countdownT: 0,
  countdownStep: -1
};

const input = createInput(els, startRace, nextRace);

function startRace() {
  state.player = createPlayerCar();
  state.rivals = createRivals();
  state.phase = 'countdown';
  state.countdownT = 0;
  state.countdownStep = -1;
  els.titleScreen.classList.add('hidden');
  els.finishScreen.classList.add('hidden');
}

function nextRace() {
  startRace();
}

// Deterministic hash for snowflakes: same flakes every run, no Math.random.
function hash01(i) {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function screenOf(x, z) {
  return toScreen(ctx, x, z, state.cam, ZOOM);
}

function drawTrack() {
  const { pts } = TRACK;
  // Snow field.
  ctx.fillStyle = '#d9e4ee';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Ribbon: left edge forward, right edge back.
  const ribbon = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len, nz = dx / len;
    ribbon.push([a[0] + nx * ROAD_HALF, a[1] + nz * ROAD_HALF]);
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len, nz = dx / len;
    ribbon.push([a[0] - nx * ROAD_HALF, a[1] - nz * ROAD_HALF]);
  }
  ctx.beginPath();
  ribbon.forEach((p, i) => {
    const s = screenOf(p[0], p[1]);
    if (i === 0) ctx.moveTo(s[0] + 5, s[1] + 7); else ctx.lineTo(s[0] + 5, s[1] + 7);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(40, 60, 80, 0.18)';
  ctx.fill();
  ctx.beginPath();
  ribbon.forEach((p, i) => {
    const s = screenOf(p[0], p[1]);
    if (i === 0) ctx.moveTo(s[0], s[1]); else ctx.lineTo(s[0], s[1]);
  });
  ctx.closePath();
  ctx.fillStyle = '#f7fafc';
  ctx.fill();
  ctx.strokeStyle = '#a9bfce';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Tyre tracks: two faint dark lines where wheels run.
  for (const off of [-20, 20]) {
    ctx.beginPath();
    for (let i = 0; i <= pts.length; i++) {
      const a = pts[i % pts.length];
      const b = pts[(i + 1) % pts.length];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const len = Math.hypot(dx, dz) || 1;
      const s = screenOf(a[0] + (-dz / len) * off, a[1] + (dx / len) * off);
      if (i === 0) ctx.moveTo(s[0], s[1]); else ctx.lineTo(s[0], s[1]);
    }
    ctx.strokeStyle = 'rgba(120, 140, 160, 0.35)';
    ctx.lineWidth = 5;
    ctx.stroke();
  }
  // Centre dashes.
  ctx.beginPath();
  for (let i = 0; i <= pts.length; i++) {
    const s = screenOf(pts[i % pts.length][0], pts[i % pts.length][1]);
    if (i === 0) ctx.moveTo(s[0], s[1]); else ctx.lineTo(s[0], s[1]);
  }
  ctx.setLineDash([14, 22]);
  ctx.strokeStyle = 'rgba(90, 120, 145, 0.5)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);
  drawStartLine();
}

function drawStartLine() {
  // Checkered band across the road at s = 0, two rows deep. No text is
  // ever placed over it: the title lives in the DOM bar, the countdown
  // sits high in the frame, the finish panel is opaque.
  const p0 = pointAt(0);
  const cols = 8, rows = 3;
  const cellW = (ROAD_HALF * 2) / cols;
  const cellS = 14;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const s0 = r * cellS;
      const s1 = (r + 1) * cellS;
      const l0 = -ROAD_HALF + c * cellW;
      const l1 = -ROAD_HALF + (c + 1) * cellW;
      const corner = (s, l) => {
        const p = pointAt(s);
        return screenOf(p.x + p.nx * l, p.z + p.nz * l);
      };
      const a = corner(s0, l0), b = corner(s0, l1);
      const d = corner(s1, l1), e = corner(s1, l0);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.lineTo(d[0], d[1]);
      ctx.lineTo(e[0], e[1]);
      ctx.closePath();
      ctx.fillStyle = (r + c) % 2 === 0 ? '#14181d' : '#ffffff';
      ctx.fill();
    }
  }
}

function drawTree(t) {
  const [sx, sy] = screenOf(t.x, t.z);
  const h = (t.big ? 92 : 64) * ZOOM;
  const w = (t.big ? 44 : 32) * ZOOM;
  // Cast shadow on the snow so the tree reads as a tall object, not a
  // flat icon painted on the ground.
  ctx.beginPath();
  ctx.ellipse(sx + 8 * ZOOM, sy + 3 * ZOOM, w * 0.85, w * 0.3, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40, 60, 80, 0.28)';
  ctx.fill();
  ctx.fillStyle = '#5a4632';
  ctx.fillRect(sx - 2 * ZOOM, sy - 4 * ZOOM, 4 * ZOOM, 8 * ZOOM);
  const tier = (y, hh, ww, color) => {
    ctx.beginPath();
    ctx.moveTo(sx, y - hh);
    ctx.lineTo(sx - ww, y);
    ctx.lineTo(sx + ww, y);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  };
  tier(sy - 4 * ZOOM, h * 0.45, w * 0.55, '#2c5a3c');
  tier(sy - h * 0.32, h * 0.42, w * 0.8, '#356b47');
  tier(sy - h * 0.62, h * 0.38, w, '#3f7d54');
  // Snow caps on the tiers.
  ctx.beginPath();
  ctx.moveTo(sx, sy - h * 0.62 - h * 0.38);
  ctx.lineTo(sx - w * 0.28, sy - h * 0.62 - h * 0.2);
  ctx.lineTo(sx + w * 0.28, sy - h * 0.62 - h * 0.2);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

function drawSkids() {
  for (const s of state.player.skids) {
    const [sx, sy] = screenOf(s.x, s.z);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.atan2((Math.sin(s.a) + Math.cos(s.a)) * 0.5, (Math.cos(s.a) - Math.sin(s.a)) * 0.8660254));
    ctx.fillStyle = 'rgba(40, 55, 70, ' + (0.35 * s.life).toFixed(2) + ')';
    ctx.fillRect(-14 * ZOOM, -3 * ZOOM, 28 * ZOOM, 3 * ZOOM);
    ctx.fillRect(-14 * ZOOM, 3 * ZOOM, 28 * ZOOM, 3 * ZOOM);
    ctx.restore();
  }
}

function drawSnow() {
  const t = state.frozen ? state.snowTime : state.time;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  for (let i = 0; i < 90; i++) {
    const fx = hash01(i) * canvas.width;
    const fall = (hash01(i + 500) * 26 + t * (14 + hash01(i + 900) * 22)) % (canvas.height + 20);
    const drift = Math.sin(t * 0.7 + i) * 12;
    const x = (fx + drift + canvas.width) % canvas.width;
    const y = fall - 10;
    const r = 1 + hash01(i + 300) * 2.2;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSpeedLines() {
  const v = Math.abs(state.player.speed);
  if (v < 300) return;
  const a = Math.min(1, (v - 300) / 130) * 0.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, ' + a.toFixed(2) + ')';
  ctx.lineWidth = 2;
  const cx = canvas.width / 2, cy = canvas.height / 2;
  for (let i = 0; i < 10; i++) {
    const ang = hash01(i + 77) * Math.PI * 2;
    const r0 = 260 + hash01(i + 55) * 120;
    const r1 = r0 + 40 + hash01(i + 21) * 60;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    ctx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    ctx.stroke();
  }
}

function drawSpray() {
  if (!state.player.spray) return;
  const t = state.frozen ? state.snowTime : state.time;
  for (let i = 0; i < 14; i++) {
    const ph = hash01(i + 11) * Math.PI * 2 + t * 6;
    const r = 18 + hash01(i + 31) * 26;
    const [sx, sy] = screenOf(
      state.player.x - Math.cos(state.player.angle) * 26 + Math.cos(ph) * r * 0.4,
      state.player.z - Math.sin(state.player.angle) * 26 + Math.sin(ph) * r * 0.4
    );
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.arc(sx, sy - 6 * ZOOM, 2 + hash01(i + 61) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function render() {
  drawTrack();
  drawSkids();
  // Trees and cars together, sorted by depth so nearer ones overlap.
  const items = [];
  for (const t of TREES) items.push({ kind: 'tree', key: t.x + t.z, t });
  items.push({ kind: 'car', key: state.player.x + state.player.z, who: 'player' });
  state.rivals.forEach((r, i) => items.push({ kind: 'car', key: r.x + r.z, who: 'rival', i }));
  items.sort((a, b) => a.key - b.key);
  for (const it of items) {
    if (it.kind === 'tree') drawTree(it.t);
    else if (it.who === 'player') {
      drawCar(ctx, state.cam, ZOOM, state.player.x, state.player.z, state.player.angle, '#c22f24', '#7e1d16');
    } else {
      const r = state.rivals[it.i];
      drawCar(ctx, state.cam, ZOOM, r.x, r.z, r.angle, r.color, r.dark);
    }
  }
  drawSpray();
  drawSnow();
  drawSpeedLines();
}

function update(dt) {
  if (state.phase === 'countdown') {
    state.countdownT += dt;
    const step = Math.floor(state.countdownT / 0.8);
    if (step !== state.countdownStep && step < 4) {
      state.countdownStep = step;
      if (step < 3) showCountdown(els, String(3 - step), false);
      else {
        showCountdown(els, 'GO!', true);
        state.phase = 'racing';
        setTimeout(() => hideCountdown(els), 500);
      }
    }
  }
  if (state.phase === 'racing') {
    updatePlayer(state.player, input, dt);
    updateRivals(state.rivals, state.player, dt, state.time);
    const pos = playerPosition(state.player, state.rivals);
    updateHud(els, state.player, pos);
    drawMinimap(els.minimap, state.player, state.rivals);
    if (state.player.finished) {
      state.phase = 'finished';
      showFinish(els, pos, state.player);
    }
  }
  // Camera chases the player car.
  const k = Math.min(1, dt * 4);
  state.cam.x += (state.player.x - state.cam.x) * k;
  state.cam.z += (state.player.z - state.cam.z) * k;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen) {
    state.time += dt;
    update(dt);
  }
  render();
  requestAnimationFrame(frame);
}

// Boot: title screen over the grid; a ?shot= pose freezes a screenshot.
const shot = shotName();
if (shot) {
  applyShot(state, els, shot);
  state.cam.x = state.player.x;
  state.cam.z = state.player.z;
  els.titleScreen.classList.add('hidden');
  updateHud(els, state.player, playerPosition(state.player, state.rivals));
  drawMinimap(els.minimap, state.player, state.rivals);
} else {
  state.cam.x = state.player.x;
  state.cam.z = state.player.z;
  updateHud(els, state.player, 4);
  drawMinimap(els.minimap, state.player, state.rivals);
}
requestAnimationFrame(frame);
