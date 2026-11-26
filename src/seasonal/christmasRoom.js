import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Room } from '../world/Room.js';
import { getSoftGlowTexture } from '../render/textures.js';

/**
 * 🎄 ของตกแต่งคริสต์มาสในห้องรอบตู้ (ชั่วคราว — โหลดจาก christmas.js เฉพาะช่วงเทศกาล)
 * ต้นคริสต์มาสข้างตู้ (ลูกบอล สายรุ้ง ไฟกะพริบ ดาวเรืองแสง) · กล่องของขวัญใต้ต้น/บนโต๊ะ/ข้างตู้ไม้
 * ไฟประดับใต้ชั้นวาง · ดาวและลูกบอลห้อยเพดานแกว่งเบา ๆ · ลูกบอลประดับลอยบนผิวน้ำในตู้
 *
 * ไม่แก้ world/Room.js: ต่อท้าย Room.build() ให้ใส่ของเพิ่มเข้า room.group → ถูกล้างพร้อมห้องตอนเปลี่ยนตู้
 * ทำแบบเดียวกับห้อง: รูปทรงพื้นฐาน + vertex color รวมเป็น mesh ตามวัสดุ ไม่มีไฟเพิ่ม (แสงไฟเป็นแผ่นเรืองแสง)
 */

const FLOOR = -9; // ตรงกับ world/Room.js
const TABLE_TOP = -0.32;
const CEIL = FLOOR + 52;

const NEEDLE_DARK = new THREE.Color('#123f26');
const NEEDLE_LIGHT = new THREE.Color('#2f8a4a');
const BAUBLE_COLORS = ['#d63a3a', '#f2c14e', '#3f7fd8', '#e6e9f0', '#c42a6a'];
const BULB_COLORS = ['#ffd36b', '#ff6b5a', '#7fd0ff', '#9cff8a', '#fff1c2'];
const GIFT_COLORS = [
  ['#d63a3a', '#ffd35a'],
  ['#2f8f5a', '#f7f2e8'],
  ['#3f6fc8', '#e6e9f0'],
  ['#f2c14e', '#c42a2a'],
  ['#f7f2e8', '#d63a3a'],
  ['#8a3fa8', '#ffd35a'],
];

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _v = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const SHINE = new THREE.Vector3(-0.45, 0.6, 0.65).normalize();
const WHITE = new THREE.Color('#ffffff');

/** ชิ้นส่วนทาสีด้วย vertex color แล้วรวมเป็น mesh เดียว (แบบ Batch ใน world/Room.js) — color ฟังก์ชันได้พิกัดของชิ้นก่อนย้าย */
class Parts {
  constructor({ uv = false } = {}) {
    this.uv = uv;
    this.geos = [];
  }

  add(geo, color, [x, y, z] = [0, 0, 0], { rot = [0, 0, 0], scale = [1, 1, 1] } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    if (!this.uv) g.deleteAttribute('uv');
    if (g.attributes.normal === undefined) g.computeVertexNormals();
    const pos = g.attributes.position;
    const col = new Float32Array(pos.count * 3);
    if (typeof color !== 'function') _c.set(color);
    for (let i = 0; i < pos.count; i++) {
      const c = typeof color === 'function' ? color(pos.getX(i), pos.getY(i), pos.getZ(i), _c) : _c;
      col.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.applyMatrix4(_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rot[0], rot[1], rot[2])), _s.set(scale[0], scale[1], scale[2])));
    this.geos.push(g);
    return this;
  }

  /** สร้างชิ้นส่วนในพิกัดของตัวเอง (fn) แล้วย้ายทั้งชุดไปวางที่ pos หมุนรอบแกนตั้ง rotY */
  place(pos, rotY, fn) {
    const local = new Parts({ uv: this.uv });
    fn(local);
    _m.compose(_p.set(pos[0], pos[1], pos[2]), _q.setFromAxisAngle(UP, rotY), _s.set(1, 1, 1));
    for (const g of local.geos) this.geos.push(g.applyMatrix4(_m));
    return this;
  }

  mesh(material) {
    if (!this.geos.length) return null;
    const geo = mergeGeometries(this.geos);
    for (const g of this.geos) g.dispose();
    this.geos = [];
    return new THREE.Mesh(geo, material);
  }
}

