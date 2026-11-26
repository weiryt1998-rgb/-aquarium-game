import './christmas.css';
import { ICONS } from '../ui/icons.js';

/**
 * 🎄 ธีมคริสต์มาส (ชั่วคราว) — ตกแต่งหน้าเข้าเกม/หน้าเริ่มเกม, HUD ระหว่างเล่น และห้องรอบตู้ (christmasRoom.js)
 *
 * ไม่แตะโค้ดเกมเลย: ใส่คลาส `christmas` ที่ <html> แล้วให้ christmas.css เปลี่ยนสี
 * + เติมฉากตกแต่ง (ฟ้าหิมะยามค่ำ จันทร์ เลื่อนกวางเรนเดียร์ เนินหิมะ ต้นสน กล่องของขวัญ) เป็น DOM ที่ pointer-events: none
 *
 * เปิดเองถึงวันที่ END (ปิดอัตโนมัติแม้ลืมลบ) · ทดสอบ: ?christmas=1 บังคับเปิด, ?christmas=0 บังคับปิด
 * เอาออกหลังเทศกาล: ลบโฟลเดอร์ src/seasonal/ และบรรทัด import ใน src/main.js
 */
const END = new Date(2026, 11, 27); // 27 ธ.ค. 2026 00:00 เวลาเครื่อง (เปิดถึงสิ้นวันที่ 26 ธ.ค.)

function enabled() {
  const force = new URLSearchParams(location.search).get('christmas');
  if (force === '1') return true;
  if (force === '0') return false;
  return Date.now() < END.getTime();
}

const TREE_FAVICON =
  "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🎄</text></svg>";

/** สุ่มแบบคงที่ (ฉากเหมือนเดิมทุกครั้งที่เปิด) */
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** เกล็ดหิมะ: วงกลมนุ่ม ๆ ปนเกล็ด ❄ บางเม็ด — ตำแหน่ง/ความเร็ว/ขนาดส่งผ่านตัวแปร CSS */
function snowflakes(count, seed, cls = '') {
  const rnd = seeded(seed);
  let out = '';
  for (let i = 0; i < count; i++) {
    const x = (rnd() * 100).toFixed(1);
    const size = (3 + rnd() * 6).toFixed(1);
    const dur = (9 + rnd() * 12).toFixed(1);
    const delay = (-rnd() * 20).toFixed(1);
    const sway = (10 + rnd() * 30).toFixed(0);
    const flake = i % 7 === 3;
    out += `<i class="xm-flake${flake ? ' xm-flake-star' : ''}" style="--x:${x}%;--s:${size}px;--d:${dur}s;--delay:${delay}s;--sway:${sway}px">${flake ? '❄' : ''}</i>`;
  }
  return `<div class="xm-snow ${cls}">${out}</div>`;
}

/** ต้นสนมีหิมะเกาะ (พิกัดใน viewBox ของเนินหิมะ) */
function pine(x, base, h, dark = false) {
  const w = h * 0.42;
  const fill = dark ? '#173d2c' : '#1f5a3a';
  const tiers = [0, 0.3, 0.56].map((t, i) => {
    const top = base - h + t * h;
    const bw = w * (0.62 + i * 0.22);
    const by = top + h * 0.42;
    return (
      `<path d="M${x} ${top.toFixed(1)} L${(x + bw).toFixed(1)} ${by.toFixed(1)} L${(x - bw).toFixed(1)} ${by.toFixed(1)} Z" fill="${fill}"/>` +
      `<path d="M${x} ${top.toFixed(1)} L${(x + bw * 0.55).toFixed(1)} ${(top + h * 0.22).toFixed(1)} Q${x} ${(top + h * 0.16).toFixed(1)} ${(x - bw * 0.55).toFixed(1)} ${(top + h * 0.22).toFixed(1)} Z" fill="#eef6ff"/>`
    );
  });
  return `<rect x="${x - h * 0.04}" y="${base - h * 0.04}" width="${h * 0.08}" height="${h * 0.1}" fill="#4a2f1e"/>${tiers.join('')}`;
}

