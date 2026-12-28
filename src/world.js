import * as THREE from 'three';
import { createTireTreadPBR, createBrushedMetalPBR, createDevkaliCourtyardPBR, createVehicleClearcoatMaterial } from './graphics/materials.js';
import { buildRealDevkaliMandir, buildHighPolyBusMesh } from './graphics/procedural.js';

export const WORLD_HALF = 144;
export const GROUND_SIZE = 320;

// Real Auraiya local shops & civic signboards (Hindi + English mix)
const SHOP_PRESETS = [
  { hi: 'रामाकांत स्वीट हाउस', en: 'Ramakant Sweets', bg: '#9a3412', border: '#fbbf24', fg: '#fef3c7', sub: 'सुभाष चौक • शुद्ध मिठाई & लस्सी', awning: ['#ea580c', '#fef9c3'], openShop: true, sweetShop: true },
  { hi: 'पद्मालय बेकरी पॉइंट', en: 'Padmalay Bakery Point', bg: '#7f1d1d', border: '#fde047', fg: '#ffffff', sub: 'Subhash Chowk • Cakes • Patties', awning: ['#dc2626', '#fef3c7'], openShop: true, sweetShop: true },
  { hi: 'गुरुचेला स्वीट हाउस', en: 'Guruchela Sweets', bg: '#b45309', border: '#fde047', fg: '#ffffff', sub: 'सदर बाजार • हसमत नगर', awning: ['#d97706', '#fffbeb'], openShop: true, sweetShop: true },
  { hi: 'अमरदीप ढाबा & रेस्टोरेंट', en: 'Amardeep Dhaba NH-19', bg: '#7c2d12', border: '#fde047', fg: '#fef3c7', sub: 'Etawah-Kanpur Highway • 24x7', awning: ['#c2410c', '#fef3c7'], openShop: true, sweetShop: false },
  { hi: 'अपना रेस्टोरेंट', en: 'Apna Restaurant', bg: '#1e3a8a', border: '#facc15', fg: '#ffffff', sub: 'सत्ती तालाब के सामने • तकिया चौराहा', awning: ['#1d4ed8', '#fef08a'], openShop: true, sweetShop: false },
  { hi: 'अध्यापक पुस्तक भंडार', en: 'Pustak Bhandar', bg: '#0f4c81', border: '#38bdf8', fg: '#ffffff', sub: 'फफूंद रोड • सत्तेश्वर • Books', awning: ['#0284c7', '#f8fafc'], openShop: false, sweetShop: false },
  { hi: 'मोबाइल रिपेयर & रिचार्ज', en: 'Mobile Repair', bg: '#0c4a6e', border: '#7dd3fc', fg: '#ffffff', sub: 'Screen • Battery • Jio • Airtel', awning: ['#0369a1', '#f8fafc'], openShop: true, sweetShop: false },
  { hi: 'औरैया चाय & समोसा', en: 'Auraiya Chai & Samosa', bg: '#b91c1c', border: '#fde047', fg: '#ffffff', sub: 'गरम समोसा • कुल्हड़ चाय • 24x7', awning: ['#dc2626', '#fef3c7'], openShop: true, sweetShop: true },
  { hi: 'वर्मा मेडिकल स्टोर', en: 'Verma Medical Store', bg: '#065f46', border: '#86efac', fg: '#ffffff', sub: '24 घंटे दवाइयां • CHEMIST', awning: ['#059669', '#f0fdf4'], openShop: true, sweetShop: false },
  { hi: 'गुप्ता क्लॉथ हाउस', en: 'Gupta Cloth House', bg: '#881337', border: '#fcd34d', fg: '#fffbeb', sub: 'सदर बाजार • साड़ी & गारमेंट्स', awning: ['#be123c', '#fef3c7'], openShop: false, sweetShop: false },
  { hi: 'राजू ऑटो & टायर्स', en: 'Raju Auto Parts', bg: '#1f2937', border: '#f97316', fg: '#f9fafb', sub: 'E-Rickshaw • Bike • Car Service', awning: ['#374151', '#f59e0b'], openShop: false, sweetShop: false },
  { hi: 'बालाजी इलेक्ट्रॉनिक्स', en: 'Balaji Electronics', bg: '#581c87', border: '#f472b6', fg: '#ffffff', sub: 'LED TV • Cooler • Inverter', awning: ['#7e22ce', '#fae8ff'], openShop: true, sweetShop: false },
  { hi: 'जिला संयुक्त चिकित्सालय', en: 'District Hospital Auraiya', bg: '#991b1b', border: '#ffffff', fg: '#ffffff', sub: 'हसमत नगर • EMERGENCY 24x7', awning: ['#dc2626', '#ffffff'], openShop: false, sweetShop: false },
  { hi: 'औरैया रोडवेज बस अड्डा', en: 'UP Roadways Bus Stand', bg: '#1e40af', border: '#facc15', fg: '#fde047', sub: 'कानपुर • इटावा • आगरा • जालौन', awning: ['#1d4ed8', '#facc15'], openShop: false, sweetShop: false },
  { hi: 'नवीन मंडी समिति', en: 'Naveen Mandi Samiti', bg: '#14532d', border: '#facc15', fg: '#ffffff', sub: 'गल्ला मंडी गेट • कानपुर रोड', awning: ['#15803d', '#fef08a'], openShop: false, sweetShop: false },
];

// Realistic UP plaster & brick wall palettes (paired with procedural Canvas weathering textures)
const FACADE_PALETTES = [
  { base: '#ebd5b3', accent: '#d2b48c', brick: false }, // aged cream plaster
  { base: '#e9ad72', accent: '#cb8d54', brick: false }, // warm ochre/sandstone
  { base: '#c46c51', accent: '#9e4c36', brick: true },  // UP red brick
  { base: '#a5c4b8', accent: '#83a497', brick: false }, // weathered sage/mint
  { base: '#9cb9cf', accent: '#7b9ab3', brick: false }, // dusty sky plaster
  { base: '#e7cf85', accent: '#c9af62', brick: false }, // mustard limewash
  { base: '#dfbbb5', accent: '#bf958e', brick: false }, // muted rose stucco
  { base: '#e3dcd0', accent: '#c5bcb0', brick: false }, // limewashed ivory
];

function createRng(seed = 206122) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Procedural weathered Indian plaster / exposed red-brick facade texture
 * Replaces flat Minecraft-style colors with authentic UP town masonry!
 */
function createWallTexture({ base, accent, brick }) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  if (brick) {
    // Classic North Indian exposed red-brick bond
    ctx.fillStyle = '#d6c7b2'; // mortar base
    ctx.fillRect(0, 0, 256, 256);
    const bh = 14;
    const bw = 32;
    for (let row = 0; row < Math.ceil(256 / bh); row++) {
      const y = row * bh;
      const offset = (row % 2) * (bw / 2);
      for (let col = -1; col < Math.ceil(256 / bw) + 1; col++) {
        const x = col * bw + offset;
        const shade = ((row * 13 + col * 7) % 5) - 2;
        ctx.fillStyle = shade > 0 ? base : shade < 0 ? accent : '#b65b41';
        ctx.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
      }
    }
  } else {
    // Subtle plaster mottling & vertical monsoon weathering streaks
    for (let i = 0; i < 420; i++) {
      const x = (i * 53) % 256;
      const y = (i * 97) % 256;
      const r = 4 + (i % 14);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(60,40,20,0.05)';
      ctx.fillRect(x, y, r, r * 0.7);
    }
    // Rain stain streaks near top cornice
    const rain = ctx.createLinearGradient(0, 0, 0, 88);
    rain.addColorStop(0, 'rgba(40,30,20,0.22)');
    rain.addColorStop(1, 'rgba(40,30,20,0)');
    ctx.fillStyle = rain;
    ctx.fillRect(0, 0, 256, 88);
    // Lower dust grime near street level
    const dust = ctx.createLinearGradient(0, 196, 0, 256);
    dust.addColorStop(0, 'rgba(90,70,45,0)');
    dust.addColorStop(1, 'rgba(90,70,45,0.18)');
    ctx.fillStyle = dust;
    ctx.fillRect(0, 196, 256, 60);
    // Subtle horizontal floor slab divider bands
    ctx.fillStyle = 'rgba(0,0,0,0.1)';
    ctx.fillRect(0, 82, 256, 4);
    ctx.fillRect(0, 168, 256, 4);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Crisp stone / sandstone carved texture for Subhash Chowk, Sanjay Gate & Mandirs
 */
function createStoneTexture(base = '#d8c8ab', line = '#b6a382') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = line;
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
    const off = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = off; x < 256; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 32); ctx.stroke();
    }
  }
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(50,35,20,0.05)';
    ctx.fillRect((i * 73) % 256, (i * 119) % 256, 5, 5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Crisp illuminated interior texture for OPEN sweet & chai shops (Ramakant Sweets etc.)
 */
function createOpenShopInteriorTexture(isSweetShop = true) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext('2d');

  // Warm lit interior wall
  const bg = ctx.createLinearGradient(0, 0, 0, 160);
  bg.addColorStop(0, '#fff7d6');
  bg.addColorStop(0.55, '#fde2a4');
  bg.addColorStop(1, '#c28549');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 160);

  // Overhead warm tube-light / LED glow strip
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(16, 8, 224, 9);
  ctx.fillStyle = 'rgba(254, 240, 138, 0.55)';
  ctx.fillRect(8, 16, 240, 18);

  // Rear shelves with jars/boxes
  ctx.fillStyle = '#78350f';
  ctx.fillRect(14, 46, 228, 6);
  ctx.fillRect(14, 78, 228, 6);
  const jarCols = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#ec4899', '#fbbf24'];
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = jarCols[i % jarCols.length];
    ctx.fillRect(22 + i * 21, 32, 13, 14);
    ctx.fillStyle = jarCols[(i + 2) % jarCols.length];
    ctx.fillRect(22 + i * 21, 64, 13, 14);
  }

  // Front glass display counter (mithai showcase!)
  ctx.fillStyle = '#b45309';
  ctx.fillRect(10, 102, 236, 54);
  ctx.fillStyle = isSweetShop ? '#fffbeb' : '#e0f2fe';
  ctx.fillRect(18, 108, 220, 32);

  if (isSweetShop) {
    // Colorful laddoo, barfi, jalebi, gulab jamun trays!
    const trays = ['#f59e0b', '#f97316', '#ec4899', '#fde047', '#78350f', '#f8fafc'];
    for (let t = 0; t < 6; t++) {
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(24 + t * 35, 114, 30, 22);
      ctx.fillStyle = trays[t];
      ctx.fillRect(27 + t * 35, 117, 24, 16);
    }
  } else {
    ctx.fillStyle = '#334155';
    ctx.fillRect(30, 116, 196, 16);
  }

  // Glass reflection stripe across counter
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(40, 108); ctx.lineTo(75, 108); ctx.lineTo(50, 140); ctx.lineTo(15, 140);
  ctx.closePath();
  ctx.fill();

  // Rolled-up steel shutter valence at very top
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 256, 12);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 4, 256, 3);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSignboardTexture({ hi, en, bg, border, fg, sub }) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 148;
  const ctx = c.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 148);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, '#111827');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 148);

  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let i = -148; i < 512; i += 28) {
    ctx.beginPath();
    ctx.moveTo(i, 0); ctx.lineTo(i + 10, 0); ctx.lineTo(i - 40, 148); ctx.lineTo(i - 50, 148);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = border;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 132);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 34px "Noto Sans Devanagari", "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(hi, 256, 52);

  ctx.fillStyle = fg;
  ctx.font = '900 26px "Segoe UI", Arial, sans-serif';
  ctx.fillText(en.toUpperCase(), 256, 90);

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = 'bold 16px "Noto Sans Devanagari", "Segoe UI", Arial, sans-serif';
  ctx.fillText(sub, 256, 122);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createBannerSignTexture(hi, en, bg = '#9a3412', border = '#fde047', sub = '') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 148;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 148);
  ctx.fillStyle = '#ff9933'; ctx.fillRect(0, 0, 512, 12);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 12, 512, 10);
  ctx.fillStyle = '#138808'; ctx.fillRect(0, 22, 512, 10);
  ctx.strokeStyle = border;
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, 496, 132);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 36px "Noto Sans Devanagari", "Segoe UI", Arial, sans-serif';
  ctx.fillText(hi, 256, 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px "Segoe UI", Arial, sans-serif';
  ctx.fillText(en.toUpperCase(), 256, 99);
  if (sub) {
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 16px "Noto Sans Devanagari", "Segoe UI", Arial, sans-serif';
    ctx.fillText(sub, 256, 127);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createDirectionBladeTexture(text, bg = '#046a38') {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 68;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 320, 68);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 312, 60);
  ctx.fillStyle = '#fef08a';
  ctx.font = '900 24px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 160, 35);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHighwaySignTexture(leftHi, leftEn, rightHi, rightEn, badge = 'NH-19') {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 240;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#046a38';
  ctx.fillRect(0, 0, 1024, 240);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 1000, 216);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(410, 24, 204, 56);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 5;
  ctx.strokeRect(410, 24, 204, 56);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 34px "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badge, 512, 53);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Noto Sans Devanagari", "Segoe UI", Arial, sans-serif';
  ctx.fillText(leftHi, 48, 134);
  ctx.font = '800 26px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#e2f5ea';
  ctx.fillText(leftEn, 48, 178);

  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(510, 102, 4, 108);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px "Noto Sans Devanagari", "Segoe UI", Arial, sans-serif';
  ctx.fillText(rightHi, 976, 134);
  ctx.font = '800 26px "Segoe UI", Arial, sans-serif';
  ctx.fillStyle = '#e2f5ea';
  ctx.fillText(rightEn, 976, 178);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createAwningTexture(colorA, colorB) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  for (let x = 0; x < 128; x += 16) {
    ctx.fillStyle = (x / 16) % 2 === 0 ? colorA : colorB;
    ctx.fillRect(x, 0, 16, 64);
  }
  const g = ctx.createLinearGradient(0, 48, 0, 64);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.34)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 48, 128, 16);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createShutterTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    ctx.fillStyle = '#64748b'; ctx.fillRect(0, y, 128, 3);
    ctx.fillStyle = '#334155'; ctx.fillRect(0, y + 4, 128, 2);
  }
  ctx.fillStyle = '#1e293b'; ctx.fillRect(52, 92, 24, 8);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStripeTexture(colorA = '#facc15', colorB = '#1e293b', repeatX = 1) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(i * 32, 0, 32, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(repeatX, 1);
  return tex;
}

