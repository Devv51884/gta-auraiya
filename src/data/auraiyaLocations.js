/**
 * Single Source of Truth for the 1000m x 1000m GTA Auraiya Map.
 * Every landmark, mohalla, road corridor, water body, and interactive zone is defined
 * once here and drives:
 *   1) 3D World Generation (src/world/*)
 *   2) Top-right Zone Banner (src/ui/hud.js)
 *   3) Corner Minimap & Full-Screen Interactive GPS Map (src/ui/fullMap.js)
 */

export const WORLD_SIZE = 1000;
export const WORLD_HALF = 500;

/**
 * Water bodies:
 * - Nehar (Etawah/Auraiya Branch Canal) crossing Phaphund Road at z = -155
 * - Yamuna River along the South-West/South edge beyond Devkali Mandir
 */
export const WATER_BODIES = [
  { id: 'nehar', name: 'Nehar (Canal)', hi: 'नहर', x: -500, z: -168, w: 1000, h: 26, y: 0.08, type: 'canal' },
  { id: 'yamuna', name: 'Yamuna River', hi: 'यमुना नदी', x: -500, z: 412, w: 1000, h: 88, y: 0.06, type: 'river' },
  { id: 'satti_talab', name: 'Satti Talab', hi: 'सत्ती तालाब', x: -168, z: -102, w: 30, h: 24, y: 0.28, type: 'pond' },
];

/**
 * Road network definitions (tier: 'highway' | 'main' | 'connector' | 'dirt')
 * Coordinates represent centerlines from (x1,z1) to (x2,z2) with road width.
 */
export const ROADS = [
  // 4-lane NH-19 Highway along the North edge (Kanpur <- | -> Etawah)
  { id: 'nh19', name: 'NH-19 Highway (Kanpur ↔ Etawah)', hi: 'एनएच-19 राजमार्ग', x1: -490, z1: -310, x2: 490, z2: -310, width: 28, tier: 'highway', median: true },
  // Central Main Market Road (East-West across Subhash Chowk & Sanjay Gate)
  { id: 'main_market', name: 'Main Market Road', hi: 'मुख्य बाजार रोड', x1: -440, z1: 0, x2: 440, z2: 0, width: 16, tier: 'main', median: false },
  // Jalaun Road (North-South through Subhash Chowk -> JC Chauraha -> Yamuna belt)
  { id: 'jalaun_rd', name: 'Jalaun Road', hi: 'जालौन रोड', x1: 0, z1: -310, x2: 0, z2: 390, width: 18, tier: 'main', median: true },
  // South Highway / JC Chauraha Outer Belt
  { id: 'jc_belt', name: 'JC Chauraha Bypass', hi: 'जे.सी. चौराहा बाईपास', x1: -450, z1: 215, x2: 450, z2: 215, width: 20, tier: 'highway', median: true },
  // Phaphund Road (North-West corridor crossing Nehar Pul & linking schools to NH-19)
  { id: 'phaphund_west', name: 'Phaphund Road', hi: 'फफूंद रोड', x1: -145, z1: -450, x2: -145, z2: 0, width: 18, tier: 'main', median: true },
  // Nehar Patri (drivable dirt off-road bank track alongside the Nehar canal!)
  { id: 'nehar_patri_n', name: 'Nehar Patri (North)', hi: 'नहर पटरी', x1: -480, z1: -178, x2: 480, z2: -178, width: 7.5, tier: 'dirt', median: false },
  { id: 'nehar_patri_s', name: 'Nehar Patri (South)', hi: 'नहर पटरी', x1: -480, z1: -132, x2: 480, z2: -132, width: 7.5, tier: 'dirt', median: false },
  // Khanpur Highway Connector (East North-South corridor)
  { id: 'khanpur_rd', name: 'Khanpur Highway Connector', hi: 'खानपुर रोड', x1: 235, z1: -340, x2: 235, z2: 360, width: 18, tier: 'main', median: true },
  // Dayalpur Road (West North-South corridor)
  { id: 'dayalpur_rd', name: 'Dayalpur Road', hi: 'दयालपुर रोड', x1: -220, z1: -310, x2: -220, z2: 215, width: 14, tier: 'connector', median: false },
  // West Link to Devkali Mandir & Yamuna Ghat
  { id: 'devkali_link', name: 'Devkali Mandir Marg', hi: 'देवकली मंदिर मार्ग', x1: -235, z1: 215, x2: -235, z2: 390, width: 14, tier: 'connector', median: false },
];

/**
 * 14 Iconic Auraiya Landmarks & Interactive Zones
 */
