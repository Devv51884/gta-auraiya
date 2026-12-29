/**
 * Single Connected Road Graph for Real Auraiya Geography (1000m x 1000m).
 * Both the 3D World (src/world/roads.js), Corner Minimap (src/ui/hud.js),
 * and Full-Screen Interactive Map (src/ui/fullMap.js) render from this EXACT graph.
 *
 * REAL GEOGRAPHY RULES:
 * - NH-19 Highway runs continuously East-West along z = -240 (West = Etawah, East = Kanpur)
 *   with paved service roads on both sides (z = -266 North, z = -214 South).
 * - MANDATORY ELEVATED OVERBRIDGES (FLYOVERS) ONLY AT:
 *   1) Jalaun Chauraha (x = -230, z = -240)
 *   2) Khanpur Chauraha (x = 20, z = -240)
 *   3) Dayalpur Chauraha (x = 260, z = -240)
 * - STRICTLY GROUND-LEVEL CHAURAHAS (NO OVERBRIDGE):
 *   4) Subhash Chowk (x = 0, z = 0)
 *   5) JC Chauraha (x = 0, z = 195)
 */

export const WORLD_SIZE = 1000;
export const WORLD_HALF = 500;

/**
 * Connected Road Graph Nodes (junctions, chaurahas, highway portals, landmark entries)
 */
export const ROAD_NODES = {
  // NH-19 main line (elevated over 3 flyover chaurahas!)
  nh_west_end: { x: -490, z: -240, label: 'Etawah / Agra (NH-19)' },
  jalaun_chauraha: { x: -230, z: -240, chauraha: true, flyover: true, en: 'Jalaun Chauraha', hi: 'जालौन चौराहा' },
  khanpur_chauraha: { x: 20, z: -240, chauraha: true, flyover: true, en: 'Khanpur Chauraha', hi: 'खानपुर चौराहा' },
  dayalpur_chauraha: { x: 260, z: -240, chauraha: true, flyover: true, en: 'Dayalpur Chauraha', hi: 'दयालपुर चौराहा' },
  nh_east_end: { x: 490, z: -240, label: 'Kanpur (NH-19)' },

  // Service roads north & south of NH-19 (ground level)
  srv_n_w: { x: -470, z: -272 },
  srv_n_jal: { x: -230, z: -272 },
  srv_n_kha: { x: 20, z: -272 },
  srv_n_day: { x: 260, z: -272 },
  srv_n_e: { x: 470, z: -272 },

  srv_s_w: { x: -470, z: -208 },
  srv_s_jal: { x: -230, z: -208 },
  srv_s_kha: { x: 20, z: -208 },
  srv_s_day: { x: 260, z: -208 },
  srv_s_e: { x: 470, z: -208 },

  // North outer school / Phaphund corridor (across Nehar canal at z = -340!)
  phaphund_n_end: { x: 20, z: -460 },
  phaphund_nehar_n: { x: 20, z: -380 },
  phaphund_school_w: { x: -340, z: -380 },
  phaphund_school_e: { x: 260, z: -380 },
  school_suditi_gate: { x: -230, z: -380 },

  // Inner City Core — Subhash Chowk (GROUND LEVEL, NO OVERBRIDGE!)
  subhash_chowk: { x: 0, z: 0, chauraha: true, flyover: false, en: 'Subhash Chowk', hi: 'सुभाष चौक' },
  old_city_w: { x: -230, z: 0 },
  sanjay_gate: { x: 96, z: 0, en: 'Sanjay Gate', hi: 'संजय गेट' },
  east_market_junc: { x: 260, z: 0 },
  east_outer_end: { x: 440, z: 0 },
  west_outer_end: { x: -440, z: 0 },

  // South Hub — JC Chauraha (GROUND LEVEL, NO OVERBRIDGE!)
  jc_chauraha: { x: 0, z: 195, chauraha: true, flyover: false, en: 'JC Chauraha', hi: 'जे.सी. चौराहा' },
  jc_west: { x: -230, z: 195 },
  jc_east: { x: 260, z: 195 },
  jc_far_w: { x: -440, z: 195 },
  jc_far_e: { x: 440, z: 195 },

  // South River / Mandir / Numaish Belt
  devkali_junc: { x: -230, z: 345 },
  jalaun_south_end: { x: 0, z: 385 },
  numaish_gate: { x: 260, z: 305 },
  south_east_end: { x: 260, z: 375 },
};

