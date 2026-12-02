// shots.js — deterministic states for the screenshots. Each ?shot= value
// puts the race in a fixed, frozen pose so the shot is reproducible:
// no timers advance, no randomness, the same pixels every run.
import { TRACK_LENGTH, gridPose, pointAt } from './track.js';
import { showCountdown } from './hud.js';

export function shotName() {
  const q = new URLSearchParams(window.location.search).get('shot');
  return q === 'start' || q === 'play' || q === 'hairpin' || q === 'finish' ? q : null;
}

function placeOnTrack(car, s, lap, lat) {
  const p = pointAt(s);
  const ahead = pointAt(s + 30);
  car.x = p.x + p.nx * lat;
  car.z = p.z + p.nz * lat;
  car.angle = Math.atan2(ahead.z - p.z, ahead.x - p.x);
  car.speed = 0;
  car.lap = lap;
  car.lastS = s;
  car.progress = (lap - 1) * TRACK_LENGTH + s;
  car.checkpoints = [s > TRACK_LENGTH * 0.25, s > TRACK_LENGTH * 0.5, s > TRACK_LENGTH * 0.75];
  car.raceTime = 0;
  car.offTrack = false;
  car.finished = false;
}

function placeRival(r, s, lap, lat, dist) {
  const p = pointAt(s);
  const ahead = pointAt(s + 30);
  r.x = p.x + p.nx * lat;
  r.z = p.z + p.nz * lat;
  r.angle = Math.atan2(ahead.z - p.z, ahead.x - p.x);
  r.s = s;
  r.lat = lat;
  r.lap = lap;
  r.dist = dist;
  r.speed = 0;
  r.finished = false;
}

// Freeze the race in the named pose. Returns the phase the shot shows.
export function applyShot(state, els, name) {
  const { player, rivals } = state;
  state.frozen = true;
  state.snowTime = 4.2;
  if (name === 'start') {
    const pose = gridPose(0);
    player.x = pose.x; player.z = pose.z; player.angle = pose.angle;
    player.speed = 0; player.lap = 1; player.progress = 0;
    player.lastS = TRACK_LENGTH - 26; player.checkpoints = [false, false, false];
    player.raceTime = 0; player.finished = false;
    rivals.forEach((r, i) => {
      const rp = gridPose(i + 1);
      r.x = rp.x; r.z = rp.z; r.angle = rp.angle;
      r.s = TRACK_LENGTH - 26 - Math.floor((i + 1) / 2) * 110;
      r.dist = -(26 + Math.floor((i + 1) / 2) * 110);
      r.lap = 1; r.speed = 0; r.finished = false;
    });
    state.phase = 'countdown';
    showCountdown(els, '3', false);
    return 'countdown';
  }
  if (name === 'play') {
    // The western S-bend: the cover shot shows the circuit's shape, the
    // player car and the rivals inside it, with the big HUD on top.
    const s = TRACK_LENGTH * 0.78;
    placeOnTrack(player, s, 2, -18);
    player.speed = 350;
    player.raceTime = 19.5;
    placeRival(rivals[0], s + 120, 2, 24, player.progress + 120);
    placeRival(rivals[1], s - 90, 2, -28, player.progress - 90);
    placeRival(rivals[2], s - 260, 2, 14, player.progress - 260);
    state.phase = 'racing';
    return 'racing';
  }
  if (name === 'hairpin') {
    // North-east corner, the tightest turn on the circuit.
    const s = TRACK_LENGTH * 0.30;
    placeOnTrack(player, s, 2, 22);
    player.speed = 165;
    player.raceTime = 13.5;
    placeRival(rivals[0], s + 70, 2, -20, player.progress + 70);
    placeRival(rivals[1], s - 105, 2, 26, player.progress - 105);
    placeRival(rivals[2], s - 270, 2, -12, player.progress - 270);
    state.phase = 'racing';
    return 'racing';
  }
  // finish: the crossing moment itself — the car ON the checkered line,
  // rivals just behind, HUD reading LAP 3/3 and 1st/4. No panel: the win
  // panel would hide the very line the shot must show.
  const s = 0;
  placeOnTrack(player, s, 3, 0);
  player.progress = 3 * TRACK_LENGTH;
  player.speed = 300;
  player.raceTime = 31.4;
  player.bestLap = 10.2;
  player.lastLap = 10.6;
  player.finished = false;
  placeRival(rivals[0], TRACK_LENGTH - 150, 3, 20, player.progress - 150);
  placeRival(rivals[1], TRACK_LENGTH - 380, 3, -24, player.progress - 380);
  placeRival(rivals[2], TRACK_LENGTH - 450, 3, 10, player.progress - 450);
  state.phase = 'racing';
  return 'racing';
}
