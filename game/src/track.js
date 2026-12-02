// track.js — the Snowline circuit: a closed loop sampled from control
// points, plus the isometric projection the whole game draws through.
// World units are metres-ish; the loop is about 3.4 km of road.
export const ROAD_HALF = 58;
export const ISO_COS = 0.8660254;
export const ISO_SIN = 0.5;

// Control points of the loop (x, z). Start/finish sits on the long
// southern straight; the north-east corner is the tight hairpin.
const CONTROL = [
  [0, 0],
  [480, -30],
  [880, 70],
  [1040, 320],
  [940, 620],
  [600, 760],
  [260, 700],
  [60, 470],
  [150, 240],
  [-130, 110]
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t +
    (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
    (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
  const z = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t +
    (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
    (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
  return [x, z];
}

function buildSamples() {
  const pts = [];
  const n = CONTROL.length;
  const per = 28;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let k = 0; k < per; k++) {
      pts.push(catmullRom(p0, p1, p2, p3, k / per));
    }
  }
  // Cumulative length and per-sample tangent.
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i % pts.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[pts.length];
  return { pts, cum, total };
}

export const TRACK = buildSamples();
export const TRACK_LENGTH = TRACK.total;

// Isometric projection of a world point, relative to a camera world point.
// Returns screen-space offsets (before zoom and screen centring).
export function isoOffset(x, z, camX, camZ) {
  const dx = (x - camX) - (z - camZ);
  const dy = (x - camX) + (z - camZ);
  return [dx * ISO_COS, dy * ISO_SIN];
}

// Centreline point + tangent + normal at distance s along the loop.
export function pointAt(s) {
  const total = TRACK.total;
  let d = ((s % total) + total) % total;
  const { pts, cum } = TRACK;
  let i = 0;
  while (i < pts.length - 1 && cum[i + 1] < d) i++;
  const segLen = cum[i + 1] - cum[i] || 1;
  const t = (d - cum[i]) / segLen;
  const a = pts[i];
  const b = pts[(i + 1) % pts.length];
  const x = a[0] + (b[0] - a[0]) * t;
  const z = a[1] + (b[1] - a[1]) * t;
  const tx = (b[0] - a[0]) / segLen;
  const tz = (b[1] - a[1]) / segLen;
  return { x, z, tx, tz, nx: -tz, nz: tx };
}

// Nearest point on the centreline to a world position. Returns the distance
// along the loop, the absolute gap, and the signed lateral offset
// (positive = left of the direction of travel).
export function nearestOnTrack(x, z) {
  const { pts, cum } = TRACK;
  let best = 0;
  let bestD2 = Infinity;
  for (let i = 0; i < pts.length; i++) {
    const dx = x - pts[i][0];
    const dz = z - pts[i][1];
    const d2 = dx * dx + dz * dz;
    if (d2 < bestD2) { bestD2 = d2; best = i; }
  }
  const a = pts[best];
  const b = pts[(best + 1) % pts.length];
  const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const tx = (b[0] - a[0]) / segLen;
  const tz = (b[1] - a[1]) / segLen;
  const lateral = (x - a[0]) * -tz + (z - a[1]) * tx;
  return { s: cum[best], dist: Math.sqrt(bestD2), lateral, index: best };
}

// Quarter markers: a lap only counts after the car passes all three.
export const CHECKPOINTS = [
  TRACK.total * 0.25,
  TRACK.total * 0.5,
  TRACK.total * 0.75
];

// Starting-grid pose for a slot (0 = pole): two rows of two, just behind
// the line, facing down the straight. Rows sit a full car length apart so
// the grid never overlaps. Returns { x, z, angle }.
export function gridPose(slot) {
  const row = Math.floor(slot / 2);
  const col = slot % 2;
  const p = pointAt(TRACK.total - 26 - row * 110);
  const lat = col === 0 ? -30 : 30;
  return {
    x: p.x + p.nx * lat,
    z: p.z + p.nz * lat,
    angle: Math.atan2(p.tz, p.tx)
  };
}

// Pine trees placed deterministically off the road: fixed distances along
// the loop, alternating sides, always clear of the ribbon. The loop
// doubles back on itself in places, so a tree clear of one stretch can
// sit on another — each spot is checked against the whole loop, tried
// on the other side, and dropped if it still crowds the road.
export function treePositions() {
  const trees = [];
  const spots = [120, 300, 470, 640, 820, 990, 1170, 1340, 1520, 1690,
    1860, 2030, 2200, 2370, 2540, 2710, 2880, 3050, 3220, 3390];
  const clear = (x, z) => nearestOnTrack(x, z).dist >= ROAD_HALF + 30;
  for (let i = 0; i < spots.length; i++) {
    const p = pointAt(spots[i] % TRACK.total);
    const side = i % 2 === 0 ? 1 : -1;
    const off = ROAD_HALF + 55 + (i % 3) * 38;
    let x = p.x + p.nx * side * off;
    let z = p.z + p.nz * side * off;
    if (!clear(x, z)) { x = p.x - p.nx * side * off; z = p.z - p.nz * side * off; }
    if (!clear(x, z)) continue;
    trees.push({ x, z, big: i % 4 === 0 });
  }
  // A small copse inside the infield, kept only where it clears the road.
  for (const c of [[480, 380, true], [560, 330, false], [420, 440, false]]) {
    if (clear(c[0], c[1])) trees.push({ x: c[0], z: c[1], big: c[2] });
  }
  return trees;
}
export const TREES = treePositions();