/** สุ่มแบบคงที่ (ห้องหน้าตาเหมือนเดิมทุกครั้งที่สร้าง) */
function seeded(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/** หมุนให้แผ่นแสงเรืองหันไปทางกล้อง (กล้องอยู่ด้านหน้าตู้ทาง +z) */
const faceCamera = (x, z, camZ) => Math.atan2(-x, camZ - z);

/** ทาสีลูกบอลประดับ: สีเดิม + จุดสะท้อนแสงด้านบนซ้ายหน้า (เงาวาวแบบแก้ว) */
const shiny = (color, rad) => {
  const base = new THREE.Color(color);
  return (px, py, pz, c) => {
    const k = _v.set(px, py, pz).divideScalar(rad).dot(SHINE);
    c.copy(base).multiplyScalar(0.55 + 0.45 * Math.max(0, k + 0.3));
    if (k > 0.82) c.lerp(WHITE, (k - 0.82) / 0.18);
    return c;
  };
};

/** ดาว 5 แฉกหนาเล็กน้อย จุดกึ่งกลางที่ (0, 0, 0) หันหน้าทาง +z */
function starGeometry(r, depth) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    if (i === 0) shape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
    else shape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: depth * 0.4, bevelSize: r * 0.06, bevelSegments: 1 });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

// ── ต้นคริสต์มาส ────────────────────────────────────────────────

/**
 * ต้นสน 5 ชั้น ฐานที่ (x, y, z) สูงประมาณ H: ลูกบอลประดับ สายรุ้งสีทองพันรอบ ไฟดวงเล็ก (กะพริบสลับ 2 ชุด) ดาวบนยอด
 * P = { solid, glow, halo, lightsA, lightsB, star }
 */
