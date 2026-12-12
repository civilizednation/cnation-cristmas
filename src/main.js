import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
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

const material = (color, roughness = 0.3, extra = {}) => new THREE.MeshPhysicalMaterial({
  color,
  roughness,
  metalness: 0,
  clearcoat: 0.45,
  clearcoatRoughness: 0.23,
  ...extra,
});

const red = material(0xc80c13, 0.27, { clearcoat: 0.85 });
const brightRed = material(0xe52b23, 0.25, { clearcoat: 0.9 });
const deepRed = material(0x91050e, 0.31);
const fur = material(0xf8f7f1, 0.43, { clearcoat: 0.27 });
const furShade = material(0xe9eae7, 0.54, { clearcoat: 0.18 });
const skin = material(0xf9b685, 0.48, { clearcoat: 0.2 });
const pink = material(0xe57668, 0.56, { clearcoat: 0.16 });
const black = material(0x151417, 0.23, { clearcoat: 0.8 });
const beltMat = material(0x1b1718, 0.32, { clearcoat: 0.52 });
const gold = new THREE.MeshPhysicalMaterial({ color: 0xf6bc55, metalness: 0.83, roughness: 0.22, clearcoat: 0.5 });
const glint = new THREE.MeshBasicMaterial({ color: 0xffffff });

const santa = new THREE.Group();
santa.name = 'Little Santa';
scene.add(santa);

const sphereGeometry = new THREE.SphereGeometry(1, 40, 28);
function ellipsoid(name, mat, position, scale, parent = santa, rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(sphereGeometry, mat);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function lathe(name, points, mat, zScale = 1) {
  const geometry = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 64);
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.name = name;
  mesh.scale.z = zScale;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  santa.add(mesh);
  return mesh;
}

function curveTube(name, points, radius, mat, segments = 64) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), true, 'centripetal');
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, 12, true), mat);
  mesh.name = name;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  santa.add(mesh);
  return mesh;
}

// The coat is a rounded bell rather than a simple cylinder.
lathe('Red bell-shaped coat', [
  [0, 0.46], [0.66, 0.46], [0.92, 0.52], [1.08, 0.65],
  [1.1, 0.84], [1.06, 1.14], [0.96, 1.52], [0.77, 1.91],
  [0.48, 2.12], [0, 2.15],
], red, 0.82);

lathe('Fluffy white coat hem', [
  [0, 0.4], [0.68, 0.4], [0.93, 0.44], [1.08, 0.54],
  [1.11, 0.64], [1.08, 0.71], [1.01, 0.72],
], fur, 0.84);

// Both boots remain visible beneath the hem.
for (const side of [-1, 1]) {
  ellipsoid(`${side < 0 ? 'Left' : 'Right'} boot`, black, [side * 0.48, 0.19, 0.28], [0.36, 0.19, 0.44], santa, [0, side * -0.1, 0]);
  ellipsoid('Boot toe shine', material(0x383638, 0.32), [side * 0.48, 0.26, 0.58], [0.19, 0.045, 0.08]);
}

// Rounded sleeves, cuffs and glossy mitten hands.
for (const side of [-1, 1]) {
  ellipsoid(`${side < 0 ? 'Left' : 'Right'} sleeve`, brightRed, [side * 1.02, 1.27, 0.02], [0.29, 0.66, 0.31], santa, [0, 0, side * 0.3]);
  ellipsoid('Sleeve white cuff', fur, [side * 1.21, 0.89, 0.12], [0.34, 0.17, 0.36], santa, [0, 0, side * 0.28]);
  ellipsoid('Black mitten', black, [side * 1.28, 0.65, 0.17], [0.24, 0.28, 0.29], santa, [0, 0, side * 0.16]);
  ellipsoid('Mitten thumb', black, [side * 1.12, 0.62, 0.34], [0.11, 0.15, 0.13], santa, [0, 0, side * -0.55]);
}