export const LANDMARKS = [
  {
    id: 'subhash_chowk',
    x: 0, z: 0, radius: 34, w: 46, d: 46,
    type: 'chowk',
    en: 'Subhash Chowk',
    hi: 'सुभाष चौक',
    color: '#facc15',
    desc: 'Central roundabout with Netaji statue & directional boards',
  },
  {
    id: 'sanjay_gate',
    x: 76, z: 0, radius: 26, w: 18, d: 24,
    type: 'gate',
    en: 'Sanjay Gate & Main Bazaar',
    hi: 'संजय गेट • मुख्य बाजार',
    color: '#fb923c',
    desc: 'Iconic arched gateway & bustling Auraiya market',
  },
  {
    id: 'numaish_maidan',
    x: 335, z: 300, radius: 66, w: 120, d: 100,
    type: 'mela',
    en: 'Numaish Maidan',
    hi: 'नुमाइश मैदान • औरैया',
    color: '#ec4899',
    desc: 'Exhibition ground with Ferris wheel, festive lights & 2 stunt ramps',
  },
  {
    id: 'khanpur_chauraha',
    x: 235, z: -245, radius: 36, w: 50, d: 50,
    type: 'chowk',
    en: 'Khanpur Chauraha',
    hi: 'खानपुर चौराहा',
    color: '#facc15',
    desc: 'Busy highway connector with police booth, dhabas & E-rickshaw stand',
  },
  {
    id: 'dayalpur_chauraha',
    x: -220, z: -65, radius: 28, w: 40, d: 40,
    type: 'chowk',
    en: 'Dayalpur Chauraha',
    hi: 'दयालपुर चौराहा',
    color: '#facc15',
    desc: 'West crossroads with central pillar, coaching & chai nukkad',
  },
  {
    id: 'jc_chauraha',
    x: 0, z: 215, radius: 38, w: 56, d: 56,
    type: 'chowk',
    en: 'JC Chauraha',
    hi: 'जे.सी. चौराहा',
    color: '#facc15',
    desc: 'Major South rotary with high-mast floodlight tower & traffic signals',
  },
  {
    id: 'nehar_pul',
    x: -145, z: -155, radius: 34, w: 30, d: 52,
    type: 'bridge',
    en: 'Nehar Pul (Phaphund Rd)',
    hi: 'नहर पुल • फफूंद रोड',
    color: '#38bdf8',
    desc: 'Concrete bridge spanning the reflective Nehar canal & patri',
  },
  {
    id: 'indian_oil_pump',
    x: 78, z: 184, radius: 26, w: 34, d: 28,
    type: 'fuel',
    en: 'IndianOil Petrol Pump',
    hi: 'इंडियन ऑयल पेट्रोल पंप',
    color: '#f97316',
    desc: 'Repair vehicle in green bay • crashing pumps triggers explosion!',
  },
  {
    id: 'suditi_global',
    x: -292, z: -242, radius: 44, w: 72, d: 60,
    type: 'school',
    en: 'Suditi Global Academy',
    hi: 'सुदिति ग्लोबल एकेडमी',
    color: '#22c55e',
    desc: 'Gated campus with sports field & drivable Yellow School Bus',
  },
  {
    id: 'jaypee_school',
    x: -332, z: -386, radius: 46, w: 76, d: 62,
    type: 'school',
    en: 'Jaypee International School',
    hi: 'जेपी इंटरनेशनल स्कूल',
    color: '#22c55e',
    desc: 'Outer Phaphund Road campus with Yellow School Bus parked outside',
  },
  {
    id: 'munsif_court',
    x: -96, z: 88, radius: 36, w: 56, d: 52,
    type: 'court',
    en: 'Munsif Court / Kachahari',
    hi: 'मुंसिफ कोर्ट • कचहरी',
    color: '#e2e8f0',
    desc: 'Pay ₹500 bail in yellow marker to clear Wanted Stars',
  },
  {
    id: 'police_line',
    x: 168, z: 142, radius: 42, w: 72, d: 62,
    type: 'police',
    en: 'Police Line Auraiya',
    hi: 'पुलिस लाइन • औरैया',
    color: '#3b82f6',
    desc: 'Restricted compound — entering triggers instant 3 Wanted Stars!',
  },
  {
    id: 'bus_stand',
    x: -172, z: 145, radius: 38, w: 62, d: 54,
    type: 'bus',
    en: 'Auraiya Bus Stand',
    hi: 'औरैया बस अड्डा • रोडवेज',
    color: '#0ea5e9',
    desc: 'UP Roadways depot with drivable coach buses',
  },
  {
    id: 'devkali_mandir',
    x: -235, z: 334, radius: 42, w: 62, d: 52,
    type: 'mandir',
    en: 'Devkali Mandir & Yamuna Ghat',
    hi: 'देवकली मंदिर • यमुना घाट',
    color: '#ff7a18',
    desc: 'Press E for Darshan & prasad • reflective Yamuna River ghat',
  },
];

/**
 * 13 Authentic Auraiya Mohallas (with narrow 4.5m CC lanes, speed breakers & drains)
 */
