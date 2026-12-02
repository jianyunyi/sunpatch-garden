// Canvas HUD, inventory, season calendar, and overlay interaction geometry.
import { CROPS, cropById } from './crops.js';
import { harvestValue, plantingPreview } from './garden.js';
import { roundRect, drawCrop, drawWeatherIcon, drawToolIcon } from './render.js';

const C = { ink: '#283e30', muted: '#7b8872', green: '#476a43', paper: '#f8f5e9', line: '#dedfcd', white: '#fffdf5', gold: '#ecc878', soft: '#eef0df' };
const tools = [{ x: 30, w: 168 }, ...Array.from({ length: 5 }, (_, i) => ({ x: 208 + i * 203, w: 193 })), { x: 1223, w: 187 }];
const sellRect = { x: 1170, y: 520, w: 220, h: 40 };
const endRect = { x: 1150, y: 640, w: 260, h: 68 };
const soundRect = { x: 1322, y: 120, w: 88, h: 25 };
const inRect = (x, y, r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
const isHover = (hover, type, index) => hover?.type === type && (index === undefined || hover.index === index || hover.cropId === index);

function label(ctx, text, x, y, size = 13, color = C.ink, font = 'sans-serif', weight = '400', align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.fillText(text, x, y);
  ctx.textAlign = 'left';
}

function smallCaps(ctx, text, x, y, color = C.muted, align = 'left') {
  ctx.save();
  ctx.letterSpacing = '1.6px';
  label(ctx, text, x, y, 10, color, 'sans-serif', '700', align);
  ctx.restore();
}

function line(ctx, x1, y1, x2, y2, color = C.line) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

function coin(ctx, x, y, size = 16) {
  ctx.fillStyle = C.gold;
  ctx.beginPath(); ctx.arc(x, y, size / 2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b59143'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.arc(x, y, size / 2 - 3, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y - 3); ctx.lineTo(x, y + 3); ctx.stroke();
}

function drop(ctx, x, y, size, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath(); ctx.moveTo(x, y - size);
  ctx.bezierCurveTo(x - size * 1.15, y + size * .15, x - size * .7, y + size, x, y + size);
  ctx.bezierCurveTo(x + size * .7, y + size, x + size * 1.15, y + size * .15, x, y - size); ctx.fill();
}

function card(ctx, x, y, w, h, fill = C.white) {
  roundRect(ctx, x, y + 3, w, h, 16, '#243d2110');
  roundRect(ctx, x, y, w, h, 16, fill, C.line);
}

function button(ctx, rect, text, hover, dark = true, disabled = false) {
  roundRect(ctx, rect.x, rect.y + 3, rect.w, rect.h, 12, dark ? '#263f3020' : '#74603715');
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12, disabled ? '#e9e9db' : dark ? (hover ? '#385936' : C.green) : (hover ? '#f2d58e' : C.gold), hover && !disabled ? '#8d6a2a' : undefined);
  label(ctx, text, rect.x + rect.w / 2, rect.y + rect.h / 2 + 5, 14, disabled ? '#939986' : dark ? '#fffdf2' : C.ink, 'sans-serif', '700', 'center');
}

function calendar(ctx, state) {
  smallCaps(ctx, 'THE SUNPATCH SEASON', 364, 43);
  label(ctx, `Day ${state.day} / 28`, 1108, 47, 25, '#20382a', 'Georgia', '700', 'right');
  for (let i = 0; i < 28; i++) {
    const x = 373 + i * 26.65;
    const today = i === state.day - 1;
    const past = i < state.day - 1;
    ctx.fillStyle = past ? '#91a579' : today ? C.gold : '#e6e8d9';
    ctx.beginPath(); ctx.arc(x, 73, today ? 8 : 5.5, 0, Math.PI * 2); ctx.fill();
    if (today) { ctx.strokeStyle = C.green; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(x, 73, 11, 0, Math.PI * 2); ctx.stroke(); }
    if (state.weatherSequence[i] === 'Rain') drop(ctx, x, 92, 2.2, past ? '#8daab0' : '#a9bac0');
    if (i === 0 || i === 6 || i === 13 || i === 20 || i === 27) label(ctx, `${i + 1}`, x, 113, 10, C.muted, 'sans-serif', '400', 'center');
  }
}

function header(ctx, state, time, hover, photoMode = false) {
  drawWeatherIcon(ctx, 'Sunny', 52, 49, 33, time);
  label(ctx, 'Sunpatch', 79, 48, 31, C.ink, 'Georgia', '700');
  label(ctx, 'Garden', 79, 79, 31, C.ink, 'Georgia', '700');
  label(ctx, 'A little care. A little sunshine.', 32, 112, 12, C.muted);
  calendar(ctx, state);
  if (!photoMode) {
    card(ctx, 1150, 27, 260, 86, '#eef0e1');
    drawWeatherIcon(ctx, state.weather, 1188, 66, 38, time);
    smallCaps(ctx, 'TODAY’S FORECAST', 1223, 49);
    label(ctx, state.weather, 1223, 75, 23, C.ink, 'Georgia', '700');
    const note = state.weather === 'Rain' ? '+2 moisture, a gift from the sky' : state.weather === 'Heatwave' ? 'Soil dries by 2 tonight' : state.weather === 'Cloudy' ? 'A soft, silver sort of day' : 'A good day to grow';
    label(ctx, note, 1223, 95, 10, C.muted);
  }
  label(ctx, `GARDEN No. ${state.seed}`, 1154, 138, 10, C.muted, 'sans-serif', '600');
  roundRect(ctx, soundRect.x, soundRect.y, soundRect.w, soundRect.h, 10, isHover(hover, 'sound') ? '#e2e6d1' : '#eceee0');
  label(ctx, state.soundMuted ? '♪ Sound off' : '♪ Sound on', soundRect.x + soundRect.w / 2, 137, 10, C.green, 'sans-serif', '600', 'center');
}

function leftRail(ctx, state, time, photoMode = false) {
  const ready = state.beds.filter((bed) => bed.crop && bed.growth >= cropById(bed.crop).days).length;
  const planted = state.beds.filter((bed) => bed.crop).length;
  card(ctx, 30, 156, 232, 170);
  smallCaps(ctx, 'YOUR LITTLE CORNER', 50, 183);
  label(ctx, 'Room to grow.', 50, 216, 25, C.ink, 'Georgia');
  label(ctx, 'Twenty-four beds. One small', 50, 243, 12, C.muted);
  label(ctx, 'season. Make it your own.', 50, 262, 12, C.muted);
  roundRect(ctx, 50, 283, 91, 25, 8, '#edf0df');
  roundRect(ctx, 149, 283, 93, 25, 8, ready ? '#f6e8bd' : '#edf0df');
  label(ctx, `${planted}/24 planted`, 95, 300, 11, C.green, 'sans-serif', '600', 'center');
  label(ctx, `${ready} ready`, 195, 300, 11, ready ? '#907332' : C.green, 'sans-serif', '600', 'center');

  card(ctx, 30, 344, 232, 222);
  smallCaps(ctx, 'IN YOUR HAND', 50, 372);
  roundRect(ctx, 113, 389, 66, 64, 22, '#edf1e3');
  drawToolIcon(ctx, state.selectedTool, 146, 424, 42, time);
  const crop = CROPS[state.selectedTool - 1];
  const name = state.selectedTool === 0 ? 'Watering can' : state.selectedTool === 6 ? 'Harvest hands' : crop.name;
  label(ctx, name, 146, 479, 20, C.ink, 'Georgia', '700', 'center');
  if (state.selectedTool === 0) {
    for (let i = 0; i < 6; i++) drop(ctx, 101 + i * 18, 500, 5, i < state.water ? '#7eabb0' : '#dde4d9');
    label(ctx, `${state.water} / 6 CHARGES · R REFILL`, 146, 531, 15, '#344f3b', 'sans-serif', '700', 'center');
    label(ctx, 'Click a bed to give it a drink.', 146, 550, 11, C.muted, 'sans-serif', '400', 'center');
  } else if (state.selectedTool === 6) {
    label(ctx, 'Look for a golden sparkle.', 146, 510, 12, C.muted, 'sans-serif', '400', 'center');
    label(ctx, 'Pick ripe crops into your basket.', 146, 532, 11, C.muted, 'sans-serif', '400', 'center');
  } else {
    const preview = plantingPreview(state, crop.id);
    label(ctx, `${preview.nightsNeeded} nights · buy ${preview.seedCost}`, 146, 506, 13, '#3e5d42', 'sans-serif', '700', 'center');
    label(ctx, `Sell ${preview.saleValue} · net +${preview.netCoins} coins`, 146, 527, 12, '#3e5d42', 'sans-serif', '600', 'center');
    label(ctx, preview.tooLate ? 'Too late this season' : 'If watered each night', 146, 547, 11, preview.tooLate ? '#a34e37' : C.muted, 'sans-serif', preview.tooLate ? '700' : '400', 'center');
    label(ctx, 'Click an empty bed to plant.', 146, 562, 10, C.muted, 'sans-serif', '400', 'center');
  }

  if (!photoMode) {
    card(ctx, 30, 585, 232, 147, '#edf0df');
    smallCaps(ctx, 'SEASON STATS', 50, 612);
    const stats = [['PLANTED', state.stats.planted], ['HARVESTED', state.stats.harvested], ['SOLD', state.stats.sold]];
    stats.forEach(([name, value], index) => {
      const y = 646 + index * 25;
      label(ctx, name, 50, y, 12, '#53684b', 'sans-serif', '700');
      label(ctx, `${value}`, 240, y + 1, 17, '#263e30', 'Georgia', '700', 'right');
    });
    line(ctx, 50, 718, 242, 718, '#ced6bb');
  }
}

function rightRail(ctx, state, time, hover, photoMode = false) {
  if (photoMode) {
    const badge = { x: 1180, y: 27, w: 210, h: 46 };
    roundRect(ctx, badge.x, badge.y, badge.w, badge.h, 13, '#fffdf2d9', '#d8ddc9');
    coin(ctx, 1198, 50, 16);
    label(ctx, `${state.coins}`, 1211, 56, 16, C.ink, 'Georgia', '700');
    roundRect(ctx, 1273, 43, 19, 14, 3, '#d7b66e', '#947443');
    ctx.strokeStyle = '#947443';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(1282.5, 45, 6.5, Math.PI, Math.PI * 2); ctx.stroke();
    label(ctx, `${harvestValue(state)}`, 1377, 56, 16, C.ink, 'Georgia', '700', 'right');
    return;
  }
  const finalHarvest = state.phase === 'final-harvest';
  card(ctx, 1150, 156, 260, 76, C.green);
  coin(ctx, 1181, 193, 27);
  smallCaps(ctx, 'YOUR COINS', 1206, 181, '#dce7ca');
  label(ctx, `${state.coins}`, 1206, 213, 35, '#ffffff', 'Georgia', '700');
  label(ctx, 'a little seed money', 1390, 181, 10, '#d3dfc3', 'Georgia', '400', 'right');

  card(ctx, 1150, 250, 260, 326);
  smallCaps(ctx, 'FRESH FROM YOUR PATCH', 1170, 276);
  label(ctx, 'Harvest basket', 1170, 305, 23, C.ink, 'Georgia');
  for (let i = 0; i < CROPS.length; i++) {
    const crop = CROPS[i];
    const y = 336 + i * 33;
    drawCrop(ctx, crop.id, 3, 1184, y + 9, 24, time);
    label(ctx, crop.name, 1210, y + 2, 14, '#263d2e', 'sans-serif', '600');
    label(ctx, `× ${state.harvest[crop.id]}`, 1389, y + 3, 16, state.harvest[crop.id] ? '#315b37' : '#7c8875', 'sans-serif', '700', 'right');
  }
  line(ctx, 1170, 484, 1390, 484);
  label(ctx, 'Basket value', 1170, 507, 12, C.muted);
  const basketValue = `${harvestValue(state)}`;
  ctx.font = '700 15px sans-serif';
  coin(ctx, 1377 - ctx.measureText(basketValue).width, 503, 13);
  label(ctx, basketValue, 1389, 507, 15, C.ink, 'sans-serif', '700', 'right');
  button(ctx, sellRect, 'Market stall  ↗', isHover(hover, 'sell'), false, harvestValue(state) === 0);

  smallCaps(ctx, finalHarvest ? 'THE FINAL HARVEST' : state.day === 28 ? 'THE LAST LITTLE SUNSET' : 'A DAY WELL TENDED', 1280, 608, C.muted, 'center');
  label(ctx, finalHarvest ? 'Pick ripe crops or sell your basket.' : state.day === 28 ? 'Resolve the final night of growth.' : 'Let your little garden grow.', 1280, 628, 12, C.muted, 'Georgia', '400', 'center');
  button(ctx, endRect, finalHarvest ? 'Finish season  →' : state.day === 28 ? 'End final night  →' : 'End day  →', isHover(hover, 'end'));
  roundRect(ctx, 1348, 682, 45, 17, 4, '#ffffff17');
  label(ctx, 'SPACE', 1370, 694, 8, '#e9eddd', 'sans-serif', '600', 'center');
  label(ctx, 'Take your time. The day waits for you.', 1280, 730, 11, C.muted, 'Georgia', '400', 'center');
}

function toolbar(ctx, state, time, hover) {
  smallCaps(ctx, 'YOUR GARDEN TOOLS', 32, 750);
  label(ctx, 'Choose a pouch, plant a possibility.', 1407, 750, 11, C.muted, 'Georgia', '400', 'right');
  for (let index = 0; index < tools.length; index++) {
    const { x, w } = tools[index];
    const selected = index === state.selectedTool;
    const crop = CROPS[index - 1];
    const hovered = isHover(hover, 'tool', index);
    roundRect(ctx, x, 770, w, 91, 13, '#233c2110');
    roundRect(ctx, x, 766, w, 91, 13, selected ? '#edf1dd' : hovered ? '#f3f4e8' : C.white, selected ? '#718b58' : C.line);
    if (selected) { ctx.fillStyle = C.green; roundRect(ctx, x + 14, 766, w - 28, 3, 1, C.green); }
    const name = index === 0 ? 'Watering can' : index === 6 ? 'Harvest hands' : crop.name;
    label(ctx, name, x + 13, 791, 12, C.ink, 'sans-serif', '600');
    roundRect(ctx, x + w - 25, 777, 15, 17, 4, selected ? '#d7e1c5' : '#eeefe5');
    label(ctx, `${index + 1}`, x + w - 17.5, 789, 9, C.green, 'sans-serif', '700', 'center');
    drawToolIcon(ctx, index, x + 34, 828, 35, time);
    if (index === 0) {
      label(ctx, `${state.water}/6`, x + 65, 822, 24, '#315b37', 'Georgia', '700');
      label(ctx, 'R · refill', x + 65, 843, 10, C.muted);
    } else if (index === 6) {
      label(ctx, 'Pick ripe crops', x + 59, 822, 11, C.muted);
      label(ctx, 'into your basket', x + 59, 842, 10, C.muted);
    } else {
      label(ctx, `× ${state.seeds[crop.id]}`, x + 61, 825, 25, '#315b37', 'Georgia', '700');
      label(ctx, `${crop.days}d · ${crop.sellPrice}c sale`, x + 61, 844, 10, C.muted);
      const buy = { x: x + w - 70, y: 807, w: 57, h: 29 };
      const canBuy = state.phase === 'growing' && state.coins >= crop.seedPrice;
      roundRect(ctx, buy.x, buy.y, buy.w, buy.h, 8, isHover(hover, 'buy', crop.id) && canBuy ? '#efcf7d' : canBuy ? '#f6e8bf' : '#edede1');
      label(ctx, `Buy ${crop.seedPrice}`, buy.x + buy.w / 2, buy.y + 19, 10, canBuy ? '#75602e' : '#a7ab99', 'sans-serif', '700', 'center');
    }
  }
  label(ctx, state.phase === 'final-harvest' ? 'Final harvest: pick ripe crops or sell the basket   ·   Finish season locks your score' : '1–7 choose tool   ·   Click a bed to tend   ·   R refill   ·   Space end day   ·   M market   ·   Alt-click a pouch to buy', 720, 885, 11, '#87907b', 'sans-serif', '400', 'center');
}

// Draw the always-visible season HUD, inventory, and player feedback.
export function drawUI(ctx, state, time, hover = null) {
  ctx.save();
  const photoMode = Boolean(state.scene);
  header(ctx, state, time, hover, photoMode);
  leftRail(ctx, state, time, photoMode);
  rightRail(ctx, state, time, hover, photoMode);
  toolbar(ctx, state, time, hover);
  if (!photoMode && state.message && state.messageUntil > time && !state.overlay) {
    const alpha = Math.min(1, (state.messageUntil - time) / 450);
    ctx.globalAlpha = alpha;
    const width = Math.min(790, Math.max(300, ctx.measureText(state.message).width + 52));
    roundRect(ctx, 704 - width / 2, 696, width, 34, 12, '#fffdf2ed', '#d1d8be');
    label(ctx, state.message, 704, 717, 12, C.green, 'sans-serif', '500', 'center');
  }
  ctx.restore();
}

// Map a canvas point to the matching HUD action or blocked overlay region.
export function hitUI(x, y, state) {
  if (state.overlay) {
    if (state.overlay.type === 'day') return { type: 'continue' };
    if (inRect(x, y, { x: 550, y: 610, w: 340, h: 56 })) return { type: 'restart' };
    return { type: 'blocked' };
  }
  if (inRect(x, y, soundRect)) return { type: 'sound' };
  if (inRect(x, y, sellRect)) return { type: 'sell' };
  if (inRect(x, y, endRect)) return { type: 'end' };
  for (let i = 0; i < tools.length; i++) {
    const tool = tools[i];
    if (i > 0 && i < 6 && inRect(x, y, { x: tool.x + tool.w - 70, y: 807, w: 57, h: 29 })) return { type: 'buy', cropId: CROPS[i - 1].id };
    if (inRect(x, y, { x: tool.x, y: 766, w: tool.w, h: 91 })) return { type: 'tool', index: i };
  }
  return null;
}

// Draw the day-end or completed-season summary over the garden.
export function drawOverlay(ctx, state, time) {
  if (!state.overlay) return;
  ctx.save();
  ctx.fillStyle = '#24382f99'; ctx.fillRect(0, 0, 1440, 900);
  const season = state.overlay.type === 'season';
  const o = state.overlay;
  card(ctx, 460, 201, 520, 499, C.paper);
  drawWeatherIcon(ctx, season ? 'Sunny' : 'Cloudy', 720, 260, 52, time);
  smallCaps(ctx, season ? 'THE SUNPATCH SEASON' : `DAY ${state.day}, GENTLY DONE`, 720, 311, C.muted, 'center');
  label(ctx, season ? 'Look what you grew.' : 'Good things take a little time.', 720, 354, season ? 33 : 28, C.ink, 'Georgia', '400', 'center');
  if (season) {
    label(ctx, `${o.score}`, 720, 427, 57, C.green, 'Georgia', '700', 'center');
    label(ctx, 'SEASON COINS', 720, 451, 10, C.muted, 'sans-serif', '700', 'center');
    line(ctx, 520, 476, 920, 476);
    label(ctx, `${o.coins ?? state.coins} coins  +  ${o.harvestValue ?? harvestValue(state)} in your basket`, 720, 505, 14, C.muted, 'sans-serif', '400', 'center');
    const rating = o.rating || 'A flourishing little patch. Beautifully tended!';
    const split = rating.indexOf('. ');
    if (rating.length > 48 && split > 0) {
      label(ctx, rating.slice(0, split + 1), 720, 543, 18, C.ink, 'Georgia', '400', 'center');
      label(ctx, rating.slice(split + 2), 720, 568, 16, C.ink, 'Georgia', '400', 'center');
    } else label(ctx, rating, 720, 550, 17, C.ink, 'Georgia', '400', 'center');
    button(ctx, { x: 550, y: 610, w: 340, h: 56 }, 'Play again  ↻', false);
    label(ctx, `Another beginning, the same little seed. No. ${state.seed}`, 720, 687, 11, C.muted, 'Georgia', '400', 'center');
  } else {
    roundRect(ctx, 500, 388, 205, 108, 12, '#e9eddb');
    roundRect(ctx, 735, 388, 205, 108, 12, '#f3e8c6');
    label(ctx, `${o.grew}`, 602, 431, 31, C.green, 'Georgia', '700', 'center');
    label(ctx, 'plants grew', 602, 455, 12, C.muted, 'sans-serif', '400', 'center');
    label(ctx, `${o.ready}`, 837, 431, 31, '#947734', 'Georgia', '700', 'center');
    label(ctx, 'newly ready', 837, 455, 12, '#93815b', 'sans-serif', '400', 'center');
    for (const [left, counts] of [[500, o.grewByCrop], [735, o.readyByCrop]]) {
      CROPS.forEach((crop, index) => {
        const count = counts?.[crop.id] ?? 0;
        const x = left + 26 + index * 37;
        ctx.save();
        ctx.globalAlpha = count ? 1 : 0.28;
        drawCrop(ctx, crop.id, 3, x - 5, 486, 16, time);
        label(ctx, `${count}`, x + 7, 482, 10, C.green, 'sans-serif', '600');
        ctx.restore();
      });
    }
    const waitNote = o.waiting ? `${o.waiting} thirsty ${o.waiting === 1 ? 'plant rested' : 'plants rested'}. A drink will help tomorrow.` : `${o.totalReady} ripe ${o.totalReady === 1 ? 'crop is' : 'crops are'} waiting patiently for you.`;
    label(ctx, waitNote, 720, 520, 13, C.muted, 'sans-serif', '400', 'center');
    drawWeatherIcon(ctx, o.tomorrow, 640, 551, 31, time);
    smallCaps(ctx, 'TOMORROW', 667, 542);
    label(ctx, o.tomorrow, 667, 563, 19, C.ink, 'Georgia', '700');
    const tip = o.tomorrow === 'Rain' ? 'A gift from the clouds: +2 moisture for every bed.' : o.tomorrow === 'Heatwave' ? 'A warm day ahead. Soil loses 2 moisture tomorrow night.' : 'A fresh day, and another small beginning.';
    label(ctx, tip, 720, 594, 12, C.muted, 'sans-serif', '400', 'center');
    button(ctx, { x: 550, y: 617, w: 340, h: 49 }, 'Hello, tomorrow  →', false);
    label(ctx, 'Click anywhere or press Space to continue', 720, 687, 11, C.muted, 'sans-serif', '400', 'center');
  }
  ctx.restore();
}
