import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyCommand } from '../../src/shared/commands.js';
import { CommandError } from '../../src/shared/economy.js';
import { sanitizeGame } from '../../src/shared/sanitize.js';
import { CONFIG } from '../../src/config.js';
import { DECOR_ITEMS, getDecorItem } from '../../src/data/decor.js';
import { MISSIONS } from '../../src/data/missions.js';
import { SEASONS, XMAS_GIFTS, getGift, seasonActive } from '../../src/data/events.js';
import { buildDecorPlaceholder } from '../../src/placeholders/decorPlaceholder.js';
import { ctxAt, makeGame } from '../helpers/fixtures.js';

const run = (game, cmd, ctx) => applyCommand(game, { tanks: {}, writers: {} }, cmd, ctx);
const rejects = (fn, code, detail) => assert.throws(fn, (err) => err instanceof CommandError && err.code === code && (!detail || err.message === `${code}: ${detail}`));

// เวลาไทย = UTC+7 → 12:00 ไทยของวันที่กำหนด
const thaiNoon = (day) => Date.parse(`${day}T05:00:00Z`);
const DEC = (d) => thaiNoon(`2026-12-${String(d).padStart(2, '0')}`);
const AFTER = thaiNoon('2026-12-27');
const BEFORE = thaiNoon('2026-11-30');
const place = (game, itemId, id, ctx) => run(game, { type: 'placeDecor', tankId: game.tanks[0].id, decor: { id, itemId, x: 0, z: 0, rotY: 0 } }, ctx);

test('ช่วงเทศกาลคริสต์มาส: 1–26 ธ.ค. ตามเวลาไทย', () => {
  assert.equal(seasonActive('christmas', '2026-11-30'), false);
  assert.equal(seasonActive('christmas', '2026-12-01'), true);
  assert.equal(seasonActive('christmas', '2026-12-26'), true);
  assert.equal(seasonActive('christmas', '2026-12-27'), false);
  assert.equal(seasonActive('nope', '2026-12-10'), false);
  // 23:30 ไทยวันที่ 26 ยังอยู่ในเทศกาล ทั้งที่ UTC เป็นวันที่ 26 เหมือนกัน · 00:30 ไทยวันที่ 27 หมดแล้ว
  assert.equal(ctxAt(Date.parse('2026-12-26T16:30:00Z')).day, '2026-12-26');
  assert.equal(ctxAt(Date.parse('2026-12-26T17:30:00Z')).day, '2026-12-27');
});

test('กล่องของขวัญ: รับรางวัลประจำวันช่วงเทศกาลเปิดกล่องถัดไปวันละ 1 ใบ', () => {
  const game = makeGame({ coins: 0, gems: 0 });
  const res = run(game, { type: 'claimDaily' }, ctxAt(DEC(3)));
  assert.equal(res.gift, 'xg_1');
  assert.equal(game.missions.claimed.xg_1, true);
  assert.equal(game.coins, CONFIG.dailyReward.coins + getGift('xg_1').reward.coins);
  // วันเดียวกันรับซ้ำไม่ได้ → ไม่ได้กล่องเพิ่ม
  rejects(() => run(game, { type: 'claimDaily' }, ctxAt(DEC(3) + 3600_000)), 'already-claimed');
  // ข้ามไปหลายวันก็ได้กล่องใบถัดไป (นับตามวันที่เข้าเล่น ไม่ใช่วันที่ในปฏิทิน)
  const bloodworm = game.inventory.bloodworm;
  assert.equal(run(game, { type: 'claimDaily' }, ctxAt(DEC(9))).gift, 'xg_2');
  assert.equal(game.inventory.bloodworm, bloodworm + getGift('xg_2').items.bloodworm);
});