function christmasTree(P, [x, y, z], H, camZ, seed) {
  const rnd = seeded(seed);
  const trunkH = H * 0.12;
  P.solid.add(new THREE.CylinderGeometry(H * 0.045, H * 0.055, trunkH, 10), '#5a3a22', [x, y + trunkH / 2, z]);
  // กระถางไม้ใต้ต้น
  P.solid.add(new THREE.CylinderGeometry(H * 0.11, H * 0.09, H * 0.07, 16), '#8a2a22', [x, y + H * 0.035, z]);
  P.solid.add(new THREE.CylinderGeometry(H * 0.115, H * 0.115, H * 0.015, 16), '#f2c14e', [x, y + H * 0.068, z]);

  const base = y + H * 0.1;
  const tiers = [];
  for (let k = 0; k < 5; k++) {
    const r = H * 0.3 * (1 - k * 0.17);
    const h = H * 0.3 * (1 - k * 0.1);
    const y0 = base + k * H * 0.15;
    tiers.push({ r, h, y0 });
    P.solid.add(
      new THREE.ConeGeometry(r, h, 28, 3),
      (px, py, pz, c) => {
        const needles = 0.82 + 0.18 * Math.abs(Math.sin(9 * Math.atan2(pz, px)));
        return c.copy(NEEDLE_DARK).lerp(NEEDLE_LIGHT, THREE.MathUtils.clamp(py / h + 0.5, 0, 1) * 0.85).multiplyScalar(needles);
      },
      [x, y0 + h / 2, z],
      { rot: [0, k * 0.4, 0] },
    );
  }
  const top = base + 4 * H * 0.15 + tiers[4].h;

  /** จุดบนผิวกรวยชั้น k: t = 0 ยอดกรวย → 1 ขอบล่าง, a = มุมรอบต้น (0 = หันหากล้อง) */
  const onTier = (k, t, a, out = 0) => {
    const { r, h, y0 } = tiers[k];
    const rr = r * t + out;
    return [x + Math.sin(a) * rr, y0 + h - t * h, z + Math.cos(a) * rr];
  };

  // ลูกบอลประดับ: ส่วนใหญ่อยู่ด้านที่หันหากล้อง
  for (let k = 0; k < 5; k++) {
    const n = 8 - k;
    for (let i = 0; i < n; i++) {
      const a = (rnd() - 0.5) * (i % 3 === 2 ? Math.PI * 2 : 2.4);
      const t = 0.62 + rnd() * 0.33;
      const br = H * (0.022 + rnd() * 0.01);
      const color = BAUBLE_COLORS[(i + k * 2) % BAUBLE_COLORS.length];
      const p = onTier(k, t, a, br * 0.6);
      p[1] -= br * 0.6;
      P.solid.add(new THREE.SphereGeometry(br, 12, 9), shiny(color, br), p);
      P.solid.add(new THREE.CylinderGeometry(br * 0.3, br * 0.3, br * 0.35, 6), '#d8b450', [p[0], p[1] + br * 1.05, p[2]]);
    }
  }

  // สายรุ้งสีทองพันวนเป็นเกลียวรอบต้น + ไฟดวงเล็กเรียงตามเกลียวอีกเส้น
  const spiral = (s, turns, phase, out) => {
    const k = Math.min(4, Math.floor(s * 5));
    const t = 0.35 + 0.6 * ((s * 5) % 1);
    return onTier(k, t, phase + s * turns * Math.PI * 2, out);
  };
  const tinsel = [];
  for (let i = 0; i <= 120; i++) tinsel.push(new THREE.Vector3(...spiral(i / 120, 4, 0.8, H * 0.012)));
  P.solid.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tinsel), 240, H * 0.008, 5), '#e8c25a');

  const bulbs = 42;
  for (let i = 0; i < bulbs; i++) {
    const s = (i + 0.5) / bulbs;
    const a = 2.6 + s * 5 * Math.PI * 2;
    const p = spiral(s, 5, 2.6, H * 0.014);
    const color = BULB_COLORS[i % BULB_COLORS.length];
    P.glow.add(new THREE.SphereGeometry(H * 0.011, 6, 5), color, p);
    // ไฟด้านหลังต้นไม่ต้องมีแสงเรือง (ถูกบังอยู่แล้ว)
    if (Math.cos(a) > -0.2) {
      (i % 2 ? P.lightsA : P.lightsB).add(new THREE.PlaneGeometry(H * 0.09, H * 0.09), color, [p[0], p[1], p[2] + H * 0.02], {
        rot: [0, faceCamera(p[0], p[2], camZ), 0],
      });
    }
  }

  // ดาวบนยอด (เรืองแสง) + แสงรอบดาว
  const starY = top + H * 0.035;
  P.star.add(starGeometry(H * 0.055, H * 0.02), '#ffd84a', [x, starY, z], { rot: [0, faceCamera(x, z, camZ), 0] });
  P.halo.add(new THREE.PlaneGeometry(H * 0.5, H * 0.5), '#9a7420', [x, starY, z + H * 0.05], { rot: [0, faceCamera(x, z, camZ), 0] });
  // แสงไฟจากต้นตกกระทบพื้น
  P.halo.add(new THREE.PlaneGeometry(H * 0.9, H * 0.6), '#3a2a10', [x, y + 0.05, z + H * 0.12], { rot: [-Math.PI / 2, 0, 0] });
  return { top: starY, r: tiers[0].r };
}

// ── กล่องของขวัญ ───────────────────────────────────────────────

/** กล่องของขวัญผูกริบบิ้น + โบว์ (ฐานที่ pos) */
function gift(P, pos, [w, h, d], rotY, [color, ribbon]) {
  P.solid.place(pos, rotY, (p) => {
    p.add(new THREE.BoxGeometry(w, h * 0.86, d), color, [0, h * 0.43, 0]);
    const lid = new THREE.Color(color).lerp(WHITE, 0.12);
    p.add(new THREE.BoxGeometry(w * 1.06, h * 0.16, d * 1.06), lid, [0, h * 0.92, 0]);
    p.add(new THREE.BoxGeometry(w * 0.14, h * 1.01, d * 1.08), ribbon, [0, h * 0.5, 0]);
    p.add(new THREE.BoxGeometry(w * 1.08, h * 1.01, d * 0.14), ribbon, [0, h * 0.5, 0]);
    const s = Math.min(w, d);
    for (const side of [-1, 1]) {
      p.add(new THREE.TorusGeometry(s * 0.14, s * 0.045, 6, 14), ribbon, [side * s * 0.15, h + s * 0.1, 0], { rot: [0, 0, side * 0.5], scale: [1.2, 0.8, 1] });
    }
    p.add(new THREE.SphereGeometry(s * 0.07, 8, 6), ribbon, [0, h + s * 0.04, 0]);
  });
}

