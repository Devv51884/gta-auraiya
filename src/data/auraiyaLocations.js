/**
 * Single Source of Truth for the 1000m x 1000m GTA Auraiya Map.
 * Synced directly to src/data/auraiyaRoadGraph.js so 3D World, Zone Banner,
 * Corner Minimap, and Full-Screen Interactive Map match 100%.
 */

import {
  WORLD_SIZE,
  WORLD_HALF,
  ROAD_NODES,
  ROAD_EDGES,
  RESOLVED_ROADS,
  FLYOVERS,
  CANAL_BRIDGES,
} from './auraiyaRoadGraph.js';

export { WORLD_SIZE, WORLD_HALF, ROAD_NODES, ROAD_EDGES, FLYOVERS, CANAL_BRIDGES };

/**
 * Water bodies:
 * - Nehar (Etawah/Auraiya Branch Canal) crossing Phaphund Road at z = -330
 * - Yamuna River along South edge beyond Devkali Mandir & Yamuna Ghat
 * - Satti Talab stepped pond near Homeganj / Old City
 */
export const WATER_BODIES = [
  { id: 'nehar', name: 'Nehar (Canal)', hi: 'नहर', x: -500, z: -342, w: 1000, h: 24, y: 0.08, type: 'canal' },
  { id: 'yamuna', name: 'Yamuna River', hi: 'यमुना नदी', x: -500, z: 416, w: 1000, h: 84, y: 0.06, type: 'river' },
  { id: 'satti_talab', name: 'Satti Talab', hi: 'सत्ती तालाब', x: -124, z: -138, w: 30, h: 24, y: 0.28, type: 'pond' },
];

/**
 * Expose resolved connected road segments as ROADS for backward compatibility across UI/physics
 */
export const ROADS = RESOLVED_ROADS;

/**
 * All 14 Iconic Auraiya Landmarks & Interactive Zones synced onto the connected road graph
 */