/** กล่องของขวัญ (พิกัดใน viewBox ของเนินหิมะ) */
function gift(x, base, w, h, color, ribbon) {
  return `<g>
    <rect x="${x}" y="${base - h}" width="${w}" height="${h}" rx="2" fill="${color}"/>
    <rect x="${x - 2}" y="${base - h}" width="${w + 4}" height="${h * 0.24}" rx="2" fill="${color}"/>
    <rect x="${x - 2}" y="${base - h}" width="${w + 4}" height="${h * 0.24}" rx="2" fill="#fff" opacity=".16"/>
    <rect x="${x + w / 2 - 3}" y="${base - h}" width="6" height="${h}" fill="${ribbon}"/>
    <path d="M${x + w / 2} ${base - h} C${x + w / 2 - 14} ${base - h - 14} ${x + w / 2 - 18} ${base - h - 2} ${x + w / 2} ${base - h} C${x + w / 2 + 18} ${base - h - 2} ${x + w / 2 + 14} ${base - h - 14} ${x + w / 2} ${base - h} Z" fill="${ribbon}"/>
  </g>`;
}

/** เนินหิมะ + ต้นสน + บ้านหลังเล็กหน้าต่างมีไฟ + ของขวัญ (ล่างจอ ไม่บังโลโก้และปุ่ม) */
const HILLS_SVG = /* html */ `
  <svg class="xm-hills" viewBox="0 100 1200 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <path d="M0 192 Q160 152 330 184 T700 172 T1050 180 Q1130 166 1200 170 V300 H0 Z" fill="#c9dcf2"/>
    ${pine(90, 190, 80, true)}${pine(160, 184, 62, true)}${pine(760, 176, 66, true)}${pine(880, 182, 56, true)}${pine(1010, 182, 74, true)}${pine(1110, 168, 70, true)}
    <path d="M0 236 Q200 202 420 228 T820 218 T1200 226 V300 H0 Z" fill="#e8f1fb"/>
    <g class="xm-cabin" transform="translate(0 18)">
      <path d="M916 190 L976 146 L1036 190 Z" fill="#f4f8ff"/>
      <rect x="926" y="186" width="100" height="62" fill="#7a3b26"/>
      <path d="M916 192 L976 148 L1036 192" fill="none" stroke="#5a2a1a" stroke-width="5"/>
      <rect class="xm-window" x="944" y="202" width="26" height="24" rx="2" fill="#ffd77a"/>
      <path d="M957 202 V226 M944 214 H970" stroke="#7a3b26" stroke-width="2.5"/>
      <rect x="986" y="208" width="24" height="40" rx="2" fill="#4a2418"/>
      <rect x="996" y="134" width="14" height="30" fill="#6a3a2a"/>
      <rect x="993" y="130" width="20" height="7" rx="3" fill="#f4f8ff"/>
    </g>
    ${pine(250, 262, 136)}${pine(340, 258, 92)}${pine(610, 246, 70)}${pine(1140, 266, 128)}
    ${gift(400, 266, 46, 38, '#d63a3a', '#ffd35a')}${gift(452, 266, 32, 26, '#2f8f5a', '#f7f2e8')}${gift(380, 266, 22, 18, '#f2c14e', '#d63a3a')}
    <path d="M0 268 Q300 250 600 264 T1200 260 V300 H0 Z" fill="#f7fbff"/>
  </svg>`;

/** เลื่อนกวางเรนเดียร์ (เงาดำบินผ่านหน้าจันทร์) — วาดเองแบบเรียบ ๆ */
const SLEIGH_SVG = /* html */ `
  <svg class="xm-sleigh" viewBox="0 0 220 60" aria-hidden="true">
    <g fill="#16233f">
      ${[0, 44, 88]
        .map(
          (dx) => `<g transform="translate(${dx} 0)">
        <ellipse cx="22" cy="30" rx="15" ry="6"/>
        <path d="M34 27 L42 16 L45 18 L39 29 Z"/>
        <ellipse cx="45" cy="15" rx="5" ry="3.4"/>
        <path d="M43 12 L40 4 M40 4 L36 3 M40 4 L41 1 M46 11 L48 4 M48 4 L52 3 M48 4 L47 1" stroke="#16233f" stroke-width="1.6" fill="none" stroke-linecap="round"/>
        <path d="M11 33 L5 44 M15 34 L13 46 M29 34 L33 45 M33 33 L39 42" stroke="#16233f" stroke-width="2.2" stroke-linecap="round"/>
      </g>`,
        )
        .join('')}
      <path d="M8 31 L-4 31" stroke="#16233f" stroke-width="1.2"/>
      <path d="M132 30 H150" stroke="#16233f" stroke-width="1.2"/>
      <path d="M150 22 H200 Q210 22 208 34 L204 42 H156 Q148 42 150 30 Z"/>
      <path d="M150 48 H210 Q218 48 216 40" fill="none" stroke="#16233f" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M160 42 V48 M198 42 V48" stroke="#16233f" stroke-width="2.4"/>
      <circle cx="184" cy="14" r="8"/><path d="M176 20 H194 V24 H176 Z"/>
      <path d="M190 8 Q200 6 204 14 L196 13 Z"/>
      <ellipse cx="166" cy="18" rx="9" ry="7"/>
    </g>
  </svg>`;

