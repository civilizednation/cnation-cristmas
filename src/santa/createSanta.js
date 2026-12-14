import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Builds the little Santa as an articulated hierarchy so it can be animated:
//
//   root (on the ground, moves around)
//   ├─ body (pivot at the hips: coat, belt, buckle)
//   │  ├─ head (pivot at the neck: face, beard, hair, hat)
//   │  ├─ leftArm / rightArm (pivot at the shoulders)
//   └─ leftFoot / rightFoot (stay planted on the ground)
//
// Every coordinate below is written in root space (the rest pose) and converted
// to the parent's local space by `attach`, so parts can be tuned in one frame.
//
// Options let the same model be built for a close-up showcase or for a game:
//   detail:   'high' | 'medium' | 'low'   – how finely curved surfaces are split
//   material: 'physical' | 'standard'     – clear-coated toy gloss, or cheaper PBR
//   merge:    true                        – one mesh (draw call) per moving part

export const DETAIL = {
  high: { sphere: [40, 28], lathe: 64, tubeRadial: 12, belt: 96, brim: 128, hat: [96, 36], curve: 12, bevel: 4 },
  medium: { sphere: [20, 14], lathe: 28, tubeRadial: 8, belt: 48, brim: 56, hat: [40, 18], curve: 6, bevel: 3 },
  low: { sphere: [12, 9], lathe: 16, tubeRadial: 6, belt: 28, brim: 32, hat: [24, 12], curve: 4, bevel: 2 },
};

const PART_NAMES = {
  body: 'Body', head: 'Head', leftArm: 'Left arm', rightArm: 'Right arm', leftFoot: 'Left foot', rightFoot: 'Right foot',
};

/** Finds the animated parts of a Santa (also works on clones). */
export function getSantaParts(root) {
  const parts = {};
  for (const [key, name] of Object.entries(PART_NAMES)) parts[key] = root.getObjectByName(name);
  return parts;
}

function createMaterials(type = 'physical') {
  const physical = type === 'physical';
  const material = (color, roughness = 0.3, extra = {}) => {
    if (physical) {
      return new THREE.MeshPhysicalMaterial({ color, roughness, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.23, ...extra });
    }
    // Without a clear coat, a slightly lower roughness keeps the toy-like shine.
    const { clearcoat = 0.45, metalness = 0 } = extra;
    return new THREE.MeshStandardMaterial({ color, roughness: roughness * (1 - clearcoat * 0.35), metalness });
  };
  return {
    red: material(0xc80c13, 0.27, { clearcoat: 0.85 }),
    brightRed: material(0xe52b23, 0.25, { clearcoat: 0.9 }),
    fur: material(0xf8f7f1, 0.43, { clearcoat: 0.27 }),
    furShade: material(0xe9eae7, 0.54, { clearcoat: 0.18 }),
    skin: material(0xf9b685, 0.48, { clearcoat: 0.2 }),
    pink: material(0xe57668, 0.56, { clearcoat: 0.16 }),
    black: material(0x151417, 0.23, { clearcoat: 0.8 }),
    bootShine: material(0x383638, 0.32),
    belt: material(0x1b1718, 0.32, { clearcoat: 0.52 }),
    gold: material(0xf6bc55, 0.22, { metalness: 0.83, clearcoat: 0.5 }),
    glint: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  };
}