export const LANDMARKS = [
  {
    id: 'subhash_chowk',
    x: 0, z: 0, radius: 34, w: 46, d: 46,
    type: 'chowk',
    en: 'Subhash Chowk',
    hi: 'सुभाष चौक',
    color: '#facc15',
    desc: 'Ground-level iconic roundabout with Netaji statue & directional boards',
  },
  {
    id: 'sanjay_gate',
    x: 96, z: 0, radius: 26, w: 18, d: 24,
    type: 'gate',
    en: 'Sanjay Gate & Main Bazaar',
    hi: 'संजय गेट • मुख्य बाजार',
    color: '#fb923c',
    desc: 'Arched gateway spanning Main Market Road with lively illuminated shops',
  },
  {
    id: 'ladies_market',
    x: 96, z: -48, radius: 24, w: 34, d: 44,
    type: 'bazaar',
    en: 'Ladies Market',
    hi: 'लेडीज मार्केट',
    color: '#f472b6',
    desc: 'Directly opposite Sanjay Gate • connected to Homeganj & Main Bazaar',
  },
  {
    id: 'tehsil_auraiya',
    x: -185, z: -155, radius: 32, w: 48, d: 42,
    type: 'court',
    en: 'Tehsil Auraiya',
    hi: 'तहसील औरैया',
    color: '#cbd5e1',
    desc: 'Branching off the right side of Homeganj • government revenue complex',
  },
  {
    id: 'jamalsahay',
    x: 425, z: 305, radius: 32, w: 50, d: 46,
    type: 'bazaar',
    en: 'Jamalsahay',
    hi: 'जमालशाह',
    color: '#fbbf24',
    desc: 'Connected directly past Numaish Maidan on the Sanjay Gate route',
  },
  {
    id: 'numaish_maidan',
    x: 348, z: 305, radius: 66, w: 120, d: 98,
    type: 'mela',
    en: 'Numaish Maidan',
    hi: 'नुमाइश मैदान • औरैया',
    color: '#ec4899',
    desc: 'Walled mela ground with rotating Bada Jhoola, jhalar lights & 2 stunt ramps',
  },
  {
    id: 'jalaun_chauraha',
    x: -230, z: -240, radius: 42, w: 58, d: 58,
    type: 'flyover',
    en: 'Jalaun Chauraha (Overbridge)',
    hi: 'जालौन चौराहा • ओवरब्रिज',
    color: '#f59e0b',
    desc: 'NH-19 elevated flyover above • ground-level chauraha below',
  },
  {
    id: 'khanpur_chauraha',
    x: 20, z: -240, radius: 42, w: 58, d: 58,
    type: 'flyover',
    en: 'Khanpur Chauraha (Overbridge)',
    hi: 'खानपुर चौराहा • ओवरब्रिज',
    color: '#f59e0b',
    desc: 'NH-19 elevated flyover above • police booth & dhabas below',
  },
  {
    id: 'dayalpur_chauraha',
    x: 260, z: -240, radius: 42, w: 58, d: 58,
    type: 'flyover',
    en: 'Dayalpur Chauraha (Overbridge)',
    hi: 'दयालपुर चौराहा • ओवरब्रिज',
    color: '#f59e0b',
    desc: 'NH-19 elevated flyover above • Dayalpur crossroads below',
  },
  {
    id: 'jc_chauraha',
    x: 0, z: 195, radius: 38, w: 54, d: 54,
    type: 'chowk',
    en: 'JC Chauraha',
    hi: 'जे.सी. चौराहा',
    color: '#facc15',
    desc: 'Ground-level hub with high-mast light tower & signals (NO flyover)',
  },
  {
    id: 'nehar_pul',
    x: 20, z: -330, radius: 34, w: 30, d: 50,
    type: 'bridge',
    en: 'Nehar Pul (Phaphund Rd)',
    hi: 'नहर पुल • फफूंद रोड',
    color: '#38bdf8',
    desc: 'Concrete bridge over the reflective Nehar canal & dirt patri',
  },
  {
    id: 'indian_oil_pump',
    x: 82, z: 158, radius: 26, w: 36, d: 28,
    type: 'fuel',
    en: 'IndianOil Petrol Pump',
    hi: 'इंडियन ऑयल पेट्रोल पंप',
    color: '#f97316',
    desc: 'Repair vehicle in green bay • crashing pumps triggers explosion!',
  },
  {
    id: 'suditi_global',
    x: -140, z: -424, radius: 44, w: 72, d: 58,
    type: 'school',
    en: 'Suditi Global Academy',
    hi: 'सुदिति ग्लोबल एकेडमी',
    color: '#22c55e',
    desc: 'Gated campus with sports ground & drivable Yellow School Bus',
  },
  {
    id: 'jaypee_school',
    x: -315, z: -424, radius: 46, w: 76, d: 58,
    type: 'school',
    en: 'Jaypee International School',
    hi: 'जेपी इंटरनेशनल स्कूल',
    color: '#22c55e',
    desc: 'Phaphund Road campus with drivable Yellow School Bus outside',
  },
  {
    id: 'munsif_court',
    x: -96, z: 88, radius: 36, w: 54, d: 50,
    type: 'court',
    en: 'Munsif Court / Kachahari',
    hi: 'मुंसिफ कोर्ट • कचहरी',
    color: '#e2e8f0',
    desc: 'Pay ₹500 bail in yellow marker to clear Wanted Stars',
  },
  {
    id: 'police_line',
    x: 168, z: 118, radius: 42, w: 72, d: 60,
    type: 'police',
    en: 'Police Line Auraiya',
    hi: 'पुलिस लाइन • औरैया',
    color: '#3b82f6',
    desc: 'Restricted compound — entering triggers instant 3 Wanted Stars!',
  },
  {
    id: 'bus_stand',
    x: -172, z: 122, radius: 38, w: 62, d: 52,
    type: 'bus',
    en: 'Auraiya Bus Stand',
    hi: 'औरैया बस अड्डा • रोडवेज',
    color: '#0ea5e9',
    desc: 'UP Roadways depot with sculpted drivable coach buses',
  },
  {
    id: 'devkali_mandir',
    x: -230, z: 345, radius: 44, w: 66, d: 54,
    type: 'mandir',
    en: 'Devkali Mandir & Yamuna Ghat',
    hi: 'देवकली मंदिर • यमुना घाट',
    color: '#ff7a18',
    desc: 'Authentic Devkali Mahadev Mandir • press E for Darshan & Yamuna Ghat',
  },
];

/**
 * 14 Authentic Auraiya Mohallas nested cleanly between connected road corridors
 */
