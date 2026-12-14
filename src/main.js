import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createSanta } from './santa/createSanta.js';
import { createWalkAnimator } from './santa/walk.js';
import { PRESETS } from './three/quality.js';
import './style.css';

const viewer = document.querySelector('#viewer');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
camera.position.set(0.35, 2.55, 9.4);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.55;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewer.appendChild(renderer.domElement);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.7;

// Game preset (low · standard · merged): looked identical to the showcase build
// in the side-by-side comparison at a tenth of the cost.
const santa = createSanta(PRESETS.game);
scene.add(santa);
const walker = createWalkAnimator(santa);

// Ground shadow and soft studio lights.
const shadowCanvas = document.createElement('canvas');
shadowCanvas.width = shadowCanvas.height = 128;
const ctx = shadowCanvas.getContext('2d');
const grad = ctx.createRadialGradient(64, 64, 5, 64, 64, 64);
grad.addColorStop(0, 'rgba(0,0,0,0.48)');
grad.addColorStop(1, 'rgba(0,0,0,0)');
ctx.fillStyle = grad;
ctx.fillRect(0, 0, 128, 128);
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 3.2), new THREE.MeshBasicMaterial({
  map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false, opacity: 0.75,
}));
shadow.rotation.x = -Math.PI / 2;
shadow.position.set(0, 0.005, 0.2);
scene.add(shadow);

scene.add(new THREE.AmbientLight(0xffd7ba, 0.55));
const key = new THREE.DirectionalLight(0xffe7cf, 4.2);
key.position.set(-3, 7, 7);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.left = -4;
key.shadow.camera.right = 4;
key.shadow.camera.top = 6;
key.shadow.camera.bottom = -2;
key.shadow.bias = -0.0001;
scene.add(key);
const rim = new THREE.DirectionalLight(0xff8870, 2.4);
rim.position.set(4, 5, -4);
scene.add(rim);
const fill = new THREE.DirectionalLight(0xffffff, 1.2);
fill.position.set(5, 2, 6);
scene.add(fill);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2.1, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.minDistance = 5.6;
controls.maxDistance = 13;
controls.minPolarAngle = 0.55;
controls.maxPolarAngle = 2.15;
controls.update();

let autoSpin = false;
let walking = false;
const clock = new THREE.Clock();
let hintHidden = false;
renderer.domElement.addEventListener('pointerdown', () => {
  if (!hintHidden) {
    document.querySelector('#viewer-hint').classList.add('hidden');
    hintHidden = true;
  }
});

document.querySelector('#spin-button').addEventListener('click', e => {
  autoSpin = !autoSpin;
  controls.autoRotate = autoSpin;
  controls.autoRotateSpeed = 1.2;
  e.currentTarget.setAttribute('aria-pressed', String(autoSpin));
  document.querySelector('#spin-icon').textContent = autoSpin ? 'Ⅱ' : '↻';
});
document.querySelector('#walk-button').addEventListener('click', e => {
  walking = !walking;
  e.currentTarget.setAttribute('aria-pressed', String(walking));
  document.querySelector('#walk-icon').textContent = walking ? 'Ⅱ' : '⟿';
});
document.querySelector('#reset-button').addEventListener('click', () => {
  controls.autoRotate = autoSpin = false;
  document.querySelector('#spin-button').setAttribute('aria-pressed', 'false');
  document.querySelector('#spin-icon').textContent = '↻';
  camera.position.set(0.35, 2.55, 9.4);
  controls.target.set(0, 2.1, 0);
  controls.update();
});

document.querySelector('#download-button').addEventListener('click', async e => {
  const button = e.currentTarget;
  button.disabled = true;
  button.innerHTML = '<span>⌛</span> 준비 중...';
  try {
    const glb = await new GLTFExporter().parseAsync(santa, { binary: true, onlyVisible: true });
    const url = URL.createObjectURL(new Blob([glb], { type: 'model/gltf-binary' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'little-santa.glb';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (error) {
    console.error('GLB export failed', error);
    alert('GLB 파일을 만들지 못했습니다. 다시 시도해 주세요.');
  } finally {
    button.disabled = false;
    button.innerHTML = '<span>↓</span> GLB 다운로드';
  }
});

function resize() {
  const { width, height } = viewer.getBoundingClientRect();
  if (!width || !height) return;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}
new ResizeObserver(resize).observe(viewer);
resize();

function animate() {
  requestAnimationFrame(animate);
  walker.update(clock.getDelta(), walking ? 1 : 0);
  controls.update();
  renderer.render(scene, camera);
}
animate();