/** ลูกบอลประดับต้นคริสต์มาสห้อยด้าย (แบบเดียวกับโคมห้อยของธีมลอยกระทง) */
const bauble = (cls) => /* html */ `
  <div class="xm-hang ${cls}" aria-hidden="true">
    <i class="xm-hang-thread"></i>
    <svg viewBox="0 0 40 50">
      <rect class="xm-hang-cap" x="15" y="0" width="10" height="7" rx="1.5"/>
      <circle class="xm-hang-body" cx="20" cy="27" r="18"/>
      <path class="xm-hang-band" d="M3.5 22 Q20 30 36.5 22 M2.5 31 Q20 39 37.5 31"/>
      <ellipse class="xm-hang-shine" cx="13" cy="19" rx="4.5" ry="6.5" transform="rotate(30 13 19)"/>
    </svg>
  </div>`;

/** ดาวห้อยด้าย */
const hangStar = (cls) => /* html */ `
  <div class="xm-hang xm-hang-star ${cls}" aria-hidden="true">
    <i class="xm-hang-thread"></i>
    <svg viewBox="0 0 40 40"><path class="xm-star-body" d="M20 2 L25 14 L38 15 L28 24 L31 37 L20 30 L9 37 L12 24 L2 15 L15 14 Z"/></svg>
  </div>`;

// ── ไอคอนธีมคริสต์มาส (แทนอีโมจิในแถบซ้าย ui/UI.js และโหลอาหารบนปุ่มให้อาหาร) ──

const icon = (body) => `<svg class="xm-icon" viewBox="0 0 48 48" aria-hidden="true">${body}</svg>`;

/** คุกกี้ขิงรูปคน (ปลากินได้) — ใช้ทั้งปุ่มอาหารในแถบซ้ายและปุ่มให้อาหาร */
const GINGERBREAD = icon(`
  <path d="M24 4 C30 4 33 8 33 12.5 C33 15 32 16.6 30.6 17.6 L40 19.5 C44 20.3 44 26 40 26.2 L32 26 L35 39 C36 43 31 45.5 29 41.5 L24 33 L19 41.5 C17 45.5 12 43 13 39 L16 26 L8 26.2 C4 26 4 20.3 8 19.5 L17.4 17.6 C16 16.6 15 15 15 12.5 C15 8 18 4 24 4 Z" fill="#c0732f" stroke="#7a4116" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M9 22.6 Q11 21.2 13 22.6 M35 22.6 Q37 21.2 39 22.6 M15.6 39.6 Q17.2 38 19 39.4 M29 39.4 Q30.8 38 32.4 39.6" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round"/>
  <circle cx="21" cy="11" r="1.4" fill="#3a1c08"/><circle cx="27" cy="11" r="1.4" fill="#3a1c08"/>
  <path d="M21 14.4 Q24 16.6 27 14.4" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round"/>
  <circle cx="24" cy="21.5" r="1.7" fill="#e8423a"/><circle cx="24" cy="26.5" r="1.7" fill="#3aa35a"/>`);

