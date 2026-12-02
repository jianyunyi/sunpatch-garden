// Canvas artwork and hit geometry for the garden world.
import { CROPS, cropById, cropStage } from './crops.js';
import { plantingPreview } from './garden.js';
import { mulberry32 } from './state.js';

export const WIDTH = 1440;
export const HEIGHT = 900;
export const COLORS = { paper: '#f8f5e9', ink: '#283e30', green: '#476a43', muted: '#77866c', gold: '#ecc878' };
export const WORLD = { x: 288, y: 156, w: 832, h: 576, gridX: 341, gridY: 300, bedW: 102, bedH: 72, stepX: 118, stepY: 87, pump: { x: 1025, y: 626, w: 82, h: 94 } };
const MOISTURE_COLORS = ['#d2b27e', '#a8875e', '#766044', '#493d32'];
const RAIN_STREAK_COUNT = 100;
const CROP_ART = Object.freeze({
  pea: { fruit: '#8fce3f', leaf: '#367a49', light: '#65a94f' },
  cob: { fruit: '#ffc83e', leaf: '#438044', light: '#80ad46' },
  pepper: { fruit: '#f26442', leaf: '#2f7651', light: '#5ca068' },
  melon: { fruit: '#78add9', leaf: '#397e70', light: '#69a58a' },
  root: { fruit: '#b983cc', leaf: '#527d48', light: '#8eae56' },
});

// Draw a rounded rectangle with optional fill and outline.
export function roundRect(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
}

