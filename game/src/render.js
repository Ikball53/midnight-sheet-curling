// render.js — painting the Midnight Sheet: a frozen mountain lake under the
// aurora, lanterns along the boards, pebbled ice, the house rings, granite
// stones with ember and glacier handles, the brush and its frost trail, and
// a compact scoreboard that always shows end, hammer and score.

import { VIEW, SHEET, RINGS } from './physics.js';

export const TEAM = {
  ember: { name: 'EMBER', handle: '#ff7a2f', deep: '#c24e12', glow: 'rgba(255,122,47,0.55)' },
  glacier: { name: 'GLACIER', handle: '#35c4e8', deep: '#14789c', glow: 'rgba(53,196,232,0.55)' },
};

let backdrop = null;

// Small deterministic random so the pebble pattern is the same every load.
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pine(ctx, x, y, h, tone) {
  ctx.fillStyle = tone;
  const w = h * 0.42;
  for (let tier = 0; tier < 3; tier++) {
    const ty = y - h * (0.32 + tier * 0.26);
    const tw = w * (1 - tier * 0.26);
    ctx.beginPath();
    ctx.moveTo(x - tw / 2, ty);
    ctx.lineTo(x + tw / 2, ty);
    ctx.lineTo(x, ty - h * 0.42);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(x - 2, y - h * 0.14, 4, h * 0.14);
}

function lantern(ctx, x, y, t, phase) {
  const flicker = 0.82 + 0.18 * Math.sin(t * 7 + phase) * Math.sin(t * 3.1 + phase * 2);
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 46);
  glow.addColorStop(0, `rgba(255,196,110,${0.5 * flicker})`);
  glow.addColorStop(1, 'rgba(255,196,110,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2a1c10';
  ctx.fillRect(x - 1.5, y, 3, 26);
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath(); ctx.arc(x, y - 4, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#51371c';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x - 7, y - 12, 14, 17);
}

function paintBackdrop() {
  const c = document.createElement('canvas');
  c.width = VIEW.w; c.height = VIEW.h;
  const ctx = c.getContext('2d');
  const rnd = seeded(20261228);

  // Night sky and the lake shore.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  sky.addColorStop(0, '#071228');
  sky.addColorStop(0.45, '#0a1c3a');
  sky.addColorStop(1, '#0d2748');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Stars.
  for (let i = 0; i < 260; i++) {
    const x = rnd() * VIEW.w;
    const y = rnd() * 150;
    ctx.fillStyle = `rgba(230,242,255,${0.25 + rnd() * 0.7})`;
    ctx.fillRect(x, y, rnd() < 0.12 ? 2 : 1.2, 1.2);
  }
  // Moon.
  const moon = ctx.createRadialGradient(1152, 52, 6, 1152, 52, 70);
  moon.addColorStop(0, 'rgba(240,248,255,0.95)');
  moon.addColorStop(0.25, 'rgba(200,224,255,0.35)');
  moon.addColorStop(1, 'rgba(200,224,255,0)');
  ctx.fillStyle = moon;
  ctx.beginPath(); ctx.arc(1152, 52, 70, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#eef5ff';
  ctx.beginPath(); ctx.arc(1152, 52, 17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(170,195,230,0.5)';
  ctx.beginPath(); ctx.arc(1146, 47, 4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1159, 58, 3, 0, Math.PI * 2); ctx.fill();

  // Aurora ribbons over the far shore.
  for (let band = 0; band < 3; band++) {
    const baseY = 26 + band * 26;
    const grad = ctx.createLinearGradient(0, baseY - 30, 0, baseY + 90);
    const hue = ['rgba(64,255,190,', 'rgba(80,200,255,', 'rgba(170,120,255,'][band];
    grad.addColorStop(0, hue + '0)');
    grad.addColorStop(0.45, hue + (0.42 - band * 0.09) + ')');
    grad.addColorStop(1, hue + '0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-40, baseY + 46);
    for (let x = -40; x <= VIEW.w + 40; x += 40) {
      ctx.lineTo(x, baseY + Math.sin(x / 210 + band * 1.7) * 26 + Math.sin(x / 67 + band) * 7);
    }
    for (let x = VIEW.w + 40; x >= -40; x -= 40) {
      ctx.lineTo(x, baseY + 92 + Math.sin(x / 190 + band * 1.7) * 30);
    }
    ctx.closePath();
    ctx.fill();
  }

  // Mountain silhouettes and pine shore.
  ctx.fillStyle = '#0b1e3d';
  ctx.beginPath();
  ctx.moveTo(0, 132);
  const peaks = [[0, 132], [150, 74], [300, 118], [470, 62], [640, 112], [820, 70], [990, 116], [1130, 78], [1280, 124], [1280, 150], [0, 150]];
  for (const [x, y] of peaks) ctx.lineTo(x, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(235,245,255,0.75)';
  for (const [x, y] of [[150, 74], [470, 62], [820, 70], [1130, 78]]) {
    ctx.beginPath();
    ctx.moveTo(x - 17, y + 15); ctx.lineTo(x, y); ctx.lineTo(x + 17, y + 15);
    ctx.lineTo(x + 6, y + 10); ctx.lineTo(x, y + 16); ctx.lineTo(x - 7, y + 10);
    ctx.closePath(); ctx.fill();
  }
  for (let x = 6; x < VIEW.w; x += 26 + rnd() * 22) {
    pine(ctx, x, 138 + rnd() * 8, 34 + rnd() * 30, '#081831');
  }
  for (let x = 10; x < VIEW.w; x += 34 + rnd() * 30) {
    pine(ctx, x, VIEW.h - 6, 40 + rnd() * 36, '#07142c');
  }

  // The sheet: lake ice with a swept, pebbled playing lane.
  const ice = ctx.createLinearGradient(0, SHEET.top, 0, SHEET.bottom);
  ice.addColorStop(0, '#b9d9ef');
  ice.addColorStop(0.5, '#d7ecfa');
  ice.addColorStop(1, '#a9cfe9');
  ctx.fillStyle = ice;
  roundRect(ctx, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 26);
  ctx.fill();
  ctx.save();
  roundRect(ctx, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 26);
  ctx.clip();
  // Aurora light reflected in the ice.
  for (let band = 0; band < 3; band++) {
    ctx.fillStyle = ['rgba(64,255,190,0.07)', 'rgba(80,200,255,0.08)', 'rgba(170,120,255,0.05)'][band];
    ctx.beginPath();
    ctx.ellipse(420 + band * 260, 250 + band * 110, 430, 66, -0.24, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pebble: thousands of frozen droplets that make the stone curl.
  for (let i = 0; i < 5200; i++) {
    const x = SHEET.left + rnd() * (SHEET.right - SHEET.left);
    const y = SHEET.top + rnd() * (SHEET.bottom - SHEET.top);
    ctx.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(120,170,215,0.28)';
    ctx.beginPath(); ctx.arc(x, y, 0.9 + rnd() * 1.1, 0, Math.PI * 2); ctx.fill();
  }
  // Hairline cracks in the lake ice, away from the lane.
  ctx.strokeStyle = 'rgba(240,250,255,0.5)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 9; i++) {
    let x = SHEET.left + rnd() * 420;
    let y = SHEET.top + 20 + rnd() * 90;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += 24 + rnd() * 40; y += (rnd() - 0.3) * 26; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  ctx.restore();

  // Boards: snow banks with a wooden rim.
  ctx.strokeStyle = '#5a3d22';
  ctx.lineWidth = 5;
  roundRect(ctx, SHEET.left - 14, SHEET.top - 14, SHEET.right - SHEET.left + 28, SHEET.bottom - SHEET.top + 28, 26);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  roundRect(ctx, SHEET.left - 19, SHEET.top - 19, SHEET.right - SHEET.left + 38, SHEET.bottom - SHEET.top + 38, 30);
  ctx.stroke();

  // Sheet markings: centre line, tee line, hog line, back line, hack.
  ctx.strokeStyle = 'rgba(30,80,140,0.55)';
  ctx.lineWidth = 2;
  line(ctx, SHEET.left + 8, SHEET.centerY, SHEET.right - 8, SHEET.centerY);
  line(ctx, SHEET.teeX, SHEET.top + 10, SHEET.teeX, SHEET.bottom - 10);
  ctx.strokeStyle = 'rgba(216,74,53,0.9)';
  ctx.lineWidth = 5;
  line(ctx, SHEET.hogX, SHEET.top + 6, SHEET.hogX, SHEET.bottom - 6);
  ctx.fillStyle = 'rgba(160,40,25,0.95)';
  ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOG LINE', SHEET.hogX, SHEET.top + 26);
  ctx.strokeStyle = 'rgba(30,80,140,0.8)';
  ctx.lineWidth = 4;
  line(ctx, SHEET.right - 8, SHEET.top + 6, SHEET.right - 8, SHEET.bottom - 6);
  ctx.fillStyle = '#33506e';
  ctx.fillText('BACK LINE', SHEET.right - 8, SHEET.bottom - 14);
  // Free-guard shading between hog line and house.
  ctx.fillStyle = 'rgba(53,196,232,0.07)';
  ctx.fillRect(SHEET.hogX + 3, SHEET.top + 8, SHEET.teeX - SHEET.houseR - SHEET.hogX - 6, SHEET.bottom - SHEET.top - 16);
  ctx.fillStyle = 'rgba(35,85,130,0.8)';
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.fillText('GUARD ZONE', (SHEET.hogX + SHEET.teeX - SHEET.houseR) / 2, SHEET.bottom - 16);

  // The house: painted rings under clear ice.
  for (const ring of RINGS) {
    ctx.fillStyle = ring.fill;
    ctx.beginPath(); ctx.arc(SHEET.teeX, SHEET.centerY, ring.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = '#d84a35';
  ctx.beginPath(); ctx.arc(SHEET.teeX, SHEET.centerY, 5, 0, Math.PI * 2); ctx.fill();

  // Hack: the foothold stones are delivered from.
  ctx.fillStyle = '#3c2a18';
  roundRect(ctx, SHEET.hackX - 34, SHEET.centerY - 30, 16, 60, 5); ctx.fill();
  ctx.fillStyle = '#6b4a28';
  roundRect(ctx, SHEET.hackX - 31, SHEET.centerY - 26, 10, 52, 4); ctx.fill();
  ctx.fillStyle = '#33506e';
  ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
  ctx.fillText('HACK', SHEET.hackX - 26, SHEET.centerY - 44);
  return c;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function line(ctx, x1, y1, x2, y2) {
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function drawStone(ctx, st, opts) {
  const team = TEAM[st.team];
  const r = SHEET.stoneR;
  // Soft shadow on the ice.
  ctx.fillStyle = 'rgba(20,50,90,0.30)';
  ctx.beginPath(); ctx.ellipse(st.x + 4, st.y + 6, r, r * 0.82, 0, 0, Math.PI * 2); ctx.fill();
  if (opts && opts.counting) {
    ctx.strokeStyle = 'rgba(255,214,90,0.95)';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.arc(st.x, st.y, r + 6, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  // Granite body with a polished running band.
  const body = ctx.createRadialGradient(st.x - 6, st.y - 7, 3, st.x, st.y, r);
  body.addColorStop(0, '#f2f5f8');
  body.addColorStop(0.55, '#b9c4cf');
  body.addColorStop(0.85, '#7e8b98');
  body.addColorStop(1, '#5d6a76');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(st.x, st.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(40,55,70,0.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(st.x, st.y, r - 4.5, 0, Math.PI * 2); ctx.stroke();
  // Coloured handle, turning with the stone's spin.
  ctx.save();
  ctx.translate(st.x, st.y);
  ctx.rotate(st.angle);
  ctx.fillStyle = team.deep;
  ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = team.handle;
  roundRect(ctx, -11, -3.4, 22, 6.8, 3.4); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  roundRect(ctx, -11, -3.4, 22, 2.4, 1.2); ctx.fill();
  ctx.restore();
  if (opts && opts.shotRock) {
    ctx.fillStyle = '#ffd65a';
    ctx.font = '700 13px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SHOT', st.x, st.y - r - 9);
  }
}

function drawBrush(ctx, brush, t) {
  // Frost trail: the polished streak the brush leaves in the pebble.
  if (brush.trail.length > 1) {
    for (let i = 1; i < brush.trail.length; i++) {
      const a = brush.trail[i - 1];
      const b = brush.trail[i];
      const age = i / brush.trail.length;
      ctx.strokeStyle = `rgba(255,255,255,${0.10 + age * 0.5})`;
      ctx.lineWidth = 7 + age * 13;
      ctx.lineCap = 'round';
      line(ctx, a.x, a.y, b.x, b.y);
    }
    ctx.strokeStyle = 'rgba(190,230,255,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    brush.trail.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
  }
  if (!brush.visible) return;
  // The brush head sweeping side to side in front of the stone.
  const sway = Math.sin(t * 26) * 13;
  const bx = brush.x;
  const by = brush.y + sway;
  ctx.save();
  ctx.translate(bx, by);
  ctx.rotate(0.5 + Math.sin(t * 26) * 0.35);
  ctx.strokeStyle = '#7a5228';
  ctx.lineWidth = 4;
  line(ctx, 0, 0, 34, -30);
  ctx.fillStyle = '#274b73';
  roundRect(ctx, -17, -6, 34, 12, 5); ctx.fill();
  ctx.fillStyle = '#f4c542';
  roundRect(ctx, -17, 2, 34, 4, 2); ctx.fill();
  ctx.restore();
  // Frost spray.
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 7; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = 8 + Math.random() * 17;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * d, by + Math.sin(a) * d * 0.6, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawScoreboard(ctx, s) {
  // Top bar: end, hammer and score, always on screen and readable small.
  ctx.fillStyle = 'rgba(6,17,36,0.88)';
  roundRect(ctx, 18, 14, VIEW.w - 36, 74, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(140,190,255,0.35)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, 18, 14, VIEW.w - 36, 74, 14); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '800 25px "Segoe UI", Arial, sans-serif';
  ctx.fillText('MIDNIGHT SHEET', 38, 47);
  ctx.font = '600 14.5px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#8fb8dd';
  ctx.fillText('aurora lake curling · you are EMBER', 38, 70);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 27px "Segoe UI", Arial, sans-serif';
  ctx.fillText(`END ${s.end} / ${s.endsTotal}`, 452, 48);
  ctx.font = '700 15px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#ffd65a';
  const hammerName = TEAM[s.hammer].name;
  ctx.fillText(`HAMMER: ${hammerName}${s.hammer === 'ember' ? ' (you throw last)' : ' (Sigrun last)'}`, 452, 72);

  // Score blocks with per-end history.
  const blocks = [
    { team: 'ember', x: 700 },
    { team: 'glacier', x: 952 },
  ];
  for (const b of blocks) {
    const team = TEAM[b.team];
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    roundRect(ctx, b.x, 24, 228, 54, 10); ctx.fill();
    ctx.fillStyle = team.handle;
    ctx.beginPath(); ctx.arc(b.x + 24, 51, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 20px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(team.name, b.x + 44, 45);
    ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
    ctx.fillStyle = '#a9cbe8';
    const hist = s.endScores.map((e) => (e.team === b.team ? e.points : 0)).join(' · ') || '–';
    ctx.fillText(`ends: ${hist}`, b.x + 44, 62);
    // Stones still to throw this end, as pips along the block's foot.
    const left = s.stonesLeft[b.team];
    for (let i = 0; i < s.stonesPerEnd; i++) {
      ctx.fillStyle = i < left ? team.handle : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(b.x + 50 + i * 17, 72, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 38px "Segoe UI", Arial, sans-serif';
    ctx.fillText(String(s.score[b.team]), b.x + 212, 66);
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#8fb8dd';
  ctx.font = '600 13px "Segoe UI", Arial, sans-serif';
  ctx.fillText(s.muted ? 'M: sound off' : 'M: sound on', 38, 104);
}

function drawAim(ctx, s) {
  if (!s.aimPath || s.aimPath.length < 2) return;
  // Dotted preview of the curling line, fading where the stone would rest.
  for (let i = 0; i < s.aimPath.length; i += 2) {
    const p = s.aimPath[i];
    const k = i / s.aimPath.length;
    ctx.fillStyle = `rgba(255,255,255,${0.95 - k * 0.4})`;
    ctx.strokeStyle = `rgba(18,58,105,${0.85 - k * 0.35})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.8 - k * 1.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  const rest = s.aimPath[s.aimPath.length - 1];
  ctx.strokeStyle = 'rgba(255,214,90,0.95)';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(rest.x, rest.y, SHEET.stoneR, 0, Math.PI * 2); ctx.stroke();
  line(ctx, rest.x - 8, rest.y, rest.x + 8, rest.y);
  line(ctx, rest.x, rest.y - 8, rest.x, rest.y + 8);
}

function drawPowerAndSpin(ctx, s) {
  // Weight meter beside the hack: guard, draw and takeout bands marked.
  const x = 88, y = 446, w = 26, h = 142;
  ctx.fillStyle = 'rgba(6,17,36,0.86)';
  roundRect(ctx, x - 14, y - 38, w + 92, h + 92, 12); ctx.fill();
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '800 15px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WEIGHT', x - 2, y - 16);
  const bands = [
    { to: 0.22, color: '#35c4e8', label: 'guard' },
    { to: 0.45, color: '#7ee2a8', label: 'draw' },
    { to: 0.75, color: '#ffd65a', label: 'hit' },
    { to: 1.0, color: '#ff7a2f', label: 'peel' },
  ];
  let from = 0;
  for (const band of bands) {
    const bh = (band.to - from) * h;
    ctx.fillStyle = band.color;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(x, y + h - band.to * h, w, bh);
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#d9ecff';
    ctx.font = '600 12.5px "Segoe UI", Arial, sans-serif';
    ctx.fillText(band.label, x + w + 8, y + h - band.to * h + bh / 2 + 4);
    from = band.to;
  }
  const fill = Math.max(0, Math.min(1, s.aim.power01));
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(x, y + h - fill * h, w, fill * h);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - 4, y + h - fill * h - 2, w + 8, 4);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x, y, w, h);
  // Turn indicator: A / D set the curl, arrow shows which way it bends.
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '800 15px "Segoe UI", Arial, sans-serif';
  ctx.fillText('TURN', x - 2, y + h + 26);
  const spin = s.aim.spin;
  ctx.strokeStyle = '#ffd65a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x + 13, y + h + 40, 10, spin >= 0 ? -0.4 : Math.PI + 0.4, spin >= 0 ? Math.PI * 1.25 : Math.PI * 2.65, spin < 0);
  ctx.stroke();
  ctx.fillStyle = '#d9ecff';
  ctx.font = '600 12.5px "Segoe UI", Arial, sans-serif';
  ctx.fillText(spin > 0.05 ? 'curls down' : spin < -0.05 ? 'curls up' : 'straight', x + 32, y + h + 45);
}

function drawBanner(ctx, s) {
  if (!s.banner) return;
  ctx.font = '700 19px "Segoe UI", Arial, sans-serif';
  const w = ctx.measureText(s.banner).width + 44;
  const x = (VIEW.w - w) / 2;
  const y = VIEW.h - 58;
  ctx.fillStyle = 'rgba(6,17,36,0.88)';
  roundRect(ctx, x, y, w, 40, 20); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,90,0.6)';
  ctx.lineWidth = 1.4;
  roundRect(ctx, x, y, w, 40, 20); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(s.banner, VIEW.w / 2, y + 26);
}

function drawHint(ctx, s) {
  if (!s.hint) return;
  ctx.font = '600 15.5px "Segoe UI", Arial, sans-serif';
  const w = ctx.measureText(s.hint).width + 36;
  const x = (VIEW.w - w) / 2;
  ctx.fillStyle = 'rgba(6,17,36,0.82)';
  roundRect(ctx, x, 94, w, 27, 13); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d9ecff';
  ctx.fillText(s.hint, VIEW.w / 2, 112);
}

export function drawGame(ctx, s, t) {
  if (!backdrop) backdrop = paintBackdrop();
  ctx.drawImage(backdrop, 0, 0);
  // Lanterns along both boards, flickering over the ice.
  for (let i = 0; i < 7; i++) {
    lantern(ctx, 150 + i * 168, SHEET.top - 34, t, i * 1.7);
    lantern(ctx, 150 + i * 168, SHEET.bottom + 30, t, i * 2.3 + 1);
  }
  drawAim(ctx, s);
  // Resting stones first, moving stones on top.
  const ordered = [...s.stones].filter((st) => st.live)
    .sort((a, b) => (a.moving ? 1 : 0) - (b.moving ? 1 : 0));
  for (const st of ordered) {
    drawStone(ctx, st, {
      counting: s.counting.includes(st.id),
      shotRock: s.shotRockId === st.id && s.phase !== 'aim',
    });
  }
  drawBrush(ctx, s.brush, t);
  // Collision sparks of ice dust.
  for (const p of s.particles) {
    ctx.fillStyle = `rgba(255,255,255,${Math.max(0, p.life)})`;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  drawScoreboard(ctx, s);
  if (s.phase === 'aim' || s.phase === 'charge') drawPowerAndSpin(ctx, s);
  drawHint(ctx, s);
  drawBanner(ctx, s);
  if (s.overlay) drawOverlay(ctx, s);
}

function drawOverlay(ctx, s) {
  // Small centred card for end and match results — the sheet stays visible.
  const w = 520, h = s.overlay.lines.length * 30 + 118;
  const x = (VIEW.w - w) / 2, y = (VIEW.h - h) / 2;
  ctx.fillStyle = 'rgba(5,14,30,0.92)';
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,90,0.75)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px "Segoe UI", Arial, sans-serif';
  ctx.fillText(s.overlay.title, VIEW.w / 2, y + 54);
  ctx.font = '600 19px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#cfe8ff';
  s.overlay.lines.forEach((text, i) => ctx.fillText(text, VIEW.w / 2, y + 94 + i * 30));
  ctx.fillStyle = '#ffd65a';
  ctx.font = '700 16px "Segoe UI", Arial, sans-serif';
  ctx.fillText(s.overlay.action, VIEW.w / 2, y + h - 24);
}