const SIDEBAR_ICONS = {
  // ปลาใส่หมวกซานต้า
  fish: icon(`
    <path d="M10 30 L2 22 L4 30 L2 38 Z" fill="#ffcf4a" stroke="#c45d00" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M8 30 C14 20 30 19 38 29 C30 39 14 39 8 30 Z" fill="#ff9f1c" stroke="#c45d00" stroke-width="1.5"/>
    <path d="M17 34 C20 37 25 37 27 34" fill="#ffcf4a" stroke="#c45d00" stroke-width="1.2"/>
    <circle cx="31" cy="28" r="1.9" fill="#2a1a08"/>
    <path d="M23 21.5 C24 12 31 7 41 8 C37 11 36 15 37 21 Z" fill="#e23b3b" stroke="#9e1e24" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M21 22.5 Q30 18 39 22" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
    <circle cx="41.5" cy="8" r="3.2" fill="#fff"/>
    <circle cx="44" cy="40" r="1.4" fill="#e6f2ff"/><circle cx="6" cy="12" r="1.2" fill="#e6f2ff"/><circle cx="14" cy="6" r="1.6" fill="#e6f2ff"/>`),
  // ต้นคริสต์มาสประดับ
  decor: icon(`
    <rect x="21" y="38" width="6" height="6" fill="#7a4a24"/>
    <path d="M24 8 L36 24 H30 L40 38 H8 L18 24 H12 Z" fill="#2f8f4a" stroke="#1b5e30" stroke-width="1.5" stroke-linejoin="round"/>
    <path d="M15 22 Q24 27 33 21 M12 33 Q24 38 36 32" fill="none" stroke="#ffd35a" stroke-width="1.6"/>
    <circle cx="20" cy="18" r="2" fill="#e8423a"/><circle cx="28" cy="25" r="2" fill="#4fa8ff"/><circle cx="17" cy="30" r="2" fill="#ffd35a"/><circle cx="31" cy="33" r="2" fill="#e8423a"/><circle cx="24" cy="31" r="1.6" fill="#f7f2e8"/>
    <path d="M24 1.5 L25.9 5.6 L30.3 6 L27 9 L28 13.4 L24 11.1 L20 13.4 L21 9 L17.7 6 L22.1 5.6 Z" fill="#ffd35a" stroke="#c48a10" stroke-width="1"/>`),
  food: GINGERBREAD,
  // ร้านค้าตลาดคริสต์มาส: กันสาดแดงขาว พวงหรีด ไฟประดับ
  shop: icon(`
    <rect x="7" y="17" width="3" height="27" fill="#8a5a2b"/><rect x="38" y="17" width="3" height="27" fill="#8a5a2b"/>
    <path d="M3 12 L8 4 H40 L45 12 Z" fill="#f4f8ff"/>
    <path d="M2 6 Q4 3 8 4 M40 4 Q44 3 46 6" fill="none" stroke="#f4f8ff" stroke-width="2.4" stroke-linecap="round"/>
    <g>${[0, 1, 2, 3, 4, 5]
      .map((i) => {
        const x = 3 + i * 7;
        const c = i % 2 ? '#f7f2e8' : '#d63a3a';
        return `<rect x="${x}" y="12" width="7" height="6" fill="${c}"/><circle cx="${x + 3.5}" cy="18" r="3.5" fill="${c}"/>`;
      })
      .join('')}</g>
    <circle cx="24" cy="29" r="6.5" fill="none" stroke="#2f8f4a" stroke-width="3.4"/>
    <circle cx="20" cy="25" r="1.3" fill="#e8423a"/><circle cx="28.4" cy="26.6" r="1.3" fill="#e8423a"/><circle cx="22" cy="34.6" r="1.3" fill="#e8423a"/>
    <path d="M21 34.5 L24 31.6 L27 34.5 L25.2 38 L24 35.6 L22.8 38 Z" fill="#d63a3a"/>
    <rect x="4" y="37" width="40" height="8" rx="2" fill="#c98a3e" stroke="#7a4a1a" stroke-width="1.2"/>
    <circle cx="11" cy="41" r="1.5" fill="#ffd35a"/><circle cx="18" cy="41" r="1.5" fill="#4fa8ff"/><circle cx="30" cy="41" r="1.5" fill="#e8423a"/><circle cx="37" cy="41" r="1.5" fill="#7cc04a"/>`),
  // ทานตะวันในกระถาง ผูกโบว์ ใบฮอลลี่
  garden: icon(`
    <path d="M24 30 V16" stroke="#3f8a3a" stroke-width="2.2"/>
    <ellipse cx="18.5" cy="25" rx="5" ry="2.2" fill="#4f9a3e" transform="rotate(-30 18.5 25)"/>
    <path d="M10 30 H38 L35 45 H13 Z" fill="#c8623a" stroke="#8a3c20" stroke-width="1.4" stroke-linejoin="round"/>
    <rect x="9" y="29" width="30" height="4" rx="1.5" fill="#d63a3a"/>
    <path d="M24 31 C19 27 15 29 17 33 C19 35 22 33 24 31 C26 33 29 35 31 33 C33 29 29 27 24 31 Z" fill="#e8423a" stroke="#9e1e24" stroke-width="1"/>
    <path d="M13 40 Q9 36 13 34 Q12 37 16 37 Q14 39 13 40 Z" fill="#2f7a35"/><path d="M15 41 Q19 38 18 35 Q16 38 13 37 Q15 39 15 41 Z" fill="#3f9442"/>
    <circle cx="15.5" cy="38" r="1.4" fill="#e8423a"/><circle cx="13.5" cy="39.4" r="1.2" fill="#e8423a"/>
    <g fill="#ffcf2a" stroke="#d68f00" stroke-width=".8">${[0, 45, 90, 135, 180, 225, 270, 315]
      .map((a) => `<ellipse cx="24" cy="6.5" rx="2.4" ry="4.4" transform="rotate(${a} 24 12)"/>`)
      .join('')}</g>
    <circle cx="24" cy="12" r="4" fill="#7a4a1a"/>
    <path d="M17 6.5 Q19 4 22 5 M27 4.5 Q30 4 32 6.5" fill="none" stroke="#f4f8ff" stroke-width="2" stroke-linecap="round"/>`),
};

