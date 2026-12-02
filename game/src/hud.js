// hud.js — the DOM readouts (lap, speed, time, position) and the minimap:
// the whole track outline with the player and rival dots on it.
import { TRACK } from './track.js';

export function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}

const PLACE_WORDS = ['1st', '2nd', '3rd', '4th'];

export function updateHud(els, player, pos) {
  els.lap.textContent = Math.min(3, player.lap) + '/3';
  els.speed.textContent = String(Math.max(0, Math.round(Math.abs(player.speed) * 0.55)));
  els.time.textContent = formatTime(player.raceTime);
  els.pos.textContent = PLACE_WORDS[pos - 1] + '/4';
  els.warn.classList.toggle('hidden', !player.offTrack);
}

export function drawMinimap(canvas, player, rivals) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#dfe9f2';
  ctx.fillRect(0, 0, W, H);
  const { pts } = TRACK;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of pts) {
    if (p[0] < minX) minX = p[0];
    if (p[0] > maxX) maxX = p[0];
    if (p[1] < minZ) minZ = p[1];
    if (p[1] > maxZ) maxZ = p[1];
  }
  const sx = (W - 16) / (maxX - minX);
  const sz = (H - 16) / (maxZ - minZ);
  const k = Math.min(sx, sz);
  const ox = (W - (maxX - minX) * k) / 2 - minX * k;
  const oz = (H - (maxZ - minZ) * k) / 2 - minZ * k;
  const px = x => x * k + ox;
  const pz = z => z * k + oz;
  ctx.beginPath();
  ctx.moveTo(px(pts[0][0]), pz(pts[0][1]));
  for (let i = 1; i < pts.length; i++) ctx.lineTo(px(pts[i][0]), pz(pts[i][1]));
  ctx.closePath();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.strokeStyle = '#7e97a8';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const dot = (x, z, color, r) => {
    ctx.beginPath();
    ctx.arc(px(x), pz(z), r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = '#16222e';
    ctx.lineWidth = 1;
    ctx.stroke();
  };
  for (const r of rivals) dot(r.x, r.z, r.color, 4);
  dot(player.x, player.z, '#c22f24', 5);
}

export function showCountdown(els, text, go) {
  els.countdown.textContent = text;
  els.countdown.classList.remove('hidden');
  els.countdown.classList.toggle('go', !!go);
  els.countdown.classList.remove('pop');
  void els.countdown.offsetWidth;
  els.countdown.classList.add('pop');
}

export function hideCountdown(els) {
  els.countdown.classList.add('hidden');
}

// Fill the finish panel: place word, total time, best lap.
export function showFinish(els, pos, player) {
  els.finishHead.textContent = pos === 1 ? 'YOU WIN!' : 'FINISH!';
  els.finishPos.textContent = PLACE_WORDS[pos - 1] + ' of 4';
  const best = player.bestLap === null ? '—' : formatTime(player.bestLap);
  els.finishDetail.textContent = 'Total time ' + formatTime(player.finishTime || player.raceTime) +
    '  ·  Best lap ' + best;
  els.finishScreen.classList.remove('hidden');
}
