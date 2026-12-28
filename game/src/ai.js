// ai.js — the Glacier skip: a house player who reads the house before every
// stone. She draws to the button, freezes to shot rock, guards a lead late
// in the end, and throws the takeout when you are counting. Every call is
// solved by simulating the delivery on the real physics, then adding the
// small human error that keeps her beatable.

import { SHEET, simulateShot, distToTee } from './physics.js';

export const AI_NAME = 'Sigrun, the Glacier skip';

// Solve angle/power/spin so the simulated stone finishes near (tx, ty).
// A few correction passes against simulateShot bend the line for curl.
function solveDraw(stones, tx, ty, spin, swept) {
  let angle = Math.atan2(ty - SHEET.centerY, tx - SHEET.hackX);
  let power = 330;
  for (let pass = 0; pass < 7; pass++) {
    const sim = simulateShot(stones, angle, power, spin, swept);
    const errX = tx - sim.rest.x;
    const errY = ty - sim.rest.y;
    if (Math.hypot(errX, errY) < 4) break;
    power += errX * 0.42;
    angle += errY / Math.max(300, tx - SHEET.hackX);
    power = Math.max(240, Math.min(560, power));
  }
  return { angle, power, spin };
}

// Solve a takeout: hit the target stone full enough to remove it and keep
// the shooter in or near the house (hit and roll, not hit and vanish).
function solveTakeout(stones, target, spin) {
  let angle = Math.atan2(target.y - SHEET.centerY, target.x - SHEET.hackX);
  let power = 455;
  for (let pass = 0; pass < 7; pass++) {
    const sim = simulateShot(stones, angle, power, spin, false);
    const hit = sim.firstHit;
    if (!hit || hit.id !== target.id) {
      // Steer the line toward the target's near edge and try again.
      angle += ((target.y - sim.rest.y) / 900) * 0.6;
      if (sim.rest.x < target.x - 60) power += 22;
      continue;
    }
    const after = sim.field.find((st) => st.id === target.id);
    const gone = !after.live || distToTee(after) > SHEET.houseR + 30 || after.x > SHEET.right - 40;
    if (gone) break;
    power += 26; // peel weight: more pace through the stone
    power = Math.min(600, power);
  }
  return { angle, power, spin };
}

function jitter(shot, skill) {
  // skill 1 = club champion; error shrinks as the match tightens.
  const wobble = 1.15 - skill;
  return {
    angle: shot.angle + (Math.random() * 2 - 1) * 0.0062 * wobble,
    power: shot.power + (Math.random() * 2 - 1) * 13 * wobble,
    spin: shot.spin,
  };
}

// Decide the Glacier call for this stone.
// ctx: { stones, stonesLeft, hammerTeam, scoreDiff, end, endsTotal }
export function chooseAiShot(ctx) {
  const live = ctx.stones.filter((st) => st.live);
  const inHouse = live
    .filter((st) => distToTee(st) <= SHEET.houseR + 8)
    .sort((a, b) => distToTee(a) - distToTee(b));
  const shotRock = inHouse[0] || null;
  const mine = inHouse.filter((st) => st.team === 'glacier');
  const theirs = inHouse.filter((st) => st.team === 'ember');
  const spin = Math.random() < 0.5 ? 0.72 : -0.72;
  const skill = 0.62 + Math.min(0.3, ctx.end * 0.07) + (ctx.stonesLeft <= 2 ? 0.08 : 0);
  const lastStone = ctx.stonesLeft === 1;

  // You are counting: take out shot rock, unless it is buried behind a
  // guard — then draw around and sit second shot.
  if (shotRock && shotRock.team === 'ember') {
    const guard = live.find((st) =>
      st.team === 'ember' && st.x < SHEET.teeX - SHEET.houseR - 10 &&
      Math.abs(st.y - shotRock.y) < 34 && st.x > SHEET.hogX);
    if (!guard || lastStone) {
      const shot = jitter(solveTakeout(ctx.stones, shotRock, spin), skill);
      return { ...shot, call: 'Takeout — peel the shot rock', sweepPlan: 0.25 };
    }
    const side = shotRock.y >= SHEET.centerY ? -1 : 1;
    const shot = jitter(
      solveDraw(ctx.stones, SHEET.teeX - 26, SHEET.centerY + side * 52, -side * 0.8, true), skill);
    return { ...shot, call: 'Draw around the guard', sweepPlan: 0.8 };
  }

  // She holds shot rock late: guard it and make you thread the needle.
  if (shotRock && shotRock.team === 'glacier' && ctx.stonesLeft <= 3 && theirs.length === 0) {
    const gx = SHEET.teeX - SHEET.houseR - 96 - Math.random() * 40;
    const gy = shotRock.y + (Math.random() * 2 - 1) * 12;
    const shot = jitter(solveDraw(ctx.stones, gx, gy, spin * 0.6, false), skill);
    return { ...shot, call: 'Guard the shot rock', sweepPlan: 0.35 };
  }

  // Empty house or her stone is second: draw to the button, favouring the
  // side away from your best stone so the freeze is awkward for you.
  const away = theirs.length && theirs[0].y >= SHEET.centerY ? -1 : 1;
  const tx = SHEET.teeX + (Math.random() * 2 - 1) * 16;
  const ty = SHEET.centerY + away * (mine.length ? 30 : 8) + (Math.random() * 2 - 1) * 12;
  const shot = jitter(solveDraw(ctx.stones, tx, ty, spin, true), skill);
  return {
    ...shot,
    call: mine.length ? 'Draw for a second counter' : 'Draw to the button',
    sweepPlan: 0.85,
  };
}

// A short line of skip talk for the banner, in the spirit of the rink.
export function skipTalk(call) {
  const lines = {
    'Takeout — peel the shot rock': 'Sigrun calls the peel. Hard!',
    'Draw around the guard': 'Sigrun bends it around your guard…',
    'Guard the shot rock': 'Sigrun lays a guard over her counter.',
    'Draw for a second counter': 'Sigrun draws for two.',
    'Draw to the button': 'Sigrun slides one to the button.',
  };
  return lines[call] || 'Sigrun delivers.';
}