function themeSidebar(uiRoot) {
  for (const btn of uiRoot.querySelectorAll('.sidebar button[data-action]:not([data-xm])')) {
    const svg = SIDEBAR_ICONS[btn.dataset.action];
    const ico = btn.querySelector('.ico');
    btn.dataset.xm = '';
    if (svg && ico) ico.innerHTML = svg;
  }
}

/** ฉากเต็มจอบนหน้าเข้าสู่ระบบ / หน้าเริ่มเกม (อยู่หลังโลโก้และปุ่ม) */
const SCENE_HTML = /* html */ `
  <div class="xm-scene" aria-hidden="true">
    <div class="xm-stars"></div>
    <div class="xm-moon"></div>
    ${SLEIGH_SVG}
    ${bauble('xm-hang-1')}${hangStar('xm-hang-2')}${bauble('xm-hang-3')}
    ${HILLS_SVG}
    ${snowflakes(42, 11)}
  </div>`;

/** ของตกแต่งระหว่างเล่น — อยู่ระหว่างตู้ปลา (canvas) กับ HUD จึงไม่บังปุ่ม และไม่ติดในภาพถ่ายตู้ */
const AMBIENT_HTML = /* html */ `
  <div class="xm-ambient" aria-hidden="true">
    <div class="xm-vignette"></div>
    ${bauble('xm-hang-game xm-hang-game-l')}${hangStar('xm-hang-game xm-hang-game-m')}${bauble('xm-hang-game xm-hang-game-r')}
    ${snowflakes(16, 29, 'xm-snow-game')}
  </div>`;

function decorateStartScreens(uiRoot) {
  for (const screen of uiRoot.querySelectorAll(':scope > .start-screen')) {
    if (!screen.querySelector(':scope > .xm-scene')) screen.insertAdjacentHTML('afterbegin', SCENE_HTML);
  }
}

if (enabled()) {
  document.documentElement.classList.add('christmas');
  document.querySelector('link[rel="icon"]')?.setAttribute('href', TREE_FAVICON);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#0c1f33');
  // ui/UI.js สร้าง HUD ทีหลังโมดูลนี้ → เปลี่ยนไอคอนในตาราง ICONS ได้ก่อนถูกใช้
  ICONS.jar = GINGERBREAD;

  const uiRoot = document.getElementById('ui');
  uiRoot?.insertAdjacentHTML('beforebegin', AMBIENT_HTML);
  if (uiRoot) {
    // หน้าเข้าสู่ระบบ (cloud/AuthScreen.js), หน้าเริ่มเกม (ui/StartScreen.js) และ HUD ถูกสร้างใหม่ทีหลัง → ตามไปเติมฉาก/ไอคอน
    const decorate = () => {
      decorateStartScreens(uiRoot);
      themeSidebar(uiRoot);
    };
    decorate();
    new MutationObserver(decorate).observe(uiRoot, { childList: true });
  }
  // ของตกแต่ง 3 มิติในห้อง (ต้นคริสต์มาส ของขวัญ ไฟประดับ ดาว/ลูกบอลห้อยเพดาน) — โหลดแยกไม่ให้หน้าเข้าสู่ระบบช้าลง
  import('./christmasRoom.js').catch((err) => console.warn('โหลดของตกแต่งคริสต์มาสไม่สำเร็จ', err));
}
