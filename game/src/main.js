// main.js — Midnight Sheet match flow: four ends on a frozen aurora lake,
// you (Ember) against Sigrun the Glacier skip. Aim with the mouse, set the
// turn with A/D, hold and release to deliver, then sweep your stone home.
// Hammer passes to the team that did not score; a blank end keeps it.

import { SHEET, makeStone, stepStones, sweepOutDeadStones, anyMoving, scoreEnd, simulateShot, speedOf, distToTee } from './physics.js';
import { chooseAiShot, skipTalk } from './ai.js';
import { drawGame } from './render.js';
import { ensureAudio, toggleMute, isMuted, soundThrow, soundClack, soundSweep, soundHog, soundScore, soundWin, soundLose, setSlideLevel } from './audio.js';

const canvas = document.getElementById('rink');
const ctx = canvas.getContext('2d');

const ENDS_TOTAL = 4;
const STONES_PER_END = 6;
const POWER_MIN = 210;   // a soft guard that just crosses the hog line
const POWER_MAX = 560;   // full peel weight, through the house and out

const state = {
  stones: [],                 // stones in play on the sheet
  delivery: null,             // stone sitting in the hack, about to be thrown
  thrown: null,               // stone currently sliding (for hog-line rule)
  end: 1,
  endsTotal: ENDS_TOTAL,
  stonesPerEnd: STONES_PER_END,
  hammer: 'glacier',          // Sigrun throws last in the first end
  score: { ember: 0, glacier: 0 },
  endScores: [],
  stonesLeft: { ember: STONES_PER_END, glacier: STONES_PER_END },
  turn: 'ember',
  phase: 'aim',               // aim | charge | slide | aiWait | card | shot
  aim: { angle: 0, power01: 0.27, spin: 0.66, chargeDir: 1 },
  aimPath: null,
  brush: { visible: false, x: 0, y: 0, trail: [] },
  particles: [],
  banner: '',
  bannerUntil: 0,
  hint: '',
  counting: [],
  shotRockId: null,
  overlay: null,
  muted: false,
  sweepStrength: 0,
  aiSweepPlan: 0,
  mouse: { x: 900, y: SHEET.centerY, down: false },
  keys: {},
  aiTimer: 0,
  cardAction: null,
};

function other(team) {
  return team === 'ember' ? 'glacier' : 'ember';
}

function banner(text, seconds) {
  state.banner = text;
  state.bannerUntil = performance.now() / 1000 + (seconds || 2.6);
}

function refreshCounting() {
  const result = scoreEnd(state.stones);
  state.counting = result.counting;
  state.shotRockId = result.counting.length ? result.counting[0] : null;
  return result;
}

function startMatch() {
  state.score = { ember: 0, glacier: 0 };
  state.endScores = [];
  state.end = 1;
  state.hammer = 'glacier';
  startEnd();
  banner('End 1 — Sigrun has the hammer. You throw first.', 3.4);
}

function startEnd() {
  state.stones = [];
  state.thrown = null;
  state.counting = [];
  state.shotRockId = null;
  state.overlay = null;
  state.brush.trail = [];
  state.brush.visible = false;
  state.stonesLeft = { ember: STONES_PER_END, glacier: STONES_PER_END };
  state.turn = other(state.hammer); // non-hammer team leads off
  beginTurn();
}

function beginTurn() {
  state.delivery = makeStone(state.turn);
  state.aim.power01 = 0.27; // draw weight, so the preview rests in the house
  state.aim.chargeDir = 1;
  if (state.turn === 'ember') {
    state.phase = 'aim';
    state.hint = 'Mouse aims · A/D sets the turn · hold mouse or SPACE for weight, release to deliver';
    updateAimPreview();
  } else {
    state.phase = 'aiWait';
    state.aiTimer = 1.15;
    state.aimPath = null;
    state.hint = 'Sigrun is reading the house…';
  }
}

function updateAimPreview() {
  if (state.phase !== 'aim' && state.phase !== 'charge') return;
  const power = POWER_MIN + state.aim.power01 * (POWER_MAX - POWER_MIN);
  const sim = simulateShot(state.stones, state.aim.angle, power, state.aim.spin, false);
  state.aimPath = sim.path;
}