// Smooth interpolation through scalar keys [[u, value], ...] (Catmull-Rom).
function smoothProfile(keys, u) {
  if (u <= keys[0][0]) return keys[0][1];
  const last = keys.length - 1;
  if (u >= keys[last][0]) return keys[last][1];
  let i = 0;
  while (u > keys[i + 1][0]) i++;
  const p0 = keys[Math.max(i - 1, 0)][1];
  const p1 = keys[i][1];
  const p2 = keys[i + 1][1];
  const p3 = keys[Math.min(i + 2, last)][1];
  const t = (u - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

// Floppy hat: a tapering tube that rises from the brim, arcs over and droops
// down to the right. Cross sections are oval at the brim (to match the head)
// and become round towards the tip, and the bend is wide enough that the tube
// never folds through itself.
function createHatGeometry([rings, sides]) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 2.98, 0.03),
    new THREE.Vector3(0, 3.36, 0.0),
    new THREE.Vector3(0.05, 3.72, -0.04),
    new THREE.Vector3(0.22, 4.03, -0.08),
    new THREE.Vector3(0.5, 4.19, -0.1),
    new THREE.Vector3(0.8, 4.1, -0.09),
    new THREE.Vector3(1.02, 3.86, -0.06),
    new THREE.Vector3(1.18, 3.58, -0.03),
    new THREE.Vector3(1.3, 3.36, 0.0),
  ], false, 'centripetal');

  const widthKeys = [[0, 0.8], [0.14, 0.76], [0.3, 0.62], [0.47, 0.45], [0.62, 0.33], [0.8, 0.22], [1, 0.07]];
  const depthKeys = [[0, 0.59], [0.14, 0.58], [0.3, 0.52], [0.47, 0.41], [0.62, 0.31], [0.8, 0.21], [1, 0.07]];

  const positions = [];
  const uvs = [];
  const indices = [];
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const depth = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i <= rings; i++) {
    const u = i / rings;
    const p = curve.getPointAt(u);
    curve.getTangentAt(u, tangent).normalize();
    // `side` lies in the plane of the arc, `depth` points towards the viewer.
    side.crossVectors(tangent, zAxis).normalize();
    depth.crossVectors(side, tangent).normalize();
    const rx = smoothProfile(widthKeys, u);
    const rz = smoothProfile(depthKeys, u);
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const c = Math.cos(a) * rx;
      const s = Math.sin(a) * rz;
      positions.push(p.x + side.x * c + depth.x * s, p.y + side.y * c + depth.y * s, p.z + side.z * c + depth.z * s);
      uvs.push(j / sides, u);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * (sides + 1) + j;
      const b = a + sides + 1;
      indices.push(a, b, b + 1, a, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return { geometry, tip: curve.getPointAt(1) };
}

export function createSanta({ shadows = true, detail = 'high', material = 'physical', merge = false } = {}) {
  const d = DETAIL[detail] || DETAIL.high;
  const m = createMaterials(material);
  const origins = new WeakMap();
  const sphere = new THREE.SphereGeometry(1, d.sphere[0], d.sphere[1]);

  const root = new THREE.Group();
  root.name = 'Little Santa';
  origins.set(root, new THREE.Vector3());

  function attach(parent, object, abs = [0, 0, 0]) {
    const o = origins.get(parent);
    object.position.set(abs[0] - o.x, abs[1] - o.y, abs[2] - o.z);
    if (object.isMesh) {
      object.castShadow = shadows;
      object.receiveShadow = shadows;
    }
    parent.add(object);
    return object;
  }

  function pivot(name, parent, abs) {
    const group = new THREE.Group();
    group.name = name;
    origins.set(group, new THREE.Vector3(...abs));
    attach(parent, group, abs);
    group.userData.restPosition = group.position.toArray();
    return group;
  }

  function ellipsoid(name, mat, position, scale, parent, rotation = [0, 0, 0]) {
    const mesh = new THREE.Mesh(sphere, mat);
    mesh.name = name;
    mesh.scale.set(...scale);
    mesh.rotation.set(...rotation);
    return attach(parent, mesh, position);
  }

  // Geometry already built in root space only needs its parent's offset removed.
  function absoluteMesh(name, geometry, mat, parent) {
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.name = name;
    return attach(parent, mesh, [0, 0, 0]);
  }

  function lathe(name, points, mat, zScale, parent) {
    const geometry = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), d.lathe);
    const mesh = absoluteMesh(name, geometry, mat, parent);
    mesh.scale.z = zScale;
    return mesh;
  }

  function ring(name, points, radius, mat, parent, segments) {
    const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), true, 'centripetal');
    return absoluteMesh(name, new THREE.TubeGeometry(curve, segments, radius, d.tubeRadial, true), mat, parent);
  }

  const body = pivot('Body', root, [0, 0.45, 0]);
  const head = pivot('Head', body, [0, 2.15, 0.1]);
  const leftArm = pivot('Left arm', body, [-0.86, 1.78, 0]);
  const rightArm = pivot('Right arm', body, [0.86, 1.78, 0]);
  const leftFoot = pivot('Left foot', root, [-0.48, 0.19, 0.28]);
  const rightFoot = pivot('Right foot', root, [0.48, 0.19, 0.28]);

  // ── Body ────────────────────────────────────────────────────────────────
  lathe('Red bell-shaped coat', [
    [0, 0.46], [0.66, 0.46], [0.92, 0.52], [1.08, 0.65],
    [1.1, 0.84], [1.06, 1.14], [0.96, 1.52], [0.77, 1.91],
    [0.48, 2.12], [0, 2.15],
  ], m.red, 0.82, body);

  lathe('Fluffy white coat hem', [
    [0, 0.4], [0.68, 0.4], [0.93, 0.44], [1.08, 0.54],
    [1.11, 0.64], [1.08, 0.71], [1.01, 0.72],
  ], m.fur, 0.84, body);

  const beltPath = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    beltPath.push([1.096 * Math.cos(a), 0.87, 0.825 * Math.sin(a)]);
  }
  ring('Black belt', beltPath, 0.105, m.belt, body, d.belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.47, 0.08), m.gold);
  buckle.name = 'Golden belt buckle';
  attach(body, buckle, [0, 0.87, 0.91]);
  const buckleInset = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.25, 0.025), m.belt);
  buckleInset.name = 'Buckle inset';
  attach(body, buckleInset, [0, 0.87, 0.963]);
  ellipsoid('Buckle pin', m.gold, [-0.02, 0.87, 0.983], [0.12, 0.035, 0.025], body);

  // ── Feet ────────────────────────────────────────────────────────────────
  for (const [foot, s] of [[leftFoot, -1], [rightFoot, 1]]) {
    ellipsoid(`${s < 0 ? 'Left' : 'Right'} boot`, m.black, [s * 0.48, 0.19, 0.28], [0.36, 0.19, 0.44], foot, [0, s * -0.1, 0]);
    ellipsoid('Boot toe shine', m.bootShine, [s * 0.48, 0.26, 0.58], [0.19, 0.045, 0.08], foot);
  }

  // ── Arms: rounded sleeves, cuffs and glossy mitten hands ──────────────────
  for (const [arm, s] of [[leftArm, -1], [rightArm, 1]]) {
    ellipsoid(`${s < 0 ? 'Left' : 'Right'} sleeve`, m.brightRed, [s * 1.02, 1.27, 0.02], [0.29, 0.66, 0.31], arm, [0, 0, s * 0.3]);
    ellipsoid('Sleeve white cuff', m.fur, [s * 1.21, 0.89, 0.12], [0.34, 0.17, 0.36], arm, [0, 0, s * 0.28]);
    ellipsoid('Black mitten', m.black, [s * 1.28, 0.65, 0.17], [0.24, 0.28, 0.29], arm, [0, 0, s * 0.16]);
    ellipsoid('Mitten thumb', m.black, [s * 1.12, 0.62, 0.34], [0.11, 0.15, 0.13], arm, [0, 0, s * -0.55]);
  }

  // ── Head: face, hair and beard ───────────────────────────────────────────
  ellipsoid('Round peach face', m.skin, [0, 2.52, 0.11], [0.77, 0.78, 0.65], head);
  ellipsoid('Back hair', m.fur, [0, 2.42, -0.2], [0.74, 0.62, 0.44], head);
  for (const s of [-1, 1]) {
    ellipsoid('Curly side hair', m.fur, [s * 0.68, 2.46, 0.04], [0.26, 0.52, 0.4], head);
    ellipsoid('Lower side curl', m.fur, [s * 0.73, 2.04, 0.24], [0.28, 0.38, 0.37], head);
    ellipsoid('Beard cheek curl', m.fur, [s * 0.62, 1.82, 0.43], [0.3, 0.32, 0.34], head);
  }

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
    depth: 0.13, bevelEnabled: true, bevelSize: 0.14, bevelThickness: 0.15, bevelSegments: d.bevel, curveSegments: d.curve, steps: 1,
  }), m.fur);
  beard.name = 'Sculpted pointed beard';
  attach(head, beard, [0, 0, 0.58]);
  ellipsoid('Beard central volume', m.fur, [0, 1.85, 0.68], [0.52, 0.42, 0.24], head);
  ellipsoid('Beard lower tuft', m.fur, [0, 1.57, 0.69], [0.31, 0.3, 0.2], head);
  for (const s of [-1, 1]) {
    ellipsoid('Beard rounded tuft', m.furShade, [s * 0.37, 1.63, 0.65], [0.22, 0.23, 0.13], head);
  }

  // Blush, bead eyes and tiny raised brows give the face its toy-like expression.
  for (const s of [-1, 1]) {
    ellipsoid('Rosy cheek', m.pink, [s * 0.47, 2.37, 0.655], [0.18, 0.115, 0.09], head);
    ellipsoid('Glossy black eye', m.black, [s * 0.32, 2.66, 0.715], [0.115, 0.133, 0.086], head);
    ellipsoid('Eye glint', m.glint, [s * 0.32 - 0.034, 2.71, 0.794], [0.028, 0.032, 0.01], head);
    ellipsoid('White eyebrow', m.fur, [s * 0.33, 2.88, 0.65], [0.145, 0.058, 0.08], head, [0, 0, s * -0.12]);
  }

  ellipsoid('Left moustache', m.fur, [-0.25, 2.29, 0.82], [0.35, 0.16, 0.19], head, [0, 0, 0.17]);
  ellipsoid('Right moustache', m.fur, [0.25, 2.29, 0.82], [0.35, 0.16, 0.19], head, [0, 0, -0.17]);
  ellipsoid('Cherry red nose', m.brightRed, [0, 2.45, 1.0], [0.17, 0.16, 0.16], head);

  // ── Hat ─────────────────────────────────────────────────────────────────
  const hat = createHatGeometry(d.hat);
  absoluteMesh('Floppy red Santa hat', hat.geometry, m.brightRed, head);

  const brimPath = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    brimPath.push([0.8 * Math.cos(a), 3.0 - 0.05 * Math.cos(a), 0.585 * Math.sin(a) + 0.03]);
  }
  ring('Thick white hat brim', brimPath, 0.205, m.fur, head, d.brim);
  ellipsoid('Fluffy hat pompom', m.fur, [hat.tip.x + 0.03, hat.tip.y - 0.07, hat.tip.z], [0.27, 0.26, 0.27], head);

  if (merge) {
    const merged = material === 'physical'
      ? new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.23 })
      : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.27 });
    for (const part of [body, head, leftArm, rightArm, leftFoot, rightFoot]) mergeMeshes(part, merged, shadows);
    sphere.dispose();
  }
  return root;
}

