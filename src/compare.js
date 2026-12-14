import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createSanta } from './santa/createSanta.js';
import { createWalkAnimator } from './santa/walk.js';
import { PRESETS } from './three/quality.js';
import './compare.css';

// Side-by-side comparison of the showcase Santa and a game-ready build.
// One canvas, split in two with the scissor test; both halves share a camera so
// they always show exactly the same view.

const canvas = document.querySelector('#stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.55;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setScissorTest(true);
renderer.setClearColor(0x000000, 0);
renderer.info.autoReset = false;

const pmrem = new THREE.PMREMGenerator(renderer);
const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
pmrem.dispose();

const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 400);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.enablePan = false;
controls.maxPolarAngle = 1.5;

// Blob shadow shared by every Santa on both sides.
const blobCanvas = document.createElement('canvas');
blobCanvas.width = blobCanvas.height = 64;
const blobCtx = blobCanvas.getContext('2d');
const blobGrad = blobCtx.createRadialGradient(32, 32, 2, 32, 32, 32);
blobGrad.addColorStop(0, 'rgba(0,0,0,0.42)');
blobGrad.addColorStop(1, 'rgba(0,0,0,0)');
blobCtx.fillStyle = blobGrad;
blobCtx.fillRect(0, 0, 64, 64);
const blobGeometry = new THREE.PlaneGeometry(3.6, 2.8);
blobGeometry.rotateX(-Math.PI / 2);
const blobMaterial = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blobCanvas), transparent: true, depthWrite: false });

const settings = {
  count: 1,
  walking: true,
  detail: 'low',
  material: 'standard',
  merge: true,
  shadow: false,
};

function createSide(key) {
  const scene = new THREE.Scene();
  scene.environment = envTexture;
  scene.environmentIntensity = 0.7;
  scene.add(new THREE.AmbientLight(0xffd7ba, 0.55));
  const light = new THREE.DirectionalLight(0xffe7cf, 4.2);
  light.position.set(-3, 7, 7);
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.bias = -0.0001;
  scene.add(light, light.target);
  const rim = new THREE.DirectionalLight(0xff8870, 2.4);
  rim.position.set(4, 5, -4);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffffff, 1.2);
  fill.position.set(5, 2, 6);
  scene.add(fill);
  return {
    key,
    scene,
    light,
    template: null,
    actors: [],
    info: null,
    frame: { tris: 0, calls: 0, ms: 0 },
    msSamples: [],
    visible: true,
  };
}

const sides = [createSide('a'), createSide('b')];

function buildOptions(side) {
  if (side.key === 'a') return { shadows: true, ...PRESETS.showcase };
  return { shadows: settings.shadow, detail: settings.detail, material: settings.material, merge: settings.merge };
}

function describe(root, buildMs) {
  let calls = 0;
  let tris = 0;
  let bytes = 0;
  const materials = new Set();
  const geometries = new Set();
  root.traverse(o => {
    if (!o.isMesh) return;
    calls++;
    materials.add(o.material);
    const g = o.geometry;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    if (geometries.has(g)) return;
    geometries.add(g);
    for (const attr of Object.values(g.attributes)) bytes += attr.array.byteLength;
    if (g.index) bytes += g.index.array.byteLength;
  });
  return { calls, tris, bytes, materials: materials.size, buildMs };
}

