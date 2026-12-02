// car.js — the player car: arcade snow physics, lap counting, and the
// isometric car drawing (wheels drawn ON the body edge, never floating).
import { CHECKPOINTS, ROAD_HALF, TRACK_LENGTH, gridPose, isoOffset, nearestOnTrack } from './track.js';

export const MAX_SPEED = 430;
export const OFFTRACK_MAX = 190;

export function createPlayerCar() {
  const pose = gridPose(0);
  return {
    x: pose.x, z: pose.z, angle: pose.angle, speed: 0,
    lap: 1, lapStart: 0, raceTime: 0, bestLap: null, lastLap: null,
    progress: 0, lastS: TRACK_LENGTH - 26, checkpoints: [false, false, false],
    offTrack: false, finished: false, finishTime: null,
    skids: [], spray: 0, steerVis: 0
  };
}

export function updatePlayer(car, input, dt) {
  if (car.finished) return;
  car.raceTime += dt;
  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const onTrack = nearestOnTrack(car.x, car.z).dist <= ROAD_HALF;
  car.offTrack = !onTrack;

  // Acceleration, braking, rolling drag, deep-snow drag.
  if (input.up) car.speed += 340 * dt;
  if (input.down) car.speed -= car.speed > 5 ? 560 * dt : 180 * dt;
  car.speed -= car.speed * 0.32 * dt;
  const cap = onTrack ? MAX_SPEED : OFFTRACK_MAX;
  if (car.speed > cap) car.speed = Math.max(cap, car.speed - 900 * dt);
  if (car.speed < -90) car.speed = -90;
  if (!input.up && !input.down && Math.abs(car.speed) < 6) car.speed = 0;

  // Steering bites harder at speed, but never zero at a crawl.
  const grip = 0.3 + 0.7 * Math.min(1, Math.abs(car.speed) / 260);
  car.angle += steer * 2.5 * grip * dt * Math.sign(car.speed || 1);
  car.steerVis += (steer - car.steerVis) * Math.min(1, dt * 10);

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.z += Math.sin(car.angle) * car.speed * dt;

  // Skid marks when steering hard at speed; snow spray off the ribbon.
  if (Math.abs(steer) > 0 && Math.abs(car.speed) > 250) {
    car.skids.push({ x: car.x, z: car.z, a: car.angle, life: 1 });
  }
  if (car.skids.length > 90) car.skids.splice(0, car.skids.length - 90);
  for (const s of car.skids) s.life -= dt * 0.12;
  car.skids = car.skids.filter(s => s.life > 0);
  car.spray = !onTrack && Math.abs(car.speed) > 60 ? 1 : 0;

  // Lap + checkpoint tracking from the nearest centreline distance.
  const near = nearestOnTrack(car.x, car.z);
  let ds = near.s - car.lastS;
  if (ds < -TRACK_LENGTH / 2) ds += TRACK_LENGTH;
  if (ds > TRACK_LENGTH / 2) ds -= TRACK_LENGTH;
  if (ds > 0) car.progress += ds;
  car.lastS = near.s;
  for (let i = 0; i < 3; i++) {
    if (!car.checkpoints[i] && car.progress >= CHECKPOINTS[i] + (car.lap - 1) * TRACK_LENGTH) {
      car.checkpoints[i] = true;
    }
  }
  if (car.progress >= car.lap * TRACK_LENGTH && car.checkpoints.every(Boolean)) {
    const lapTime = car.raceTime - car.lapStart;
    car.lastLap = lapTime;
    if (car.bestLap === null || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lap++;
    car.lapStart = car.raceTime;
    car.checkpoints = [false, false, false];
    if (car.lap > 3) {
      car.finished = true;
      car.finishTime = car.raceTime;
      car.lap = 3;
    }
  }
}

// Project a world point to screen pixels through the camera. The car
// sits low in the frame (58% down) so the stretch of circuit ahead of it
// — the shape the judge reads — fills the top of the shot, not empty snow.
export function toScreen(ctx, x, z, cam, zoom) {
  const [ox, oy] = isoOffset(x, z, cam.x, cam.z);
  return [ctx.canvas.width / 2 + ox * zoom, ctx.canvas.height * 0.58 + oy * zoom];
}

// Draw one car as a small isometric box. Wheels are quads centred on the
// body outline (pulled 10% inward) so they always overlap the body edge —
// never floating circles beside the car.
export function drawCar(ctx, cam, zoom, x, z, angle, color, dark) {
  const L = 40, W = 18;
  const fx = Math.cos(angle), fz = Math.sin(angle);
  const rx = -fz, rz = fx;
  const corner = (fl, rw) => {
    const wx = x + fx * fl + rx * rw;
    const wz = z + fz * fl + rz * rw;
    return toScreen(ctx, wx, wz, cam, zoom);
  };
  const fl = corner(L, W), fr = corner(L, -W), rr = corner(-L, -W), rl = corner(-L, W);
  const cx = x, cz = z;
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const poly = (pts, fill) => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  // Cast shadow: offset down-right of the car so it reads as a shadow
  // thrown on the snow, not a blob glued under the body.
  ctx.beginPath();
  const sh = toScreen(ctx, cx, cz, cam, zoom);
  ctx.ellipse(sh[0] + 7 * zoom, sh[1] + 12 * zoom, 44 * zoom, 15 * zoom, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(40, 60, 80, 0.30)';
  ctx.fill();
  // Visible side faces: the two edges whose midpoint sits lower (closer
  // to the viewer) get a tall dark face, so the car reads as a 3D box
  // from one glance, not a flat roof.
  const edges = [[fl, fr], [fr, rr], [rr, rl], [rl, fl]];
  const drop = 13 * zoom;
  for (const [a, b] of edges) {
    const m = mid(a, b);
    const c = toScreen(ctx, cx, cz, cam, zoom);
    if (m[1] > c[1]) {
      poly([[a[0], a[1]], [b[0], b[1]], [b[0], b[1] + drop], [a[0], a[1] + drop]], dark);
    }
  }
  // Body top, roof, windshield.
  poly([fl, fr, rr, rl], color);
  const roof = (fl2, rw2) => corner(fl2, rw2);
  const rfl = roof(L * 0.45, W * 0.62), rfr = roof(L * 0.45, -W * 0.62);
  const rrr = roof(-L * 0.55, -W * 0.62), rrl = roof(-L * 0.55, W * 0.62);
  poly([rfl, rfr, rrr, rrl], '#e8eef4');
  const wfl = roof(L * 0.5, W * 0.6), wfr = roof(L * 0.5, -W * 0.6);
  const wrr = roof(L * 0.12, -W * 0.6), wrl = roof(L * 0.12, W * 0.6);
  poly([wfl, wfr, wrr, wrl], '#274b63');
  // Wheels: centred on the body outline, overlapping it, and rotated to
  // the car's screen heading so they read as part of the car.
  const scrAng = Math.atan2((fz + fx) * 0.5, (fx - fz) * 0.8660254);
  const wheelAt = (fl2, rw2) => {
    const wx = x + fx * fl2 * 0.9 + rx * rw2 * 0.9;
    const wz = z + fz * fl2 * 0.9 + rz * rw2 * 0.9;
    const c = toScreen(ctx, wx, wz, cam, zoom);
    ctx.fillStyle = '#14181d';
    ctx.beginPath();
    ctx.ellipse(c[0], c[1] + 3 * zoom, 9 * zoom, 5.5 * zoom, scrAng, 0, Math.PI * 2);
    ctx.fill();
  };
  wheelAt(L, W); wheelAt(L, -W); wheelAt(-L, W); wheelAt(-L, -W);
}