test('กล่องของขวัญ: เปิดครบ 12 ใบแล้วหยุด และนอกเทศกาลได้แค่รางวัลประจำวันปกติ', () => {
  const before = makeGame({ coins: 0, gems: 0 });
  assert.deepEqual(run(before, { type: 'claimDaily' }, ctxAt(BEFORE)), { reward: CONFIG.dailyReward });
  assert.equal(Object.keys(before.missions.claimed).length, 0);

  const game = makeGame({ coins: 0, gems: 0 });
  for (let d = 1; d <= 14; d++) run(game, { type: 'claimDaily' }, ctxAt(DEC(d)));
  assert.equal(XMAS_GIFTS.filter((g) => game.missions.claimed[g.id]).length, 12);
  const totalGems = XMAS_GIFTS.reduce((n, g) => n + (g.reward?.gems ?? 0), 0) + CONFIG.dailyReward.gems * 14;
  assert.equal(game.gems, totalGems);
  assert.deepEqual(run(game, { type: 'claimDaily' }, ctxAt(DEC(15))), { reward: CONFIG.dailyReward });

  const after = makeGame();
  assert.deepEqual(run(after, { type: 'claimDaily' }, ctxAt(AFTER)), { reward: CONFIG.dailyReward });
});

test('ของรางวัล: ต้องเปิดกล่องก่อน ปลดล็อกแล้ววางฟรีได้แม้หมดเทศกาล', () => {
  const game = makeGame({ coins: 100, gems: 0 });
  rejects(() => place(game, 'xmas_tree', 'decor_x1', ctxAt(DEC(10))), 'invalid', 'locked');
  assert.equal(game.tanks[0].decor.length, 0);
  game.missions.claimed.xg_12 = true;
  place(game, 'xmas_tree', 'decor_x1', ctxAt(AFTER));
  assert.equal(game.coins, 100);
  rejects(() => place(game, 'xmas_tree', 'decor_x2', ctxAt(AFTER)), 'limit'); // ตู้ละ 1 ต้น
  // ขายคืน = เอาออกเฉย ๆ ไม่ได้เงิน
  run(game, { type: 'sellDecor', tankId: game.tanks[0].id, decorId: 'decor_x1' }, ctxAt(AFTER));
  assert.equal(game.coins, 100);
});

test('ของเทศกาล: ซื้อได้เฉพาะช่วงเทศกาล ชิ้นที่วางไว้ยังย้ายและขายคืนได้หลังหมดเขต', () => {
  const game = makeGame({ coins: 1000 });
  rejects(() => place(game, 'xmas_gift', 'decor_g0', ctxAt(BEFORE)), 'invalid', 'out-of-season');
  place(game, 'xmas_gift', 'decor_g1', ctxAt(DEC(20)));
  assert.equal(game.coins, 1000 - getDecorItem('xmas_gift').price.coins);
  rejects(() => place(game, 'xmas_gift', 'decor_g2', ctxAt(AFTER)), 'invalid', 'out-of-season');
  run(game, { type: 'moveDecor', tankId: game.tanks[0].id, decorId: 'decor_g1', x: 1, z: 0, rotY: 0 }, ctxAt(AFTER));
  run(game, { type: 'sellDecor', tankId: game.tanks[0].id, decorId: 'decor_g1' }, ctxAt(AFTER));
  assert.equal(game.tanks[0].decor.length, 0);
});

test('ภารกิจคริสต์มาส: นับและรับรางวัลได้เฉพาะช่วงเทศกาล ไม่รีเซ็ตรายวัน', () => {
  const game = makeGame({ coins: 0 });
  game.inventory.flakes = 100;
  const feed = (ctx) => run(game, { type: 'feed', tankId: game.tanks[0].id, foodId: 'flakes' }, ctx);
  feed(ctxAt(BEFORE));
  assert.equal(game.missions.progress.x_feed, undefined);
  for (let i = 0; i < 20; i++) feed(ctxAt(DEC(5)));
  for (let i = 0; i < 10; i++) feed(ctxAt(DEC(6))); // ข้ามวันแล้วยังนับต่อ
  assert.equal(game.missions.progress.x_feed, 30);
  rejects(() => run(game, { type: 'claimMission', missionId: 'x_feed' }, ctxAt(AFTER)), 'invalid', 'out-of-season');
  run(game, { type: 'claimMission', missionId: 'x_feed' }, ctxAt(DEC(6)));
  assert.equal(game.missions.claimed.x_feed, true);
});