function deliver(angle, power, spin, sweepPlan) {
  const stone = state.delivery;
  stone.vx = Math.cos(angle) * power;
  stone.vy = Math.sin(angle) * power;
  stone.spin = spin;
  stone.moving = true;
  stone.resting = false;
  state.stones.push(stone);
  state.thrown = stone;
  state.delivery = null;
  state.stonesLeft[stone.team] -= 1;
  state.phase = 'slide';
  state.aimPath = null;
  state.sweepStrength = 0;
  state.aiSweepPlan = sweepPlan || 0;
  state.brush.trail = [];
  state.hint = stone.team === 'ember'
    ? 'SWEEP! Hold mouse or SPACE to polish the ice ahead of your stone'
    : 'Sigrun sweeps her own line…';
  soundThrow();
}

function playerDeliver() {
  const power = POWER_MIN + state.aim.power01 * (POWER_MAX - POWER_MIN);
  deliver(state.aim.angle, power, state.aim.spin, 0);
}

function aiDeliver() {
  const shot = chooseAiShot({
    stones: state.stones,
    stonesLeft: state.stonesLeft.glacier,
    hammerTeam: state.hammer,
    scoreDiff: state.score.glacier - state.score.ember,
    end: state.end,
    endsTotal: state.endsTotal,
  });
  banner(skipTalk(shot.call), 2.4);
  deliver(shot.angle, shot.power, shot.spin, shot.sweepPlan);
}

function finishStone() {
  const thrown = state.thrown;
  const removed = sweepOutDeadStones(state.stones, thrown);
  for (const st of removed) {
    if (st.hogFault) {
      banner(st.team === 'ember'
        ? 'Hog-line fault — your stone never crossed. It is pulled.'
        : 'Hog-line fault — Sigrun\'s stone is pulled.', 3);
      soundHog(false);
    } else if (st.id === (thrown && thrown.id)) {
      banner('Through the house and out the back.', 2.2);
    }
  }
  if (thrown && thrown.live && thrown.crossedHog && !removed.length) soundHog(true);
  state.thrown = null;
  state.brush.visible = false;
  refreshCounting();

  const endDone = state.stonesLeft.ember === 0 && state.stonesLeft.glacier === 0;
  if (endDone) {
    finishEnd();
    return;
  }
  state.turn = other(state.turn);
  beginTurn();
}

function finishEnd() {
  const result = refreshCounting();
  state.endScores.push({ team: result.team, points: result.points });
  if (result.team) {
    state.score[result.team] += result.points;
    state.hammer = other(result.team); // scoring team gives up the hammer
    soundScore(result.points, result.team === 'ember');
  }
  const matchDone = state.end >= state.endsTotal && state.score.ember !== state.score.glacier;
  state.phase = 'card';
  state.hint = '';
  if (matchDone) {
    const won = state.score.ember > state.score.glacier;
    if (won) soundWin(); else soundLose();
    state.overlay = {
      title: won ? 'EMBER TAKES THE MATCH' : 'GLACIER TAKES THE MATCH',
      lines: [
        `Final score — Ember ${state.score.ember} · Glacier ${state.score.glacier}`,
        won
          ? 'The lanterns are lit for you on the midnight sheet.'
          : 'Sigrun keeps the lake tonight. The ice remembers.',
        `Ends: ${state.endScores.map((e) => (e.team ? `${e.team === 'ember' ? 'E' : 'G'}${e.points}` : 'blank')).join('  ')}`,
      ],
      action: 'Click or press ENTER for a new match',
    };
    state.cardAction = startMatch;
  } else {
    const tied = state.end >= state.endsTotal;
    state.overlay = {
      title: result.team
        ? `${result.team === 'ember' ? 'EMBER' : 'GLACIER'} SCORES ${result.points}`
        : 'BLANK END',
      lines: [
        `After end ${state.end} — Ember ${state.score.ember} · Glacier ${state.score.glacier}`,
        result.team
          ? `Hammer passes to ${state.hammer === 'ember' ? 'you' : 'Sigrun'} for the next end.`
          : 'No counters. The hammer stays where it is.',
        tied ? 'Level scores — an extra end decides the match.' : '',
      ].filter(Boolean),
      action: 'Click or press ENTER for the next end',
    };
    state.cardAction = () => {
      state.end += 1;
      if (state.end > state.endsTotal) state.endsTotal = state.end;
      startEnd();
      banner(`End ${state.end} — ${state.hammer === 'ember' ? 'you have' : 'Sigrun has'} the hammer.`, 3);
    };
  }
}

