import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IdleWatch, ACTIVITY_EVENTS } from '../../src/systems/IdleWatch.js';
import { catchUpTank } from '../../src/sim/offline.ts';
import { CONFIG } from '../../src/config.js';

const clock = () => {
  const c = { t: 0, now: () => c.t };
  return c;
};

test('ไม่มีใครแตะเกินเวลาที่ตั้ง → เข้าโหมดไม่อยู่ครั้งเดียว', () => {
  const c = clock();
  const w = new IdleWatch({ pauseAfter: 180, now: c.now });
  c.t = 179_000;
  assert.equal(w.check(), false);
  assert.equal(w.idle, false);
  c.t = 180_000;
  assert.equal(w.check(), true);
  assert.equal(w.idle, true);
  c.t = 999_000;
  assert.equal(w.check(), false, 'แจ้งแค่เฟรมแรกที่เริ่มหยุด');
  assert.equal(w.idle, true);
});

test('แตะเกมระหว่างเล่นเลื่อนเวลาออกไป และไม่นับว่าเพิ่งกลับมา', () => {
  const c = clock();
  const w = new IdleWatch({ pauseAfter: 180, now: c.now });
  c.t = 170_000;
  assert.equal(w.activity(), false);
  c.t = 340_000;
  assert.equal(w.check(), false);
  c.t = 350_000;
  assert.equal(w.check(), true);
});

test('กลับมาหลังไม่อยู่ → activity บอกครั้งเดียว แล้วนับเวลาใหม่', () => {
  const c = clock();
  const w = new IdleWatch({ pauseAfter: 180, now: c.now });
  c.t = 200_000;
  w.check();
  assert.equal(w.activity(), true);
  assert.equal(w.idle, false);
  assert.equal(w.activity(), false);
  c.t = 379_000;
  assert.equal(w.check(), false);
});

test('listen: กิจกรรมหลังช่วงไม่อยู่เรียก onReturn', () => {
  const c = clock();
  const w = new IdleWatch({ pauseAfter: 60, now: c.now });
  const handlers = {};
  const target = { addEventListener: (type, fn) => (handlers[type] = fn) };
  let returned = 0;
  w.listen(target, () => returned++);
  assert.deepEqual(Object.keys(handlers).sort(), [...ACTIVITY_EVENTS].sort());
  handlers.pointermove();
  assert.equal(returned, 0);
  c.t = 61_000;
  w.check();
  handlers.keydown();
  assert.equal(returned, 1);
});

test('ตู้ปลาแน่นที่เปิดค้างไว้ 50 นาที: คิดแบบออฟไลน์แล้วปลาไม่ตาย', () => {
  const fish = Array.from({ length: 59 }, (_, i) => ({ id: `f${i}`, speciesId: 'molly_hybrid', satiety: 63, health: 98, growth: 1, age: 0, breedCooldown: 0 }));
  const tank = { fish, cleanliness: 94 };
  catchUpTank(tank, 50 * 60);
  assert.equal(tank.fish.length, 59);
  for (const f of tank.fish) {
    assert.equal(f.health, 98);
    assert.equal(f.satiety, CONFIG.offline.minSatiety);
  }
  assert.equal(tank.cleanliness, CONFIG.offline.minCleanliness);
});