// ── ไฟประดับ + ของห้อยเพดาน ────────────────────────────────────

/** ไฟประดับดวงเล็กหลากสี ขึงใต้ชั้นวางของเหนือตู้ (ตำแหน่งเดียวกับไฟประดับของธีมลอยกระทง) */
function fairyLights(P, R) {
  const half = R.W + 4;
  const z = R.back + 2.5;
  // ชิดใต้ชั้นวาง (ขอบล่าง h + 5.75) ให้พ้นขอบบนตู้ในมุมกล้องหลัก
  const yEnd = R.h + 5.65;
  const sag = 0.7;
  const at = (t) => new THREE.Vector3(-half + 2 * half * t, yEnd - sag * 4 * t * (1 - t), z);
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at(i / 12)));
  P.solid.add(new THREE.TubeGeometry(curve, 48, 0.035, 5), '#1f3a24');
  const count = Math.round(half / 0.7);
  for (let i = 1; i < count; i++) {
    const p = at(i / count);
    const color = BULB_COLORS[i % BULB_COLORS.length];
    P.glow.add(new THREE.SphereGeometry(0.13, 8, 6), color, [p.x, p.y - 0.16, p.z + 0.02], { scale: [1, 1.3, 1] });
    (i % 2 ? P.lightsA : P.lightsB).add(new THREE.PlaneGeometry(1.1, 1.1), color, [p.x, p.y - 0.16, p.z + 0.2]);
  }
}

/** ดาวและลูกบอลประดับห้อยด้ายจากเพดาน แกว่งเบา ๆ (คนละกลุ่มเพื่อแกว่งแยกกัน) */
function hangingOrnaments(group, R, camZ) {
  const starMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const ballMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const haloMat = new THREE.MeshBasicMaterial({
    map: getSoftGlowTexture(),
    vertexColors: true,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const threadMat = new THREE.LineBasicMaterial({ color: '#e8dcc0', transparent: true, opacity: 0.45, fog: false });
  const base = Math.max(R.W, 7.5);
  const spots = [
    [-(base + 2.2), R.h + 10.5, 1.15],
    [-(base + 4.8), R.h + 7.8, 0.9],
    [-(base + 1), R.h + 13.8, 0.8],
    [base + 2.4, R.h + 11, 1.1],
    [base + 5, R.h + 8.2, 0.85],
    [base + 1.6, R.h + 14.2, 0.75],
  ];
  spots.forEach(([x, y, s], i) => {
    const isStar = i % 2 === 0;
    const body = new Parts();
    const halo = new Parts({ uv: true });
    let mat;
    let haloColor;
    if (isStar) {
      body.add(starGeometry(0.9, 0.28), (px, py, pz, c) => c.set('#ffd84a').lerp(WHITE, Math.max(0, pz) * 0.9), [0, 0, 0]);
      mat = starMat;
      haloColor = '#8a6a1c';
    } else {
      const color = BAUBLE_COLORS[(i * 2) % BAUBLE_COLORS.length];
      body.add(new THREE.SphereGeometry(0.75, 18, 14), shiny(color, 0.75), [0, 0, 0]);
      body.add(new THREE.CylinderGeometry(0.22, 0.22, 0.26, 10), '#d8b450', [0, 0.82, 0]);
      body.add(new THREE.TorusGeometry(0.1, 0.03, 5, 10), '#d8b450', [0, 1.0, 0]);
      // แถบลายทองรอบลูกบอล
      body.add(new THREE.TorusGeometry(0.76, 0.04, 5, 32), '#f2d27a', [0, 0.1, 0], { rot: [Math.PI / 2, 0, 0] });
      mat = ballMat;
      haloColor = new THREE.Color(color).multiplyScalar(0.45);
    }
    halo.add(new THREE.PlaneGeometry(4, 4), haloColor, [0, 0, -0.4]);

    const pivot = new THREE.Group();
    pivot.position.set(x, CEIL, R.back + 4.5 + (i % 3) * 0.8);
    const drop = y - CEIL;
    const orn = new THREE.Group();
    orn.position.y = drop;
    orn.scale.setScalar(s);
    const bodyMesh = body.mesh(mat);
    const haloMesh = halo.mesh(haloMat);
    haloMesh.renderOrder = 1;
    haloMesh.rotation.y = faceCamera(x, R.back, camZ);
    orn.add(bodyMesh, haloMesh);
    const thread = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, drop + (isStar ? 0.9 : 1.1) * s, 0)]), threadMat);
    const phase = i * 1.7;
    bodyMesh.onBeforeRender = () => {
      const t = performance.now() / 1000;
      pivot.rotation.z = Math.sin(t * 0.8 + phase) * 0.025;
      // ดาวหมุนกลับไปกลับมา (ไม่หมุนจนเห็นแต่สันบาง ๆ) · ลูกบอลอยู่นิ่งให้จุดสะท้อนแสงไม่หมุนตาม
      if (isStar) bodyMesh.rotation.y = Math.sin(t * 0.5 + phase) * 0.6;
    };
    pivot.add(thread, orn);
    group.add(pivot);
  });
}