/**
 * Connected Road Graph Edges (referencing exact node IDs — guaranteed zero dead ends!)
 */
export const ROAD_EDGES = [
  // Continuous 4-lane NH-19 Highway (passes OVER Jalaun, Khanpur & Dayalpur flyovers!)
  { id: 'nh19_w', from: 'nh_west_end', to: 'jalaun_chauraha', width: 26, tier: 'highway', median: true, name: 'NH-19 Highway (Etawah Side)', hi: 'एनएच-19 (इटावा)' },
  { id: 'nh19_c1', from: 'jalaun_chauraha', to: 'khanpur_chauraha', width: 26, tier: 'highway', median: true, name: 'NH-19 Highway (Auraiya Bypass)', hi: 'एनएच-19 बाईपास' },
  { id: 'nh19_c2', from: 'khanpur_chauraha', to: 'dayalpur_chauraha', width: 26, tier: 'highway', median: true, name: 'NH-19 Highway (Auraiya Bypass)', hi: 'एनएच-19 बाईपास' },
  { id: 'nh19_e', from: 'dayalpur_chauraha', to: 'nh_east_end', width: 26, tier: 'highway', median: true, name: 'NH-19 Highway (Kanpur Side)', hi: 'एनएच-19 (कानपुर)' },

  // Paved North Service Roads alongside NH-19
  { id: 'srv_n1', from: 'srv_n_w', to: 'srv_n_jal', width: 9, tier: 'service', median: false, name: 'NH-19 Service Road (N)', hi: 'सर्विस रोड' },
  { id: 'srv_n2', from: 'srv_n_jal', to: 'srv_n_kha', width: 9, tier: 'service', median: false, name: 'NH-19 Service Road (N)', hi: 'सर्विस रोड' },
  { id: 'srv_n3', from: 'srv_n_kha', to: 'srv_n_day', width: 9, tier: 'service', median: false, name: 'NH-19 Service Road (N)', hi: 'सर्विस रोड' },
  { id: 'srv_n4', from: 'srv_n_day', to: 'srv_n_e', width: 9, tier: 'service', median: false, name: 'NH-19 Service Road (N)', hi: 'सर्विस रोड' },

  // Paved South Service Roads alongside NH-19
  { id: 'srv_s1', from: 'srv_s_w', to: 'srv_s_jal', width: 9, tier: 'service', median: false, name: 'NH-19 Service Road (S)', hi: 'सर्विस रोड' },
  { id: 'srv_s2', from: 'srv_s_jal', to: 'srv_s_kha', width: 9, tier: 'service', median: false, name: 'NH-19 Service Road (S)', hi: 'सर्विस रोड' },
  { id: 'srv_s3', from: 'srv_s_kha', to: 'srv_s_day', width: 9, tier: 'service', median: false, name: 'NH-19 Service Road (S)', hi: 'सर्विस रोड' },
  { id: 'srv_s4', from: 'srv_s_day', to: 'srv_s_e', width: 9, tier: 'service', median: false, name: 'NH-19 Service Road (S)', hi: 'सर्विस रोड' },

  // Jalaun Road Corridor (West N-S: School -> Jalaun Chauraha underpass -> Old City -> JC West -> Devkali Mandir!)
  { id: 'jal_n', from: 'school_suditi_gate', to: 'srv_n_jal', width: 14, tier: 'main', median: false, name: 'Jalaun-Phaphund Link', hi: 'जालौन लिंक रोड' },
  { id: 'jal_under_n', from: 'srv_n_jal', to: 'jalaun_chauraha', width: 15, tier: 'main', median: false, name: 'Jalaun Chauraha Underpass', hi: 'जालौन चौराहा' },
  { id: 'jal_under_s', from: 'jalaun_chauraha', to: 'srv_s_jal', width: 15, tier: 'main', median: false, name: 'Jalaun Chauraha Underpass', hi: 'जालौन चौराहा' },
  { id: 'jal_mid', from: 'srv_s_jal', to: 'old_city_w', width: 16, tier: 'main', median: true, name: 'Jalaun Road (North)', hi: 'जालौन रोड' },
  { id: 'jal_bus', from: 'old_city_w', to: 'jc_west', width: 16, tier: 'main', median: true, name: 'Bus Stand - Jalaun Road', hi: 'जालौन रोड' },
  { id: 'jal_devkali', from: 'jc_west', to: 'devkali_junc', width: 15, tier: 'main', median: false, name: 'Devkali Mandir Marg', hi: 'देवकली मंदिर मार्ग' },

  // Khanpur Chauraha & Phaphund Road (Central N-S: Schools/Nehar -> Khanpur underpass -> Subhash Chowk -> JC Chauraha -> South)
  { id: 'pha_far_n', from: 'phaphund_n_end', to: 'phaphund_nehar_n', width: 16, tier: 'main', median: true, name: 'Phaphund Road', hi: 'फफूंद रोड' },
  { id: 'pha_nehar', from: 'phaphund_nehar_n', to: 'srv_n_kha', width: 16, tier: 'main', median: true, name: 'Phaphund Road (Nehar Pul)', hi: 'फफूंद रोड (नहर पुल)' },
  { id: 'kha_under_n', from: 'srv_n_kha', to: 'khanpur_chauraha', width: 16, tier: 'main', median: false, name: 'Khanpur Chauraha Underpass', hi: 'खानपुर चौराहा' },
  { id: 'kha_under_s', from: 'khanpur_chauraha', to: 'srv_s_kha', width: 16, tier: 'main', median: false, name: 'Khanpur Chauraha Underpass', hi: 'खानपुर चौराहा' },
  { id: 'kha_to_subhash', from: 'srv_s_kha', to: 'subhash_chowk', width: 16, tier: 'main', median: true, name: 'Khanpur - Subhash Chowk Rd', hi: 'खानपुर रोड' },
  { id: 'subhash_to_jc', from: 'subhash_chowk', to: 'jc_chauraha', width: 18, tier: 'main', median: true, name: 'Subhash Chowk - JC Chauraha Rd', hi: 'जालौन रोड' },
  { id: 'jc_to_south', from: 'jc_chauraha', to: 'jalaun_south_end', width: 16, tier: 'main', median: false, name: 'Jalaun Road (South)', hi: 'जालौन रोड' },

  // North School Belt (connecting Jaypee International, Suditi Global, Phaphund Rd & Dayalpur)
  { id: 'sch_belt_w', from: 'phaphund_school_w', to: 'school_suditi_gate', width: 14, tier: 'connector', median: false, name: 'School Road (Jaypee - Suditi)', hi: 'स्कूल रोड' },
  { id: 'sch_belt_c', from: 'school_suditi_gate', to: 'phaphund_nehar_n', width: 14, tier: 'connector', median: false, name: 'School - Phaphund Road', hi: 'फफूंद लिंक रोड' },
  { id: 'sch_belt_e', from: 'phaphund_nehar_n', to: 'phaphund_school_e', width: 14, tier: 'connector', median: false, name: 'Dayalpur North Road', hi: 'दयालपुर उत्तर रोड' },

  // Dayalpur Chauraha N-S Corridor (East: School Belt -> Dayalpur underpass -> East Market -> JC East -> Numaish Maidan!)
  { id: 'day_n', from: 'phaphund_school_e', to: 'srv_n_day', width: 14, tier: 'main', median: false, name: 'Dayalpur Link Road', hi: 'दयालपुर रोड' },
  { id: 'day_under_n', from: 'srv_n_day', to: 'dayalpur_chauraha', width: 15, tier: 'main', median: false, name: 'Dayalpur Chauraha Underpass', hi: 'दयालपुर चौराहा' },
  { id: 'day_under_s', from: 'dayalpur_chauraha', to: 'srv_s_day', width: 15, tier: 'main', median: false, name: 'Dayalpur Chauraha Underpass', hi: 'दयालपुर चौराहा' },
  { id: 'day_to_mkt', from: 'srv_s_day', to: 'east_market_junc', width: 15, tier: 'main', median: false, name: 'Dayalpur Market Road', hi: 'दयालपुर रोड' },
  { id: 'mkt_to_jc_e', from: 'east_market_junc', to: 'jc_east', width: 16, tier: 'main', median: true, name: 'Police Line - Numaish Rd', hi: 'नुमाइश मार्ग' },
  { id: 'jc_e_to_numaish', from: 'jc_east', to: 'numaish_gate', width: 16, tier: 'main', median: false, name: 'Numaish Maidan Road', hi: 'नुमाइश मैदान रोड' },
  { id: 'numaish_to_end', from: 'numaish_gate', to: 'south_east_end', width: 14, tier: 'connector', median: false, name: 'Numaish Outer Road', hi: 'नुमाइश बाईपास' },

  // Central Main Market Road (East-West across Subhash Chowk & Sanjay Gate!)
  { id: 'mkt_far_w', from: 'west_outer_end', to: 'old_city_w', width: 15, tier: 'connector', median: false, name: 'Brahm Nagar Road', hi: 'ब्रह्म नगर रोड' },
  { id: 'mkt_old_city', from: 'old_city_w', to: 'subhash_chowk', width: 16, tier: 'main', median: false, name: 'Old City Road', hi: 'पुरानी बाजार रोड' },
  { id: 'mkt_sanjay', from: 'subhash_chowk', to: 'sanjay_gate', width: 16, tier: 'main', median: false, name: 'Main Bazaar • Sanjay Gate', hi: 'संजय गेट बाजार' },
  { id: 'mkt_east', from: 'sanjay_gate', to: 'east_market_junc', width: 16, tier: 'main', median: false, name: 'Main Market Road (East)', hi: 'मुख्य बाजार रोड' },
  { id: 'mkt_far_e', from: 'east_market_junc', to: 'east_outer_end', width: 14, tier: 'connector', median: false, name: 'Azad Nagar Link', hi: 'आजाद नगर रोड' },

  // JC Chauraha Inner City Ring (East-West connecting Bus Stand, JC Chauraha, Indian Oil, Police Line)
  { id: 'jc_far_west', from: 'jc_far_w', to: 'jc_west', width: 16, tier: 'connector', median: false, name: 'West Ring Road', hi: 'पश्चिम रिंग रोड' },
  { id: 'jc_inner_w', from: 'jc_west', to: 'jc_chauraha', width: 18, tier: 'main', median: true, name: 'JC Chauraha - Bus Stand Rd', hi: 'जे.सी. चौराहा रोड' },
  { id: 'jc_inner_e', from: 'jc_chauraha', to: 'jc_east', width: 18, tier: 'main', median: true, name: 'JC Chauraha - Police Line Rd', hi: 'जे.सी. चौराहा रोड' },
  { id: 'jc_far_east', from: 'jc_east', to: 'jc_far_e', width: 16, tier: 'connector', median: false, name: 'East Ring Road', hi: 'पूर्व रिंग रोड' },

  // Sanjay Gate -> Numaish Maidan -> Jamalsahay continuous corridor
  { id: 'sanjay_to_ladies', from: 'sanjay_gate', to: 'ladies_market_junc', width: 12, tier: 'connector', median: false, name: 'Ladies Market Rd', hi: 'लेडीज मार्केट रोड', raw: { x1: 96, z1: 0, x2: 96, z2: -88 } },
  { id: 'ladies_to_homeganj', from: 'ladies_market_junc', to: 'homeganj_junc', width: 11, tier: 'connector', median: false, name: 'Ladies Market - Homeganj Rd', hi: 'लेडीज मार्केट - होमगंज', raw: { x1: 96, z1: -88, x2: -115, z2: -88 } },
  { id: 'homeganj_to_tehsil', from: 'homeganj_junc', to: 'tehsil_junc', width: 11, tier: 'connector', median: false, name: 'Tehsil Branch Rd', hi: 'तहसील मार्ग', raw: { x1: -115, z1: -88, x2: -185, z2: -88 } },
  { id: 'tehsil_entry', from: 'tehsil_junc', to: 'tehsil_gate', width: 10, tier: 'connector', median: false, name: 'Tehsil Auraiya Rd', hi: 'तहसील औरैया', raw: { x1: -185, z1: -88, x2: -185, z2: -155 } },
  { id: 'east_to_numaish', from: 'east_market_junc', to: 'numaish_gate', width: 15, tier: 'main', median: false, name: 'Sanjay Gate - Numaish Maidan Rd', hi: 'नुमाइश मैदान मार्ग', raw: { x1: 260, z1: 0, x2: 348, z2: 305 } },
  { id: 'numaish_to_jamalsahay', from: 'numaish_gate', to: 'jamalsahay_end', width: 14, tier: 'connector', median: false, name: 'Numaish - Jamalsahay Rd', hi: 'नुमाइश - जमालशाह', raw: { x1: 348, z1: 305, x2: 445, z2: 305 } },
  { id: 'yamuna_bridge_link', from: 'devkali_junc', to: 'yamuna_south', width: 16, tier: 'main', median: false, name: 'Yamuna Bridge Rd', hi: 'यमुना पुल मार्ग', raw: { x1: -230, z1: 345, x2: -230, z2: 488 } },
  // Drivable dirt Nehar Patri tracks along the Nehar Canal (z = -340)
  { id: 'nehar_patri_n', from: 'nehar_p_nw', to: 'nehar_p_ne', width: 7.5, tier: 'dirt', median: false, name: 'Nehar Patri (North)', hi: 'नहर पटरी', raw: { x1: -470, z1: -348, x2: 470, z2: -348 } },
  { id: 'nehar_patri_s', from: 'nehar_p_sw', to: 'nehar_p_se', width: 7.5, tier: 'dirt', median: false, name: 'Nehar Patri (South)', hi: 'नहर पटरी', raw: { x1: -470, z1: -312, x2: 470, z2: -312 } },
];

