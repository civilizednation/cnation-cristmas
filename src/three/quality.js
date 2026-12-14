// ─────────────────────────────────────────────────────────────────────────────
// Single source of truth for how finely 3D models are built.
//
// Every character, prop and map builder takes its segment counts, material type
// and merge setting from here. Do not type segment numbers into model files:
// pick a preset instead. Rules and budgets: docs/threejs-optimization-guide.md
//
// Measured on the Santa (one figure):
//   showcase (high · physical · no merge)  96k triangles · 45 draw calls · 11 materials
//   game     (low · standard · merged)     ~9k triangles ·  6 draw calls ·  1 material
// and side by side they were indistinguishable at normal viewing sizes.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Segment counts per detail level.
 *   sphere      – [width, height] segments of the shared unit sphere (ellipsoids)
 *   lathe       – radial segments of LatheGeometry (bodies, bells, bottles)
 *   tubeRadial  – segments around a TubeGeometry's cross-section
 *   tubeRing    – segments along a closed tube (belts, rims); scale up for big rings
 *   sweep       – [rings, sides] of shapes swept along a curve (hats, tails)
 *   curve       – curveSegments of ExtrudeGeometry shapes
 *   bevel       – bevelSegments of ExtrudeGeometry
 */
export const DETAIL = {
  high: { sphere: [40, 28], lathe: 64, tubeRadial: 12, tubeRing: 96, sweep: [96, 36], curve: 12, bevel: 4 },
  medium: { sphere: [20, 14], lathe: 28, tubeRadial: 8, tubeRing: 48, sweep: [40, 18], curve: 6, bevel: 3 },
  low: { sphere: [12, 9], lathe: 16, tubeRadial: 6, tubeRing: 28, sweep: [24, 12], curve: 4, bevel: 2 },
};

/** Ready-made option sets to pass to a model builder. */
export const PRESETS = {
  // Default for games, widgets and anything with more than one figure on screen.
  game: { detail: 'low', material: 'standard', merge: true },
  // Large figures that fill a big part of the screen.
  hero: { detail: 'medium', material: 'standard', merge: true },
  // Single close-up showcase only (and GLB export).
  showcase: { detail: 'high', material: 'physical', merge: false },
};

export const DEFAULT_QUALITY = PRESETS.game;

/** Segment counts for a detail level name, falling back to the default. */
export function detailFor(level) {
  return DETAIL[level] || DETAIL[DEFAULT_QUALITY.detail];
}