// ── พวงมาลัยบนขอบหน้าตู้ ───────────────────────────────────────

/**
 * พวงมาลัยใบสนวางบนขอบบนด้านหน้าตู้ (เห็นชัดในมุมกล้องหลักตอนเล่น) วกเข้าด้านข้างเล็กน้อย
 * ไฟดวงเล็กกะพริบ · ลูกบอลจิ๋ว · สร้อยลูกปัดทองห้อยเป็นโค้งหน้ากระจกเหนือผิวน้ำ · โบว์แดงที่มุมหน้า
 * ขอบฝาตู้ (world/Aquarium.js rim): ตู้ธรรมดาสูง 0.22 หนา ~0.16 · ตู้พรีเมียม (มี trim) สูง 0.34 หนา ~0.2 — วางพวงมาลัยกลางขอบหน้า
 */
function tankGarland(P, { w, d, h }, premium) {
  const rnd = seeded(11);
  const lidH = premium ? 0.34 : 0.22;
  const rimT = premium ? 0.2 : 0.16;
  const gy = h - 0.05 + lidH + 0.07;
  const fz = d / 2 + rimT / 2;
  const side = Math.min(1.4, d * 0.25);
  const hw = w / 2 + 0.12;
  // เส้นทาง: ด้านข้างซ้าย (ลึกเข้าไป side) → มุมหน้าซ้าย → หน้า → มุมหน้าขวา → ด้านข้างขวา
  const path = new THREE.CatmullRomCurve3(
    [
      [-hw, gy, fz - side],
      [-hw, gy, fz - side * 0.3],
      [-hw + 0.15, gy, fz],
      ...Array.from({ length: 9 }, (_, i) => [-hw + 0.6 + ((2 * hw - 1.2) * i) / 8, gy + (i % 2 ? 0.02 : -0.02), fz]),
      [hw - 0.15, gy, fz],
      [hw, gy, fz - side * 0.3],
      [hw, gy, fz - side],
    ].map((p) => new THREE.Vector3(...p)),
  );
  const len = path.getLength();
  P.solid.add(new THREE.TubeGeometry(path, Math.round(len * 6), 0.1, 6), NEEDLE_DARK);
  // พุ่มใบสน: ก้อนเหลี่ยมเล็ก ๆ ไล่เฉดเขียวเรียงตามเส้น + เข็มสนแหลมยื่นออก
  const tufts = Math.round(len / 0.11);
  for (let i = 0; i < tufts; i++) {
    const p = path.getPointAt(i / tufts);
    const shade = new THREE.Color().copy(NEEDLE_DARK).lerp(NEEDLE_LIGHT, 0.25 + rnd() * 0.65);
    const s = 0.13 + rnd() * 0.07;
    P.solid.add(new THREE.IcosahedronGeometry(s, 0), shade, [p.x + (rnd() - 0.5) * 0.1, p.y + (rnd() - 0.3) * 0.12, p.z + (rnd() - 0.4) * 0.14], {
      rot: [rnd() * 3, rnd() * 3, rnd() * 3],
      scale: [1, 0.75, 1],
    });
    const a = rnd() * Math.PI * 2;
    P.solid.add(new THREE.ConeGeometry(0.035, 0.32, 4), NEEDLE_LIGHT, [p.x, p.y + 0.04, p.z + 0.04], { rot: [Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2] });
  }
  // ไฟดวงเล็ก (แสงเรืองกะพริบสลับ 2 ชุด) — เฉพาะช่วงด้านหน้า
  const bulbs = Math.max(8, Math.round((2 * hw) / 0.5));
  for (let i = 0; i < bulbs; i++) {
    const t = 0.1 + (0.8 * (i + 0.5)) / bulbs;
    const p = path.getPointAt(t);
    const color = BULB_COLORS[i % BULB_COLORS.length];
    const pos = [p.x, p.y + 0.1 + (i % 2) * 0.06, p.z + 0.17];
    P.glow.add(new THREE.SphereGeometry(0.065, 8, 6), color, pos, { scale: [1, 1.35, 1] });
    (i % 2 ? P.lightsA : P.lightsB).add(new THREE.PlaneGeometry(0.62, 0.62), color, [pos[0], pos[1], pos[2] + 0.08]);
  }
  // ลูกบอลจิ๋ว + สร้อยลูกปัดทองห้อยเป็นโค้งระหว่างลูกบอล (โค้งต่ำสุดยังสูงกว่าผิวน้ำ)
  const hooks = Math.max(3, Math.round((2 * hw) / 2.6));
  const hookAt = (j) => path.getPointAt(0.12 + (0.76 * j) / hooks);
  for (let j = 0; j <= hooks; j++) {
    const p = hookAt(j);
    const br = 0.12;
    const color = BAUBLE_COLORS[j % BAUBLE_COLORS.length];
    P.solid.add(new THREE.SphereGeometry(br, 12, 9), shiny(color, br), [p.x, p.y - 0.2, p.z + 0.16]);
    P.solid.add(new THREE.CylinderGeometry(br * 0.35, br * 0.35, br * 0.4, 6), '#d8b450', [p.x, p.y - 0.2 + br * 1.05, p.z + 0.16]);
    if (j === hooks) break;
    const q = hookAt(j + 1);
    const swag = [];
    for (let k = 0; k <= 16; k++) {
      const u = k / 16;
      swag.push(new THREE.Vector3(THREE.MathUtils.lerp(p.x, q.x, u), gy - 0.12 - 0.3 * 4 * u * (1 - u), fz + 0.2));
    }
    const curve = new THREE.CatmullRomCurve3(swag);
    P.solid.add(new THREE.TubeGeometry(curve, 24, 0.018, 4), '#e8c25a');
    for (let k = 1; k < 12; k++) {
      const b = curve.getPointAt(k / 12);
      P.solid.add(new THREE.SphereGeometry(0.045, 6, 4), '#f2d27a', [b.x, b.y, b.z]);
    }
  }
  // โบว์แดงที่มุมหน้าทั้งสองข้าง
  for (const sx of [-1, 1]) {
    P.solid.place([sx * (hw - 0.05), gy + 0.05, fz + 0.22], 0, (p) => {
      for (const s of [-1, 1]) {
        p.add(new THREE.TorusGeometry(0.17, 0.06, 6, 14), '#c8202c', [s * 0.17, 0.06, 0], { rot: [0, 0, s * 0.45], scale: [1.25, 0.8, 0.6] });
        p.add(new THREE.BoxGeometry(0.09, 0.42, 0.03), '#b81a26', [s * 0.1, -0.22, 0], { rot: [0, 0, s * 0.32] });
      }
      p.add(new THREE.SphereGeometry(0.08, 8, 6), '#e0303a', [0, 0.04, 0.02]);
    });
  }
}

