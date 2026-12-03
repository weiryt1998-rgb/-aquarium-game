/**
 * อีเวนต์ตามเทศกาล (ข้อมูลเกม — ใช้ทั้งหน้าเว็บและฝั่งตรวจคำสั่ง src/shared/)
 *
 * ช่วงเวลานับเป็น "วันตามเวลาไทย" แบบ YYYY-MM-DD (todayKey) เทียบเป็นข้อความได้ตรง ๆ
 * สถานะอีเวนต์เก็บใน game.missions ที่มีอยู่แล้ว (progress/claimed เป็น map อิสระ)
 * → ไม่ต้องเพิ่มคีย์ใหม่ในเซฟ และไม่ต้อง deploy Security Rules ใหม่
 *
 * ธีมหน้าจอคริสต์มาส (src/seasonal/) เปิด/ปิดแยกต่างหาก — ?christmas=1 บังคับแค่หน้าตา ไม่เปิดอีเวนต์
 */

export const SEASONS = {
  christmas: { id: 'christmas', name: 'เทศกาลคริสต์มาสใต้น้ำ', icon: '🎄', start: '2026-12-01', end: '2026-12-26' },
};

/** อีเวนต์ season เปิดอยู่ในวัน day (YYYY-MM-DD) หรือไม่ */
export function seasonActive(seasonId, day) {
  const s = SEASONS[seasonId];
  return !!s && typeof day === 'string' && day >= s.start && day <= s.end;
}

/** ภารกิจนี้นับ/รับรางวัลได้ในวัน day ไหม (ภารกิจปกติไม่มี season = ได้ตลอด) */
export const missionActive = (m, day) => !m.season || seasonActive(m.season, day);

/**
 * กล่องของขวัญคริสต์มาส 12 กล่อง: กดรับรางวัลประจำวันช่วงเทศกาล = เปิดกล่องถัดไป 1 กล่อง
 * นับตามจำนวนวันที่เข้าเล่น ไม่ใช่วันที่ในปฏิทิน (ขาดบางวันก็ยังเปิดครบได้ เพราะเทศกาลยาวกว่า 12 วัน)
 *
 * reward = เหรียญ/เพชร · items = ของเข้าคลัง (คีย์ใน inventory เท่านั้น) · unlock = id ของตกแต่งที่ปลดล็อก (data/decor.js → unlock)
 * id ขึ้นต้น xg_ เก็บใน game.missions.claimed[id] = true
 */
export const XMAS_GIFTS = [
  { id: 'xg_1', reward: { coins: 300 } },
  { id: 'xg_2', items: { bloodworm: 10 } },
  { id: 'xg_3', reward: { gems: 5 } },
  { id: 'xg_4', unlock: 'xmas_snowman', reward: { coins: 200 } },
  { id: 'xg_5', reward: { coins: 500 } },
  { id: 'xg_6', items: { medicine: 3, pellets: 10 } },
  { id: 'xg_7', reward: { gems: 10 } },
  { id: 'xg_8', unlock: 'xmas_gingerbread', reward: { coins: 400 } },
  { id: 'xg_9', reward: { gems: 15 } },
  { id: 'xg_10', reward: { coins: 1200 }, items: { bloodworm: 20 } },
  { id: 'xg_11', reward: { gems: 20 } },
  { id: 'xg_12', unlock: 'xmas_tree', reward: { gems: 25 } },
];

export const getGift = (id) => XMAS_GIFTS.find((g) => g.id === id);
