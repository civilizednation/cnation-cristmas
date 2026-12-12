// Entry point for the drop-in script build (santa-walker.js).
//
//   <script src="https://civilizednation.github.io/cnation-cristmas/santa-walker.js"
//           data-size="110" data-bottom="8" data-speed="1"></script>
//
// When loaded through a <script> tag it mounts itself; set data-auto="false"
// to mount manually with window.SantaWalker.mountSantaWalker({...}).
import { mountSantaWalker } from './walker.js';

export { mountSantaWalker };

const script = typeof document !== 'undefined' ? document.currentScript : null;

if (script && script.dataset.auto !== 'false') {
  const { size, bottom, speed, zIndex, rest } = script.dataset;
  const options = {};
  if (size) options.size = Number(size);
  if (bottom) options.bottom = Number(bottom);
  if (speed) options.speed = Number(speed);
  if (zIndex) options.zIndex = Number(zIndex);
  if (rest) options.rest = rest !== 'false';
  const start = () => mountSantaWalker(options);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