// Curved black belt follows the coat's oval cross section.
const beltPath = [];
for (let i = 0; i < 48; i++) {
  const a = i / 48 * Math.PI * 2;
  beltPath.push([1.096 * Math.cos(a), 0.87, 0.825 * Math.sin(a)]);
}
curveTube('Black belt', beltPath, 0.105, beltMat, 96);

const buckleBack = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.47, 0.08), gold);
buckleBack.name = 'Golden belt buckle';
buckleBack.position.set(0, 0.87, 0.91);
buckleBack.castShadow = true;
santa.add(buckleBack);
const buckleInset = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.25, 0.025), beltMat);
buckleInset.position.set(0, 0.87, 0.963);
santa.add(buckleInset);
ellipsoid('Buckle pin', gold, [-0.02, 0.87, 0.983], [0.12, 0.035, 0.025]);

// A pale face peeks out from the hair and beard.
ellipsoid('Round peach face', skin, [0, 2.52, 0.11], [0.77, 0.78, 0.65]);
for (const side of [-1, 1]) {
  ellipsoid('Curly side hair', fur, [side * 0.68, 2.46, 0.04], [0.26, 0.52, 0.4]);
  ellipsoid('Lower side curl', fur, [side * 0.73, 2.04, 0.24], [0.28, 0.38, 0.37]);
  ellipsoid('Beard cheek curl', fur, [side * 0.62, 1.82, 0.43], [0.3, 0.32, 0.34]);
}

// The silhouette is bevelled and then filled out with overlapping soft forms.
const beardShape = new THREE.Shape();
beardShape.moveTo(-0.65, 2.28);
beardShape.bezierCurveTo(-0.82, 2.25, -0.87, 2.03, -0.77, 1.94);
beardShape.bezierCurveTo(-0.82, 1.73, -0.68, 1.63, -0.53, 1.64);
beardShape.bezierCurveTo(-0.56, 1.46, -0.37, 1.42, -0.24, 1.5);
beardShape.bezierCurveTo(-0.15, 1.32, -0.09, 1.27, 0, 1.2);
beardShape.bezierCurveTo(0.09, 1.27, 0.15, 1.32, 0.24, 1.5);
beardShape.bezierCurveTo(0.37, 1.42, 0.56, 1.46, 0.53, 1.64);
beardShape.bezierCurveTo(0.68, 1.63, 0.82, 1.73, 0.77, 1.94);
beardShape.bezierCurveTo(0.87, 2.03, 0.82, 2.25, 0.65, 2.28);
beardShape.bezierCurveTo(0.35, 2.3, -0.35, 2.3, -0.65, 2.28);
const beard = new THREE.Mesh(new THREE.ExtrudeGeometry(beardShape, {
  depth: 0.13, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.15, bevelSegments: 4, curveSegments: 12, steps: 1,
}), fur);
beard.name = 'Sculpted pointed beard';
beard.position.z = 0.58;
beard.castShadow = true;
beard.receiveShadow = true;
santa.add(beard);
ellipsoid('Beard central volume', fur, [0, 1.85, 0.68], [0.52, 0.42, 0.24]);
ellipsoid('Beard lower tuft', fur, [0, 1.57, 0.69], [0.31, 0.3, 0.2]);
for (const side of [-1, 1]) {
  ellipsoid('Beard rounded tuft', furShade, [side * 0.37, 1.63, 0.65], [0.22, 0.23, 0.13]);
}

// Blush, bead eyes and tiny raised brows give the face its toy-like expression.
for (const side of [-1, 1]) {
  ellipsoid('Rosy cheek', pink, [side * 0.47, 2.37, 0.655], [0.18, 0.115, 0.09]);
  ellipsoid('Glossy black eye', black, [side * 0.32, 2.66, 0.715], [0.115, 0.133, 0.086]);
  ellipsoid('Eye glint', glint, [side * 0.32 - 0.034, 2.71, 0.794], [0.028, 0.032, 0.01]);
  ellipsoid('White eyebrow', fur, [side * 0.33, 2.88, 0.65], [0.145, 0.058, 0.08], santa, [0, 0, side * -0.12]);
}