// ── ลูกบอลประดับลอยบนผิวน้ำในตู้ ───────────────────────────────

const glowMaterial = () =>
  new THREE.MeshBasicMaterial({
    map: getSoftGlowTexture(),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });

/**
 * ลูกบอลประดับลอยวนตามกระแสน้ำบนผิวน้ำในตู้ — ทุกลูกอยู่บนวงรีเดียวกัน เว้นระยะเท่ากัน จึงไม่ชนกันและไม่ชนกระจก
 * จำนวน/ขนาดตามขนาดตู้ (ตู้เริ่มต้น 3 ลูก ตู้ใหญ่สุด 6 ลูก) · จมน้ำราวครึ่งลูก โยกขึ้นลงเบา ๆ
 */
function floatingBaubles(group, { w, d, h, waterTop = h - 0.45 }) {
  const r = THREE.MathUtils.clamp(d * 0.04, 0.24, 0.38);
  const count = THREE.MathUtils.clamp(Math.round(w / 4), 3, 6);
  const A = w / 2 - r - 0.6;
  const B = d / 2 - r - 0.5;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
  for (let i = 0; i < count; i++) {
    const color = BAUBLE_COLORS[i % BAUBLE_COLORS.length];
    const P = new Parts();
    P.add(new THREE.SphereGeometry(r, 16, 12), shiny(color, r));
    P.add(new THREE.CylinderGeometry(r * 0.3, r * 0.3, r * 0.32, 8), '#d8b450', [0, r * 1.05, 0]);
    P.add(new THREE.TorusGeometry(r * 0.13, r * 0.04, 5, 10), '#d8b450', [0, r * 1.3, 0]);
    P.add(new THREE.TorusGeometry(r * 1.01, r * 0.05, 5, 28), '#f2d27a', [0, r * 0.25, 0], { rot: [Math.PI / 2, 0, 0], scale: [1, 1, 1] });
    const k = P.mesh(mat);
    // ตำแหน่งคำนวณจากเวลาจริงทุกเฟรม — ไม่ตัดทิ้งนอกจอ ไม่งั้นลูกที่ลอยกลับเข้าจอจะค้างอยู่ที่เดิมหนึ่งเฟรม
    k.frustumCulled = false;
    const phase = (i / count) * Math.PI * 2;
    const bob = i * 1.37;
    k.onBeforeRender = () => {
      const t = performance.now() / 1000;
      const a = phase + t * 0.035;
      k.position.set(A * Math.cos(a), waterTop - r * 0.1 + Math.sin(t * 1.4 + bob) * 0.04, B * Math.sin(a));
      k.rotation.set(Math.sin(t * 1.1 + bob) * 0.12, 0, Math.cos(t * 1.3 + bob) * 0.12);
    };
    group.add(k);
  }
}