function ellipse(ctx, x, y, rx, ry, fill, rotation = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
}
function line(ctx, points, color, width = 2) {
  ctx.beginPath(); ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke();
}
function leaf(ctx, x, y, w, h, angle, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-w, -h * .15, -w * .6, -h, 0, -h); ctx.bezierCurveTo(w * .6, -h, w, -h * .15, 0, 0); ctx.fillStyle = color; ctx.fill();
  ctx.restore();
}
function star(ctx, x, y, size, color, turn = 0) {
  ctx.beginPath();
  for (let n = 0; n < 10; n++) {
    const a = n * Math.PI / 5 - Math.PI / 2 + turn;
    const r = n % 2 ? size * .43 : size;
    const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
    if (n) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}
function droplet(ctx, x, y, size, color) {
  ctx.beginPath(); ctx.moveTo(x, y - size);
  ctx.bezierCurveTo(x + size * 1.6, y + size * .5, x + size * .7, y + size * 1.5, x, y + size * 1.5);
  ctx.bezierCurveTo(x - size * .7, y + size * 1.5, x - size * 1.6, y + size * .5, x, y - size); ctx.fillStyle = color; ctx.fill();
}

// Small open blossoms add a second layer of color to the foliage.
function blossom(ctx, x, y, size, color = '#fff4d0') {
  for (let petal = 0; petal < 5; petal++) {
    const angle = petal * Math.PI * .4;
    ellipse(ctx, x + Math.cos(angle) * size * .65, y + Math.sin(angle) * size * .65, size * .55, size * .55, color);
  }
  ellipse(ctx, x, y, size * .35, size * .35, '#e9b83b');
}

// All crop artwork is drawn here, from tiny packet illustrations to ripe beds.
// Draw a species-specific crop silhouette at its current growth stage.
export function drawCrop(ctx, cropId, stage, x, y, size, time = 0) {
  const c = cropById(cropId);
  if (!c) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 70, size / 70);
  const sway = Math.sin(time * .0015 + x * .03) * .025;
  ctx.rotate(sway);
  if (stage === 0) {
    ellipse(ctx, 0, 0, 18, 6, '#796044');
    ellipse(ctx, -3, -3, 14, 5, '#b49468');
    const index = CROPS.indexOf(c);
    for (let j = 0; j < index + 1; j++) ellipse(ctx, -8 + j * 4, -5 - (j % 2) * 2, 2.4, 1.6, c.color, j * .4);
    line(ctx, [[18, 2], [18, -17]], '#d5b781', 3);
    roundRect(ctx, 12, -23, 13, 10, 2, c.color);
    ctx.restore(); return;
  }
  if (stage === 1) {
    if (cropId === 'pea') {
      line(ctx, [[0, 0], [0, -23]], c.leafColor, 3);
      leaf(ctx, 0, -11, 11, 17, -.95, c.leafColor);
      leaf(ctx, 0, -17, 10, 17, .95, c.color);
      ctx.beginPath(); ctx.arc(4, -28, 4, -.6, 4.1); ctx.strokeStyle = c.leafColor; ctx.lineWidth = 1.3; ctx.stroke();
    } else if (cropId === 'cob') {
      line(ctx, [[0, 0], [0, -28]], c.leafColor, 3);
      leaf(ctx, 0, -5, 5, 29, -.4, c.leafColor);
      leaf(ctx, 0, -12, 4, 30, .35, c.color);
    } else if (cropId === 'pepper') {
      line(ctx, [[0, 0], [-1, -22]], c.leafColor, 3);
      leaf(ctx, 0, -10, 7, 23, -.9, c.leafColor);
      leaf(ctx, 0, -15, 6, 21, .85, c.leafColor);
      leaf(ctx, -1, -20, 5, 17, .05, c.color);
    } else if (cropId === 'melon') {
      line(ctx, [[-13, 0], [0, -7], [17, -4]], c.leafColor, 2.5);
      leaf(ctx, -7, -3, 12, 17, -.7, c.leafColor);
      leaf(ctx, 10, -4, 12, 17, .7, c.color);
    } else {
      for (const angle of [-.95, -.45, 0, .45, .95]) leaf(ctx, 0, -1, 4, 23 + Math.cos(angle) * 9, angle, angle === 0 ? c.color : c.leafColor);
    }
    ellipse(ctx, 0, 2, 11, 3, '#473f3024');
    ctx.restore(); return;
  }
  const ripe = stage === 3;
  const art = CROP_ART[cropId];
  if (!ripe) ctx.scale(.82, .82);
  if (cropId === 'pea') {
    line(ctx, [[0, 1], [-3, -47], [4, -60]], art.leaf, 4.5);
    for (const [lx, ly, a] of [[0, -6, -1.15], [-1, -17, 1.1], [-2, -30, -.95], [-3, -39, .9], [0, -49, -.8], [3, -55, .8]]) leaf(ctx, lx, ly, 13, 25, a, ly < -40 ? art.light : art.leaf);
    ctx.strokeStyle = art.light; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(13, -57, 7, -.6, 4.5); ctx.stroke();
    for (const [px, py, angle] of [[-18, -29, -.3], [13, -41, .25], [6, -15, -.15]]) {
      ctx.save(); ctx.translate(px, py); ctx.rotate(angle);
      if (ripe) {
        ctx.lineWidth = 1.3;
        roundRect(ctx, -10, -15, 20, 39, 10, art.fruit, '#427c32');
        line(ctx, [[-7, -7], [-7, 13]], '#d8ee8b', 1.8);
        for (let j = 0; j < 3; j++) { ellipse(ctx, 1, -6 + j * 10, 5.6, 5.3, '#b7e469'); ellipse(ctx, 0, -8 + j * 10, 2.4, 1.6, '#edf9b5'); }
      } else {
        ctx.beginPath(); ctx.moveTo(0, -12); ctx.quadraticCurveTo(8, -2, 1, 13); ctx.quadraticCurveTo(-8, 5, 0, -12);
        ctx.fillStyle = '#83a85e'; ctx.fill();
        line(ctx, [[0, -9], [1, 8]], '#c7d89a', 1.5);
      }
      ctx.restore();
    }
    blossom(ctx, -21, -48, 3.6);
    if (ripe) blossom(ctx, 24, -20, 3, '#f4deee');
  } else if (cropId === 'cob') {
    line(ctx, [[0, 2], [0, -65]], art.leaf, 5);
    for (const [lx, ly, a] of [[0, -7, -1.1], [0, -14, 1.05], [0, -27, -.85], [0, -34, .8], [0, -44, -.45], [0, -47, .45]]) leaf(ctx, lx, ly, 11, 39, a, ly < -35 ? art.light : art.leaf);
    for (const dx of [-12, -6, 0, 7, 13]) line(ctx, [[0, -57], [dx, -69 - (dx % 3)]], '#d7ac3c', 2);
    if (ripe) {
      for (const [cx, cy, angle, scale] of [[11, -33, .24, 1], [-13, -20, -.38, .82]]) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(angle); ctx.scale(scale, scale);
        roundRect(ctx, -11, -22, 22, 43, 11, '#d79b25');
        roundRect(ctx, -9, -22, 18, 41, 9, art.fruit);
        for (let a = 0; a < 3; a++) for (let b = 0; b < 6; b++) ellipse(ctx, -5 + a * 5, -16 + b * 5.7, 2, 2.2, a === 0 ? '#fff2a1' : '#ffe27a');
        leaf(ctx, -2, 21, 8, 27, -.55, art.light); leaf(ctx, 3, 22, 7, 23, .6, art.leaf);
        ctx.restore();
      }
    } else ellipse(ctx, 9, -30, 5, 13, '#bfce7a', .25);
  } else if (cropId === 'pepper') {
    line(ctx, [[0, 1], [-2, -49], [-10, -60]], art.leaf, 4.5);
    for (const [lx, ly, a] of [[0, -5, -1.2], [0, -12, 1.2], [-1, -25, 1.1], [-2, -32, -1], [-3, -45, .9], [-7, -53, -.5], [-10, -57, .35]]) leaf(ctx, lx, ly, 14, 28, a, ly < -40 ? art.light : art.leaf);
    for (const [px, py] of [[-18, -32], [16, -20], [10, -50]]) {
      if (!ripe) { ellipse(ctx, px, py, 3.5, 4, '#eed49d'); continue; }
      ctx.beginPath(); ctx.moveTo(px - 7, py); ctx.bezierCurveTo(px - 20, py + 11, px - 7, py + 34, px + 10, py + 29); ctx.bezierCurveTo(px - 1, py + 18, px + 15, py + 7, px + 4, py); ctx.fillStyle = '#bc4531'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(px - 6, py); ctx.bezierCurveTo(px - 16, py + 10, px - 7, py + 29, px + 7, py + 28); ctx.bezierCurveTo(px - 2, py + 17, px + 12, py + 6, px + 3, py); ctx.fillStyle = art.fruit; ctx.fill();
      line(ctx, [[px - 1, py + 2], [px - 2, py - 4]], art.leaf, 3.5);
      line(ctx, [[px - 7, py + 7], [px - 8, py + 15]], '#ffce91', 2.8);
    }
    blossom(ctx, -24, -47, 3.2);
    blossom(ctx, 23, -42, 2.8);
  } else if (cropId === 'melon') {
    line(ctx, [[-33, 3], [-18, -13], [8, -6], [31, -22]], art.leaf, 4);
    for (const [lx, ly, a] of [[-26, -5, -.8], [-15, -15, -.3], [5, -16, .3], [25, -20, .9]]) {
      leaf(ctx, lx, ly, 16, 26, a, art.leaf); leaf(ctx, lx, ly - 2, 11, 23, a - .6, art.light);
    }
    ctx.strokeStyle = art.leaf; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(35, -18, 7, -2.7, 2.4); ctx.stroke();
    if (ripe) {
      ellipse(ctx, -12, -4, 27, 23, '#4b81ad', -.15); ellipse(ctx, -13, -6, 25.5, 21, art.fruit, -.15); ellipse(ctx, 22, 1, 19, 17, '#9ec7e4');
      for (const [mx, my, scale] of [[-12, -5, 1.18], [22, 1, .83]]) {
        ctx.save(); ctx.translate(mx, my); ctx.scale(scale, scale);
        ctx.strokeStyle = '#4e85b3'; ctx.lineWidth = 2.3;
        for (const offset of [-10, 1, 11]) { ctx.beginPath(); ctx.ellipse(offset * .6, 0, 6, 17, -.15, -.5 * Math.PI, .5 * Math.PI); ctx.stroke(); }
        ellipse(ctx, -9, -10, 6, 3, '#e0f2fb', -.5); ctx.restore();
      }
    } else { ellipse(ctx, -5, -3, 10, 8, '#a8bba5'); star(ctx, 20, -9, 5, '#eddaa0'); }
    blossom(ctx, -31, -22, 4.2, '#ffe7a1'); blossom(ctx, 33, -31, 3.6, '#ffe7a1');
  } else {
    for (const [a, h] of [[-1.1, 42], [-.65, 51], [-.25, 56], [.2, 58], [.65, 49], [1.05, 40]]) leaf(ctx, 0, -8, 10, h, a, a > 0 ? art.light : art.leaf);
    if (ripe) {
      ctx.beginPath(); ctx.moveTo(-21, -9); ctx.quadraticCurveTo(-27, 9, 0, 26); ctx.quadraticCurveTo(27, 9, 21, -9); ctx.closePath(); ctx.fillStyle = '#865a9a'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-20, -10); ctx.quadraticCurveTo(-24, 7, -1, 23); ctx.quadraticCurveTo(23, 7, 20, -10); ctx.closePath(); ctx.fillStyle = art.fruit; ctx.fill();
      line(ctx, [[0, 23], [-4, 31]], '#9e72b0', 2.5);
      ellipse(ctx, -10, -1, 4, 7, '#d7b0e2', -.4);
      star(ctx, 1, 5, 9, '#fff0bd', .3);
      line(ctx, [[8, -3], [14, -3]], '#845194', 1.5);
    } else ellipse(ctx, 0, 0, 11, 6, '#ba9bbf');
    leaf(ctx, 0, -9, 7, 45, .05, '#9dbb63');
    if (ripe) { star(ctx, -27, -42, 4.5, '#f0d1eb'); star(ctx, 25, -48, 4, '#ffe29b'); }
  }
  ctx.restore();
}

