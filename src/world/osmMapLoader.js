/**
 * Lightweight loader for cached OpenStreetMap Auraiya geometry (/data/auraiya_map.json).
 * Loaded asynchronously so the game boots instantly offline on mobile with zero errors.
 */
let cachedOSM = null;

export async function loadAuraiyaOSMMap() {
  if (cachedOSM) return cachedOSM;
  try {
    const res = await fetch('/data/auraiya_map.json', { cache: 'default' });
    if (!res.ok) return null;
    const data = await res.json();
    cachedOSM = data;
    return data;
  } catch {
    return null;
  }
}

export function getCachedOSMMap() {
  return cachedOSM;
}
