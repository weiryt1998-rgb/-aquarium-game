import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AssetLoader } from '../src/assets/AssetLoader.js';
import { ModelFactory } from '../src/assets/ModelFactory.js';
import { DECOR_ITEMS } from '../src/data/decor.js';
import { sharedUniforms } from '../src/render/shaderMods.js';

import { SceneManager } from '../src/world/SceneManager.js';
import { Aquarium } from '../src/world/Aquarium.js';
import { getTankType } from '../src/data/tanks.js';

/**
 * หน้าตรวจของตกแต่งคริสต์มาส (เปิดตอน npm run dev ที่ /preview/xmas.html — ไม่ถูกรวมในไฟล์ build)
 * ใช้ ModelFactory ตัวเดียวกับในเกม: ขนาด (item.height) และฐานที่ y = 0 เหมือนในตู้จริง
 * ?view=ด้านหน้า เลือกมุมกล้อง · ?seed=0.7 เปลี่ยนหน้าตาที่สุ่ม (สีกล่องของขวัญ ฯลฯ)
 * ?scene=tank วางของทุกชิ้นในตู้จริง (SceneManager/Aquarium ตัวเดียวกับในเกม: แสงใต้น้ำ หมอก caustics)
 */

const params = new URLSearchParams(location.search);
if (params.get('scene') === 'tank') await tankPreview();
else await showcase();

async function tankPreview() {
  document.getElementById('panel').remove();
  const settings = { quality: 'high' };
  const sceneMgr = new SceneManager(document.getElementById('c'), settings);
  const aquarium = new Aquarium(sceneMgr);
  aquarium.build(getTankType('classic'), sceneMgr.quality);
  sceneMgr.setupLights(aquarium.dims);
  sceneMgr.frameTank(aquarium.dims);
  const assets = new AssetLoader();
  const factory = new ModelFactory(assets);
  const xmas = DECOR_ITEMS.filter((d) => d.category === 'xmas');
  await assets.preload(xmas.flatMap((d) => factory.decorModelUrls(d)));
  const { w, d } = aquarium.dims;
  const spots = { xmas_tree: [0.05, -0.25], xmas_gingerbread: [-0.3, -0.1], xmas_snowman: [0.3, 0.05], xmas_gift: [-0.08, 0.22], xmas_candycane: [0.18, 0.28] };
  for (const item of xmas) {
    const [fx, fz] = spots[item.id] ?? [0, 0];
    const { object } = factory.createDecor(item, 0.42);
    const x = fx * w;
    const z = fz * d;
    object.position.set(x, aquarium.heightAt(x, z) - 0.04, z);
    sceneMgr.scene.add(object);
  }
  let last = performance.now();
  let time = 0;
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    time += dt;
    sharedUniforms.uTime.value = time;
    sceneMgr.update(dt);
    aquarium.update(dt, time, sceneMgr.camera);
    sceneMgr.render();
  };
  requestAnimationFrame(loop);
  window.__ready = true;
}

/** ฉากโชว์: ของทุกชิ้นเรียงบนพื้นทราย แสงสว่าง หมุนกล้องดูรอบได้ */
async function showcase() {
  const canvas = document.getElementById('c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b2233');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight('#cfefff', '#3a2a18', 1.2));
  const sun = new THREE.DirectionalLight('#ffffff', 1.6);
  sun.position.set(2, 4, 3);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20, 8), new THREE.MeshStandardMaterial({ color: '#c9b48a', roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  const seed = Number(params.get('seed') ?? 0.5);
  const items = DECOR_ITEMS.filter((d) => d.category === 'xmas');
  const assets = new AssetLoader();
  const factory = new ModelFactory(assets);
  await assets.preload(items.flatMap((d) => factory.decorModelUrls(d)));

  let x = 0;
  const widths = items.map((i) => Math.max(1.1, i.radius * 2.4));
  const total = widths.reduce((a, b) => a + b, 0);
  items.forEach((item, i) => {
    const visual = factory.createDecor(item, seed + i * 0.11, { animated: true });
    visual.object.position.x = x + widths[i] / 2 - total / 2;
    x += widths[i];
    scene.add(visual.object);
    const li = document.createElement('li');
    li.textContent = `${item.name} (${item.id}) — ${visual.isPlaceholder ? 'โมเดลชั่วคราว' : 'ไฟล์ .glb'} · สูง ${item.height}`;
    document.getElementById('list').append(li);
  });

  const VIEWS = {
    มุมเฉียง: [3.5, 2.6, 7.5],
    ด้านหน้า: [0, 1.2, 8.5],
    ด้านบน: [0.001, 9, 0.001],
  };
  const setView = (name) => {
    camera.position.set(...VIEWS[name]);
    controls.target.set(0, 0.8, 0);
    controls.update();
    document.querySelectorAll('#views button').forEach((b) => b.classList.toggle('active', b.textContent === name));
  };
  for (const name of Object.keys(VIEWS)) {
    const b = document.createElement('button');
    b.textContent = name;
    b.onclick = () => setView(name);
    document.getElementById('views').append(b);
  }
  setView(params.get('view') ?? 'มุมเฉียง');

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    if (sharedUniforms.uTime) sharedUniforms.uTime.value = clock.getElapsedTime();
    controls.update();
    renderer.render(scene, camera);
  });
  window.__ready = true;
}