// Draw the icon that represents today's weather.
export function drawWeatherIcon(ctx, weather, x, y, size, time = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 44, size / 44);
  if (weather === 'Sunny' || weather === 'Heatwave') {
    ctx.save(); ctx.rotate(time * .00004);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; line(ctx, [[Math.cos(a) * 15, Math.sin(a) * 15], [Math.cos(a) * 21, Math.sin(a) * 21]], weather === 'Heatwave' ? '#d48b56' : '#d5ad58', 2.5); }
    ctx.restore(); ellipse(ctx, 0, 0, 11, 11, weather === 'Heatwave' ? '#e6ac68' : '#edcc7c');
    if (weather === 'Heatwave') for (let i = 0; i < 3; i++) line(ctx, [[-12 + i * 12, 25], [-14 + i * 12, 30], [-11 + i * 12, 35]], '#d48b56', 2);
  } else {
    if (weather === 'Cloudy') { ellipse(ctx, -10, -8, 10, 10, '#edcf84'); }
    roundRect(ctx, -21, -4, 43, 17, 9, '#a5b9b9'); ellipse(ctx, -7, -7, 12, 12, '#b5c6c3'); ellipse(ctx, 7, -10, 13, 13, '#b5c6c3');
    if (weather === 'Rain') for (let i = 0; i < 3; i++) droplet(ctx, -12 + i * 12, 21, 3, '#79a8b2');
  }
  ctx.restore();
}