function disposeTemplate(template) {
  if (!template) return;
  const seen = new Set();
  template.traverse(o => {
    if (!o.isMesh) return;
    if (!seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
    if (!seen.has(o.material)) { seen.add(o.material); o.material.dispose(); }
  });
}

// Santas walk around concentric circles; with one Santa he walks in place.
function layout(count) {
  if (count === 1) return [{ radius: 0, angle: 0 }];
  const slots = [];
  for (let ring = 0; slots.length < count; ring++) {
    const radius = 3.2 + ring * 3;
    const perRing = Math.floor((2 * Math.PI * radius) / 2.7);
    for (let i = 0; i < perRing && slots.length < count; i++) {
      slots.push({ radius, angle: (i / perRing) * Math.PI * 2 + ring * 0.4 });
    }
  }
  return slots;
}

function buildSide(side) {
  for (const actor of side.actors) side.scene.remove(actor.root, actor.blob);
  disposeTemplate(side.template);

  const options = buildOptions(side);
  const t0 = performance.now();
  side.template = createSanta(options);
  side.info = describe(side.template, performance.now() - t0);
  side.light.castShadow = options.shadows;

  const slots = layout(settings.count);
  side.actors = slots.map((slot, i) => {
    const root = i === 0 ? side.template : side.template.clone();
    const blob = new THREE.Mesh(blobGeometry, blobMaterial);
    side.scene.add(root, blob);
    // Same per-Santa phase on both sides so the halves stay in step.
    const walk = createWalkAnimator(root, { phase: i * 2.3 });
    return { root, blob, walk, ...slot };
  });

  const extent = slots.reduce((max, s) => Math.max(max, s.radius), 0) + 2.5;
  const cam = side.light.shadow.camera;
  cam.left = cam.bottom = -extent;
  cam.right = cam.top = extent + 3;
  cam.far = 60;
  cam.updateProjectionMatrix();
  side.light.position.set(-3, 7, 7).multiplyScalar(Math.max(1, extent / 4));
  side.msSamples = [];
}

function frameCamera() {
  const slots = layout(settings.count);
  const extent = slots.reduce((max, s) => Math.max(max, s.radius), 0);
  if (settings.count === 1) {
    camera.position.set(0.35, 2.55, 9.4);
    controls.target.set(0, 2.1, 0);
  } else {
    const d = extent * 2.3 + 10;
    camera.position.set(0, d * 0.55, d);
    controls.target.set(0, 1.2, 0);
  }
  controls.minDistance = 3;
  controls.maxDistance = Math.max(14, extent * 4 + 20);
  controls.update();
}

function updateActors(dt) {
  for (const side of sides) {
    for (const actor of side.actors) {
      const travelled = actor.walk.update(dt, settings.walking ? 1 : 0);
      if (actor.radius > 0) actor.angle += travelled / actor.radius;
      const x = Math.cos(actor.angle) * actor.radius;
      const z = Math.sin(actor.angle) * actor.radius;
      actor.root.position.set(x, 0, z);
      // Face along the circle (counter-clockwise).
      actor.root.rotation.y = actor.radius > 0 ? -actor.angle : 0;
      actor.blob.position.set(x, 0.01, z);
    }
  }
}

// ── Rendering ─────────────────────────────────────────────────────────────
let portrait = false;
let width = 1;
let height = 1;

function resize() {
  const rect = canvas.getBoundingClientRect();
  width = Math.max(1, rect.width);
  height = Math.max(1, rect.height);
  renderer.setSize(width, height, false);
  portrait = height > width;
  const vw = portrait ? width : width / 2;
  const vh = portrait ? height / 2 : height;
  camera.aspect = vw / vh;
  // On phones the stats panel sits on the left, so slide the picture right.
  if (portrait) camera.setViewOffset(vw, vh, -vw * 0.2, 0, vw, vh);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);
resize();

function viewportFor(index) {
  if (portrait) {
    const h = height / 2;
    return [0, index === 0 ? h : 0, width, h]; // WebGL origin is bottom-left
  }
  const w = width / 2;
  return [index * w, 0, w, height];
}

function render() {
  sides.forEach((side, index) => {
    const [x, y, w, h] = viewportFor(index);
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    renderer.clear();
    if (!side.visible) return;
    renderer.info.reset();
    const t0 = performance.now();
    renderer.render(side.scene, camera);
    side.msSamples.push(performance.now() - t0);
    if (side.msSamples.length > 60) side.msSamples.shift();
    side.frame.tris = renderer.info.render.triangles;
    side.frame.calls = renderer.info.render.calls;
  });
}

// ── Stats panels ──────────────────────────────────────────────────────────
const fmt = n => n.toLocaleString('ko-KR');
const kb = bytes => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`);
const avg = arr => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);

function ratio(a, b) {
  if (!a || !b) return '';
  const change = Math.round((b / a - 1) * 100);
  if (change === 0) return '';
  return change < 0 ? `<small>${change}%</small>` : `<small class="worse">+${change}%</small>`;
}

function renderStats() {
  const [a, b] = sides;
  const rows = side => {
    const other = side === b ? a : null;
    const r = (key, value) => (other ? ratio(other.info[key], value) : '');
    const rf = (value, otherValue) => (other ? ratio(otherValue, value) : '');
    const ms = avg(side.msSamples);
    return `
      <dt>1명 삼각형</dt><dd>${fmt(side.info.tris)}${r('tris', side.info.tris)}</dd>
      <dt>1명 그리기 호출</dt><dd>${side.info.calls}${r('calls', side.info.calls)}</dd>
      <dt class="minor">재질 수</dt><dd class="minor">${side.info.materials}</dd>
      <dt class="minor">정점 메모리</dt><dd class="minor">${kb(side.info.bytes)}${r('bytes', side.info.bytes)}</dd>
      <dt class="minor">모델 생성 시간</dt><dd class="minor">${side.info.buildMs.toFixed(1)} ms</dd>
      <dt class="minor">화면 전체 삼각형</dt><dd class="minor">${fmt(side.frame.tris)}${rf(side.frame.tris, a.frame.tris)}</dd>
      <dt class="minor">화면 전체 호출</dt><dd class="minor">${fmt(side.frame.calls)}${rf(side.frame.calls, a.frame.calls)}</dd>
      <dt>렌더 CPU 시간</dt><dd>${ms.toFixed(2)} ms${rf(ms, avg(a.msSamples))}</dd>`;
  };
  document.querySelector('#stats-a').innerHTML = rows(a);
  document.querySelector('#stats-b').innerHTML = rows(b);
}

// ── Controls ──────────────────────────────────────────────────────────────
const resultBox = document.querySelector('#result');
const benchButton = document.querySelector('#bench');
let bench = null;

function bindSegment(id, apply) {
  const root = document.querySelector(`#${id}`);
  root.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button || bench) return;
    if (id !== 'walk') resultBox.hidden = true;
    root.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    apply(button.dataset.v);
  });
}