/**
 * High-detail 2048x2048 weathered asphalt road & town ground map
 * Features realistic lane wear, dusty sandy shoulders, paving tiles, and crisp zebra crossings!
 */
function createGroundMapTexture(maxAnisotropy) {
  const size = 2048;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const half = GROUND_SIZE / 2;
  const toPx = (v) => ((v + half) / GROUND_SIZE) * size;
  const toLen = (v) => (v / GROUND_SIZE) * size;

  // Sun-drenched UP plains background
  ctx.fillStyle = '#6f984b';
  ctx.fillRect(0, 0, size, size);
  const patchColors = ['#689046', '#78a252', '#819753', '#648942', '#8a9d56'];
  for (let gx = -160; gx < 160; gx += 32) {
    for (let gz = -160; gz < 110; gz += 32) {
      ctx.fillStyle = patchColors[Math.abs(Math.floor(gx * 3 + gz * 7)) % patchColors.length];
      ctx.fillRect(toPx(gx), toPx(gz), toLen(31.5), toLen(31.5));
    }
  }

  // Yamuna sandy bank & river (South edge)
  const bankGrad = ctx.createLinearGradient(0, toPx(96), 0, toPx(120));
  bankGrad.addColorStop(0, '#8ba064');
  bankGrad.addColorStop(0.55, '#c7b081');
  bankGrad.addColorStop(1, '#d8c494');
  ctx.fillStyle = bankGrad;
  ctx.fillRect(0, toPx(96), size, toLen(26));
  const riverGrad = ctx.createLinearGradient(0, toPx(116), 0, toPx(160));
  riverGrad.addColorStop(0, '#2a85b0');
  riverGrad.addColorStop(0.5, '#1c6b94');
  riverGrad.addColorStop(1, '#124e70');
  ctx.fillStyle = riverGrad;
  ctx.fillRect(0, toPx(116), size, toLen(46));

  // Subtle water shimmer ripples
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 180; i++) {
    ctx.fillRect((i * 197) % size, toPx(119) + ((i * 53) % toLen(34)), toLen(8 + (i % 6)), 2);
  }

  // Concrete urban ground pads with paving grid
  const drawPad = (x1, z1, x2, z2, color = '#c7b99d') => {
    ctx.fillStyle = color;
    ctx.fillRect(toPx(x1), toPx(z1), toLen(x2 - x1), toLen(z2 - z1));
  };
  drawPad(-126, -92, 126, 94, '#c9bb9f');
  drawPad(10, -104, 58, -70, '#5a944c'); // Badi Devi garden
  drawPad(18, 72, 66, 108, '#65984e'); // Devkali grove
  drawPad(84, -46, 126, -12, '#bab095'); // Naveen Mandi yard

  // Footpath paving lines
  ctx.strokeStyle = 'rgba(60,45,30,0.08)';
  ctx.lineWidth = 1;
  for (let p = -124; p <= 124; p += 5) {
    ctx.beginPath(); ctx.moveTo(toPx(p), toPx(-92)); ctx.lineTo(toPx(p), toPx(94)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(toPx(-124), toPx(p)); ctx.lineTo(toPx(124), toPx(p)); ctx.stroke();
  }

  // Sandy shoulder + tiled footpath base
  const drawRoadWithShoulder = (x, z, w, h, fp = 2.8) => {
    // Dusty UP roadside shoulder
    ctx.fillStyle = '#bfa982';
    ctx.fillRect(toPx(x - fp - 1.2), toPx(z - fp - 1.2), toLen(w + (fp + 1.2) * 2), toLen(h + (fp + 1.2) * 2));
    // Stone sidewalk
    ctx.fillStyle = '#d3cbbd';
    ctx.fillRect(toPx(x - fp), toPx(z - fp), toLen(w + fp * 2), toLen(h + fp * 2));
  };
  drawRoadWithShoulder(-156, -9, 312, 18, 3.0);
  drawRoadWithShoulder(-6, -142, 12, 256, 2.8);
  drawRoadWithShoulder(-82, -72, 12, 152, 2.5);
  drawRoadWithShoulder(68, -72, 12, 184, 2.5);
  drawRoadWithShoulder(-82, -72, 162, 11, 2.5);
  drawRoadWithShoulder(-82, 56, 162, 12, 2.5);

  ctx.fillStyle = '#d3cbbd';
  ctx.beginPath(); ctx.arc(toPx(0), toPx(0), toLen(25.2), 0, Math.PI * 2); ctx.fill();

  // Weathered dark asphalt
  const asphalt = '#34383f';
  ctx.fillStyle = asphalt;
  ctx.fillRect(toPx(-6), toPx(-142), toLen(12), toLen(256));
  ctx.fillRect(toPx(-82), toPx(-72), toLen(12), toLen(152));
  ctx.fillRect(toPx(68), toPx(-72), toLen(12), toLen(184));
  ctx.fillRect(toPx(-82), toPx(-72), toLen(162), toLen(11));
  ctx.fillRect(toPx(-82), toPx(56), toLen(162), toLen(12));
  ctx.beginPath(); ctx.arc(toPx(0), toPx(62), toLen(14.5), 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(toPx(0), toPx(0), toLen(22), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2d3138';
  ctx.fillRect(toPx(-156), toPx(-9), toLen(312), toLen(18));

  // Realistic tire-wear darkening tracks along NH-19 lanes & main market road
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  for (const lz of [-6.0, -3.2, 3.2, 6.0]) {
    ctx.fillRect(toPx(-156), toPx(lz - 0.55), toLen(312), toLen(1.1));
  }
  for (const lx of [-3.4, 3.4]) {
    ctx.fillRect(toPx(lx - 0.5), toPx(-140), toLen(1.0), toLen(252));
  }

  // Asphalt aggregate speckle & occasional tarmac repair patches
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let i = 0; i < 8500; i++) ctx.fillRect((i * 7919) % size, (i * 104729) % size, 2, 2);
  ctx.fillStyle = 'rgba(20,22,26,0.28)';
  for (let i = 0; i < 22; i++) {
    ctx.fillRect(toPx(-120 + (i * 37) % 240), toPx(-6 + (i * 19) % 12), toLen(4 + (i % 4)), toLen(2.5));
  }

  // Road paint (slightly weathered off-white & highway yellow)
  ctx.save();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.92)';
  ctx.lineWidth = toLen(0.4);
  for (const zEdge of [-8.2, 8.2]) {
    ctx.beginPath(); ctx.moveTo(toPx(-156), toPx(zEdge)); ctx.lineTo(toPx(-22.5), toPx(zEdge)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(toPx(22.5), toPx(zEdge)); ctx.lineTo(toPx(156), toPx(zEdge)); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.9)';
  ctx.lineWidth = toLen(0.32);
  ctx.setLineDash([toLen(4.2), toLen(3.8)]);
  for (const zLane of [-4.6, 4.6]) {
    ctx.beginPath(); ctx.moveTo(toPx(-156), toPx(zLane)); ctx.lineTo(toPx(-82), toPx(zLane)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(toPx(-69), toPx(zLane)); ctx.lineTo(toPx(-23), toPx(zLane)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(toPx(23), toPx(zLane)); ctx.lineTo(toPx(67), toPx(zLane)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(toPx(81), toPx(zLane)); ctx.lineTo(toPx(156), toPx(zLane)); ctx.stroke();
  }
  ctx.lineWidth = toLen(0.28);
  ctx.setLineDash([toLen(3.0), toLen(3.0)]);
  const dashLine = (x1, z1, x2, z2) => {
    ctx.beginPath(); ctx.moveTo(toPx(x1), toPx(z1)); ctx.lineTo(toPx(x2), toPx(z2)); ctx.stroke();
  };
  dashLine(0, -138, 0, -72); dashLine(0, -61, 0, -23);
  dashLine(0, 23, 0, 48); dashLine(0, 76, 0, 110);
  dashLine(-76, -61, -76, -10); dashLine(-76, 10, -76, 56);
  dashLine(74, -61, 74, -10); dashLine(74, 10, 74, 56); dashLine(74, 68, 74, 108);
  dashLine(-70, -66.5, 68, -66.5); dashLine(-70, 62, -15, 62); dashLine(15, 62, 68, 62);

  ctx.strokeStyle = 'rgba(255,255,255,0.88)';
  ctx.lineWidth = toLen(0.3);
  ctx.setLineDash([toLen(3.4), toLen(3.0)]);
  ctx.beginPath(); ctx.arc(toPx(0), toPx(0), toLen(15.8), 0, Math.PI * 2); ctx.stroke();
  ctx.setLineDash([]);

  // Yellow curb arcs ONLY on Subhash Chowk corners
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = toLen(0.45);
  for (const [a0, a1] of [
    [0.42, Math.PI / 2 - 0.3],
    [Math.PI / 2 + 0.3, Math.PI - 0.42],
    [Math.PI + 0.42, (Math.PI * 3) / 2 - 0.3],
    [(Math.PI * 3) / 2 + 0.3, Math.PI * 2 - 0.42],
  ]) {
    ctx.beginPath(); ctx.arc(toPx(0), toPx(0), toLen(22.0), a0, a1); ctx.stroke();
  }

  // Zebra crossings
  ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
  const drawZebraH = (cx, cz, w, cnt) => {
    const gap = w / cnt;
    for (let i = 0; i < cnt; i++) ctx.fillRect(toPx(cx - w / 2 + i * gap + gap * 0.16), toPx(cz - 1.4), toLen(gap * 0.62), toLen(2.8));
  };
  const drawZebraV = (cx, cz, h, cnt) => {
    const gap = h / cnt;
    for (let i = 0; i < cnt; i++) ctx.fillRect(toPx(cx - 1.4), toPx(cz - h / 2 + i * gap + gap * 0.16), toLen(2.8), toLen(gap * 0.62));
  };
  drawZebraH(0, 22.8, 10.6, 7); drawZebraH(0, -22.8, 10.6, 7);
  drawZebraV(22.8, 0, 15.6, 9); drawZebraV(-22.8, 0, 15.6, 9);
  drawZebraV(-83, 0, 15.6, 9); drawZebraV(81, 0, 15.6, 9);

  // Indian yellow-black painted speed breaker strips before Sanjay Gate
  ctx.fillStyle = '#facc15';
  for (let x = -5.6; x <= 4.4; x += 2.2) ctx.fillRect(toPx(x), toPx(-28.5), toLen(1.1), toLen(0.8));

  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.font = `900 ${Math.round(toLen(2.7))}px "Segoe UI", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('NH-19', toPx(-48), toPx(4.5));
  ctx.fillText('NH-19', toPx(48), toPx(-4.5));
  ctx.fillText('NH-19', toPx(112), toPx(-4.5));
  ctx.fillText('NH-19', toPx(-112), toPx(4.5));

  // Parking bays at Jalaun Rd mouth
  ctx.strokeStyle = '#fde047'; ctx.lineWidth = toLen(0.2); ctx.strokeRect(toPx(2.8), toPx(23.6), toLen(3.1), toLen(5.6));
  ctx.strokeStyle = '#4ade80'; ctx.strokeRect(toPx(-5.7), toPx(23.8), toLen(2.5), toLen(4.4));
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy || 4);
  return tex;
}

/**
 * GRAND REALISTIC "SANJAY GATE" spanning Main Market Road
 * Curved extruded Indian archway, carved pillar ribs, decorative cornices, warm spotlights,
 * and bold bilingual "संजय गेट • SANJAY GATE" signboard on BOTH sides!
 */
function buildSanjayGate(x, z, sandstoneTex, materialLib = null) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const creamMat = new THREE.MeshStandardMaterial({ map: sandstoneTex, color: 0xf4e3c1, roughness: 0.72 });
  const terracottaMat = new THREE.MeshStandardMaterial({ map: sandstoneTex, color: 0xb95343, roughness: 0.78 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.72, roughness: 0.3 });
  const warmBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff7d6, emissive: 0xfbbf24, emissiveIntensity: 2.2 });

  // Extruded arched portal shape with clean semicircular carriageway opening!
  const shape = new THREE.Shape();
  shape.moveTo(-9.2, 0);
  shape.lineTo(-9.2, 10.6);
  shape.lineTo(9.2, 10.6);
  shape.lineTo(9.2, 0);
  shape.lineTo(6.1, 0);
  shape.lineTo(6.1, 5.1);
  // Semicircular arch span (radius 6.1m => plenty of clearance for buses & SUVs!)
  shape.absarc(0, 5.1, 6.1, 0, Math.PI, false);
  shape.lineTo(-6.1, 0);
  shape.closePath();

  const archGeo = new THREE.ExtrudeGeometry(shape, { depth: 2.8, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.12, bevelSegments: 2 });
  archGeo.translate(0, 0, -1.4);
  const archMesh = new THREE.Mesh(archGeo, creamMat);
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  g.add(archMesh);

  // Carved twin pillar bases, vertical fluting ribs, and side capitals
  for (const sx of [-7.65, 7.65]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.35, 3.5), terracottaMat);
    base.position.set(sx, 0.68, 0);
    base.castShadow = true;
    g.add(base);

    const midBand = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.42, 3.35), terracottaMat);
    midBand.position.set(sx, 5.2, 0);
    g.add(midBand);

    // Fluted decorative pilasters on front & back
    for (const sz of [-1.45, 1.45]) {
      const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 8.6, 8), terracottaMat);
      rib.position.set(sx, 5.6, sz);
      g.add(rib);
    }

    // Small decorative chhatri dome on top of each tower pillar!
    const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.85, 8), terracottaMat);
    domeBase.position.set(sx, 12.1, 0);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), creamMat);
    dome.position.set(sx, 12.5, 0);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 8), goldMat);
    finial.position.set(sx, 13.85, 0);
    g.add(domeBase, dome, finial);
  }

  // Multi-tier decorative top cornice molding & central crown arch
  const cornice1 = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.55, 3.65), terracottaMat);
  cornice1.position.set(0, 10.65, 0);
  const cornice2 = new THREE.Mesh(new THREE.BoxGeometry(20.2, 0.42, 4.05), goldMat);
  cornice2.position.set(0, 11.1, 0);
  const crown = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.65, 3.2), terracottaMat);
  crown.position.set(0, 12.0, 0);
  const crownCap = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), creamMat);
  crownCap.scale.set(1.8, 0.85, 1);
  crownCap.position.set(0, 12.8, 0);
  const crownKalash = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.15, 8), goldMat);
  crownKalash.position.set(0, 14.25, 0);
  g.add(cornice1, cornice2, crown, crownCap, crownKalash);

  // Warm spotlights mounted beneath cornice illuminating signboard on BOTH sides!
  for (const sz of [1.85, -1.85]) {
    for (const lx of [-4.2, 0, 4.2]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), warmBulbMat);
      lamp.position.set(lx, 10.3, sz);
      g.add(lamp);
    }
  }

  // Bold Hindi/English signboard reading "संजय गेट • SANJAY GATE" on BOTH sides!
  const signTex = createBannerSignTexture(
    'संजय गेट • औरैया',
    'SANJAY GATE',
    '#7c2d12',
    '#fbbf24',
    'MAIN MARKET ROAD • UP 79'
  );
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: 0xffffff,
    emissiveMap: signTex,
    emissiveIntensity: 0.14,
    roughness: 0.35,
  });
  materialLib?.emissiveRegistry?.signboards?.push(signMat);
  const signF = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 2.55), signMat);
  signF.position.set(0, 9.05, 1.56);
  const signB = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 2.55), signMat);
  signB.position.set(0, 9.05, -1.56);
  signB.rotation.y = Math.PI;
  g.add(signF, signB);

  return g;
}

/**
 * Upgraded Iconic Subhash Chowk Roundabout:
 * Stepped stone pedestal, sculpted Netaji Subhash Chandra Bose silhouette, iron fencing,
 * colorful marigold/rose flowerbeds, directional road signs, and waving tricolor flag!
 */
function buildSubhashChowkLandmark(stoneTex) {
  const g = new THREE.Group();
  const sandstoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xe6d3b3, roughness: 0.8 });
  const redStoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xb65242, roughness: 0.78 });
  const graniteMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.52, metalness: 0.25 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.82 });

  // Outer stone curb ring
  const curbRing = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 9.9, 0.58, 32), sandstoneMat);
  curbRing.position.y = 0.29;
  curbRing.receiveShadow = true;
  curbRing.castShadow = true;
  g.add(curbRing);

  // Manicured green circular lawn
  const grassRing = new THREE.Mesh(
    new THREE.CylinderGeometry(8.6, 8.6, 0.16, 28),
    new THREE.MeshStandardMaterial({ color: 0x35883b, roughness: 0.92 })
  );
  grassRing.position.y = 0.57;
  grassRing.receiveShadow = true;
  g.add(grassRing);

  // Decorative Iron Fencing around perimeter (Instanced posts + continuous top/mid rails!)
  const fenceCount = 32;
  const fenceR = 9.05;
  const postInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.055, 0.065, 1.05, 6), ironMat, fenceCount);
  const finialInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 6, 5), new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.25 }), fenceCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < fenceCount; i++) {
    const a = (i / fenceCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * fenceR, 1.05, Math.sin(a) * fenceR);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(Math.cos(a) * fenceR, 1.62, Math.sin(a) * fenceR);
    dummy.updateMatrix();
    finialInst.setMatrixAt(i, dummy.matrix);
  }
  const topRail = new THREE.Mesh(new THREE.TorusGeometry(fenceR, 0.055, 6, 48), ironMat);
  topRail.rotation.x = Math.PI / 2;
  topRail.position.y = 1.48;
  const midRail = new THREE.Mesh(new THREE.TorusGeometry(fenceR, 0.04, 6, 48), ironMat);
  midRail.rotation.x = Math.PI / 2;
  midRail.position.y = 1.02;
  g.add(postInst, finialInst, topRail, midRail);

  // Multi-colored marigold & rose flower beds (instanced)
  const flowerCount = 36;
  const flowerInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(0.36, 0),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, flatShading: true }),
    flowerCount
  );
  const fColor = new THREE.Color();
  const fPalette = [0xff7b00, 0xfacc15, 0xe11d48, 0xf97316];
  for (let i = 0; i < flowerCount; i++) {
    const a = (i / flowerCount) * Math.PI * 2;
    const rad = i % 2 === 0 ? 7.65 : 6.95;
    dummy.position.set(Math.cos(a) * rad, 0.78, Math.sin(a) * rad);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(1.15, 0.65, 1.15);
    dummy.updateMatrix();
    flowerInst.setMatrixAt(i, dummy.matrix);
    fColor.setHex(fPalette[i % fPalette.length]);
    flowerInst.setColorAt(i, fColor);
  }
  flowerInst.instanceColor.needsUpdate = true;
  g.add(flowerInst);

  // Stepped octagonal granite & sandstone pedestal
  const step1 = new THREE.Mesh(new THREE.CylinderGeometry(5.1, 5.5, 0.62, 8), redStoneMat);
  step1.position.y = 0.85;
  step1.castShadow = true;
  step1.receiveShadow = true;
  const step2 = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.15, 0.72, 8), sandstoneMat);
  step2.position.y = 1.5;
  step2.castShadow = true;
  const plinthBase = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.55, 3.6), graniteMat);
  plinthBase.position.y = 2.08;
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.3, 3.1), sandstoneMat);
  plinth.position.y = 3.95;
  plinth.castShadow = true;
  const plinthCap = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.46, 3.55), redStoneMat);
  plinthCap.position.y = 5.75;
  g.add(step1, step2, plinthBase, plinth, plinthCap);

  // Bilingual plaques on all 4 sides of pedestal
  const signTex = createBannerSignTexture('नेताजी सुभाष चौक', 'Subhash Chowk', '#1e3a8a', '#fbbf24', 'AURAIYA • NH-19 • UP 79');
  const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.4 });
  const signGeo = new THREE.PlaneGeometry(2.8, 0.96);
  [
    { x: 0, z: 1.58, ry: 0 }, { x: 0, z: -1.58, ry: Math.PI },
    { x: 1.58, z: 0, ry: Math.PI / 2 }, { x: -1.58, z: 0, ry: -Math.PI / 2 },
  ].forEach((d) => {
    const p = new THREE.Mesh(signGeo, signMat);
    p.position.set(d.x, 3.95, d.z);
    p.rotation.y = d.ry;
    g.add(p);
  });

  // Sculpted stylized bronze statue of Netaji Subhash Chandra Bose
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0x9b7642, roughness: 0.32, metalness: 0.84 });
  const statue = new THREE.Group();
  statue.position.y = 5.98;
  // Base bronze disc
  statue.add(new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.25, 0.22, 16), bronzeMat));
  // Boots & striding legs
  const legGeo = new THREE.CylinderGeometry(0.19, 0.22, 1.6, 8);
  const lLeg = new THREE.Mesh(legGeo, bronzeMat); lLeg.position.set(-0.28, 0.92, -0.05);
  const rLeg = new THREE.Mesh(legGeo, bronzeMat); rLeg.position.set(0.28, 0.92, 0.14);
  // Military tunic torso with tapered waist & coat tails
  const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.56, 1.55, 10), bronzeMat);
  coat.position.set(0, 2.32, 0);
  const shoulder = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.38, 0.62), bronzeMat);
  shoulder.position.set(0, 2.95, 0);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.14, 10), bronzeMat);
  belt.position.set(0, 2.0, 0);
  // Sculpted head + iconic INA peaked military cap
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 12), bronzeMat);
  head.position.set(0, 3.55, 0.04);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.41, 0.26, 12), bronzeMat);
  cap.position.set(0, 3.86, 0.03);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.06, 0.28), bronzeMat);
  visor.position.set(0, 3.74, 0.36);
  // Heroic raised right arm pointing forward toward South Bazaar / Jalaun Road
  const armGeo = new THREE.CylinderGeometry(0.13, 0.15, 1.38, 8);
  const rArm = new THREE.Mesh(armGeo, bronzeMat);
  rArm.position.set(-0.78, 3.05, 0.48);
  rArm.rotation.x = -1.0;
  rArm.rotation.z = 0.2;
  const lArm = new THREE.Mesh(armGeo, bronzeMat);
  lArm.position.set(0.76, 2.3, 0);
  lArm.rotation.z = -0.14;
  statue.add(lLeg, rLeg, coat, shoulder, belt, head, cap, visor, rArm, lArm);
  statue.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.add(statue);

  // Directional Road Sign Cluster mounted on the chowk edge (Jalaun / Kanpur / Etawah / Sanjay Gate)
  const signPost = new THREE.Group();
  signPost.position.set(5.4, 0.5, 5.4);
  const spPole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 4.4, 8), ironMat);
  spPole.position.y = 2.2;
  signPost.add(spPole);
  const blades = [
    { txt: 'KANPUR ROAD →', y: 4.1, ry: 0, bg: '#046a38' },
    { txt: '← ETAWAH ROAD', y: 3.45, ry: Math.PI, bg: '#046a38' },
    { txt: '↓ JALAUN ROAD', y: 2.8, ry: Math.PI / 2, bg: '#1e3a8a' },
    { txt: '↑ SANJAY GATE', y: 2.15, ry: -Math.PI / 2, bg: '#9a3412' },
  ];
  for (const b of blades) {
    const bm = new THREE.Mesh(
      new THREE.BoxGeometry(2.65, 0.54, 0.08),
      new THREE.MeshBasicMaterial({ map: createDirectionBladeTexture(b.txt, b.bg) })
    );
    bm.position.set(Math.cos(b.ry) * 1.15, b.y, -Math.sin(b.ry) * 1.15);
    bm.rotation.y = b.ry;
    signPost.add(bm);
  }
  g.add(signPost);

  // Indian Tricolor flag pole behind statue
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.09, 13.5, 6),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.3 })
  );
  pole.position.set(0, 6.75, -5.0);
  pole.castShadow = true;
  g.add(pole);

  const fc = document.createElement('canvas');
  fc.width = 256; fc.height = 160;
  const fctx = fc.getContext('2d');
  fctx.fillStyle = '#ff9933'; fctx.fillRect(0, 0, 256, 54);
  fctx.fillStyle = '#ffffff'; fctx.fillRect(0, 54, 256, 52);
  fctx.fillStyle = '#138808'; fctx.fillRect(0, 106, 256, 54);
  fctx.strokeStyle = '#000080'; fctx.lineWidth = 4;
  fctx.beginPath(); fctx.arc(128, 80, 18, 0, Math.PI * 2); fctx.stroke();

  const flagGeo = new THREE.PlaneGeometry(3.2, 1.9, 6, 1);
  const flagTex = new THREE.CanvasTexture(fc);
  flagTex.colorSpace = THREE.SRGBColorSpace;
  const flagMesh = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.75 }));
  flagMesh.position.set(1.65, 12.35, -5.0);
  g.add(flagMesh);

  let elapsed = 0;
  const basePos = flagGeo.attributes.position.array.slice();
  return {
    group: g,
    update(dt) {
      elapsed += dt;
      const arr = flagGeo.attributes.position.array;
      for (let i = 0; i < arr.length; i += 3) {
        const bx = basePos[i];
        arr[i + 2] = Math.sin(elapsed * 4.2 - bx * 2.1) * 0.22 * ((bx + 1.6) / 3.2);
      }
      flagGeo.attributes.position.needsUpdate = true;
    },
  };
}

/**
 * Realistic North-Indian Mandir builder with curved LatheGeometry Shikhara spire,
 * golden Amalaka & Kalash, bhagwa dhwaj flag, carved fluted pillars, stepped courtyard,
 * brass bell, and warm glowing diya lamps!
 */
function buildMandir({
  nameHi,
  nameEn,
  sub,
  x,
  z,
  rotY = 0,
  wallColor = 0xfef3c7,
  shikharaColor = 0xea580c,
  trimColor = 0x991b1b,
  domeStyle = false,
  hasShivling = false,
  hasPointLight = false,
  stoneTex,
  scale = 1,
  materialLib = null,
}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  g.scale.set(scale, scale, scale);

  const wallMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: wallColor, roughness: 0.68 });
  const shikharaMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: shikharaColor, roughness: 0.52 });
  const trimMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: trimColor, roughness: 0.62 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.88, roughness: 0.22 });
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xff6200, side: THREE.DoubleSide, roughness: 0.7 });
  const diyaMat = new THREE.MeshStandardMaterial({ color: 0xfff7d6, emissive: 0xff9800, emissiveIntensity: 2.5 });
  const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0xd8cec0, roughness: 0.86 });

  // Stepped stone jagati plinth
  const plinth1 = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.72, 14.0), stoneMat);
  plinth1.position.y = 0.36; plinth1.receiveShadow = true; plinth1.castShadow = true;
  const plinth2 = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.56, 11.8), trimMat);
  plinth2.position.y = 0.96; plinth2.receiveShadow = true;
  g.add(plinth1, plinth2);

  // Courtyard steps with glowing brass diya stands flanking entrance!
  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.28, 2.2 - s * 0.5), stoneMat);
    step.position.set(0, 0.14 + s * 0.28, 7.25 - s * 0.5);
    g.add(step);
  }
  for (const dx of [-2.8, 2.8]) {
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 1.3, 8), goldMat);
    stand.position.set(dx, 1.3, 6.2);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), diyaMat);
    flame.position.set(dx, 2.08, 6.2);
    g.add(stand, flame);
  }

  // Carved fluted mandapa pillars + arched porch roof
  const colGeo = new THREE.CylinderGeometry(0.28, 0.35, 4.3, 10);
  for (const cx of [-4.1, -1.7, 1.7, 4.1]) {
    const col = new THREE.Mesh(colGeo, trimMat);
    col.position.set(cx, 3.35, 4.4); col.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.28, 0.9), goldMat);
    cap.position.set(cx, 5.45, 4.4);
    g.add(col, cap);
  }
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.52, 3.4), trimMat);
  porchRoof.position.set(0, 5.75, 3.7); porchRoof.castShadow = true;
  const porchDome = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), shikharaMat);
  porchDome.position.set(0, 6.0, 3.7);
  g.add(porchRoof, porchDome);

  // Sanctum (Garbhagriha)
  const sanctum = new THREE.Mesh(new THREE.BoxGeometry(9.2, 5.2, 7.2), wallMat);
  sanctum.position.set(0, 3.8, -0.8); sanctum.castShadow = true; sanctum.receiveShadow = true;
  const archFrame = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.9, 0.44), goldMat);
  archFrame.position.set(0, 3.1, 2.85);
  const innerDark = new THREE.Mesh(new THREE.BoxGeometry(2.5, 3.2, 0.48), new THREE.MeshBasicMaterial({ color: 0x3b1808 }));
  innerDark.position.set(0, 2.8, 2.88);
  const innerGlow = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), diyaMat);
  innerGlow.position.set(0, 2.2, 3.1);
  g.add(sanctum, archFrame, innerDark, innerGlow);

  if (hasShivling) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.46, 12), stoneMat);
    base.position.set(0, 1.5, 3.6);
    const linga = new THREE.Mesh(new THREE.CapsuleGeometry(0.33, 0.72, 6, 10), new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.22, metalness: 0.35 }));
    linga.position.set(0, 2.15, 3.6);
    const trishul = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.4, 6), goldMat);
    trishul.position.set(1.7, 2.9, 4.5);
    g.add(base, linga, trishul);
  }

  // Hanging brass temple bell (ghanti)
  const bellChain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 4), goldMat);
  bellChain.position.set(0, 5.15, 4.1);
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.56, 10), goldMat);
  bell.position.set(0, 4.55, 4.1);
  g.add(bellChain, bell);

  // Smooth curved Nagara Shikhara using LatheGeometry (OR white marble dome for Sai Mandir!)
  if (domeStyle) {
    const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.7, 1.4, 20), wallMat);
    domeBase.position.set(0, 7.0, -0.8);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.25, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), wallMat);
    dome.position.set(0, 7.7, -0.8); dome.castShadow = true;
    const kalash = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.8, 10), goldMat);
    kalash.position.set(0, 11.65, -0.8);
    g.add(domeBase, dome, kalash);
  } else {
    // Authentic curved Rekha-prasada Shikhara profile
    const pts = [
      new THREE.Vector2(4.4, 0.0),
      new THREE.Vector2(4.1, 1.4),
      new THREE.Vector2(3.55, 3.0),
      new THREE.Vector2(2.75, 4.6),
      new THREE.Vector2(1.85, 6.2),
      new THREE.Vector2(0.95, 7.4),
      new THREE.Vector2(0.55, 7.9),
    ];
    const shikharaGeo = new THREE.LatheGeometry(pts, 12);
    const shikhara = new THREE.Mesh(shikharaGeo, shikharaMat);
    shikhara.position.set(0, 6.3, -0.8);
    shikhara.castShadow = true;
    g.add(shikhara);
    // 4 vertical corner urushringa mini-spires
    for (const [ox, oz] of [[-2.6, -2.5], [2.6, -2.5], [-2.6, 0.9], [2.6, 0.9]]) {
      const mini = new THREE.Mesh(new THREE.ConeGeometry(1.05, 4.2, 8), trimMat);
      mini.position.set(ox, 8.2, oz);
      g.add(mini);
    }
    const amalaka = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.34, 8, 16), goldMat);
    amalaka.rotation.x = Math.PI / 2;
    amalaka.position.set(0, 14.3, -0.8);
    const kalash = new THREE.Mesh(new THREE.ConeGeometry(0.48, 2.0, 10), goldMat);
    kalash.position.set(0, 15.5, -0.8);
    g.add(amalaka, kalash);
  }

  // Fluttering Bhagwa Dhwaj flag
  const poleY = domeStyle ? 12.1 : 16.0;
  const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.9, 6), goldMat);
  fPole.position.set(0, poleY + 1.0, -0.8);
  const flagShape = new THREE.Shape();
  flagShape.moveTo(0, 0); flagShape.lineTo(2.1, 0.6); flagShape.lineTo(0, 1.2); flagShape.closePath();
  const flag = new THREE.Mesh(new THREE.ShapeGeometry(flagShape), flagMat);
  flag.position.set(0, poleY + 1.35, -0.8);
  g.add(fPole, flag);

  // Warm ambient evening diya glow (only 1 point light on the main market mandir for 60 FPS!)
  if (hasPointLight) {
    const pLight = new THREE.PointLight(0xffa733, 18, 28, 1.6);
    pLight.position.set(0, 3.8, 5.2);
    g.add(pLight);
  }

  const signTex = createBannerSignTexture(nameHi, nameEn, '#7c2d12', '#fde047', sub);
  const signMat = new THREE.MeshStandardMaterial({
    map: signTex,
    emissive: 0xffffff,
    emissiveMap: signTex,
    emissiveIntensity: 0.14,
    roughness: 0.42,
    metalness: 0.08,
  });
  materialLib?.emissiveRegistry?.signboards?.push(signMat);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 2.15), signMat);
  sign.position.set(0, 6.45, 5.45);
  g.add(sign);

  return { group: g, halfW: 7.4 * scale, halfD: 7.0 * scale };
}

function buildArchGate(x, z, rotY, width, hi, en, sub, color = 0x14532d, materialLib = null) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.55 });
  const pL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 8.2, 1.6), mat); pL.position.set(-width / 2, 4.1, 0); pL.castShadow = true;
  const pR = new THREE.Mesh(new THREE.BoxGeometry(1.6, 8.2, 1.6), mat); pR.position.set(width / 2, 4.1, 0); pR.castShadow = true;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(width + 2.4, 2.5, 1.8), mat); lintel.position.set(0, 8.3, 0); lintel.castShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(width + 3.0, 0.35, 2.2), trimMat); cap.position.set(0, 9.7, 0);
  const bTex = createBannerSignTexture(hi, en, '#14532d', '#fde047', sub);
  const bMat = new THREE.MeshStandardMaterial({
    map: bTex,
    emissive: 0xffffff,
    emissiveMap: bTex,
    emissiveIntensity: 0.14,
    roughness: 0.42,
    metalness: 0.08,
  });
  materialLib?.emissiveRegistry?.signboards?.push(bMat);
  const bF = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(width - 0.6, 9.4), 2.1), bMat); bF.position.set(0, 8.3, 0.94);
  const bB = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(width - 0.6, 9.4), 2.1), bMat); bB.position.set(0, 8.3, -0.94); bB.rotation.y = Math.PI;
  g.add(pL, pR, lintel, cap, bF, bB);
  return g;
}

function buildHighwayGantry(x, z, rotY, width, leftHi, leftEn, rightHi, rightEn, badge = 'NH-19') {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.45 });
  const lP = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 9.0, 8), steelMat); lP.position.set(-width / 2, 4.5, 0);
  const rP = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 9.0, 8), steelMat); rP.position.set(width / 2, 4.5, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.8, 0.5, 0.5), steelMat); beam.position.set(0, 8.7, 0);
  const bMat = new THREE.MeshStandardMaterial({ map: createHighwaySignTexture(leftHi, leftEn, rightHi, rightEn, badge), roughness: 0.38 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(Math.min(width - 2, 14.5), 3.4, 0.24), [steelMat, steelMat, steelMat, steelMat, bMat, bMat]);
  board.position.set(0, 8.7, 0.16);
  g.add(lP, rP, beam, board);
  return g;
}

/**
 * Build upgraded, richly detailed Auraiya UP 79 town!
 */
export function buildWorld(scene, renderer, materialLib = null) {
  const rng = createRng(206122);
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const aabbColliders = [];
  const circleColliders = [];
  const minimapBuildings = [];
  const minimapLandmarks = [];
  const dummy = new THREE.Object3D();

  // Shared next-gen PBR textures & materials from src/graphics/materials.js!
  const sandstoneTex = materialLib ? materialLib.templeStoneTex : createStoneTexture('#dfd0b6', '#b8a280');
  const wallMats = materialLib
    ? materialLib.facadeMaterials
    : FACADE_PALETTES.map((p) => new THREE.MeshStandardMaterial({ map: createWallTexture(p), roughness: 0.88, metalness: 0.02 }));
  const signboardTextures = SHOP_PRESETS.map((p) => createSignboardTexture(p));
  const awningMaterials = SHOP_PRESETS.map(
    (p) => new THREE.MeshStandardMaterial({ map: createAwningTexture(p.awning[0], p.awning[1]), roughness: 0.78, side: THREE.DoubleSide })
  );
  const shutterMat = materialLib ? materialLib.shutterMat : new THREE.MeshStandardMaterial({ map: createShutterTexture(), roughness: 0.65, metalness: 0.45 });
  const sweetTex = createOpenShopInteriorTexture(true);
  const genTex = createOpenShopInteriorTexture(false);
  const openSweetMat = new THREE.MeshStandardMaterial({
    map: sweetTex,
    emissive: 0xffe4a1,
    emissiveMap: sweetTex,
    emissiveIntensity: 0.62,
    roughness: 0.42,
  });
  const openGenMat = new THREE.MeshStandardMaterial({
    map: genTex,
    emissive: 0xfff3c4,
    emissiveMap: genTex,
    emissiveIntensity: 0.52,
    roughness: 0.48,
  });
  if (materialLib?.emissiveRegistry) {
    materialLib.emissiveRegistry.shops.push(openSweetMat, openGenMat);
  }

  // 1) Outer ground & weathered 2048x2048 Auraiya road map with paired PBR normal/roughness micro-detail!
  const outerGround = new THREE.Mesh(
    new THREE.PlaneGeometry(580, 580),
    new THREE.MeshStandardMaterial({ color: 0x6f984b, roughness: 0.96 })
  );
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.05;
  outerGround.receiveShadow = true;
  worldGroup.add(outerGround);

  const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
  const roadMatOpts = { map: createGroundMapTexture(maxAniso), roughness: 0.88, metalness: 0.08 };
  if (materialLib?.asphaltPBR) {
    const norm = materialLib.asphaltPBR.normalMap.clone();
    norm.repeat.set(14, 14);
    norm.needsUpdate = true;
    const rough = materialLib.asphaltPBR.roughnessMap.clone();
    rough.repeat.set(14, 14);
    rough.needsUpdate = true;
    roadMatOpts.normalMap = norm;
    roadMatOpts.normalScale = new THREE.Vector2(0.28, 0.28);
    roadMatOpts.roughnessMap = rough;
    roadMatOpts.roughness = 1.0;
  }
  const roadPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE, 64, 64),
    new THREE.MeshStandardMaterial(roadMatOpts)
  );
  roadPlane.rotation.x = -Math.PI / 2;
  roadPlane.receiveShadow = true;
  worldGroup.add(roadPlane);

  // 2) High-Poly Beveled NH-19 Jersey Concrete Median Dividers (GPU InstancedMesh => 1 draw call!)
  const dividerMat = new THREE.MeshStandardMaterial({ map: createStripeTexture('#eab308', '#334155', 6), roughness: 0.85 });
  const jerseyProfile = new THREE.Shape([
    new THREE.Vector2(-0.56, 0),
    new THREE.Vector2(0.56, 0),
    new THREE.Vector2(0.46, 0.22),
    new THREE.Vector2(0.24, 0.68),
    new THREE.Vector2(-0.24, 0.68),
    new THREE.Vector2(-0.46, 0.22),
  ]);
  const jerseyGeo = new THREE.ExtrudeGeometry(jerseyProfile, {
    depth: 1,
    bevelEnabled: false,
  });
  jerseyGeo.rotateY(Math.PI / 2);
  jerseyGeo.translate(-0.5, 0, 0);
  const dividerSegs = [{ x1: -140, x2: -86 }, { x1: -66, x2: -24.5 }, { x1: 24.5, x2: 64 }, { x1: 84, x2: 140 }];
  const divInst = new THREE.InstancedMesh(jerseyGeo, dividerMat, dividerSegs.length);
  dividerSegs.forEach((seg, i) => {
    dummy.position.set((seg.x1 + seg.x2) / 2, 0, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(seg.x2 - seg.x1, 1, 1);
    dummy.updateMatrix();
    divInst.setMatrixAt(i, dummy.matrix);
    aabbColliders.push({ minX: seg.x1, maxX: seg.x2, minZ: -0.58, maxZ: 0.58, height: 0.7, label: 'NH-19 Divider' });
  });
  divInst.castShadow = true;
  divInst.receiveShadow = true;
  worldGroup.add(divInst);

  // 3) Upgraded Subhash Chowk monument
  const chowk = buildSubhashChowkLandmark(sandstoneTex);
  worldGroup.add(chowk.group);
  circleColliders.push({ x: 0, z: 0, radius: 9.9, label: 'Subhash Chowk' });
  minimapLandmarks.push({ x: 0, z: 0, type: 'chowk', label: 'Subhash Chowk' });

  // Jalaun Chauraha secondary island
  const jalaunIsland = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.2, 0.5, 20), new THREE.MeshStandardMaterial({ map: sandstoneTex, roughness: 0.85 }));
  jalaunIsland.position.set(0, 0.25, 62);
  const jalaunGrass = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.14, 16), new THREE.MeshStandardMaterial({ color: 0x3b9140, roughness: 0.9 }));
  jalaunGrass.position.set(0, 0.56, 62);
  const jalaunLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 5.2, 8), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7 }));
  jalaunLamp.position.set(0, 2.8, 62);
  worldGroup.add(jalaunIsland, jalaunGrass, jalaunLamp);
  circleColliders.push({ x: 0, z: 62, radius: 4.1, label: 'Jalaun Chauraha' });
  minimapLandmarks.push({ x: 0, z: 62, type: 'chowk', label: 'Jalaun Chauraha' });

  // 4) ICONIC "SANJAY GATE" spanning Main Market Road (prominently visible right behind Subhash Chowk!)
  const sanjayGate = buildSanjayGate(0, -34, sandstoneTex, materialLib);
  worldGroup.add(sanjayGate);
  minimapLandmarks.push({ x: 0, z: -34, type: 'gate', label: 'Sanjay Gate' });
  minimapLandmarks.push({ x: -18, z: 32, type: 'market', label: 'Main Market' });

  // Side Highway Gantries on NH-19 East & West
  worldGroup.add(buildHighwayGantry(36, 0, Math.PI / 2, 20.5, '← इटावा / आगरा', 'ETAWAH (62 KM)', 'कानपुर / प्रयागराज →', 'KANPUR (105 KM)', 'NH-19'));
  worldGroup.add(buildHighwayGantry(-36, 0, -Math.PI / 2, 20.5, '← कानपुर / मंडी', 'KANPUR RD', 'इटावा / बस अड्डा →', 'ETAWAH / AGRA', 'NH-19'));

  // Naveen Mandi Samiti Grand Gate
  worldGroup.add(buildArchGate(86, -28, Math.PI / 2, 13.5, 'नवीन मंडी समिति', 'Naveen Mandi Gate', 'गल्ला मंडी • कानपुर रोड', 0x14532d));
  minimapLandmarks.push({ x: 98, z: -28, type: 'mandi', label: 'Naveen Mandi' });

  // 5) Realistic North-Indian MANDIR Compounds!
  // 5a) Market Mandir / Badi Devi Mandir right near Main Market (with glowing evening PointLight!)
  const badiDevi = buildMandir({
    nameHi: 'श्री बड़ी देवी मंदिर',
    nameEn: 'Badi Devi Mandir',
    sub: 'मुख्य बाजार • फफूंद रोड • शक्तिपीठ',
    x: 34, z: -86, rotY: 0,
    wallColor: 0xfef3c7, shikharaColor: 0xdc2626, trimColor: 0x991b1b,
    stoneTex: sandstoneTex, hasPointLight: true, scale: 1.08, materialLib,
  });
  worldGroup.add(badiDevi.group);
  aabbColliders.push({ minX: 34 - badiDevi.halfW, maxX: 34 + badiDevi.halfW, minZ: -86 - badiDevi.halfD, maxZ: -86 + badiDevi.halfD, height: 16, label: 'Badi Devi Mandir' });
  minimapLandmarks.push({ x: 34, z: -86, type: 'mandir', label: 'Mandir (Badi Devi)' });

  // 5b) REAL Devkali Mahadev Mandir near Yamuna River (built directly from real Auraiya photos!)
  const sharedTirePBR = createTireTreadPBR(maxAniso, 256);
  const sharedAlloyPBR = createBrushedMetalPBR('#cbd5e1', maxAniso, 128);
  const devkaliCourtyardPBR = createDevkaliCourtyardPBR(maxAniso, 256);
  const sharedTireMat = new THREE.MeshStandardMaterial({
    map: sharedTirePBR.map,
    normalMap: sharedTirePBR.normalMap,
    roughnessMap: sharedTirePBR.roughnessMap,
    roughness: 1.0,
  });
  const sharedRimMat = new THREE.MeshStandardMaterial({
    map: sharedAlloyPBR.map,
    normalMap: sharedAlloyPBR.normalMap,
    roughnessMap: sharedAlloyPBR.roughnessMap,
    metalness: 0.86,
    roughness: 0.45,
  });
  const sharedChromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.16 });
  const devkaliSignTex = createBannerSignTexture(
    'देवकली मंदिर • औरैया',
    'Devkali Mahadev Mandir',
    '#991b1b',
    '#fde047',
    'यमुना तट • जय भोलेनाथ'
  );
  const devkali = buildRealDevkaliMandir({
    x: 42,
    z: 88,
    rotY: -Math.PI / 2,
    courtyardPBR: devkaliCourtyardPBR,
    stoneTex: sandstoneTex,
    materialLib,
    signTex: devkaliSignTex,
    tireMat: sharedTireMat,
    rimMat: sharedRimMat,
    chromeMat: sharedChromeMat,
  });
  worldGroup.add(devkali.group);
  aabbColliders.push({ minX: 42 - devkali.halfD, maxX: 42 + devkali.halfD, minZ: 88 - devkali.halfW, maxZ: 88 + devkali.halfW, height: 16, label: 'Devkali Mahadev Mandir' });
  minimapLandmarks.push({ x: 42, z: 88, type: 'mandir', label: 'Devkali Mandir' });

  // 5c) Sai Mandir opposite Naveen Mandi Gate
  const saiMandir = buildMandir({
    nameHi: 'श्री साईं मंदिर',
    nameEn: 'Sai Mandir',
    sub: 'मंडी गेट के सामने • कानपुर रोड',
    x: 48, z: -32, rotY: Math.PI / 2,
    wallColor: 0xf8fafc, shikharaColor: 0xffffff, trimColor: 0xd97706,
    stoneTex: sandstoneTex, domeStyle: true, scale: 0.94, materialLib,
  });
  worldGroup.add(saiMandir.group);
  aabbColliders.push({ minX: 48 - saiMandir.halfD, maxX: 48 + saiMandir.halfD, minZ: -32 - saiMandir.halfW, maxZ: -32 + saiMandir.halfW, height: 13, label: 'Sai Mandir' });
  minimapLandmarks.push({ x: 48, z: -32, type: 'mandir', label: 'Sai Mandir' });

  // 6) Satti Talab, Shergarh Ghat, Tilak Stadium, Bus Stand, Police Chowki
  const makeLandmarkSignMat = (hi, en, bg, fg, sub) => {
    const tex = createBannerSignTexture(hi, en, bg, fg, sub);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: 0.14,
      roughness: 0.42,
      metalness: 0.08,
    });
    materialLib?.emissiveRegistry?.signboards?.push(mat);
    return mat;
  };
  const talabGroup = new THREE.Group();
  talabGroup.position.set(-106, 0, -28);
  const talabWall = new THREE.Mesh(new THREE.BoxGeometry(26, 0.45, 22), new THREE.MeshStandardMaterial({ map: sandstoneTex }));
  talabWall.position.set(0, 0.22, 0);
  talabGroup.add(talabWall);
  const talabWater = new THREE.Mesh(new THREE.PlaneGeometry(22.5, 18.5), new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.14, metalness: 0.5 }));
  talabWater.rotation.x = -Math.PI / 2; talabWater.position.y = 0.48;
  const talabSign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.0), makeLandmarkSignMat('सत्ती तालाब • तकिया चौराहा', 'Satti Talab', '#0c4a6e', '#7dd3fc', 'हसमत नगर • औरैया'));
  talabSign.position.set(13.2, 2.4, 0); talabSign.rotation.y = Math.PI / 2;
  talabGroup.add(talabWater, talabSign);
  worldGroup.add(talabGroup);
  aabbColliders.push({ minX: -119, maxX: -93, minZ: -39, maxZ: -17, height: 1.5, label: 'Satti Talab' });
  minimapLandmarks.push({ x: -106, z: -28, type: 'water', label: 'Satti Talab' });

  // Yamuna Ghat & Shergarh Ghat
  const ghat = new THREE.Mesh(new THREE.BoxGeometry(36, 0.45, 8), new THREE.MeshStandardMaterial({ map: sandstoneTex }));
  ghat.position.set(42, 0.15, 111); worldGroup.add(ghat);
  minimapLandmarks.push({ x: 42, z: 122, type: 'water', label: 'Yamuna River' });

  const sgGroup = new THREE.Group();
  sgGroup.position.set(-46, 0, 110);
  const sgSteps = new THREE.Mesh(new THREE.BoxGeometry(28, 0.5, 9), new THREE.MeshStandardMaterial({ map: sandstoneTex }));
  sgSteps.position.set(0, 0.2, 0);
  sgGroup.add(sgSteps);
  const chhatriBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.5, 8), new THREE.MeshStandardMaterial({ map: sandstoneTex, color: 0xb95343 }));
  chhatriBase.position.set(0, 0.55, -2.5);
  const chhatriDome = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xfef3c7 }));
  chhatriDome.position.set(0, 3.4, -2.5);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 3.0, 6), new THREE.MeshStandardMaterial({ color: 0xf1e4cc }));
    p.position.set(Math.cos(a) * 1.9, 2.0, -2.5 + Math.sin(a) * 1.9);
    sgGroup.add(p);
  }
  const boat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.65, 6.2), new THREE.MeshStandardMaterial({ color: 0x78350f }));
  boat.position.set(6, 0.25, 11.5); boat.rotation.y = 0.45;
  const sgSign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.0), makeLandmarkSignMat('शेरगढ़ घाट • यमुना तट', 'Shergarh Ghat', '#0c4a6e', '#fde047', 'औरैया • नौका विहार'));
  sgSign.position.set(0, 5.2, -0.5); sgSign.rotation.y = Math.PI;
  sgGroup.add(chhatriBase, chhatriDome, boat, sgSign);
  worldGroup.add(sgGroup);
  minimapLandmarks.push({ x: -46, z: 108, type: 'gate', label: 'Shergarh Ghat' });

  // Tilak Stadium
  const stGroup = new THREE.Group();
  stGroup.position.set(-106, 0, 82);
  const turf = new THREE.Mesh(new THREE.CylinderGeometry(18, 18, 0.08, 28), new THREE.MeshStandardMaterial({ color: 0x2f8f46, roughness: 0.92 }));
  turf.position.y = 0.05; turf.receiveShadow = true;
  const pitch = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0xd9c29c }));
  pitch.position.y = 0.08;
  const bRing = new THREE.Mesh(new THREE.RingGeometry(15.2, 15.7, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  bRing.rotation.x = -Math.PI / 2; bRing.position.y = 0.11;
  const stand = new THREE.Mesh(new THREE.BoxGeometry(16, 4.2, 5.2), new THREE.MeshStandardMaterial({ color: 0xe2e8f0 }));
  stand.position.set(0, 2.1, -18.5);
  const standRoof = new THREE.Mesh(new THREE.BoxGeometry(17, 0.4, 6.4), new THREE.MeshStandardMaterial({ color: 0x0284c7 }));
  standRoof.position.set(0, 4.4, -18.2);
  const tsSign = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2.0), makeLandmarkSignMat('तिलक स्टेडियम • औरैया', 'Tilak Stadium', '#1e3a8a', '#38bdf8', 'जिला खेल मैदान'));
  tsSign.position.set(0, 5.7, -15.6);
  stGroup.add(turf, pitch, bRing, stand, standRoof, tsSign);
  worldGroup.add(stGroup);
  aabbColliders.push({ minX: -114, maxX: -98, minZ: 60.5, maxZ: 66.5, height: 4.5, label: 'Tilak Stadium Stand' });
  minimapLandmarks.push({ x: -106, z: 82, type: 'stadium', label: 'Tilak Stadium' });

  // UP Roadways Bus Stand
  const busStandGroup = new THREE.Group();
  busStandGroup.position.set(-104, 0, 28);
  const shedRoof = new THREE.Mesh(new THREE.BoxGeometry(16, 0.45, 22), new THREE.MeshStandardMaterial({ color: 0x1e40af }));
  shedRoof.position.y = 5.4; shedRoof.castShadow = true;
  busStandGroup.add(shedRoof);
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xfacc15 });
  for (const px of [-7, 7]) for (const pz of [-9.5, 0, 9.5]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 5.4, 8), pillarMat);
    p.position.set(px, 2.7, pz); busStandGroup.add(p);
  }
  const busGlassMat = new THREE.MeshPhysicalMaterial({ color: 0x0e2032, roughness: 0.08, metalness: 0.72, clearcoat: 1.0 });
  const busHeadMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfef08a, emissiveIntensity: 0.55 });
  const busTailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.45 });
  const parkedBus = buildHighPolyBusMesh(
    createVehicleClearcoatMaterial(0xfacc15, { roughness: 0.24, clearcoat: 1.0 }),
    createVehicleClearcoatMaterial(0x1e3a8a, { roughness: 0.3, clearcoat: 0.8 }),
    busGlassMat,
    busHeadMat,
    busTailMat,
    sharedTireMat,
    sharedRimMat,
    new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.72 })
  );
  parkedBus.position.set(1.5, 0, -1.5);
  const bsSign = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 2.2), makeLandmarkSignMat('औरैया रोडवेज बस अड्डा', 'Auraiya Bus Stand', '#1e3a8a', '#facc15', 'कानपुर • इटावा • दिल्ली'));
  bsSign.position.set(8.1, 6.2, 0); bsSign.rotation.y = Math.PI / 2;
  busStandGroup.add(parkedBus, bsSign);
  worldGroup.add(busStandGroup);
  aabbColliders.push({ minX: -112, maxX: -96, minZ: 17, maxZ: 39, height: 6, label: 'Bus Stand Auraiya' });
  minimapLandmarks.push({ x: -104, z: 28, type: 'bus', label: 'Bus Stand' });

  // Subhash Chowk UP Police Chowki
  const chowki = new THREE.Group();
  chowki.position.set(-18, 0, -16.5);
  const cBody = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.2, 4.4), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
  cBody.position.y = 1.6; cBody.castShadow = true;
  const cBandRed = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.55, 4.5), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
  cBandRed.position.y = 2.55;
  const cBandBlue = new THREE.Mesh(new THREE.BoxGeometry(5.7, 0.55, 4.5), new THREE.MeshStandardMaterial({ color: 0x1e3a8a }));
  cBandBlue.position.y = 2.0;
  const cSign = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.35), makeLandmarkSignMat('पुलिस चौकी • सुभाष चौक', 'UP Police Chowki', '#1e3a8a', '#ef4444', 'DIAL 112 • ककोर मुख्यालय'));
  cSign.position.set(0, 3.7, 2.25);
  chowki.add(cBody, cBandRed, cBandBlue, cSign);
  worldGroup.add(chowki);
  aabbColliders.push({ minX: -20.8, maxX: -15.2, minZ: -18.7, maxZ: -14.3, height: 3.5, label: 'UP Police Chowki' });

  // 7) Curved Quadrant Footpaths hugging Subhash Chowk cleanly
  const curbMat = new THREE.MeshStandardMaterial({ map: sandstoneTex, color: 0xd8cec0, roughness: 0.92 });
  const R = 22.8, xMin = 9.0, zMin = 12.0;
  const zArc = Math.sqrt(R * R - xMin * xMin), xArc = Math.sqrt(R * R - zMin * zMin);
  for (const q of [{ sx: 1, sz: 1, ox: 65, oz: 53 }, { sx: -1, sz: 1, ox: 67, oz: 53 }, { sx: 1, sz: -1, ox: 65, oz: 58 }, { sx: -1, sz: -1, ox: 67, oz: 58 }]) {
    const shape = new THREE.Shape();
    const wx = (v) => q.sx * v, wy = (v) => -q.sz * v;
    shape.moveTo(wx(xMin), wy(q.oz)); shape.lineTo(wx(q.ox), wy(q.oz)); shape.lineTo(wx(q.ox), wy(zMin)); shape.lineTo(wx(xArc), wy(zMin));
    const aStart = Math.atan2(wy(zMin), wx(xArc)), aEnd = Math.atan2(wy(zArc), wx(xMin));
    let delta = aEnd - aStart;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    for (let i = 1; i <= 14; i++) shape.lineTo(Math.cos(aStart + (delta * i) / 14) * R, Math.sin(aStart + (delta * i) / 14) * R);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false });
    geo.rotateX(-Math.PI / 2);
    const slab = new THREE.Mesh(geo, curbMat); slab.receiveShadow = true; worldGroup.add(slab);
  }

  // 8) UPGRADED MULTI-PART INDIAN BUILDINGS (Balconies, Iron Railings, Chhajjas, Framed Glowing Windows,
  //    Open Illuminated Sweet Shops, Steps, Rooftop Water Tanks, AC Units & Stair Mumties!)
  const buildingSpecs = [
    // Right beside Subhash Chowk (hero shops visible immediately at spawn!)
    { x: -18, z: 31, w: 12.5, d: 12, h: 10.2, face: 'east', shopIdx: 0, colorIdx: 1 }, // Ramakant Sweets (OPEN!)
    { x: 18, z: 31, w: 12.5, d: 12, h: 11.0, face: 'west', shopIdx: 1, colorIdx: 5 }, // Padmalay Bakery (OPEN!)
    { x: -18, z: 45, w: 12.5, d: 10.5, h: 12.0, face: 'east', shopIdx: 7, colorIdx: 2 }, // Auraiya Chai & Samosa (OPEN!)
    { x: 18, z: 45, w: 12.5, d: 10.5, h: 9.8, face: 'west', shopIdx: 6, colorIdx: 4 }, // Mobile Repair (OPEN!)

    // Main Market / Phaphund Road flanking Sanjay Gate
    { x: -18, z: -32, w: 12.5, d: 12, h: 11.2, face: 'east', shopIdx: 5, colorIdx: 2 }, // brick facade!
    { x: 18, z: -32, w: 12.5, d: 12, h: 12.2, face: 'west', shopIdx: 8, colorIdx: 3 },
    { x: -18, z: -48, w: 12.5, d: 11, h: 10.0, face: 'east', shopIdx: 11, colorIdx: 6 },
    { x: 18, z: -48, w: 12.5, d: 11, h: 10.6, face: 'west', shopIdx: 1, colorIdx: 0 },

    // Sadar Bazaar / Hashmat Nagar / District Hospital
    { x: -34, z: 19, w: 13, d: 11, h: 11.4, face: 'north', shopIdx: 2, colorIdx: 1 }, // Guruchela Sweets (OPEN!)
    { x: -50, z: 19, w: 13, d: 11, h: 13.0, face: 'north', shopIdx: 9, colorIdx: 6 },
    { x: -36, z: -20, w: 14, d: 13, h: 13.8, face: 'south', shopIdx: 12, colorIdx: 7 }, // District Hospital
    { x: -54, z: -20, w: 13, d: 12, h: 10.4, face: 'south', shopIdx: 4, colorIdx: 3 }, // Apna Restaurant
    { x: -46, z: -44, w: 20, d: 14, h: 13.2, face: 'west', shopIdx: 8, colorIdx: 7 },
    { x: -42, z: 39, w: 16, d: 13, h: 14.0, face: 'south', shopIdx: 6, colorIdx: 2 }, // brick apartment!
    { x: -58, z: 39, w: 12, d: 13, h: 11.0, face: 'west', shopIdx: 10, colorIdx: 0 },

    // Tilak Nagar / NH-19 Kanpur Road
    { x: 34, z: 19, w: 13, d: 11, h: 11.2, face: 'north', shopIdx: 3, colorIdx: 5 }, // Amardeep Dhaba (OPEN!)
    { x: 50, z: 19, w: 13, d: 11, h: 12.6, face: 'north', shopIdx: 10, colorIdx: 2 },
    { x: 34, z: -19, w: 12, d: 11, h: 11.6, face: 'south', shopIdx: 11, colorIdx: 4 },
    { x: 50, z: -19, w: 12, d: 11, h: 10.2, face: 'south', shopIdx: 7, colorIdx: 0 },
    { x: 42, z: 39, w: 18, d: 13, h: 14.8, face: 'south', shopIdx: 9, colorIdx: 3 },
    { x: 58, z: 39, w: 12, d: 13, h: 11.2, face: 'east', shopIdx: 3, colorIdx: 1 },

    // Naveen Mandi & Outer strips
    { x: 106, z: -28, w: 20, d: 24, h: 9.2, face: 'west', shopIdx: 14, colorIdx: 5 },
    { x: 96, z: 26, w: 16, d: 18, h: 11.8, face: 'west', shopIdx: 3, colorIdx: 2 },
    { x: 96, z: 50, w: 16, d: 16, h: 13.0, face: 'west', shopIdx: 10, colorIdx: 7 },
    { x: -34, z: 80, w: 16, d: 12, h: 10.8, face: 'north', shopIdx: 0, colorIdx: 0 },
    { x: -56, z: 80, w: 16, d: 12, h: 12.2, face: 'north', shopIdx: 7, colorIdx: 6 },
    { x: -24, z: -84, w: 16, d: 12, h: 11.4, face: 'south', shopIdx: 5, colorIdx: 4 },
    { x: -50, z: -84, w: 18, d: 13, h: 10.2, face: 'south', shopIdx: 4, colorIdx: 3 },
  ];
  minimapLandmarks.push({ x: -36, z: -20, type: 'hospital', label: 'District Hospital' });

  const bodyMats = FACADE_PALETTES.map(() => []);
  const awningMats = SHOP_PRESETS.map(() => []);
  const signMats = SHOP_PRESETS.map(() => []);
  const shutterMats = [], openSweetMats = [], openGenMats = [];
  const parapetMats = [], tankMats = [], mumtyMats = [], stepMats = [];
  const chhajjaMats = [], balconySlabMats = [], balconyRailMats = [];
  const winFrameMats = [], winGlassMats = [], acUnitMats = [], cycleMats = [];

  for (const b of buildingSpecs) {
    dummy.position.set(b.x, b.h / 2, b.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(b.w, b.h, b.d);
    dummy.updateMatrix();
    bodyMats[b.colorIdx % FACADE_PALETTES.length].push(dummy.matrix.clone());

    aabbColliders.push({ minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2, height: b.h, label: SHOP_PRESETS[b.shopIdx].en });
    minimapBuildings.push({ x: b.x, z: b.z, w: b.w, d: b.d, color: FACADE_PALETTES[b.colorIdx % FACADE_PALETTES.length].base });

    // Parapet wall + rooftop stair-head (mumty) + Sintex black water tank
    dummy.position.set(b.x, b.h + 0.4, b.z);
    dummy.scale.set(b.w + 0.4, 0.8, b.d + 0.4);
    dummy.updateMatrix(); parapetMats.push(dummy.matrix.clone());

    dummy.position.set(b.x + (rng() - 0.5) * b.w * 0.35, b.h + 1.4, b.z + (rng() - 0.5) * b.d * 0.35);
    dummy.scale.set(2.4, 2.2, 2.6);
    dummy.updateMatrix(); mumtyMats.push(dummy.matrix.clone());

    dummy.position.set(b.x - (rng() - 0.5) * b.w * 0.4, b.h + 1.45, b.z - (rng() - 0.5) * b.d * 0.4);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix(); tankMats.push(dummy.matrix.clone());

    let nx = 0, nz = 0, rotY = 0, frontSpan = b.w, halfDepth = b.d / 2;
    if (b.face === 'south') { nz = 1; rotY = 0; }
    else if (b.face === 'north') { nz = -1; rotY = Math.PI; }
    else if (b.face === 'east') { nx = 1; rotY = Math.PI / 2; frontSpan = b.d; halfDepth = b.w / 2; }
    else if (b.face === 'west') { nx = -1; rotY = -Math.PI / 2; frontSpan = b.d; halfDepth = b.w / 2; }

    const preset = SHOP_PRESETS[b.shopIdx];
    const shutterW = Math.min(frontSpan * 0.72, 6.4);

    // Shopfront: OPEN glowing interior showcase OR rolled-down steel shutter!
    dummy.position.set(b.x + nx * (halfDepth + 0.05), 1.75, b.z + nz * (halfDepth + 0.05));
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(shutterW, 3.1, 1);
    dummy.updateMatrix();
    if (preset.openShop) {
      if (preset.sweetShop) openSweetMats.push(dummy.matrix.clone());
      else openGenMats.push(dummy.matrix.clone());
    } else {
      shutterMats.push(dummy.matrix.clone());
    }

    // Sidewalk concrete step right in front of shop
    dummy.position.set(b.x + nx * (halfDepth + 0.55), 0.24, b.z + nz * (halfDepth + 0.55));
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(shutterW + 0.6, 0.26, 0.9);
    dummy.updateMatrix(); stepMats.push(dummy.matrix.clone());

    // Striped awning + Hindi/English signboard
    dummy.position.set(b.x + nx * (halfDepth + 0.96), 3.55, b.z + nz * (halfDepth + 0.96));
    dummy.rotation.order = 'YXZ';
    dummy.rotation.set(-Math.PI / 2 + 0.36, rotY, 0);
    dummy.scale.set(shutterW + 0.85, 2.1, 1);
    dummy.updateMatrix(); awningMats[b.shopIdx].push(dummy.matrix.clone());
    dummy.rotation.order = 'XYZ';

    const signW = Math.min(frontSpan * 0.88, 7.6);
    dummy.position.set(b.x + nx * (halfDepth + 0.14), 5.05, b.z + nz * (halfDepth + 0.14));
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(signW, signW * 0.29, 1);
    dummy.updateMatrix(); signMats[b.shopIdx].push(dummy.matrix.clone());

    // Upper floor recessed balcony slab + iron railing + chhajja sunshade + framed glowing windows!
    const floors = Math.floor((b.h - 5.2) / 3.2);
    for (let fl = 0; fl < floors; fl++) {
      const wy = 7.4 + fl * 3.2;

      // Balcony slab & iron railing bar running across upper floor facade!
      dummy.position.set(b.x + nx * (halfDepth + 0.55), wy - 1.15, b.z + nz * (halfDepth + 0.55));
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(frontSpan * 0.78, 0.22, 1.1);
      dummy.updateMatrix(); balconySlabMats.push(dummy.matrix.clone());

      // Iron railing front frame + vertical bars (instanced!)
      dummy.position.set(b.x + nx * (halfDepth + 1.05), wy - 0.55, b.z + nz * (halfDepth + 1.05));
      dummy.scale.set(frontSpan * 0.78, 0.92, 0.08);
      dummy.updateMatrix(); balconyRailMats.push(dummy.matrix.clone());

      // Concrete chhajja sunshade lip above windows
      dummy.position.set(b.x + nx * (halfDepth + 0.42), wy + 0.95, b.z + nz * (halfDepth + 0.42));
      dummy.scale.set(frontSpan * 0.86, 0.18, 0.84);
      dummy.updateMatrix(); chhajjaMats.push(dummy.matrix.clone());

      // Framed glass windows (some subtly warm-lit inside!)
      const winCount = Math.max(2, Math.floor(frontSpan / 3.8));
      for (let wi = 0; wi < winCount; wi++) {
        const off = (wi - (winCount - 1) / 2) * 2.9;
        const wx = b.x + nx * (halfDepth + 0.06) + (nz !== 0 ? off : 0);
        const wz = b.z + nz * (halfDepth + 0.06) + (nx !== 0 ? off : 0);
        dummy.position.set(wx, wy, wz);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(1.45, 1.55, 0.14);
        dummy.updateMatrix(); winFrameMats.push(dummy.matrix.clone());

        dummy.position.set(wx + nx * 0.05, wy, wz + nz * 0.05);
        dummy.scale.set(1.18, 1.28, 0.08);
        dummy.updateMatrix(); winGlassMats.push(dummy.matrix.clone());
      }

      // AC outdoor unit
      if (rng() > 0.35) {
        const off = (rng() - 0.5) * (frontSpan * 0.52);
        dummy.position.set(
          b.x + nx * (halfDepth + 0.3) + (nz !== 0 ? off : 0),
          wy - 0.3,
          b.z + nz * (halfDepth + 0.3) + (nx !== 0 ? off : 0)
        );
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(0.88, 0.58, 0.42);
        dummy.updateMatrix(); acUnitMats.push(dummy.matrix.clone());
      }
    }

    // Parked bicycle prop outside ~55% of shops
    if (rng() > 0.45) {
      const off = (rng() > 0.5 ? 1 : -1) * (shutterW * 0.42);
      dummy.position.set(
        b.x + nx * (halfDepth + 1.45) + (nz !== 0 ? off : 0),
        0.52,
        b.z + nz * (halfDepth + 1.45) + (nx !== 0 ? off : 0)
      );
      dummy.rotation.set(0, rotY + (rng() - 0.5) * 0.5, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix(); cycleMats.push(dummy.matrix.clone());
    }
  }

  // Emit ALL building batches as ultra-lean InstancedMeshes!
  const addInst = (geo, mat, list, castShadow = false, receiveShadow = false) => {
    if (!list.length) return null;
    const inst = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => inst.setMatrixAt(i, m));
    inst.castShadow = castShadow;
    inst.receiveShadow = receiveShadow;
    worldGroup.add(inst);
    return inst;
  };

  const box1 = new THREE.BoxGeometry(1, 1, 1);
  const plane1 = new THREE.PlaneGeometry(1, 1);
  bodyMats.forEach((list, idx) => addInst(box1, wallMats[idx], list, true, true));
  addInst(plane1, shutterMat, shutterMats);
  addInst(plane1, openSweetMat, openSweetMats);
  addInst(plane1, openGenMat, openGenMats);
  SHOP_PRESETS.forEach((_, sIdx) => {
    addInst(plane1, awningMaterials[sIdx], awningMats[sIdx], true, false);
    const sMat = new THREE.MeshStandardMaterial({
      map: signboardTextures[sIdx],
      emissive: 0xffffff,
      emissiveMap: signboardTextures[sIdx],
      emissiveIntensity: 0.14,
      roughness: 0.42,
      metalness: 0.08,
    });
    materialLib?.emissiveRegistry?.signboards?.push(sMat);
    addInst(plane1, sMat, signMats[sIdx]);
  });

  addInst(box1, new THREE.MeshStandardMaterial({ map: sandstoneTex, color: 0xd5cbb8, roughness: 0.9 }), parapetMats, true);
  addInst(box1, new THREE.MeshStandardMaterial({ map: sandstoneTex, color: 0xded6c5, roughness: 0.88 }), mumtyMats, true);
  const sintexPts = [
    new THREE.Vector2(0, -0.68),
    new THREE.Vector2(0.7, -0.68),
    new THREE.Vector2(0.72, -0.45),
    new THREE.Vector2(0.67, -0.35),
    new THREE.Vector2(0.72, -0.15),
    new THREE.Vector2(0.67, 0.05),
    new THREE.Vector2(0.72, 0.25),
    new THREE.Vector2(0.67, 0.45),
    new THREE.Vector2(0.62, 0.56),
    new THREE.Vector2(0.32, 0.64),
    new THREE.Vector2(0.28, 0.72),
    new THREE.Vector2(0, 0.74),
  ];
  addInst(new THREE.LatheGeometry(sintexPts, 18), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.42, metalness: 0.15 }), tankMats, true);
  addInst(box1, new THREE.MeshStandardMaterial({ color: 0xc2b8a5, roughness: 0.9 }), stepMats, false, true);
  addInst(box1, new THREE.MeshStandardMaterial({ color: 0xded3be, roughness: 0.85 }), balconySlabMats, true, true);
  addInst(box1, new THREE.MeshStandardMaterial({ color: 0xd3c8b2, roughness: 0.85 }), chhajjaMats, true);
  addInst(box1, new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.45, metalness: 0.72, transparent: true, opacity: 0.78 }), balconyRailMats);
  addInst(box1, new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55 }), winFrameMats);
  const winGlassMat = materialLib?.windowGlassMat || new THREE.MeshStandardMaterial({ color: 0x264866, emissive: 0xffe4a1, emissiveIntensity: 0.25, roughness: 0.14, metalness: 0.78 });
  addInst(box1, winGlassMat, winGlassMats);
  addInst(box1, new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.65 }), acUnitMats);

  // Simple stylized Indian bicycle silhouette (2 wheels + frame bar merged via Group? Use sleek compact instanced bar+wheel!)
  if (cycleMats.length) {
    const cWheel = new THREE.TorusGeometry(0.32, 0.04, 6, 12);
    const cMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.5 });
    const fW = new THREE.InstancedMesh(cWheel, cMat, cycleMats.length * 2);
    const cBar = new THREE.InstancedMesh(new THREE.BoxGeometry(1.18, 0.42, 0.12), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6 }), cycleMats.length);
    const temp = new THREE.Matrix4();
    cycleMats.forEach((m, i) => {
      cBar.setMatrixAt(i, m);
      temp.copy(m).multiply(new THREE.Matrix4().makeTranslation(-0.42, -0.14, 0)); fW.setMatrixAt(i * 2, temp);
      temp.copy(m).multiply(new THREE.Matrix4().makeTranslation(0.42, -0.14, 0)); fW.setMatrixAt(i * 2 + 1, temp);
    });
    worldGroup.add(cBar, fW);
  }

  // 9) Instanced Neem / Banyan / Peepal Trees
  const treePositions = [];
  for (let a = 0; a < 4; a++) {
    const ang = (a * Math.PI) / 2 + Math.PI / 4;
    treePositions.push([Math.cos(ang) * 6.5, Math.sin(ang) * 6.5, 0.64]);
  }
  [
    [16, -86, 1.15], [52, -86, 1.15], [22, -74, 0.95], [46, -74, 0.95],
    [24, 82, 1.2], [24, 98, 1.15], [58, 78, 1.15], [58, 98, 1.1],
    [-92, -38, 1.0], [-120, -18, 1.15], [-120, -38, 1.05],
    [-25, 12, 0.9], [25, 12, 0.9], [-25, -12, 0.9], [25, -12, 0.9],
  ].forEach((t) => treePositions.push(t));
  for (let x = -132; x <= 132; x += 22) {
    treePositions.push([x, -118 - rng() * 10, 1.2 + rng() * 0.45]);
    if (Math.abs(x - 42) > 22) treePositions.push([x, 104 + rng() * 6, 1.15 + rng() * 0.35]);
  }
  for (let z = -96; z <= 96; z += 24) {
    if (Math.abs(z) < 16) continue;
    treePositions.push([-130 - rng() * 8, z, 1.25 + rng() * 0.4]);
    treePositions.push([128 + rng() * 8, z, 1.25 + rng() * 0.4]);
  }
  const trunkPts = [
    new THREE.Vector2(0.42, -1.6),
    new THREE.Vector2(0.31, -0.9),
    new THREE.Vector2(0.25, 0.2),
    new THREE.Vector2(0.2, 1.6),
  ];
  const trunkInst = new THREE.InstancedMesh(new THREE.LatheGeometry(trunkPts, 12), new THREE.MeshStandardMaterial({ color: 0x5c3e24, roughness: 0.94 }), treePositions.length);
  const crownInst = new THREE.InstancedMesh(new THREE.SphereGeometry(2.05, 14, 10), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 }), treePositions.length * 2);
  const tColor = new THREE.Color(), greens = [0x2d8a3e, 0x3da34d, 0x267339, 0x4b9e3f, 0x368c32];
  treePositions.forEach(([tx, tz, sc], i) => {
    dummy.position.set(tx, 1.6 * sc, tz); dummy.rotation.set(0, rng() * Math.PI, 0); dummy.scale.set(sc, sc, sc); dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(tx, 3.8 * sc, tz); dummy.scale.set(sc * 1.12, sc * 0.84, sc * 1.12); dummy.updateMatrix();
    crownInst.setMatrixAt(i * 2, dummy.matrix); tColor.setHex(greens[i % greens.length]); crownInst.setColorAt(i * 2, tColor);
    dummy.position.set(tx + 0.52 * sc, 4.95 * sc, tz - 0.36 * sc); dummy.scale.set(sc * 0.74, sc * 0.68, sc * 0.74); dummy.updateMatrix();
    crownInst.setMatrixAt(i * 2 + 1, dummy.matrix); tColor.setHex(greens[(i + 2) % greens.length]); crownInst.setColorAt(i * 2 + 1, tColor);
  });
  trunkInst.castShadow = true; crownInst.castShadow = true; crownInst.instanceColor.needsUpdate = true;
  worldGroup.add(trunkInst, crownInst);

  // 10) Instanced Roadside Electric Poles CONNECTED with Drooping Overhead Wires (1 single draw call!)
  const poleRows = [];
  // Along NH-19 sides
  const nhNorthRow = [], nhSouthRow = [];
  for (let x = -112; x <= 112; x += 28) {
    if (Math.abs(x) < 26) continue;
    nhNorthRow.push([x, -10.5]);
    nhSouthRow.push([x, 10.5]);
  }
  poleRows.push(nhNorthRow.filter(([x]) => x < 0), nhNorthRow.filter(([x]) => x > 0));
  poleRows.push(nhSouthRow.filter(([x]) => x < 0), nhSouthRow.filter(([x]) => x > 0));

  // Along Jalaun Road & Main Market sides
  const marketL = [], marketR = [];
  for (let z = 28; z <= 94; z += 22) {
    marketL.push([-8.2, z]);
    marketR.push([8.2, z]);
  }
  poleRows.push(marketL, marketR);

  const allPoles = poleRows.flat();
  const polePts = [
    new THREE.Vector2(0.24, -3.4),
    new THREE.Vector2(0.21, -2.7),
    new THREE.Vector2(0.13, -2.4),
    new THREE.Vector2(0.1, 1.2),
    new THREE.Vector2(0.075, 3.4),
  ];
  const poleInst = new THREE.InstancedMesh(new THREE.LatheGeometry(polePts, 12), new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.36 }), allPoles.length);
  const armInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.1, 0.1), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.35 }), allPoles.length);
  const lampBulbMat = new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xfde68a, emissiveIntensity: 0.45 });
  materialLib?.emissiveRegistry?.lamps?.push(lampBulbMat);
  const lampInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.65, 0.14, 0.28), lampBulbMat, allPoles.length);
  allPoles.forEach(([px, pz], i) => {
    dummy.position.set(px, 3.4, pz); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); poleInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(px, 6.6, pz); dummy.updateMatrix(); armInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(px, 6.45, pz); dummy.updateMatrix(); lampInst.setMatrixAt(i, dummy.matrix);
  });
  worldGroup.add(poleInst, armInst, lampInst);

  // Merge ALL drooping overhead black power wires into 1 single LineSegments draw call!
  const wireVerts = [];
  for (const row of poleRows) {
    for (let i = 0; i < row.length - 1; i++) {
      const [x1, z1] = row[i];
      const [x2, z2] = row[i + 1];
      for (const hOff of [6.55, 6.2]) {
        const segs = 6;
        for (let s = 0; s < segs; s++) {
          const t0 = s / segs, t1 = (s + 1) / segs;
          const sag0 = Math.sin(t0 * Math.PI) * 0.72;
          const sag1 = Math.sin(t1 * Math.PI) * 0.72;
          wireVerts.push(
            x1 + (x2 - x1) * t0, hOff - sag0, z1 + (z2 - z1) * t0,
            x1 + (x2 - x1) * t1, hOff - sag1, z1 + (z2 - z1) * t1
          );
        }
      }
    }
  }
  const wireGeo = new THREE.BufferGeometry();
  wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wireVerts, 3));
  worldGroup.add(new THREE.LineSegments(wireGeo, new THREE.LineBasicMaterial({ color: 0x111827, transparent: true, opacity: 0.78 })));

  // Interactive Mandirs list for Darshan
  const mandirs = [
    { id: 'badi-devi', name: 'Badi Devi Mandir', greeting: '🙏 जय माता दी! +₹101 प्रसाद & Full Health', x: 34, z: -76, radius: 13.5 },
    { id: 'devkali', name: 'Devkali Mahadev Mandir', greeting: '🙏 हर हर महादेव! +₹101 प्रसाद & Full Health', x: 52, z: 88, radius: 14.5 },
    { id: 'sai-mandir', name: 'Sai Mandir', greeting: '🙏 ॐ साईं राम! +₹101 प्रसाद & Full Health', x: 58, z: -32, radius: 13.0 },
  ];

  const minimapData = {
    worldHalf: WORLD_HALF,
    roundabout: { x: 0, z: 0, innerR: 9.8, outerR: 22 },
    secondaryRoundabout: { x: 0, z: 62, innerR: 4.1, outerR: 14.5 },
    water: [
      { x: -119, z: -39, w: 26, h: 22 },
      { x: -160, z: 116, w: 320, h: 46 },
    ],
    roads: [
      { x: -156, z: -9, w: 312, h: 18, highway: true },
      { x: -6, z: -142, w: 12, h: 256 },
      { x: -82, z: -72, w: 12, h: 152 },
      { x: 68, z: -72, w: 12, h: 184 },
      { x: -82, z: -72, w: 162, h: 11 },
      { x: -82, z: 56, w: 162, h: 12 },
    ],
    buildings: minimapBuildings,
    landmarks: minimapLandmarks,
  };

  function getDistrict(x, z) {
    if (Math.hypot(x, z) < 25) return 'Subhash Chowk';
    if (Math.hypot(x, z - 62) < 18) return 'Jalaun Chauraha';
    if (Math.hypot(x, z + 34) < 14) return 'Sanjay Gate • Main Market';
    if (Math.hypot(x - 34, z + 86) < 22) return 'Badi Devi Mandir';
    if (Math.hypot(x - 42, z - 88) < 24) return 'Devkali Mandir • Yamuna';
    if (Math.hypot(x - 48, z + 32) < 18) return 'Sai Mandir • Mandi Gate';
    if (Math.hypot(x - 102, z + 28) < 22) return 'Naveen Mandi Samiti';
    if (Math.hypot(x + 106, z + 28) < 22) return 'Satti Talab • Takiya';
    if (Math.hypot(x + 104, z - 28) < 22) return 'Auraiya Bus Stand';
    if (Math.hypot(x + 106, z - 82) < 24) return 'Tilak Stadium';
    if (Math.hypot(x + 46, z - 110) < 22) return 'Shergarh Ghat • Yamuna';
    if (Math.hypot(x + 36, z + 20) < 18) return 'District Hospital';
    if (z > 106) return 'Yamuna Ghat';
    if (Math.abs(z) <= 12 && x < -22) return 'NH-19 • Etawah Road';
    if (Math.abs(z) <= 12 && x > 22) return 'NH-19 • Kanpur Road';
    if (Math.abs(x) < 12 && z < -22) return 'Main Market • Phaphund Rd';
    if (Math.abs(x) < 12 && z > 22) return 'Jalaun Road';
    if (x < -22 && z > 0) return 'Sadar Bazaar • Hashmat Nagar';
    if (x > 22 && z > 0) return 'Tilak Nagar';
    if (x < -22 && z < 0) return 'Hashmat Nagar';
    if (x > 22 && z < 0) return 'Satteshwar • Khanpur';
    return 'Auraiya • UP 79';
  }

  const spotlightSpecs = [
    { x: -4.2, y: 10.2, z: -32.2, scale: 1.0 },
    { x: 0.0, y: 10.2, z: -32.2, scale: 1.15 },
    { x: 4.2, y: 10.2, z: -32.2, scale: 1.0 },
    { x: 34, y: 8.5, z: -80.5, scale: 1.1 }, // Badi Devi Mandir
    { x: 42, y: 8.5, z: 88, scale: 1.2 }, // Devkali Mandir
    { x: 48, y: 7.5, z: -32, scale: 0.95 }, // Sai Mandir
  ];

  return {
    group: worldGroup,
    aabbColliders,
    circleColliders,
    mandirs,
    lampPositions: allPoles,
    spotlightSpecs,
    worldHalf: WORLD_HALF,
    getDistrict,
    getMinimapData: () => minimapData,
    update(dt) { chowk.update(dt); },
  };
}

export function resolveWorldCollisions(x, z, radius, world) {
  let nx = x, nz = z, hit = false, hitNx = 0, hitNz = 0;

  for (let i = 0; i < world.aabbColliders.length; i++) {
    const box = world.aabbColliders[i];
    const cx = Math.max(box.minX, Math.min(nx, box.maxX));
    const cz = Math.max(box.minZ, Math.min(nz, box.maxZ));
    const dx = nx - cx, dz = nz - cz;
    const dSq = dx * dx + dz * dz;
    if (dSq < radius * radius) {
      hit = true;
      const dist = Math.sqrt(dSq);
      if (dist > 0.0001) {
        const push = radius - dist;
        hitNx = dx / dist; hitNz = dz / dist;
        nx += hitNx * push; nz += hitNz * push;
      } else {
        const m = Math.min(Math.abs(nx - box.minX), Math.abs(box.maxX - nx), Math.abs(nz - box.minZ), Math.abs(box.maxZ - nz));
        if (m === Math.abs(nx - box.minX)) { nx = box.minX - radius; hitNx = -1; }
        else if (m === Math.abs(box.maxX - nx)) { nx = box.maxX + radius; hitNx = 1; }
        else if (m === Math.abs(nz - box.minZ)) { nz = box.minZ - radius; hitNz = -1; }
        else { nz = box.maxZ + radius; hitNz = 1; }
      }
    }
  }

  for (let i = 0; i < world.circleColliders.length; i++) {
    const c = world.circleColliders[i];
    const dx = nx - c.x, dz = nz - c.z, minD = radius + c.radius;
    const dSq = dx * dx + dz * dz;
    if (dSq < minD * minD) {
      hit = true;
      const dist = Math.sqrt(dSq) || 0.001;
      hitNx = dx / dist; hitNz = dz / dist;
      nx = c.x + hitNx * minD; nz = c.z + hitNz * minD;
    }
  }

  const maxSouth = 113.5 - radius;
  if (nz > maxSouth) { nz = maxSouth; hit = true; hitNx = 0; hitNz = -1; }

  const bound = world.worldHalf - radius - 1.2;
  if (nx < -bound) { nx = -bound; hit = true; hitNx = 1; hitNz = 0; }
  else if (nx > bound) { nx = bound; hit = true; hitNx = -1; hitNz = 0; }
  if (nz < -bound) { nz = -bound; hit = true; hitNx = 0; hitNz = 1; }

  return { x: nx, z: nz, hit, nx: hitNx, nz: hitNz };
}