// Draw a seed pouch, watering can, or harvest basket icon.
export function drawToolIcon(ctx, index, x, y, size, time = 0) {
  if (index >= 1 && index <= 5) {
    const crop = CROPS[index - 1];
    ctx.save(); ctx.translate(x, y); ctx.rotate(-.08);
    roundRect(ctx, -size * .34, -size * .47, size * .68, size * .94, size * .08, '#f3e7c8', '#c9b993');
    roundRect(ctx, -size * .34, -size * .47, size * .68, size * .17, size * .04, crop.color);
    line(ctx, [[-size * .24, size * .37], [size * .24, size * .37]], '#c9b993', .8);
    drawCrop(ctx, crop.id, 3, 0, size * .23, size * .49, time);
    ctx.restore(); return;
  }
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 48, size / 48);
  if (index === 0) {
    ctx.strokeStyle = '#557a75'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(13, -3, 11, 12, .1, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-15, 1); ctx.lineTo(-30, -11); ctx.lineTo(-34, -5); ctx.lineTo(-18, 15); ctx.closePath(); ctx.fillStyle = '#6c9991'; ctx.fill();
    roundRect(ctx, -20, -9, 35, 29, 6, '#7ba69b');
    ellipse(ctx, -3, -9, 17, 5, '#b1c8ab'); ellipse(ctx, -3, -10, 11, 3, '#517b73');
    line(ctx, [[-10, 0], [-10, 11]], '#a9c8b7', 3);
    ctx.save(); ctx.translate(-34, -9); ctx.rotate(-.6); roundRect(ctx, -4, -6, 8, 15, 3, '#a2b8a0'); ctx.restore();
  } else {
    ctx.strokeStyle = '#9a6b47'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -7, 14, Math.PI, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-22, -7); ctx.lineTo(-16, 18); ctx.quadraticCurveTo(0, 25, 16, 18); ctx.lineTo(22, -7); ctx.closePath(); ctx.fillStyle = '#c69c6a'; ctx.fill();
    for (let n = -10; n <= 10; n += 10) line(ctx, [[n, -4], [n * .8, 17]], '#a67a50', 1.5);
    line(ctx, [[-20, 3], [20, 3]], '#e0bb86', 2); line(ctx, [[-18, 12], [17, 12]], '#e0bb86', 2);
    ellipse(ctx, -8, -8, 8, 8, '#9cbc6b'); ellipse(ctx, 6, -7, 8, 8, '#ebc068'); leaf(ctx, 0, -10, 5, 16, .4, '#6f915b');
  }
  ctx.restore();
}

// Return the shared screen rectangle for one numbered garden bed.
export function bedRect(index) {
  return { x: WORLD.gridX + (index % 6) * WORLD.stepX, y: WORLD.gridY + Math.floor(index / 6) * WORLD.stepY, w: WORLD.bedW, h: WORLD.bedH };
}
// Find which garden bed, if any, contains a canvas point.
export function hitBed(x, y) {
  for (let index = 0; index < 24; index++) { const b = bedRect(index); if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return index; }
  return -1;
}
// Test whether a canvas point falls inside the pump's refill area.
export function hitPump(x, y) { const p = WORLD.pump; return x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h; }