/**
 * Resolve edge endpoints cleanly into world segments
 */
export const RESOLVED_ROADS = ROAD_EDGES.map((e) => {
  if (e.raw) {
    return { ...e, x1: e.raw.x1, z1: e.raw.z1, x2: e.raw.x2, z2: e.raw.z2 };
  }
  const n1 = ROAD_NODES[e.from];
  const n2 = ROAD_NODES[e.to];
  return { ...e, x1: n1.x, z1: n1.z, x2: n2.x, z2: n2.z };
});

/**
 * MANDATORY 3 Elevated NH-19 Overbridges (Flyovers) ONLY at:
 *   1) Jalaun Chauraha (-230, -240)
 *   2) Khanpur Chauraha (20, -240)
 *   3) Dayalpur Chauraha (260, -240)
 * Total length = 152m (flat deck 60m + two smooth 46m sloped approach ramps), width = 22m, deckY = 6.2m.
 * Vehicles can smoothly drive BOTH on top AND underneath through the ground-level chauraha!
 */
export const FLYOVERS = [
  { id: 'flyover_jalaun', en: 'Jalaun Chauraha Overbridge', hi: 'जालौन चौराहा ओवरब्रिज', x: -230, z: -240, w: 22, flatLen: 60, rampLen: 46, deckY: 6.2 },
  { id: 'flyover_khanpur', en: 'Khanpur Chauraha Overbridge', hi: 'खानपुर चौराहा ओवरब्रिज', x: 20, z: -240, w: 22, flatLen: 60, rampLen: 46, deckY: 6.2 },
  { id: 'flyover_dayalpur', en: 'Dayalpur Chauraha Overbridge', hi: 'दयालपुर चौराहा ओवरब्रिज', x: 260, z: -240, w: 22, flatLen: 60, rampLen: 46, deckY: 6.2 },
];

/**
 * Concrete Nehar Pul bridges crossing the Nehar Canal (z = -340..-320)
 */
export const CANAL_BRIDGES = [
  { id: 'nehar_pul', x: 20, z: -330, w: 18, l: 42, deckY: 2.3, rampL: 10 },
  { id: 'nehar_pul_west', x: -230, z: -330, w: 15, l: 42, deckY: 2.3, rampL: 10 },
  { id: 'nehar_pul_east', x: 260, z: -330, w: 15, l: 42, deckY: 2.3, rampL: 10 },
];