export const MOHALLAS = [
  { id: 'homeganj', x: -72, z: -72, w: 82, d: 68, radius: 40, en: 'Homeganj', hi: 'होमगंज' },
  { id: 'tilak_nagar', x: 112, z: 72, w: 74, d: 64, radius: 36, en: 'Tilak Nagar', hi: 'तिलक नगर' },
  { id: 'satteshwar', x: 120, z: -78, w: 84, d: 66, radius: 40, en: 'Satteshwar', hi: 'सत्तेश्वर' },
  { id: 'narayanpur', x: -124, z: -238, w: 76, d: 62, radius: 36, en: 'Narayanpur', hi: 'नारायणपुर' },
  { id: 'brahm_nagar', x: -315, z: 78, w: 92, d: 78, radius: 44, en: 'Brahm Nagar', hi: 'ब्रह्म नगर' },
  { id: 'govind_nagar', x: 122, z: 302, w: 96, d: 78, radius: 44, en: 'Govind Nagar', hi: 'गोविंद नगर' },
  { id: 'phoolganj', x: -58, z: -238, w: 68, d: 62, radius: 34, en: 'Phoolganj', hi: 'फूलगंज' },
  { id: 'kakrahi_bazaar', x: 54, z: -222, w: 74, d: 64, radius: 36, en: 'Kakrahi Bazaar', hi: 'ककरही बाजार' },
  { id: 'azad_nagar', x: 332, z: -78, w: 96, d: 78, radius: 44, en: 'Azad Nagar', hi: 'आजाद नगर' },
  { id: 'shivpuri', x: -102, z: 308, w: 92, d: 76, radius: 44, en: 'Shivpuri', hi: 'शिवपुरी' },
  { id: 'padheen_darwaza', x: 162, z: 2, w: 62, d: 52, radius: 30, en: 'Padheen Darwaza', hi: 'पढ़ीन दरवाजा' },
  { id: 'khanpur_mohalla', x: 338, z: -224, w: 92, d: 72, radius: 42, en: 'Khanpur Mohalla', hi: 'खानपुर' },
  { id: 'dayalpur_mohalla', x: -332, z: -86, w: 92, d: 74, radius: 42, en: 'Dayalpur Mohalla', hi: 'दयालपुर' },
];

/**
 * Key gameplay marker coordinates synced directly between 3D world, logic, and UI
 */
export const GAMEPLAY_MARKERS = {
  chaiStall: { x: 46, z: -13.5 },
  repairBay: { x: 78, z: 196, radius: 6.5 },
  bailMarker: { x: -72, z: 96, radius: 5.5, cost: 500 },
  policeZone: { minX: 132, maxX: 204, minZ: 111, maxZ: 173 },
  dispenserCoords: [
    { x: 68, z: 184 },
    { x: 74, z: 184 },
    { x: 82, z: 184 },
    { x: 88, z: 184 },
  ],
  devkaliDarshan: { x: -214, z: 334, radius: 13.5, greeting: '🙏 हर हर महादेव! देवकली मंदिर से आशीर्वाद मिला (+₹101, Full HP)' },
  stuntRamps: [
    { x: 304, z: 274, w: 7.5, l: 13, h: 3.1, rotY: 0 },
    { x: 368, z: 318, w: 7.5, l: 13, h: 3.4, rotY: Math.PI },
  ],
  bridges: [
    // Phaphund Road Nehar Pul (smooth concrete elevated span across canal z=-168..-142)
    { id: 'nehar_pul', x: -145, z: -155, w: 18.5, l: 44, deckY: 2.2, rampL: 10 },
  ],
  wetPuddles: [
    { x: 56, z: 3.5, r: 4.5 }, // reflects Sanjay Gate!
    { x: -14, z: 22, r: 4.2 }, // reflects Subhash Chowk & headlights!
  ],
};

/**
 * Determine active Zone Banner (Hindi + English) from player/vehicle world position
 */
export function getZoneAt(x, z) {
  for (const lm of LANDMARKS) {
    if (Math.hypot(x - lm.x, z - lm.z) <= lm.radius) {
      return { en: lm.en, hi: lm.hi, id: lm.id, type: 'landmark' };
    }
  }
  for (const m of MOHALLAS) {
    if (
      Math.abs(x - m.x) <= m.w * 0.5 &&
      Math.abs(z - m.z) <= m.d * 0.5
    ) {
      return { en: m.en, hi: m.hi, id: m.id, type: 'mohalla' };
    }
  }
  // Check road proximity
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

/**
 * Combined lookup for GPS waypoint snapping on Full Map
 */
export function getAllWaypoints() {
  return [
    ...LANDMARKS.map((l) => ({ id: l.id, x: l.x, z: l.z, en: l.en, hi: l.hi, type: l.type, color: l.color })),
    ...MOHALLAS.map((m) => ({ id: m.id, x: m.x, z: m.z, en: m.en, hi: m.hi, type: 'mohalla', color: '#93c5fd' })),
  ];
}