// Bakes every mesh directly under `group` into one geometry, with each original
// material's colour stored per vertex, so the whole part is a single draw call.
function mergeMeshes(group, material, shadows) {
  const meshes = group.children.filter(child => child.isMesh);
  if (meshes.length === 0) return;
  const geometries = meshes.map(mesh => {
    mesh.updateMatrix();
    const geometry = new THREE.BufferGeometry();
    const source = mesh.geometry;
    geometry.setAttribute('position', source.attributes.position.clone());
    geometry.setAttribute('normal', source.attributes.normal.clone());
    const count = source.attributes.position.count;
    geometry.setIndex(source.index ? source.index.clone() : Array.from({ length: count }, (_, i) => i));
    geometry.applyMatrix4(mesh.matrix);
    const { r, g, b } = mesh.material.color;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) colors.set([r, g, b], i * 3);
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geometry;
  });
  const mesh = new THREE.Mesh(mergeGeometries(geometries, false), material);
  mesh.name = `${group.name} (merged)`;
  mesh.castShadow = shadows;
  mesh.receiveShadow = shadows;
  for (const old of meshes) {
    group.remove(old);
    if (old.geometry.type !== 'SphereGeometry') old.geometry.dispose();
    old.material.dispose();
  }
  geometries.forEach(geometry => geometry.dispose());
  group.add(mesh);
}
