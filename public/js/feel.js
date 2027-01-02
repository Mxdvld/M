// How each mattress answers a press. Depth depends only on the stated firmness (3 medium, 4 medium firm),
// so mattresses with the same firmness sink the same amount. Width and bounce illustrate the material.
export const depthOf = (firmness) => ({ 1: 0.13, 2: 0.115, 3: 0.1, 4: 0.062, 5: 0.04 }[firmness] || 0.07);
export const FEEL = {
  springs: { spread: 0.17, pull: 150, drag: 11 },
  foam: { spread: 0.19, pull: 42, drag: 13 },
  latex: { spread: 0.24, pull: 210, drag: 13 },
};
export const calm = matchMedia('(prefers-reduced-motion:reduce)');
/** One step of a damped spring. s = { x, v }; returns true while it is still moving. */
export function spring(s, target, { pull, drag }, dt) {
  if (calm.matches) { s.x = target; s.v = 0; return false; }
  for (let i = 0; i < 4; i++) { s.v += ((target - s.x) * pull - s.v * drag) * (dt / 4); s.x += s.v * (dt / 4); }
  if (Math.abs(target - s.x) < 1e-3 && Math.abs(s.v) < 1e-2) { s.x = target; s.v = 0; return false; }
  return true;
}