export const MOHALLAS = [
  { id: 'homeganj', x: -115, z: -88, w: 86, d: 68, radius: 42, en: 'Homeganj', hi: 'होमगंज' },
  { id: 'tilak_nagar', x: 108, z: 72, w: 76, d: 62, radius: 38, en: 'Tilak Nagar', hi: 'तिलक नगर' },
  { id: 'satteshwar', x: 138, z: -102, w: 86, d: 72, radius: 42, en: 'Satteshwar', hi: 'सत्तेश्वर' },
  { id: 'narayanpur', x: -115, z: -305, w: 78, d: 52, radius: 34, en: 'Narayanpur', hi: 'नारायणपुर' },
  { id: 'brahm_nagar', x: -332, z: 96, w: 92, d: 80, radius: 44, en: 'Brahm Nagar', hi: 'ब्रह्म नगर' },
  { id: 'govind_nagar', x: 128, z: 292, w: 94, d: 76, radius: 44, en: 'Govind Nagar', hi: 'गोविंद नगर' },
  { id: 'phoolganj', x: -58, z: -165, w: 72, d: 56, radius: 34, en: 'Phoolganj', hi: 'फूलगंज' },
  { id: 'kakrahi_bazaar', x: 64, z: -158, w: 74, d: 56, radius: 34, en: 'Kakrahi Bazaar', hi: 'ककरही बाजार' },
  { id: 'azad_nagar', x: 356, z: -96, w: 94, d: 76, radius: 44, en: 'Azad Nagar', hi: 'आजाद नगर' },
  { id: 'shivpuri', x: -102, z: 296, w: 92, d: 76, radius: 44, en: 'Shivpuri', hi: 'शिवपुरी' },
  { id: 'padheen_darwaza', x: 185, z: -6, w: 58, d: 44, radius: 28, en: 'Padheen Darwaza', hi: 'पढ़ीन दरवाजा' },
  { id: 'jamalshah', x: -46, z: -44, w: 62, d: 48, radius: 30, en: 'Jamalshah', hi: 'जमालशाह' },
  { id: 'khanpur_mohalla', x: 138, z: -420, w: 92, d: 68, radius: 42, en: 'Khanpur Mohalla', hi: 'खानपुर' },
  { id: 'dayalpur_mohalla', x: 356, z: -418, w: 92, d: 68, radius: 42, en: 'Dayalpur Mohalla', hi: 'दयालपुर' },
];

/**
 * Interactive gameplay coordinates synced directly between 3D world, physics, and UI
 */
export const GAMEPLAY_MARKERS = {
  chaiStall: { x: 46, z: -13.5 },
  repairBay: { x: 82, z: 174, radius: 6.5 },
  bailMarker: { x: -72, z: 98, radius: 5.5, cost: 500 },
  policeZone: { minX: 132, maxX: 204, minZ: 88, maxZ: 148 },
  dispenserCoords: [
    { x: 72, z: 158 },
    { x: 78, z: 158 },
    { x: 86, z: 158 },
    { x: 92, z: 158 },
  ],
  devkaliDarshan: { x: -206, z: 345, radius: 13.5, greeting: '🙏 हर हर महादेव! देवकली मंदिर से आशीर्वाद मिला (+₹101, Full HP)' },
  stuntRamps: [
    { x: 316, z: 278, w: 7.5, l: 13, h: 3.1, rotY: 0 },
    { x: 378, z: 325, w: 7.5, l: 13, h: 3.4, rotY: Math.PI },
  ],
  bridges: CANAL_BRIDGES,
  flyovers: FLYOVERS,
  wetPuddles: [
    { x: 64, z: 2.5, r: 4.4 },
    { x: -16, z: 18, r: 4.0 },
  ],
};

export function getZoneAt(x, z) {
  for (const lm of LANDMARKS) {
    if (Math.hypot(x - lm.x, z - lm.z) <= lm.radius) {
      return { en: lm.en, hi: lm.hi, id: lm.id, type: 'landmark' };
    }
  }
  for (const m of MOHALLAS) {
    if (Math.abs(x - m.x) <= m.w * 0.5 && Math.abs(z - m.z) <= m.d * 0.5) {
      return { en: m.en, hi: m.hi, id: m.id, type: 'mohalla' };
    }
  }
  for (const r of ROADS) {
    const dx = r.x2 - r.x1;
    const dz = r.z2 - r.z1;
    const lenSq = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - r.x1) * dx + (z - r.z1) * dz) / lenSq));
    const px = r.x1 + dx * t;
    const pz = r.z1 + dz * t;
    if (Math.hypot(x - px, z - pz) <= r.width * 0.72) {
      return { en: r.name, hi: r.hi, id: r.id, type: 'road' };
    }
  }
  return { en: 'Auraiya • UP 79', hi: 'औरैया', id: 'auraiya', type: 'city' };
}

export function getAllWaypoints() {
  return [
    ...LANDMARKS.map((l) => ({ id: l.id, x: l.x, z: l.z, en: l.en, hi: l.hi, type: l.type, color: l.color })),
    ...MOHALLAS.map((m) => ({ id: m.id, x: m.x, z: m.z, en: m.en, hi: m.hi, type: 'mohalla', color: '#93c5fd' })),
  ];
}