// --- Input ---------------------------------------------------------------

function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (canvas.width / rect.width),
    y: (evt.clientY - rect.top) * (canvas.height / rect.height),
  };
}

canvas.addEventListener('mousemove', (evt) => {
  const p = canvasPos(evt);
  state.mouse.x = p.x;
  state.mouse.y = p.y;
  if (state.phase === 'aim' || state.phase === 'charge') {
    const raw = Math.atan2(p.y - SHEET.centerY, Math.max(120, p.x - SHEET.hackX));
    state.aim.angle = Math.max(-0.30, Math.min(0.30, raw));
    updateAimPreview();
  }
});

canvas.addEventListener('mousedown', (evt) => {
  ensureAudio();
  state.mouse.down = true;
  if (state.phase === 'card') {
    const act = state.cardAction;
    state.cardAction = null;
    if (act) act();
    return;
  }
  if (state.phase === 'aim' && state.turn === 'ember') {
    state.phase = 'charge';
    state.aim.power01 = 0.06;
    state.aim.chargeDir = 1;
  }
});

window.addEventListener('mouseup', () => {
  const wasDown = state.mouse.down;
  state.mouse.down = false;
  if (wasDown && state.phase === 'charge') playerDeliver();
});

window.addEventListener('keydown', (evt) => {
  ensureAudio();
  const key = evt.key.toLowerCase();
  state.keys[key] = true;
  if (key === 'm') state.muted = toggleMute();
  if (state.phase === 'card' && (key === 'enter' || key === ' ')) {
    const act = state.cardAction;
    state.cardAction = null;
    if (act) act();
    return;
  }
  if (state.phase === 'aim' || state.phase === 'charge') {
    if (key === 'a' || key === 'arrowleft') state.aim.spin = Math.max(-1, state.aim.spin - 0.33);
    if (key === 'd' || key === 'arrowright') state.aim.spin = Math.min(1, state.aim.spin + 0.33);
    if (key === 'arrowup') state.aim.angle -= 0.004;
    if (key === 'arrowdown') state.aim.angle += 0.004;
    if (key === ' ' && state.phase === 'aim' && state.turn === 'ember' && !evt.repeat) {
      state.phase = 'charge';
      state.aim.power01 = 0.06;
      state.aim.chargeDir = 1;
    }
    updateAimPreview();
  }
  if (key === ' ') evt.preventDefault();
});

window.addEventListener('keyup', (evt) => {
  const key = evt.key.toLowerCase();
  state.keys[key] = false;
  if (key === ' ' && state.phase === 'charge') playerDeliver();
});

// --- Simulation tick -----------------------------------------------------

let sweepSoundAt = 0;

function tick(dt, now) {
  if (state.banner && now > state.bannerUntil) state.banner = '';

  if (state.phase === 'charge') {
    state.aim.power01 += state.aim.chargeDir * dt / 1.55;
    if (state.aim.power01 >= 1) { state.aim.power01 = 1; state.aim.chargeDir = -1; }
    if (state.aim.power01 <= 0.02) { state.aim.power01 = 0.02; state.aim.chargeDir = 1; }
    updateAimPreview();
  }

  if (state.phase === 'aiWait') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) aiDeliver();
  }

  if (state.phase === 'slide') {
    const thrown = state.thrown;
    // Sweeping: you brush your own stone; Sigrun brushes hers by plan.
    let sweeping = false;
    if (thrown && thrown.moving) {
      if (thrown.team === 'ember') {
        sweeping = state.mouse.down || state.keys[' '] || state.keys['s'];
      } else {
        sweeping = state.aiSweepPlan > 0.3 && speedOf(thrown) > 120;
      }
    }
    state.sweepStrength += ((sweeping ? 1 : 0) - state.sweepStrength) * Math.min(1, dt * 7);
    const sweep = thrown && state.sweepStrength > 0.08
      ? { stoneId: thrown.id, strength: state.sweepStrength }
      : null;

    const events = stepStones(state.stones, dt, sweep);
    for (const ev of events) {
      soundClack(ev.impact);
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = 26 + Math.random() * 70 * ev.impact;
        state.particles.push({
          x: ev.x, y: ev.y,
          vx: Math.cos(a) * v, vy: Math.sin(a) * v - 18,
          r: 1.2 + Math.random() * 2.2, life: 0.9,
        });
      }
    }

    if (thrown) {
      const sp = speedOf(thrown);
      setSlideLevel(anyMoving(state.stones) ? Math.max(sp, 60) : 0);
      if (sweep && sp > 40) {
        // Brush rides just ahead of the stone, leaving its frost trail.
        const ux = thrown.vx / Math.max(1, sp);
        const uy = thrown.vy / Math.max(1, sp);
        state.brush.visible = true;
        state.brush.x = thrown.x + ux * 34;
        state.brush.y = thrown.y + uy * 34;
        const trail = state.brush.trail;
        const last = trail[trail.length - 1];
        if (!last || Math.hypot(state.brush.x - last.x, state.brush.y - last.y) > 9) {
          trail.push({ x: state.brush.x, y: state.brush.y });
          if (trail.length > 90) trail.shift();
        }
        if (now - sweepSoundAt > 0.24) {
          sweepSoundAt = now;
          soundSweep(state.sweepStrength);
        }
      } else {
        state.brush.visible = false;
      }
    }

    if (!anyMoving(state.stones)) {
      setSlideLevel(0);
      finishStone();
    }
  }

  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 130 * dt;
    p.life -= dt * 1.6;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
}

