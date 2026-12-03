import { Panel } from '../Panel.js';
import { MISSIONS } from '../../data/missions.js';
import { CONFIG } from '../../config.js';
import { priceHtml } from '../helpers.js';
import { SEASONS, XMAS_GIFTS, seasonActive } from '../../data/events.js';
import { getDecorItem } from '../../data/decor.js';
import { getFood, CARE_ITEMS } from '../../data/food.js';
import { giftOpened, nextGift } from '../../shared/events.js';
import { todayKey } from '../../utils/math.js';

const itemIcon = (key) => getFood(key)?.icon ?? CARE_ITEMS.find((c) => c.id === key)?.icon ?? '📦';
const itemName = (key) => getFood(key)?.name ?? CARE_ITEMS.find((c) => c.id === key)?.name ?? key;

/** ข้อความของในกล่องของขวัญ (ใช้ทั้งในปฏิทินและ toast ตอนเปิด) */
export function giftText(gift) {
  const parts = [];
  if (gift.unlock) parts.push(`🎄 ${getDecorItem(gift.unlock)?.name ?? gift.unlock}`);
  if (gift.reward?.coins) parts.push(`🪙 ${gift.reward.coins.toLocaleString()}`);
  if (gift.reward?.gems) parts.push(`💎 ${gift.reward.gems}`);
  for (const [key, n] of Object.entries(gift.items ?? {})) parts.push(`${itemIcon(key)} ${itemName(key)} ×${n}`);
  return parts.join(' + ');
}

/** รางวัลประจำวัน + ภารกิจรายวัน + ความสำเร็จ */
export class MissionsPanel extends Panel {
  constructor(ui) {
    super(ui, { title: '🎯 ภารกิจและรางวัล', className: 'panel-missions' });
    this.tickTimer = 0;
  }

  #row(m) {
    const ms = this.game.missions;
    const p = ms.progress(m);
    const claimed = ms.isClaimed(m);
    const can = ms.canClaim(m);
    return `
      <div class="mission ${p >= m.target ? 'done' : ''} ${claimed ? 'claimed' : ''}">
        <span class="row-icon">${m.icon}</span>
        <div class="info">
          <b>${m.title}</b>
          <div class="progress"><i style="width:${(p / m.target) * 100}%"></i><span>${p}/${m.target}</span></div>
        </div>
        <div class="reward">${priceHtml(m.reward)}</div>
        <button class="${can ? 'btn-buy' : 'btn'}" data-action="claim" data-id="${m.id}" ${can ? '' : 'disabled'}>${claimed ? 'รับแล้ว ✓' : 'รับรางวัล'}</button>
      </div>`;
  }

  /** ปฏิทินกล่องของขวัญ 12 ใบ: เปิดแล้ว / ใบถัดไป (เปิดได้วันนี้หรือพรุ่งนี้) / ยังปิด */
  #giftCalendar(canDaily) {
    const data = this.game.state.data;
    const next = nextGift(data);
    const boxes = XMAS_GIFTS.map((g, i) => {
      const opened = giftOpened(data, g);
      const isNext = g === next;
      const cls = opened ? 'opened' : isNext ? (canDaily ? 'next ready' : 'next') : '';
      const face = opened ? (g.unlock ? '🎄' : '✨') : g.unlock ? '🌟' : '🎁';
      return `<div class="xmas-box ${cls} ${g.unlock ? 'special' : ''}" title="กล่องใบที่ ${i + 1}: ${giftText(g)}"><b>${i + 1}</b><span>${face}</span></div>`;
    }).join('');
    const status = !next
      ? 'เปิดครบทั้ง 12 กล่องแล้ว สุขสันต์วันคริสต์มาส! 🎅'
      : canDaily
        ? `วันนี้เปิดกล่องใบที่ ${XMAS_GIFTS.indexOf(next) + 1} ได้ — ข้างในมี ${giftText(next)}`
        : `พรุ่งนี้มาเปิดกล่องใบที่ ${XMAS_GIFTS.indexOf(next) + 1}: ${giftText(next)}`;
    return `<div class="xmas-calendar">${boxes}</div><p class="xmas-status">${status}</p>`;
  }

  render() {
    const ms = this.game.missions;
    ms.ensureDay();
    const canDaily = ms.canClaimDaily();
    const day = todayKey();
    const xmas = seasonActive('christmas', day);
    const giftLeft = xmas && nextGift(this.game.state.data);
    const season = SEASONS.christmas;
    const endText = new Date(`${season.end}T00:00:00`).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' });
    this.body.innerHTML = `
      <div class="daily-reward ${canDaily ? 'ready' : ''}">
        <span class="row-icon">🎁</span>
        <div class="info"><b>รางวัลประจำวัน${giftLeft ? ' + กล่องของขวัญ' : ''}</b><small>เข้าเกมทุกวันรับ ${priceHtml(CONFIG.dailyReward)}${giftLeft ? ' และเปิดกล่องของขวัญคริสต์มาสวันละ 1 ใบ' : ''}</small></div>
        <button class="${canDaily ? 'btn-buy' : 'btn'}" data-action="claim-daily" ${canDaily ? '' : 'disabled'}>${canDaily ? 'รับเลย!' : 'รับแล้ววันนี้'}</button>
      </div>
      ${
        xmas
          ? `<section class="xmas-event">
              <h3 class="section-title">${season.icon} ${season.name} <small>ถึง ${endText}</small></h3>
              ${this.#giftCalendar(canDaily)}
              <div class="list">${MISSIONS.filter((m) => m.season === 'christmas').map((m) => this.#row(m)).join('')}</div>
            </section>`
          : ''
      }
      <h3 class="section-title">ภารกิจประจำวัน <small>รีเซ็ตทุกเที่ยงคืน</small></h3>
      <div class="list">${MISSIONS.filter((m) => m.daily).map((m) => this.#row(m)).join('')}</div>
      <h3 class="section-title">ความสำเร็จ</h3>
      <div class="list">${MISSIONS.filter((m) => !m.daily && !m.season).map((m) => this.#row(m)).join('')}</div>`;
  }

  onAction(action, el) {
    const ms = this.game.missions;
    if (action === 'claim' && ms.claim(el.dataset.id)) {
      const m = MISSIONS.find((x) => x.id === el.dataset.id);
      this.ui.toast(`🎉 ได้รับรางวัล: ${m.title}`, 'success');
    } else if (action === 'claim-daily') {
      const res = ms.claimDaily();
      if (res?.gift) {
        const n = XMAS_GIFTS.indexOf(res.gift) + 1;
        this.ui.toast(`🎁 เปิดกล่องของขวัญใบที่ ${n}: ${giftText(res.gift)}${res.gift.unlock ? ' — ไปวางได้ที่โหมดตกแต่ง หมวด 🎄' : ''}`, 'success');
      } else if (res) {
        this.ui.toast('🎁 รับรางวัลประจำวันแล้ว เจอกันพรุ่งนี้!', 'success');
      }
    }
    this.render();
  }

  tick(dt) {
    this.tickTimer -= dt;
    if (this.tickTimer > 0) return;
    this.tickTimer = 1.5;
    this.render();
  }
}