test('ภารกิจตกแต่งคริสต์มาส: นับจากของหมวดคริสต์มาสที่วางอยู่จริงในทุกตู้', () => {
  const game = makeGame({ coins: 5000, gems: 0 });
  rejects(() => run(game, { type: 'claimMission', missionId: 'x_decor' }, ctxAt(DEC(8))), 'not-complete');
  for (let i = 0; i < 5; i++) {
    run(game, { type: 'placeDecor', tankId: game.tanks[0].id, decor: { id: `decor_c${i}`, itemId: 'xmas_candycane', x: -2 + i, z: 0, rotY: 0 } }, ctxAt(DEC(8)));
  }
  run(game, { type: 'claimMission', missionId: 'x_decor' }, ctxAt(DEC(8)));
  assert.equal(game.gems, MISSIONS.find((m) => m.id === 'x_decor').reward.gems);
});

test('เซฟ: กล่องที่เปิดแล้วและความคืบหน้าภารกิจเทศกาลไม่หายตอน sanitize', () => {
  const game = makeGame();
  game.missions.claimed = { xg_1: true, xg_2: true, x_feed: true, junk: true };
  game.missions.progress = { x_coins: 50 };
  const clean = sanitizeGame(game, { now: DEC(10) });
  assert.deepEqual(clean.missions.claimed, { x_feed: true, xg_1: true, xg_2: true });
  assert.equal(clean.missions.progress.x_coins, 50);
});

test('ข้อมูลอีเวนต์สอดคล้องกัน: ของรางวัลชี้กล่องที่ปลดล็อกจริง และของในกล่องเป็นคีย์คลังที่ Rules ยอมรับ', () => {
  const inventoryKeys = new Set(['flakes', 'pellets', 'bloodworm', 'medicine']);
  for (const g of XMAS_GIFTS) {
    for (const key of Object.keys(g.items ?? {})) assert.ok(inventoryKeys.has(key), `${g.id}: ${key}`);
    if (g.unlock) assert.equal(getDecorItem(g.unlock)?.unlock, g.id, g.id);
  }
  for (const item of DECOR_ITEMS.filter((i) => i.unlock)) assert.equal(getGift(item.unlock)?.unlock, item.id, item.id);
  for (const item of DECOR_ITEMS.filter((i) => i.season)) assert.ok(SEASONS[item.season], item.id);
  for (const m of MISSIONS.filter((x) => x.season)) assert.ok(!m.daily && SEASONS[m.season], m.id);
  // id ภารกิจ/กล่องไม่ชนกัน (ใช้ map claimed ร่วมกัน)
  const ids = [...MISSIONS.map((m) => m.id), ...XMAS_GIFTS.map((g) => g.id)];
  assert.equal(new Set(ids).size, ids.length);
});

test('โมเดลชั่วคราวของของคริสต์มาสสร้างได้ ไม่มีค่า NaN', () => {
  for (const item of DECOR_ITEMS.filter((i) => i.category === 'xmas')) {
    const group = buildDecorPlaceholder(item, 0.3);
    assert.ok(group.children.length > 0, item.id);
    for (const m of group.children) {
      const pos = m.geometry.attributes.position.array;
      assert.ok(pos.every(Number.isFinite), `${item.id} has non-finite vertices`);
      m.geometry.computeBoundingBox();
      assert.ok(m.geometry.boundingBox.min.y > -0.1, `${item.id} sinks below base`);
    }
  }
});
