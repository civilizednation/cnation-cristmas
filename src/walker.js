import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createSanta } from './santa/createSanta.js';
import { createWalkAnimator } from './santa/walk.js';

// A small Santa that strolls along the bottom of any page.
//
// It renders into a small square canvas that is moved with a CSS transform, so
// the GPU only ever draws `size × size` pixels. The canvas ignores the pointer,
// so the page underneath stays fully clickable.

const VIEW_HEIGHT = 5.2; // model units visible from top to bottom of the canvas
const WALK_YAW = 1.05; // radians: 3/4 view so the face stays visible while walking

const DEFAULTS = {
  size: 120, // canvas size in CSS pixels (Santa is ~85% of this tall)
  bottom: 0, // distance from the bottom of the viewport, px
  speed: 1, // walking cadence multiplier (1 = slow stroll)
  zIndex: 2147483000,
  rest: true, // stop now and then and look at the viewer
  container: null, // element to attach to (defaults to document.body)
};

export function mountSantaWalker(options = {}) {
  const opts = { ...DEFAULTS, ...options };
  const size = Math.max(40, Number(opts.size) || DEFAULTS.size);
  const container = opts.container || document.body;
  const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.dataset.santaWalker = '';
  Object.assign(canvas.style, {
    position: 'fixed',
    left: '0px',
    bottom: `${Number(opts.bottom) || 0}px`,
    width: `${size}px`,
    height: `${size}px`,
    pointerEvents: 'none',
    zIndex: String(opts.zIndex),
    willChange: 'transform',
  });

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (error) {
    console.warn('[santa-walker] WebGL is not available', error);
    return { element: null, destroy() {}, pause() {}, resume() {} };
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(size, size, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.5;
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  scene.environment = envTexture;
  scene.environmentIntensity = 0.7;
  scene.add(new THREE.AmbientLight(0xffd7ba, 0.6));
  const key = new THREE.DirectionalLight(0xffe7cf, 3.6);
  key.position.set(-3, 7, 7);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xff8870, 2);
  rim.position.set(4, 5, -4);
  scene.add(rim);

  const half = VIEW_HEIGHT / 2;
  const camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 50);
  camera.position.set(0, 4.6, 14);
  camera.lookAt(0, 2.05, 0);

  const santa = createSanta({ shadows: false });
  scene.add(santa);
  const walk = createWalkAnimator(santa, { cadence: Number(opts.speed) || 1 });

  // Soft blob shadow under the feet.
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = shadowCanvas.height = 64;
  const g = shadowCanvas.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(0,0,0,0.4)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 2.6),
    new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  scene.add(shadow);

  // How many CSS pixels one model unit covers, used to keep boots from sliding.
  const pxPerUnit = size / VIEW_HEIGHT;
  const margin = size * 0.12;

  let x = Math.random() * Math.max(0, window.innerWidth - size);
  let dir = Math.random() < 0.5 ? -1 : 1;
  let yaw = dir * WALK_YAW;
  let mode = reducedMotion ? 'still' : 'walk';
  let modeTime = 0;
  let nextRest = 9 + Math.random() * 14;
  let turnFrom = yaw;
  let turnTo = yaw;
  let running = true;
  let frame = 0;
  const clock = new THREE.Clock();

  const maxX = () => Math.max(0, window.innerWidth - size + margin);
  const minX = () => -margin;
  const ease = t => t * t * (3 - 2 * t);

  function startTurn(to, nextMode) {
    mode = 'turn';
    modeTime = 0;
    turnFrom = yaw;
    turnTo = to;
    turnNext = nextMode;
  }
  let turnNext = 'walk';

  function step(dt) {
    modeTime += dt;
    let target = 0;

    if (mode === 'walk') {
      target = 1;
      nextRest -= dt;
      if (dir > 0 && x >= maxX()) {
        dir = -1;
        startTurn(-WALK_YAW, 'walk');
      } else if (dir < 0 && x <= minX()) {
        dir = 1;
        startTurn(WALK_YAW, 'walk');
      } else if (opts.rest && nextRest <= 0) {
        nextRest = 14 + Math.random() * 18;
        startTurn(0, 'rest');
      }
    } else if (mode === 'turn') {
      const t = Math.min(1, modeTime / 1.1);
      yaw = turnFrom + (turnTo - turnFrom) * ease(t);
      target = 0.35; // shuffle the feet while turning
      if (t >= 1) {
        mode = turnNext;
        modeTime = 0;
      }
    } else if (mode === 'rest') {
      if (modeTime > 2.6) startTurn(dir * WALK_YAW, 'walk');
    } else if (mode === 'still') {
      yaw = 0;
    }

    const travelled = walk.update(dt, target);
    if (mode === 'walk') {
      x += dir * travelled * Math.sin(WALK_YAW) * pxPerUnit;
      x = Math.min(Math.max(x, minX()), maxX());
    }
    santa.rotation.y = yaw;
    canvas.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
    renderer.render(scene, camera);
  }

  function loop() {
    if (!running) return;
    frame = requestAnimationFrame(loop);
    step(clock.getDelta());
  }

  function onResize() {
    x = Math.min(Math.max(x, minX()), maxX());
  }
  window.addEventListener('resize', onResize);

  if (reducedMotion) {
    x = maxX() - margin;
    step(0);
    running = false;
  } else {
    loop();
  }

  return {
    element: canvas,
    pause() {
      running = false;
      cancelAnimationFrame(frame);
    },
    resume() {
      if (running || reducedMotion) return;
      running = true;
      clock.getDelta();
      loop();
    },
    destroy() {
      this.pause();
      window.removeEventListener('resize', onResize);
      santa.traverse(o => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      shadow.geometry.dispose();
      shadow.material.dispose();
      shadowTexture.dispose();
      envTexture.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