// Seeded cottage flowers frame the patch without entering the planting grid.
function drawBorderFlowers(ctx, seed) {
  const random = mulberry32(seed ^ 0x5f10ae);
  const petals = ['#fff4c4', '#efb34f', '#eb967e', '#d1a6d0'];
  for (let tuft = 0; tuft < 40; tuft++) {
    const left = tuft < 9, right = tuft >= 9 && tuft < 18;
    const x = left ? 307 + random() * 10 : right ? 1080 + random() * 13 : 308 + (tuft - 18) * 37;
    const y = left ? 314 + tuft * 35 : right ? 319 + (tuft - 9) * 36 : 724 + random() * 3;
    const height = 13 + random() * 12;
    ellipse(ctx, x, y + 1, 13 + random() * 4, 4, '#8da16835');
    for (const lean of [-.8, -.3, .3, .8]) leaf(ctx, x, y, 3.5, height * .75, lean, lean < 0 ? '#69905d' : '#8eaa68');
    for (let stem = 0; stem < 2; stem++) {
      const fx = x - 5 + stem * 10, fy = y - height + stem * 6;
      line(ctx, [[fx, y - 1], [fx + 2, fy]], '#618354', 1.5);
      blossom(ctx, fx + 2, fy, 3 + random() * 1.4, petals[tuft % petals.length]);
    }
  }
}

// Rain crosses the actual plants in two depths, with ripples along the path.
function drawRainfall(ctx, seed, time) {
  const random = mulberry32(seed ^ 0x7a1ed);
  ctx.save(); ctx.beginPath(); ctx.roundRect(WORLD.x, WORLD.y, WORLD.w, WORLD.h, 22); ctx.clip();
  for (let streak = 0; streak < RAIN_STREAK_COUNT; streak++) {
    const near = streak % 3 === 0;
    const x = WORLD.x + random() * WORLD.w;
    const y = WORLD.y + ((random() * WORLD.h + time * (near ? .17 : .11)) % WORLD.h);
    const length = near ? 17 + random() * 9 : 9 + random() * 7;
    line(ctx, [[x, y], [x - length * .3, y + length]], near ? '#d8f1eca6' : '#56899a70', near ? 2 : 1.2);
  }
  for (let ripple = 0; ripple < 9; ripple++) {
    const x = 354 + ripple * 76, y = 677 + (ripple % 3) * 5;
    const radius = 5 + ((time * .008 + ripple * 3) % 8);
    ctx.beginPath(); ctx.ellipse(x, y, radius, radius * .28, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#e1f1dfb0'; ctx.lineWidth = 1.3; ctx.stroke();
  }
  ctx.restore();
}

function gardenBackdrop(ctx, state, time) {
  ctx.save(); ctx.beginPath(); ctx.roundRect(WORLD.x, WORLD.y, WORLD.w, WORLD.h, 22); ctx.clip();
  const skyTone = state.weather === 'Rain' ? ['#d4e0df', '#b8cbc6'] : state.weather === 'Heatwave' ? ['#f0dfc1', '#e7c79a'] : state.weather === 'Cloudy' ? ['#e3e8df', '#cbd6c6'] : ['#e6edde', '#d4dfbd'];
  const sky = ctx.createLinearGradient(0, WORLD.y, 0, 400); sky.addColorStop(0, skyTone[0]); sky.addColorStop(1, skyTone[1]);
  ctx.fillStyle = sky; ctx.fillRect(WORLD.x, WORLD.y, WORLD.w, WORLD.h);
  if (state.weather !== 'Rain') {
    const glow = ctx.createRadialGradient(744, 223, 6, 744, 223, 78);
    glow.addColorStop(0, '#ffe5a678'); glow.addColorStop(1, '#ffe5a600');
    ctx.fillStyle = glow; ctx.fillRect(666, 156, 156, 145);
  }
  drawWeatherIcon(ctx, state.weather, 744, 223, state.weather === 'Rain' ? 83 : 76, time);
  for (const [x, y, s] of [[459, 217, 1], [824, 202, .7]]) { ellipse(ctx, x, y, 39 * s, 9 * s, '#f7f7eab0'); ellipse(ctx, x - 11 * s, y - 7 * s, 18 * s, 14 * s, '#f7f7eab0'); }
  ellipse(ctx, 429, 321, 286, 89, '#c7d8b1'); ellipse(ctx, 1043, 325, 329, 93, '#bfd1a7'); ellipse(ctx, 713, 333, 265, 81, '#d1deba');
  ctx.fillStyle = '#d6dfbe'; ctx.fillRect(288, 287, 832, 445);
  // A faintly worn footpath winds around the plot.
  roundRect(ctx, 326, 287, 730, 371, 18, '#d6c9a7');
  roundRect(ctx, 333, 294, 716, 355, 13, '#dcd0b1');
  ctx.fillStyle = '#deceaa'; ctx.fillRect(288, 666, 832, 52);
  for (let n = 0; n < 65; n++) {
    const x = 300 + ((n * 137.71) % 810), y = 293 + ((n * 47.43) % 370);
    if (x > 328 && x < 1053) continue;
    line(ctx, [[x, y], [x - 3, y - 6], [x + 1, y - 2], [x + 4, y - 9]], n % 2 ? '#a4b786' : '#aebf91', 1.5);
  }
  // Picket fence with knots and warm off-white rails.
  roundRect(ctx, 307, 262, 797, 8, 2, '#bdc4a4'); roundRect(ctx, 307, 240, 797, 7, 2, '#e9e7cf');
  for (let i = 0; i < 23; i++) {
    const x = 311 + i * 35;
    ctx.beginPath(); ctx.moveTo(x, 276); ctx.lineTo(x, 232); ctx.lineTo(x + 6, 226); ctx.lineTo(x + 12, 232); ctx.lineTo(x + 12, 276); ctx.closePath(); ctx.fillStyle = '#f4f0d9'; ctx.fill();
    line(ctx, [[x + 11, 237], [x + 11, 273]], '#d3d2b5', 1);
  }
  ctx.fillStyle = '#4e6a49'; ctx.font = '600 11px ui-sans-serif, system-ui, sans-serif'; ctx.letterSpacing = '2px'; ctx.fillText('YOUR LITTLE CORNER OF THE WORLD', 314, 187); ctx.letterSpacing = '0px';
  drawBorderFlowers(ctx, state.seed);
  for (let n = 0; n < 20; n++) ellipse(ctx, 353 + (n * 79) % 649, 674 + (n * 11) % 34, 2 + n % 2, 1.2, '#c3b58f');
  if (state.weather === 'Rain') {
    ellipse(ctx, 443, 680, 43, 6, '#94b7b34d'); ellipse(ctx, 922, 684, 48, 6, '#94b7b34d');
    const lantern = ctx.createRadialGradient(682, 690, 8, 682, 690, 90);
    lantern.addColorStop(0, '#ffca7a55'); lantern.addColorStop(1, '#ffca7a00');
    ctx.fillStyle = lantern; ctx.fillRect(592, 600, 180, 180);
  }
  // A friendly wooden garden sign.
  line(ctx, [[682, 699], [682, 727]], '#a88b61', 5);
  roundRect(ctx, 612, 673, 140, 32, 7, '#f4eccf', '#b8a67a');
  ctx.fillStyle = '#687851'; ctx.font = 'italic 19px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('sunpatch', 682, 695); ctx.textAlign = 'left';
  if (state.weather === 'Heatwave') {
    ctx.strokeStyle = '#d28a5860'; ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) { const x = 685 + i * 56, y = 218 + (i % 2) * 10; ctx.beginPath(); ctx.moveTo(x, y + 14); ctx.bezierCurveTo(x - 8, y + 5, x + 8, y - 3, x, y - 12); ctx.stroke(); }
  }
  ctx.restore();
}

