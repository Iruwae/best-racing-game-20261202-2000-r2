// rivals.js — three AI cars that follow the centreline with their own
// pace and a gentle rubber band, so the field stays close all race.
import { TRACK_LENGTH, gridPose, pointAt } from './track.js';

export const RIVAL_COLORS = [
  { body: '#2f6fb2', dark: '#1d4a7a', name: 'Blue' },
  { body: '#3d9e57', dark: '#276b3a', name: 'Green' },
  { body: '#e0a52e', dark: '#a87a1c', name: 'Amber' }
];

export function createRivals() {
  return RIVAL_COLORS.map((c, i) => {
    const pose = gridPose(i + 1);
    return {
      color: c.body, dark: c.dark, name: c.name,
      s: TRACK_LENGTH - 26 - Math.floor((i + 1) / 2) * 110,
      lat: ((i + 1) % 2 === 0 ? -30 : 30),
      latTarget: ((i + 1) % 2 === 0 ? -30 : 30),
      baseSpeed: 355 + i * 14,
      speed: 0,
      x: pose.x, z: pose.z, angle: pose.angle,
      lap: 1, dist: -(26 + Math.floor((i + 1) / 2) * 110), finished: false,
      wobble: i * 2.1
    };
  });
}

// Each rival chases a moving point on the centreline. The rubber band
// keeps it within a few seconds of the player either way.
export function updateRivals(rivals, player, dt, time) {
  for (const r of rivals) {
    if (r.finished) continue;
    const gap = player.progress - r.dist;
    let target = r.baseSpeed;
    if (gap > 260) target *= 1.07;
    if (gap < -260) target *= 0.93;
    r.speed += (target - r.speed) * Math.min(1, dt * 0.8);
    r.s += r.speed * dt;
    r.dist += r.speed * dt;
    if (r.s >= TRACK_LENGTH) {
      r.s -= TRACK_LENGTH;
      r.lap++;
      if (r.lap > 3) { r.finished = true; r.lap = 3; }
    }
    // Slow lateral drift so rivals change lines through the corners.
    r.wobble += dt * 0.35;
    r.latTarget = 26 * Math.sin(r.wobble);
    r.lat += (r.latTarget - r.lat) * Math.min(1, dt * 0.5);
    const p = pointAt(r.s);
    const ahead = pointAt(r.s + 30);
    r.x = p.x + p.nx * r.lat;
    r.z = p.z + p.nz * r.lat;
    r.angle = Math.atan2(ahead.z - p.z, ahead.x - p.x);
  }
}

// Rank 1..4 from total progress. Returns the player's place.
export function playerPosition(player, rivals) {
  let place = 1;
  for (const r of rivals) {
    if (r.dist > player.progress) place++;
  }
  return place;
}
