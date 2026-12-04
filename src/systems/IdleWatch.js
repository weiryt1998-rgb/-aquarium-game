/**
 * ตรวจว่าผู้เล่นยังอยู่หน้าเกมไหม (แตะ/คลิก/ขยับเมาส์/กดคีย์/เลื่อน)
 * เปิดเกมค้างไว้โดยไม่มีใครแตะนานเกิน pauseAfter วินาที → นับเป็น "ไม่อยู่" เหมือนปิดเกม:
 * Game หยุดเดินเวลาตู้ แล้วพอผู้เล่นกลับมาค่อยคิดช่วงที่หายไปแบบออฟไลน์ (ปลาหิวลงแต่ไม่ตาย)
 * (4 ธ.ค. 2026 ปลาตายยกตู้เพราะเปิดเกมค้างไว้ ~50 นาทีโดยไม่มีใครดูแล)
 */
export const ACTIVITY_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];

export class IdleWatch {
  /**
   * @param {{ pauseAfter: number, now?: () => number }} opts pauseAfter เป็นวินาที · now คืนเวลาเป็นมิลลิวินาที
   */
  constructor({ pauseAfter, now = () => performance.now() }) {
    this.pauseAfterMs = pauseAfter * 1000;
    this.now = now;
    this.lastActive = now();
    this.idle = false;
  }

  /** ผู้เล่นทำอะไรสักอย่าง → true ถ้าเพิ่งกลับมาจากช่วงไม่อยู่ (ผู้เรียกต้องคิดเวลาที่หยุดไว้) */
  activity() {
    this.lastActive = this.now();
    if (!this.idle) return false;
    this.idle = false;
    return true;
  }

  /** เรียกทุกเฟรม → true เฉพาะเฟรมแรกที่เพิ่งเข้าสู่ช่วงไม่อยู่ */
  check() {
    if (this.idle || this.now() - this.lastActive < this.pauseAfterMs) return false;
    this.idle = true;
    return true;
  }

  /** ติดตั้งตัวฟังบนหน้าเว็บ · onReturn ถูกเรียกเมื่อผู้เล่นกลับมาหลังช่วงไม่อยู่ */
  listen(target, onReturn) {
    const handler = () => this.activity() && onReturn();
    for (const type of ACTIVITY_EVENTS) target.addEventListener(type, handler, { passive: true, capture: true });
  }
}
