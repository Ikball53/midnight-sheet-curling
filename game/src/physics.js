// physics.js — the ice itself: sheet geometry, stone motion with curl,
// sweeping that melts the pebble, granite collisions and end scoring.
// Everything is in canvas pixels and seconds; the sheet runs left to right,
// hack on the left, house on the right, seen from above.

export const VIEW = { w: 1280, h: 720 };

export const SHEET = {
  left: 64,          // back of the hack end
  right: 1216,       // back line end of the ice
  top: 128,          // side boards
  bottom: 636,
  hackX: 168,        // where stones are delivered from
  centerY: 382,      // centre line of the sheet
  hogX: 742,         // hog line: a stone must cross it or hit a stone
  teeX: 1012,        // centre of the house (the tee)
  houseR: 152,       // outer ring (12-foot) radius
  stoneR: 17,
};

export const RINGS = [
  { r: 152, fill: '#1d5fa8', name: '12-foot' },
  { r: 104, fill: '#eef4fb', name: '8-foot' },
  { r: 58, fill: '#d84a35', name: '4-foot' },
  { r: 20, fill: '#f4f8fd', name: 'button' },
];

export const ICE = {
  friction: 54,        // px/s^2 of pebble drag on a fresh sheet
  sweptFriction: 31,   // drag while the brush is melting the pebble ahead
  curlAccel: 30,       // sideways pull of a full turn, grows as stone slows
  sweptCurl: 0.45,     // sweeping straightens the line to this fraction
  stopSpeed: 7,        // below this a stone is at rest
  restitution: 0.93,   // granite is lively: takeouts really travel
  boardBounce: 0.45,   // side boards are soft snow banks
};

let nextStoneId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextStoneId++,
    team,                       // 'ember' (you) or 'glacier' (the skip)
    x: x !== undefined ? x : SHEET.hackX,
    y: y !== undefined ? y : SHEET.centerY,
    vx: 0, vy: 0,
    spin: 0,                    // -1..1, sign picks the curl direction
    angle: Math.random() * Math.PI * 2,  // handle orientation while sliding
    moving: false,
    live: true,                 // false once removed from play
    crossedHog: false,
    touchedStone: false,
    resting: false,
  };
}

export function speedOf(stone) {
  return Math.hypot(stone.vx, stone.vy);
}