function drawWeatherBanner(ctx, state) {
  const banner = state.weather === 'Rain'
    ? { text: 'RAIN DAY · +2 SOIL MOISTURE', fill: '#d9e9e9', ink: '#345f68' }
    : state.weather === 'Heatwave'
      ? { text: 'HEATWAVE · SOIL −2 TONIGHT', fill: '#f4dfbd', ink: '#83543b' }
      : state.weather === 'Cloudy'
        ? { text: 'CLOUDY · A SOFT GROWING DAY', fill: '#e5e9de', ink: '#51685c' }
        : { text: 'SUNNY · GOOD GROWING WEATHER', fill: '#f4ebca', ink: '#74602f' };
  roundRect(ctx, 799, 169, 292, 34, 11, '#344a3618');
  roundRect(ctx, 799, 166, 292, 34, 11, banner.fill, '#ffffffaa');
  ctx.fillStyle = banner.ink;
  ctx.font = '700 13px ui-sans-serif, system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText(banner.text, 945, 188); ctx.textAlign = 'left';
}

function drawBed(ctx, bed, index, state, time, hovered) {
  const b = bedRect(index), soil = MOISTURE_COLORS[bed.moisture];
  const crop = cropById(bed.crop), stage = crop ? cropStage(bed) : 0;
  ellipse(ctx, b.x + b.w / 2, b.y + b.h + 3, b.w / 2 + 3, 8, '#8e805023');
  roundRect(ctx, b.x - 3, b.y + 1, b.w + 6, b.h + 5, 13, '#9c8058');
  ctx.lineWidth = 1.3;
  roundRect(ctx, b.x, b.y, b.w, b.h, 11, soil, stage === 3 ? '#d8b663' : '#886d4f');
  ctx.save(); ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 11); ctx.clip();
  for (let row = 0; row < 3; row++) {
    ctx.strokeStyle = '#4a3e2b13'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(b.x + 8, b.y + 15 + row * 18); ctx.quadraticCurveTo(b.x + b.w / 2, b.y + 22 + row * 18, b.x + b.w - 8, b.y + 15 + row * 18); ctx.stroke();
  }
  for (let n = 0; n < 9; n++) ellipse(ctx, b.x + 11 + (n * 19 + index * 3) % 82, b.y + 10 + (n * 17) % 48, 1.3, .8, n % 2 ? '#e1c59045' : '#493d2d35');
  ctx.restore();
  if (crop) {
    if (stage === 3) ellipse(ctx, b.x + b.w / 2, b.y + 31, 39, 27, '#ffe4a117');
    ellipse(ctx, b.x + b.w / 2, b.y + 45, stage >= 2 ? 27 : 15, 7, '#292f2428');
    const effect = state.effects.find((e) => e.index === index && e.type === 'plant');
    const pop = effect ? 1 + Math.sin(Math.min(1, (time - effect.born) / 400) * Math.PI) * .16 : 1;
    drawCrop(ctx, crop.id, stage, b.x + b.w / 2, b.y + 45, (stage === 3 ? 73 : stage === 2 ? 69 : 65) * pop, time);
    if (stage === 3) {
      ellipse(ctx, b.x + b.w - 9, b.y + 4, 8.5, 8.5, '#f7ebba');
      line(ctx, [[b.x + b.w - 13, b.y + 4], [b.x + b.w - 10, b.y + 7], [b.x + b.w - 5, b.y + 1]], '#657c43', 1.8);
      const glint = 4.5 + Math.sin(time * .002 + index * 2) * .7;
      star(ctx, b.x + 16, b.y + 12, glint, '#fff1a9', .15);
      star(ctx, b.x + b.w - 17, b.y + 36, 3, '#fff9d2', .35);
    } else if (bed.moisture === 0) droplet(ctx, b.x + b.w - 11, b.y + 11, 3.6, '#f5d3ac');
  } else {
    ctx.fillStyle = '#ffffff28'; ctx.font = '20px Georgia, serif'; ctx.textAlign = 'center'; ctx.fillText('+', b.x + b.w / 2, b.y + 42); ctx.textAlign = 'left';
  }
  for (let d = 0; d < 3; d++) droplet(ctx, b.x + 41 + d * 10, b.y + 61, 1.9, d < bed.moisture ? '#b9d2ca' : '#ffffff25');
  if (hovered && !state.overlay) {
    ctx.lineWidth = 2.5; roundRect(ctx, b.x - 4, b.y - 4, b.w + 8, b.h + 8, 15, '#f8f0c00a', '#fff1b3');
  }
}