bindSegment('count', v => {
  settings.count = Number(v);
  sides.forEach(buildSide);
  frameCamera();
});
bindSegment('walk', v => { settings.walking = v === 'on'; });
bindSegment('detail', v => { settings.detail = v; buildSide(sides[1]); });
bindSegment('material', v => { settings.material = v; buildSide(sides[1]); });
bindSegment('merge', v => { settings.merge = v === 'on'; buildSide(sides[1]); });
bindSegment('shadow', v => { settings.shadow = v === 'on'; buildSide(sides[1]); });

// Load test: render only one side at a time and measure the real frame rate.

benchButton.addEventListener('click', () => {
  if (bench) return;
  benchButton.disabled = true;
  resultBox.hidden = false;
  resultBox.innerHTML = `산타 ${settings.count}명으로 측정 중… 잠시 기다려 주세요`;
  bench = { phase: 0, start: performance.now(), frames: [], results: [] };
  sides[0].visible = true;
  sides[1].visible = false;
});

const BENCH_WARMUP = 600;
const BENCH_TIME = 3500;

function stepBench(now, dt) {
  if (!bench) return;
  const elapsed = now - bench.start;
  if (elapsed > BENCH_WARMUP) bench.frames.push(dt);
  if (elapsed < BENCH_WARMUP + BENCH_TIME) return;
  const frameMs = avg(bench.frames) * 1000;
  bench.results.push({ fps: 1000 / frameMs, frameMs, cpu: avg(sides[bench.phase].msSamples) });
  if (bench.phase === 0) {
    bench.phase = 1;
    bench.start = now;
    bench.frames = [];
    sides[0].visible = false;
    sides[1].visible = true;
    sides[1].msSamples = [];
    return;
  }
  const [ra, rb] = bench.results;
  const capped = ra.fps > 55 && rb.fps > 55;
  resultBox.innerHTML = `산타 <b>${settings.count}</b>명 · 한쪽씩 따로 측정<br>
    원본 <b>${ra.fps.toFixed(0)} fps</b> (렌더 CPU ${ra.cpu.toFixed(2)} ms) ·
    최적화 <b>${rb.fps.toFixed(0)} fps</b> (렌더 CPU ${rb.cpu.toFixed(2)} ms)
    ${capped ? '<br><small>둘 다 화면 주사율 상한에 닿았어요. 산타 수를 늘려서 다시 측정해 보세요.</small>' : ''}`;
  sides.forEach(s => { s.visible = true; });
  benchButton.disabled = false;
  bench = null;
}

// ── Main loop ─────────────────────────────────────────────────────────────
sides.forEach(buildSide);
frameCamera();

const clock = new THREE.Clock();
const fpsEl = document.querySelector('#fps');
let fpsFrames = 0;
let fpsTime = 0;
let statsTime = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  updateActors(dt);
  controls.update();
  render();
  stepBench(now, dt);

  fpsFrames++;
  fpsTime += dt;
  statsTime += dt;
  if (fpsTime >= 0.5) {
    fpsEl.textContent = Math.round(fpsFrames / fpsTime);
    fpsFrames = 0;
    fpsTime = 0;
  }
  if (statsTime >= 0.5) {
    statsTime = 0;
    renderStats();
  }
}
requestAnimationFrame(animate);