// --- Staged scenes for screenshots (?shot=1..4) --------------------------
// Real renders of this same code, arranged at telling moments of a match:
// every scene shows the sheet from above, the house, stones of both teams,
// a brush trail, and end + hammer + score on the scoreboard.

function placeStone(team, x, y, spin) {
  const st = makeStone(team, x, y);
  st.spin = spin || 0.6;
  st.angle = Math.random() * Math.PI * 2;
  st.resting = true;
  st.crossedHog = x > SHEET.hogX;
  state.stones.push(st);
  return st;
}

function trailCurve(x1, y1, x2, y2, bend) {
  const pts = [];
  for (let i = 0; i <= 34; i++) {
    const k = i / 34;
    pts.push({
      x: x1 + (x2 - x1) * k,
      y: y1 + (y2 - y1) * k + Math.sin(k * Math.PI) * bend,
    });
  }
  return pts;
}

function stageShot(n) {
  state.phase = 'shot';
  state.delivery = null;
  if (n === 1) {
    // Cover: your stone sliding home under the brush, house already busy.
    state.end = 3; state.hammer = 'ember';
    state.score = { ember: 2, glacier: 3 };
    state.endScores = [{ team: 'ember', points: 2 }, { team: 'glacier', points: 3 }];
    state.stonesLeft = { ember: 2, glacier: 2 };
    placeStone('glacier', SHEET.teeX + 44, SHEET.centerY - 58);
    placeStone('ember', SHEET.teeX - 30, SHEET.centerY + 34);
    placeStone('glacier', SHEET.teeX - 118, SHEET.centerY + 86);
    placeStone('ember', SHEET.teeX - 196, SHEET.centerY - 44); // guard
    const sliding = placeStone('ember', 688, SHEET.centerY + 66);
    sliding.moving = true; sliding.resting = false;
    sliding.vx = 210; sliding.vy = -26;
    state.brush.visible = true;
    state.brush.x = sliding.x + 36; state.brush.y = sliding.y - 6;
    state.brush.trail = trailCurve(430, SHEET.centerY + 118, state.brush.x, state.brush.y, -34);
    state.banner = 'Sweep! Polish the line and hold the curl';
    state.hint = 'End 3 · your draw is sliding for shot rock';
  } else if (n === 2) {
    // Aiming: the dotted curl line bends around a guard toward the button.
    state.end = 2; state.hammer = 'glacier';
    state.score = { ember: 2, glacier: 0 };
    state.endScores = [{ team: 'ember', points: 2 }];
    state.stonesLeft = { ember: 3, glacier: 3 };
    placeStone('glacier', SHEET.teeX + 18, SHEET.centerY - 20);
    placeStone('ember', SHEET.teeX - 74, SHEET.centerY + 66);
    placeStone('glacier', SHEET.teeX - 210, SHEET.centerY + 8); // centre guard
    placeStone('ember', SHEET.teeX + 96, SHEET.centerY + 74);
    state.delivery = makeStone('ember');
    state.phase = 'aim';
    state.turn = 'ember';
    state.aim.angle = -0.12;
    state.aim.power01 = 0.32;
    state.aim.spin = 0.9;
    state.brush.trail = trailCurve(560, SHEET.centerY - 96, 806, SHEET.centerY - 30, 26);
    state.banner = 'Draw around the guard — mind the curl';
    state.hint = 'Mouse aims · A/D sets the turn · hold for weight, release to deliver';
    updateAimPreview();
  } else if (n === 3) {
    // Takeout: granite meets granite in the house, shot rock on the move.
    state.end = 4; state.hammer = 'glacier';
    state.score = { ember: 5, glacier: 5 };
    state.endScores = [{ team: 'ember', points: 2 }, { team: 'glacier', points: 5 }, { team: 'ember', points: 3 }];
    state.stonesLeft = { ember: 1, glacier: 1 };
    const target = placeStone('glacier', SHEET.teeX + 66, SHEET.centerY - 34);
    target.moving = true; target.vx = 190; target.vy = -60;
    const shooter = placeStone('ember', SHEET.teeX + 24, SHEET.centerY - 14);
    shooter.moving = true; shooter.vx = 96; shooter.vy = 44;
    placeStone('ember', SHEET.teeX - 58, SHEET.centerY + 72);
    placeStone('glacier', SHEET.teeX - 132, SHEET.centerY - 88);
    placeStone('glacier', SHEET.teeX - 238, SHEET.centerY + 30);
    state.brush.visible = true;
    state.brush.x = shooter.x - 52; state.brush.y = shooter.y + 26;
    state.brush.trail = trailCurve(612, SHEET.centerY + 44, state.brush.x, state.brush.y, -22);
    for (let i = 0; i < 26; i++) {
      state.particles.push({
        x: SHEET.teeX + 44 + (Math.random() - 0.5) * 46,
        y: SHEET.centerY - 24 + (Math.random() - 0.5) * 40,
        vx: 0, vy: 0, r: 1.4 + Math.random() * 2.4, life: 0.55 + Math.random() * 0.45,
      });
    }
    state.banner = 'Takeout! Shot rock is on the move';
    state.hint = 'Final end · level scores · Sigrun holds the hammer';
  } else {
    // Match point settled: counting stones ringed, result card over the sheet.
    state.end = 4; state.hammer = 'glacier';
    state.score = { ember: 7, glacier: 5 };
    state.endScores = [{ team: 'ember', points: 2 }, { team: 'glacier', points: 3 }, { team: 'ember', points: 3 }, { team: 'ember', points: 2 }];
    state.stonesLeft = { ember: 0, glacier: 0 };
    placeStone('ember', SHEET.teeX + 10, SHEET.centerY - 14);
    placeStone('ember', SHEET.teeX - 46, SHEET.centerY + 40);
    placeStone('glacier', SHEET.teeX + 82, SHEET.centerY + 52);
    placeStone('glacier', SHEET.teeX - 104, SHEET.centerY - 66);
    placeStone('ember', SHEET.teeX - 206, SHEET.centerY - 18);
    state.brush.trail = trailCurve(590, SHEET.centerY + 96, 946, SHEET.centerY + 30, -30);
    state.overlay = {
      title: 'EMBER TAKES THE MATCH',
      lines: [
        'Final score — Ember 7 · Glacier 5',
        'Two counters in the last end, hammer beaten.',
        'Ends: E2  G3  E3  E2',
      ],
      action: 'Click or press ENTER for a new match',
    };
    state.banner = '';
    state.hint = 'Counting stones are ringed in gold';
  }
  refreshCounting();
  state.bannerUntil = Infinity;
}

// --- Boot and frame loop ---------------------------------------------------

function fitCanvas() {
  const scale = Math.min(window.innerWidth / canvas.width, window.innerHeight / canvas.height);
  canvas.style.width = `${Math.floor(canvas.width * scale)}px`;
  canvas.style.height = `${Math.floor(canvas.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) {
  stageShot(Math.max(1, Math.min(4, parseInt(shotParam, 10) || 1)));
} else {
  startMatch();
}

let last = performance.now();
function frame(nowMs) {
  const now = nowMs / 1000;
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - last) / 1000));
  last = nowMs;
  if (state.phase !== 'shot') tick(dt, now);
  const renderState = {
    ...state,
    stones: state.delivery ? [...state.stones, state.delivery] : state.stones,
    muted: isMuted(),
  };
  drawGame(ctx, renderState, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Exposed for play-testing in the console; harmless in the shipped game.
window.__midnightSheet = { state, startMatch, distToTee };