function drawPump(ctx, hover) {
  ellipse(ctx, 1065, 707, 35, 10, '#817b5035');
  ellipse(ctx, 1064, 696, 28, 10, '#a5afa0'); ellipse(ctx, 1064, 692, 27, 9, '#e1dfc8');
  roundRect(ctx, 1056, 650, 17, 42, 5, '#668b7c'); roundRect(ctx, 1051, 639, 29, 17, 5, '#7a9c88');
  line(ctx, [[1067, 643], [1086, 625], [1097, 628]], '#5b7969', 6);
  line(ctx, [[1056, 651], [1042, 651], [1039, 660]], '#6a8a78', 8);
  roundRect(ctx, 1031, 675, 21, 15, 3, '#b9c8ba'); ellipse(ctx, 1041, 675, 11, 4, '#d7e1cd'); ellipse(ctx, 1041, 675, 8, 2.5, '#8eb5b2');
  ctx.fillStyle = hover ? '#375b42' : '#68795c'; ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('REFILL · R', 1063, 722); ctx.textAlign = 'left';
}

function drawGardener(ctx, state, time) {
  const x = 316, y = 638, breathe = Math.sin(time * .002) * 1;
  ctx.save(); ctx.translate(x, y + breathe);
  ellipse(ctx, 0, 9, 23, 7, '#65754a30');
  line(ctx, [[-8, -10], [-10, 7]], '#475849', 8); line(ctx, [[8, -10], [10, 7]], '#475849', 8);
  ellipse(ctx, -12, 7, 8, 4, '#6b5949'); ellipse(ctx, 11, 7, 8, 4, '#6b5949');
  roundRect(ctx, -17, -47, 33, 36, 10, '#d89570');
  roundRect(ctx, -11, -37, 22, 28, 4, '#84946b');
  line(ctx, [[-9, -44], [-7, -29]], '#6c7f59', 4); line(ctx, [[9, -44], [7, -29]], '#6c7f59', 4);
  ellipse(ctx, 0, -59, 14, 16, '#e6bb8c');
  ellipse(ctx, 0, -68, 24, 6, '#c4a26b'); roundRect(ctx, -14, -82, 28, 15, 9, '#e0c58d');
  line(ctx, [[-13, -69], [13, -69]], '#a48655', 3);
  ellipse(ctx, -5, -58, 1.2, 1.5, '#655844'); ellipse(ctx, 5, -58, 1.2, 1.5, '#655844');
  ctx.beginPath(); ctx.arc(1, -55, 3, .15, 2.4); ctx.strokeStyle = '#a87458'; ctx.lineWidth = 1; ctx.stroke();
  line(ctx, [[-15, -41], [-22, -23]], '#d89570', 8); line(ctx, [[15, -41], [23, -28]], '#d89570', 8);
  ellipse(ctx, 23, -27, 4.5, 4.5, '#e6bb8c');
  drawToolIcon(ctx, state.selectedTool, 30, -17, state.selectedTool > 0 && state.selectedTool < 6 ? 25 : 29, time);
  ctx.restore();
}