// Moustache sits in front of the beard; the red nose overlaps its middle.
ellipsoid('Left moustache', fur, [-0.25, 2.29, 0.82], [0.35, 0.16, 0.19], santa, [0, 0, 0.17]);
ellipsoid('Right moustache', fur, [0.25, 2.29, 0.82], [0.35, 0.16, 0.19], santa, [0, 0, -0.17]);
ellipsoid('Cherry red nose', brightRed, [0, 2.45, 1.0], [0.17, 0.16, 0.16]);

// The hat is a variable-width tube running up and over to the right.
const hatStations = [
  { p: [0, 3.06, 0.04], rx: 0.78, rz: 0.58 },
  { p: [-0.03, 3.39, 0.02], rx: 0.73, rz: 0.56 },
  { p: [0.04, 3.72, 0.0], rx: 0.6, rz: 0.47 },
  { p: [0.25, 4.04, -0.02], rx: 0.43, rz: 0.35 },
  { p: [0.54, 4.13, -0.03], rx: 0.32, rz: 0.29 },
  { p: [0.8, 3.97, -0.05], rx: 0.28, rz: 0.25 },
  { p: [1.01, 3.7, -0.06], rx: 0.23, rz: 0.21 },
  { p: [1.22, 3.42, -0.05], rx: 0.15, rz: 0.16 },
  { p: [1.35, 3.29, -0.04], rx: 0.035, rz: 0.05 },
];
const hatCurve = new THREE.CatmullRomCurve3(hatStations.map(s => new THREE.Vector3(...s.p)), false, 'centripetal');
const ringCount = 70;
const sides = 32;
const positions = [];
const indices = [];
for (let i = 0; i <= ringCount; i++) {
  const t = i / ringCount;
  const p = hatCurve.getPoint(t);
  const tangent = hatCurve.getTangent(t).normalize();
  const station = Math.min(hatStations.length - 2, Math.floor(t * (hatStations.length - 1)));
  const fraction = t * (hatStations.length - 1) - station;
  const rx = THREE.MathUtils.lerp(hatStations[station].rx, hatStations[station + 1].rx, fraction);
  const rz = THREE.MathUtils.lerp(hatStations[station].rz, hatStations[station + 1].rz, fraction);
  const ux = tangent.y;
  const uy = -tangent.x;
  for (let j = 0; j <= sides; j++) {
    const a = j / sides * Math.PI * 2;
    positions.push(p.x + ux * Math.cos(a) * rx, p.y + uy * Math.cos(a) * rx, p.z + Math.sin(a) * rz);
  }
}
for (let i = 0; i < ringCount; i++) {
  for (let j = 0; j < sides; j++) {
    const a = i * (sides + 1) + j;
    const b = a + sides + 1;
    indices.push(a, b, b + 1, a, b + 1, a + 1);
  }
}
const hatGeometry = new THREE.BufferGeometry();
hatGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
hatGeometry.setIndex(indices);
hatGeometry.computeVertexNormals();
const hat = new THREE.Mesh(hatGeometry, brightRed);
hat.name = 'Floppy red Santa hat';
hat.castShadow = true;
hat.receiveShadow = true;
santa.add(hat);

// A shadowed fold gives the drooping part a deeper opening.
ellipsoid('Dark hat fold', deepRed, [0.82, 3.79, 0.15], [0.26, 0.43, 0.11], santa, [0, 0, 0.57]);

const brimPath = [];
for (let i = 0; i < 64; i++) {
  const a = i / 64 * Math.PI * 2;
  brimPath.push([0.79 * Math.cos(a), 3.04 - 0.055 * Math.cos(a), 0.57 * Math.sin(a) + 0.025]);
}
curveTube('Thick white hat brim', brimPath, 0.205, fur, 128);
ellipsoid('Fluffy hat pompom', fur, [1.38, 3.25, 0.0], [0.27, 0.26, 0.27]);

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
  controls.update();
  renderer.render(scene, camera);
}
animate();
