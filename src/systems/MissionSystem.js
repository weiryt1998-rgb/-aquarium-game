import { CONFIG } from '../config.js';
import { EV } from '../core/EventBus.js';
import { MISSIONS } from '../data/missions.js';
import { missionActive, openNextGift } from '../shared/events.js';
import { todayKey } from '../utils/math.js';

/** นับความคืบหน้าภารกิจจากเหตุการณ์ในเกม และจ่ายรางวัล */
export class MissionSystem {
  constructor(game) {
    this.game = game;
    this.byEvent = new Map();
    for (const m of MISSIONS) {
      if (!m.event) continue;
      if (!this.byEvent.has(m.event)) this.byEvent.set(m.event, []);
      this.byEvent.get(m.event).push(m);
    }
    this.gaugeTimer = 2;
    game.events.on('*', (event, payload) => this.#onEvent(event, payload));
    this.ensureDay();
  }

  get data() {
    return this.game.state.data.missions;
  }

  /** ขึ้นวันใหม่ → รีเซ็ตภารกิจรายวัน */
  ensureDay() {
    const today = todayKey();
    if (this.data.day === today) return;
    for (const m of MISSIONS) {
      if (!m.daily) continue;
      delete this.data.progress[m.id];
      delete this.data.claimed[m.id];
    }
    this.data.day = today;
  }

  progress(m) {
    const stored = this.data.progress[m.id] ?? 0;
    const live = m.gauge ? m.gauge(this.game.state.data) : 0;
    return Math.min(m.target, Math.max(stored, live));
  }

  isComplete(m) {
    return this.progress(m) >= m.target;
  }

  isClaimed(m) {
    return !!this.data.claimed[m.id];
  }

  /** ภารกิจที่แสดง/นับได้วันนี้ (ภารกิจเทศกาลเฉพาะช่วงเทศกาล) */
  isActive(m) {
    return missionActive(m, todayKey());
  }

  canClaim(m) {
    return this.isActive(m) && this.isComplete(m) && !this.isClaimed(m);
  }

  #onEvent(event, payload) {
    const list = this.byEvent.get(event);
    if (!list) return;
    this.ensureDay();
    for (const m of list) {
      if (!this.isActive(m)) continue; // ภารกิจเทศกาลนับเฉพาะช่วงเทศกาล (เหมือน shared/economy.js → bumpMissions)
      const before = this.data.progress[m.id] ?? 0;
      if (this.isClaimed(m) || before >= m.target) continue;
      const after = Math.min(m.target, before + (payload?.amount ?? 1));
      this.data.progress[m.id] = after;
      if (after >= m.target) this.#completed(m);
    }
  }

  #completed(m) {
    this.game.sound.play('mission');
    this.game.ui.toast(`🎯 ภารกิจสำเร็จ: ${m.title} — กดรับรางวัลที่ปุ่ม +`, 'success');
    this.game.events.emit(EV.MISSION_DONE, { mission: m });
  }

  update(dt) {
    this.gaugeTimer -= dt;
    if (this.gaugeTimer > 0) return;
    this.gaugeTimer = 2;
    this.ensureDay();
    for (const m of MISSIONS) {
      if (!m.gauge || !this.isActive(m) || this.isClaimed(m) || (this.data.progress[m.id] ?? 0) >= m.target) continue;
      if (m.gauge(this.game.state.data) >= m.target) {
        this.data.progress[m.id] = m.target;
        this.#completed(m);
      }
    }
  }

  claim(id) {
    const m = MISSIONS.find((x) => x.id === id);
    if (!m || !this.canClaim(m)) return false;
    this.data.claimed[m.id] = true;
    this.game.state.earn(m.reward);
    this.game.state.record({ type: 'claimMission', missionId: m.id });
    this.game.sound.play('buy');
    this.game.events.emit(EV.MISSION_CLAIMED, { mission: m });
    return true;
  }

  canClaimDaily() {
    return this.game.state.data.dailyRewardDay !== todayKey();
  }

  /**
   * รับรางวัลประจำวัน — ช่วงคริสต์มาสเปิดกล่องของขวัญถัดไปด้วย (กฎเดียวกับคำสั่ง claimDaily)
   * @returns {false | { gift: object|null }}
   */
  claimDaily() {
    if (!this.canClaimDaily()) return false;
    const state = this.game.state;
    const day = todayKey();
    state.data.dailyRewardDay = day;
    state.earn(CONFIG.dailyReward);
    const gift = openNextGift(state.data, day);
    if (gift) {
      this.game.events.emit(EV.CURRENCY, { coins: state.coins, gems: state.gems, reward: gift.reward });
      for (const key of Object.keys(gift.items ?? {})) this.game.events.emit(EV.INVENTORY, { key, count: state.itemCount(key) });
    }
    state.record({ type: 'claimDaily' });
    this.game.sound.play('buy');
    return { gift };
  }

  get claimableCount() {
    return MISSIONS.filter((m) => this.canClaim(m)).length + (this.canClaimDaily() ? 1 : 0);
  }
}