// Render the complete garden backdrop, beds, gardener, and pump.
export function drawWorld(ctx, state, time, hoverBed = -1) {
  gardenBackdrop(ctx, state, time);
  drawWeatherBanner(ctx, state);
  state.beds.forEach((bed, index) => drawBed(ctx, bed, index, state, time, hoverBed === index));
  drawGardener(ctx, state, time);
  drawPump(ctx, hitPump(state.pointer.x, state.pointer.y) && !state.overlay);
  if (state.weather === 'Rain') drawRainfall(ctx, state.seed, time);
  // Two butterflies float around the borders without concealing beds.
  for (let i = 0; i < 2; i++) {
    const x = 1090 - i * 730 + Math.sin(time * .00055 + i) * 12, y = 351 + i * 82 + Math.cos(time * .001 + i) * 13;
    const wing = 3 + Math.abs(Math.sin(time * .007)) * 3;
    ellipse(ctx, x - 3, y, wing, 4, i ? '#e3bba0' : '#e4ce86', -.5); ellipse(ctx, x + 3, y, wing, 4, i ? '#e3bba0' : '#e4ce86', .5); line(ctx, [[x, y - 3], [x, y + 4]], '#8c9065', 1);
  }
}

// Render the short-lived particles emitted by normal garden actions.
export function drawParticles(ctx, state, time) {
  for (const p of state.particles) {
    const age = (time - p.born) / p.life;
    if (age < 0 || age >= 1) continue;
    ctx.save(); ctx.globalAlpha = 1 - age;
    const x = p.x + p.vx * age, y = p.y + p.vy * age + age * age * 20;
    if (p.type === 'splash') droplet(ctx, x, y, p.size * (1 - age * .5), p.color);
    else if (p.type === 'sparkle') star(ctx, x, y, p.size * (1 - age * .3), p.color, age);
    else ellipse(ctx, x, y, p.size, p.size * .7, p.color, age * 3);
    ctx.restore();
  }
}

// Show crop progress and moisture for the bed under the pointer.
export function drawBedTooltip(ctx, state, index) {
  if (index < 0 || state.overlay) return;
  const bed = state.beds[index], crop = cropById(bed.crop), b = bedRect(index);
  const top = b.y - 75, x = Math.max(304, Math.min(910, b.x - 20));
  ctx.save(); ctx.shadowColor = '#283e3020'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 4;
  roundRect(ctx, x, top, 184, 58, 10, '#fffdf2', '#e1ddc8'); ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#344a36'; ctx.font = '600 12px ui-sans-serif, system-ui, sans-serif'; ctx.fillText(crop ? crop.name : 'A little possibility', x + 12, top + 20);
  ctx.fillStyle = '#7b856d'; ctx.font = '11px ui-sans-serif, system-ui, sans-serif';
  const preview = crop ? plantingPreview(state, crop.id, index) : null;
  let detail = crop ? bed.growth >= crop.days ? `Ready to harvest · sells ${crop.sellPrice}` : `${preview.nightsRemaining} nights left · water ${bed.moisture}/3` : `${bed.moisture}/3 water · choose a seed`;
  ctx.fillText(detail, x + 12, top + 40); ctx.restore();
}

// Draw the selected watering can at the pointer over the garden.
export function drawCursor(ctx, state, time) {
  if (state.selectedTool !== 0 || !state.pointer.inside || state.overlay || state.pointer.x < 288 || state.pointer.x > 1120 || state.pointer.y < 220 || state.pointer.y > 732) return;
  ctx.save(); ctx.translate(state.pointer.x + 20, state.pointer.y - 20); ctx.rotate(-.18);
  ctx.shadowColor = '#344a3630'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 3;
  drawToolIcon(ctx, 0, 0, 0, 39, time); ctx.restore();
}
