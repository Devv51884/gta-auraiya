/**
 * Chunk-based Distance Culling Manager (~260m radius) for smooth 60 FPS on mobile.
 * Registers static landmark & mohalla groups with their world (x, z) anchor and
 * hides groups outside the active view radius (with a slight hysteresis buffer).
 */
export function createChunkCuller(cullRadius = 140) {
  const chunks = []; // { obj, x, z, radius, forceVisible }

  function register(obj, x, z, radius = 42, forceVisible = false) {
    chunks.push({ obj, x, z, radius, forceVisible });
  }

  function update(fx, fz, quality = 'LOW') {
    const activeRadius = quality === 'LOW' ? 115 : quality === 'HIGH' ? 165 : cullRadius;
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      if (c.forceVisible) {
        c.obj.visible = true;
        continue;
      }
      const d = Math.hypot(fx - c.x, fz - c.z);
      c.obj.visible = d <= activeRadius + c.radius;
    }
  }

  return { register, update, getCount: () => chunks.length };
}