// ── ประกอบ ─────────────────────────────────────────────────────

function buildChristmasRoom(dims, premium) {
  const { w, d, h } = dims;
  const R = { W: w / 2, D: d / 2, h, back: -d / 2 - 16 };
  const camZ = R.D + 40;
  const glowParts = () => new Parts({ uv: true });
  const P = { solid: new Parts(), glow: new Parts(), star: new Parts(), halo: glowParts(), lightsA: glowParts(), lightsB: glowParts() };

  // ต้นคริสต์มาสบนพื้นข้างตู้ไม้ฝั่งซ้าย (ตู้ไม้กว้างถึง R.W + 3.4 ชั้นหนังสืออยู่ชิดผนังหลัง)
  const treeX = -R.W - 8.6;
  const treeZ = R.D + 3;
  christmasTree(P, [treeX, FLOOR, treeZ], 17, camZ, 7);
  // ของขวัญใต้ต้น (หน้าต้นหันหากล้อง)
  const under = [
    [-2.6, 2.2, [2.2, 1.8, 2.2], 0.3],
    [0.4, 3.3, [1.7, 1.3, 1.7], -0.4],
    [2.7, 2.1, [2.4, 1.1, 1.6], 0.2],
    [-0.9, 4.6, [1.2, 1, 1.2], 0.7],
    [1.9, 4.4, [1.1, 1.6, 1.1], -0.2],
  ];
  under.forEach(([dx, dz, size, rot], i) => gift(P, [treeX + dx, FLOOR, treeZ + dz], size, rot, GIFT_COLORS[i % GIFT_COLORS.length]));
  // ของขวัญกองข้างตู้ไม้ฝั่งขวา (ไม่บังกระถางทานตะวันบนโต๊ะ)
  gift(P, [R.W + 6.4, FLOOR, R.D + 8.6], [2.6, 2.2, 2.6], -0.25, GIFT_COLORS[3]);
  gift(P, [R.W + 6.6, FLOOR + 2.2, R.D + 8.5], [1.6, 1.3, 1.6], 0.35, GIFT_COLORS[1]);
  gift(P, [R.W + 9.2, FLOOR, R.D + 9.6], [1.5, 1.2, 1.9], 0.5, GIFT_COLORS[5]);
  // ของขวัญกล่องเล็กบนโต๊ะ มุมหน้าซ้าย/ขวาของตู้ (กระปุกอาหารกับกระบองเพชรอยู่ด้านหลังซ้าย ทานตะวันอยู่ขวา)
  gift(P, [-R.W - 2.3, TABLE_TOP, R.D + 2.4], [1.1, 0.9, 1.1], 0.35, GIFT_COLORS[0]);
  gift(P, [-R.W - 1.2, TABLE_TOP, R.D + 3.3], [0.7, 0.55, 0.7], -0.3, GIFT_COLORS[2]);
  gift(P, [R.W + 2.5, TABLE_TOP, R.D + 2.9], [0.95, 0.8, 0.95], -0.3, GIFT_COLORS[4]);
  // ต้นคริสต์มาสจิ๋วบนชั้นวางเหนือตู้ (ข้างตุ๊กตาปลาทอง)
  christmasTree(P, [6.75, h + 6.25, R.back + 1.1], 2.6, camZ, 3);
  fairyLights(P, R);
  tankGarland(P, dims, premium);

  const group = new THREE.Group();
  group.name = 'christmas';
  const add = (mesh) => {
    if (mesh) group.add(mesh);
    return mesh;
  };
  add(P.solid.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, fog: false })));
  add(P.glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));
  add(P.star.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })));
  const halo = add(P.halo.mesh(glowMaterial()));
  if (halo) {
    halo.renderOrder = 1;
    halo.onBeforeRender = () => {
      halo.material.opacity = 0.85 + 0.15 * Math.sin(performance.now() / 900);
    };
  }
  // ไฟกะพริบสลับกัน 2 ชุด
  const lightsA = add(P.lightsA.mesh(glowMaterial()));
  const lightsB = add(P.lightsB.mesh(glowMaterial()));
  for (const [mesh, offset] of [
    [lightsA, 0],
    [lightsB, Math.PI],
  ]) {
    if (!mesh) continue;
    mesh.renderOrder = 1;
    mesh.onBeforeRender = () => {
      mesh.material.opacity = 0.55 + 0.4 * Math.sin(performance.now() / 650 + offset);
    };
  }
  hangingOrnaments(group, R, camZ);
  floatingBaubles(group, dims);
  return group;
}

const build = Room.prototype.build;
Room.prototype.build = function buildWithChristmas(dims) {
  build.call(this, dims);
  // สไตล์ตู้ที่เพิ่งสร้าง (Game.loadTank สร้างตู้ก่อนห้อง) — ตู้พรีเมียมฝาสูงกว่า
  const style = /** @type {any} */ (window).game?.aquarium?.style;
  this.group.add(buildChristmasRoom(dims, style?.trim != null));
};

// โมดูลนี้โหลดแบบ dynamic — ถ้าเกมสร้างห้องไปก่อนแล้ว ให้สร้างใหม่อีกรอบพร้อมของตกแต่ง
const game = /** @type {any} */ (window).game;
if (game?.room && game.aquarium?.dims) game.room.build(game.aquarium.dims);
