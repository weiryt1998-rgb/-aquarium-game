import { XMAS_GIFTS, seasonActive } from '../data/events.js';
export { missionActive } from '../data/events.js';
import { LIMITS } from './constants.js';
import { earn } from './economy.js';

/**
 * กฎของอีเวนต์ตามเทศกาล (data/events.js) — ใช้ร่วมกันทั้งหน้าเว็บ (MissionSystem, PlacementController)
 * และการตรวจคำสั่ง (shared/commands.js) ให้ผลตรงกันเสมอ
 */

export const giftOpened = (game, gift) => game.missions.claimed[gift.id] === true;

export const openedGiftCount = (game) => XMAS_GIFTS.filter((g) => giftOpened(game, g)).length;

/** กล่องถัดไปที่จะเปิดได้ (เปิดครบแล้ว = null) */
export const nextGift = (game) => XMAS_GIFTS.find((g) => !giftOpened(game, g)) ?? null;

/**
 * เปิดกล่องของขวัญถัดไป (เรียกตอนรับรางวัลประจำวัน — วันละครั้งตาม dailyRewardDay)
 * นอกช่วงเทศกาลหรือเปิดครบแล้ว → null ไม่แก้อะไร
 * ของเข้าคลังเกินเพดานจะถูกตัดทิ้ง ไม่ทำให้การรับรางวัลประจำวันล้มเหลว
 */
export function openNextGift(game, day) {
  if (!seasonActive('christmas', day)) return null;
  const gift = nextGift(game);
  if (!gift) return null;
  game.missions.claimed[gift.id] = true;
  if (gift.reward) earn(game, gift.reward);
  for (const [key, amount] of Object.entries(gift.items ?? {})) {
    game.inventory[key] = Math.min(LIMITS.maxItem, (game.inventory[key] ?? 0) + amount);
  }
  return gift;
}

/**
 * ทำไมวางของตกแต่งชิ้นนี้ไม่ได้ (null = วางได้)
 *   'locked'        ของรางวัลจากกล่องของขวัญที่ยังไม่ได้เปิด (ปลดล็อกแล้ววางได้ตลอด แม้หมดเทศกาล)
 *   'out-of-season' ของที่ขายเฉพาะช่วงเทศกาล
 */
export function decorBlock(game, item, day) {
  if (item.unlock) return game.missions.claimed[item.unlock] === true ? null : 'locked';
  if (item.season && !seasonActive(item.season, day)) return 'out-of-season';
  return null;
}