// One physics step for every live stone. `sweep` is null or
// { stoneId, strength } while a brush is working in front of that stone.
// Returns collision events [{ impact, x, y }] for sound and sparks.
export function stepStones(stones, dt, sweep) {
  const events = [];
  const sub = Math.max(1, Math.ceil(dt / (1 / 240)));
  const h = dt / sub;
  for (let s = 0; s < sub; s++) {
    for (const st of stones) {
      if (!st.live || !st.moving) continue;
      const speed = speedOf(st);
      if (speed <= ICE.stopSpeed) {
        st.vx = 0; st.vy = 0; st.moving = false; st.resting = true;
        continue;
      }
      const swept = sweep && sweep.stoneId === st.id;
      const drag = swept
        ? ICE.friction + (ICE.sweptFriction - ICE.friction) * sweep.strength
        : ICE.friction;
      // Curl: a turning stone grips the pebble and bends sideways, and the
      // bend sharpens late as the stone slows — the heart of the sport.
      const late = Math.min(1.25, Math.max(0.25, 1.15 - speed / 620));
      const curl = st.spin * ICE.curlAccel * late * (swept ? ICE.sweptCurl : 1);
      const ux = st.vx / speed;
      const uy = st.vy / speed;
      // Perpendicular to travel; positive spin (clockwise from above)
      // curls the stone to its right.
      st.vx += (-uy * curl - ux * drag) * h;
      st.vy += (ux * curl - uy * drag) * h;
      st.x += st.vx * h;
      st.y += st.vy * h;
      st.angle += st.spin * 1.9 * h * Math.min(1, speed / 300);
      if (st.x > SHEET.hogX) st.crossedHog = true;
      // Snow-bank boards top and bottom.
      if (st.y < SHEET.top + SHEET.stoneR) {
        st.y = SHEET.top + SHEET.stoneR;
        st.vy = Math.abs(st.vy) * ICE.boardBounce;
      }
      if (st.y > SHEET.bottom - SHEET.stoneR) {
        st.y = SHEET.bottom - SHEET.stoneR;
        st.vy = -Math.abs(st.vy) * ICE.boardBounce;
      }
    }
    // Granite collisions: equal masses, momentum along the line of centres,
    // a whisper of spin handed over so runbacks keep curling.
    for (let i = 0; i < stones.length; i++) {
      const a = stones[i];
      if (!a.live) continue;
      for (let j = i + 1; j < stones.length; j++) {
        const b = stones[j];
        if (!b.live) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minDist = SHEET.stoneR * 2;
        if (dist === 0 || dist >= minDist) continue;
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = (minDist - dist) / 2;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rel < 0) {
          const impulse = -(1 + ICE.restitution) * rel / 2;
          a.vx -= impulse * nx; a.vy -= impulse * ny;
          b.vx += impulse * nx; b.vy += impulse * ny;
          const spinShare = (a.spin + b.spin) / 2;
          a.spin = a.spin * 0.82 + spinShare * 0.18;
          b.spin = b.spin * 0.82 + spinShare * 0.18;
          a.moving = speedOf(a) > ICE.stopSpeed;
          b.moving = speedOf(b) > ICE.stopSpeed;
          a.resting = !a.moving;
          b.resting = !b.moving;
          a.touchedStone = true;
          b.touchedStone = true;
          events.push({ impact: Math.min(1, -rel / 380), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        }
      }
    }
  }
  return events;
}

// Stones that finish past the back line, or never crossed the hog line and
// touched nothing, leave play. Returns the removed stones.
export function sweepOutDeadStones(stones, thrown) {
  const removed = [];
  for (const st of stones) {
    if (!st.live || st.moving) continue;
    const pastBack = st.x - SHEET.stoneR > SHEET.right - 6;
    const hogFault = thrown && st.id === thrown.id && !st.crossedHog && !st.touchedStone;
    if (pastBack || hogFault) {
      st.live = false;
      st.hogFault = !!hogFault;
      removed.push(st);
    }
  }
  return removed;
}

export function anyMoving(stones) {
  return stones.some((st) => st.live && st.moving);
}

export function distToTee(stone) {
  return Math.hypot(stone.x - SHEET.teeX, stone.y - SHEET.centerY);
}

// End scoring: the team holding shot rock scores one for every stone of
// theirs closer to the tee than the other team's best, stones in the house
// only. Returns { team, points, counting: [stoneIds] } or a blank end.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter((st) => st.live && distToTee(st) <= SHEET.houseR + SHEET.stoneR * 0.4)
    .sort((a, b) => distToTee(a) - distToTee(b));
  if (!inHouse.length) return { team: null, points: 0, counting: [] };
  const holder = inHouse[0].team;
  const counting = [];
  for (const st of inHouse) {
    if (st.team !== holder) break;
    counting.push(st.id);
  }
  return { team: holder, points: counting.length, counting };
}

// Simulate a delivery without touching the real stones: used for the aim
// preview and by the AI skip to solve draw and takeout weights.
export function simulateShot(stones, angle, power, spin, swept) {
  const ghost = makeStone('ghost', SHEET.hackX, SHEET.centerY);
  ghost.vx = Math.cos(angle) * power;
  ghost.vy = Math.sin(angle) * power;
  ghost.spin = spin;
  ghost.moving = true;
  const copies = stones
    .filter((st) => st.live)
    .map((st) => ({ ...st, vx: 0, vy: 0, moving: false }));
  const field = [ghost, ...copies];
  const path = [{ x: ghost.x, y: ghost.y }];
  const sweep = swept ? { stoneId: ghost.id, strength: 0.85 } : null;
  let firstHit = null;
  for (let t = 0; t < 14 && anyMoving(field); t += 1 / 120) {
    const before = new Set(copies.filter((c) => c.touchedStone).map((c) => c.id));
    stepStones(field, 1 / 120, sweep);
    if (!firstHit) {
      const hit = copies.find((c) => c.touchedStone && !before.has(c.id));
      if (hit) firstHit = { id: hit.id, team: hit.team, x: hit.x, y: hit.y };
    }
    if (path.length < 240 && Math.hypot(ghost.x - path[path.length - 1].x, ghost.y - path[path.length - 1].y) > 14) {
      path.push({ x: ghost.x, y: ghost.y });
    }
  }
  path.push({ x: ghost.x, y: ghost.y });
  return { path, rest: { x: ghost.x, y: ghost.y }, field, firstHit };
}
