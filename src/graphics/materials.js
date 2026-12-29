import * as THREE from 'three';

/**
 * Next-Gen PBR Material & Texture Generator for GTA Auraiya.
 * - Generates paired HTML5 Canvas PBR maps (Albedo, Sobel Normal, Roughness, Emissive).
 * - Supports dropping external PBR maps into /public/textures/ (listed in manifest.json)
 *   with automatic fallback to crisp procedural PBR maps (zero 404 console errors).
 */

function createCanvas(size = 256) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  return c;
}

/**
 * Build a true tangent-space normal map from a grayscale heightfield Float32Array via Sobel filter.
 */
function heightToNormalTexture(heights, size, strength = 2.4, repeatX = 1, repeatY = 1, maxAniso = 4) {
  const c = createCanvas(size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  const h = (x, y) => heights[((y + size) % size) * size + ((x + size) % size)];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1)) -
                 (h(x - 1, y - 1) + 2 * h(x - 1, y) + h(x - 1, y + 1));
      const dy = (h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1)) -
                 (h(x - 1, y - 1) + 2 * h(x, y - 1) + h(x + 1, y - 1));
      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const invLen = 1 / Math.hypot(nx, ny, nz);
      const idx = (y * size + x) * 4;
      d[idx] = Math.round((nx * invLen * 0.5 + 0.5) * 255);
      d[idx + 1] = Math.round((ny * invLen * 0.5 + 0.5) * 255);
      d[idx + 2] = Math.round((nz * invLen * 0.5 + 0.5) * 255);
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  return tex;
}

function finalizeTexture(canvas, isColor, repeatX = 1, repeatY = 1, maxAniso = 4) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAniso;
  return tex;
}

function hash2D(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Paired Wet Asphalt PBR Set (albedo, normal, roughness with glossy rain puddles)
 */
function buildAsphaltPBR(maxAniso = 4, size = 256) {
  const albedoC = createCanvas(size);
  const roughC = createCanvas(size);
  const actx = albedoC.getContext('2d');
  const rctx = roughC.getContext('2d');
  const heights = new Float32Array(size * size);

  actx.fillStyle = '#363b42';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#cfcfcf'; // natural dry weathered asphalt ~0.81
  rctx.fillRect(0, 0, size, size);

  const aImg = actx.getImageData(0, 0, size, size);
  const rImg = rctx.getImageData(0, 0, size, size);
  const ad = aImg.data;
  const rd = rImg.data;
  const tau = Math.PI * 2;

  for (let y = 0; y < size; y++) {
    const ny = (y / size) * tau;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * tau;
      const n = hash2D(x, y);
      const n2 = hash2D(x >> 1, y >> 1);
      // Seamless multi-frequency damp/weathered asphalt patches (no sharp polka-dot circles!)
      const damp =
        0.5 +
        0.22 * Math.sin(nx * 2 + Math.cos(ny * 2)) +
        0.16 * Math.cos(ny * 3 - Math.sin(nx)) +
        0.12 * Math.sin(nx * 4 + ny * 3);
      const dampFactor = Math.max(0, Math.min(1, (damp - 0.58) * 2.2));
      // Subtle weathered tar seam patches
      const tar = Math.max(0, Math.sin(nx * 3 + ny * 5) * Math.cos(ny * 2 - nx));
      const tarPatch = tar > 0.78 ? (tar - 0.78) * 2.4 : 0;
      // Longitudinal tire-wear tracks along lane centers
      const u = x / size;
      const trackA = Math.exp(-Math.pow((u - 0.24) / 0.08, 2));
      const trackB = Math.exp(-Math.pow((u - 0.76) / 0.08, 2));
      const tireWear = Math.max(trackA, trackB) * 0.65;
      const grit = (n - 0.5) * 18 + (n2 - 0.5) * 12;

      const idx = (y * size + x) * 4;
      const shade = Math.max(20, Math.min(96, Math.round(58 + grit - dampFactor * 10 - tireWear * 11 - tarPatch * 16)));
      ad[idx] = shade + 1;
      ad[idx + 1] = shade + 2;
      ad[idx + 2] = shade + 5;
      ad[idx + 3] = 255;

      // Roughness ranges naturally from ~0.88 (dry aggregate) to ~0.46 (polished tire track/tar)
      const rVal = Math.max(108, Math.min(230, Math.round(216 + (n - 0.5) * 20 - dampFactor * 68 - tireWear * 38 - tarPatch * 54)));
      rd[idx] = rVal;
      rd[idx + 1] = rVal;
      rd[idx + 2] = rVal;
      rd[idx + 3] = 255;

      heights[y * size + x] = 0.48 + n * 0.32 + n2 * 0.18 - tireWear * 0.09 - tarPatch * 0.04;
    }
  }
  actx.putImageData(aImg, 0, 0);
  rctx.putImageData(rImg, 0, 0);

  return {
    map: finalizeTexture(albedoC, true, 1, 1, maxAniso),
    normalMap: heightToNormalTexture(heights, size, 1.4, 1, 1, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 1, 1, maxAniso),
  };
}

/**
 * Paired North-Indian Red Brick Wall PBR Set
 */
function buildBrickPBR(baseHex = '#c46c51', accentHex = '#9e4c36', maxAniso = 4, size = 256) {
  const albedoC = createCanvas(size);
  const roughC = createCanvas(size);
  const actx = albedoC.getContext('2d');
  const rctx = roughC.getContext('2d');
  const heights = new Float32Array(size * size);

  // Recessed mortar
  actx.fillStyle = '#cfc2ad';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#ededed'; // chalky matte mortar
  rctx.fillRect(0, 0, size, size);
  heights.fill(0.18);

  const bh = 16;
  const bw = 32;
  for (let row = 0; row < size / bh; row++) {
    const y0 = row * bh;
    const off = (row % 2) * (bw / 2);
    for (let col = -1; col <= size / bw; col++) {
      const x0 = col * bw + off;
      const shade = ((row * 13 + col * 7) % 5) - 2;
      actx.fillStyle = shade > 0 ? baseHex : shade < 0 ? accentHex : '#b65b41';
      actx.fillRect(x0 + 2, y0 + 2, bw - 4, bh - 4);
      const rVal = 195 + ((row * 17 + col * 23) % 38);
      rctx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      rctx.fillRect(x0 + 2, y0 + 2, bw - 4, bh - 4);

      for (let yy = Math.max(0, y0 + 2); yy < Math.min(size, y0 + bh - 2); yy++) {
        for (let xx = Math.max(0, x0 + 2); xx < Math.min(size, x0 + bw - 2); xx++) {
          heights[yy * size + xx] = 0.72 + hash2D(xx, yy) * 0.2;
        }
      }
    }
  }

  return {
    map: finalizeTexture(albedoC, true, 1, 1, maxAniso),
    normalMap: heightToNormalTexture(heights, size, 2.8, 1, 1, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 1, 1, maxAniso),
  };
}

/**
 * Paired Weathered Indian Plaster PBR Set
 */
function buildPlasterPBR(baseHex = '#ebd5b3', maxAniso = 4, size = 256) {
  const albedoC = createCanvas(size);
  const roughC = createCanvas(size);
  const actx = albedoC.getContext('2d');
  const rctx = roughC.getContext('2d');
  const heights = new Float32Array(size * size);

  actx.fillStyle = baseHex;
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#e0e0e0';
  rctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = (i * 53) % size;
    const y = (i * 97) % size;
    const w = 5 + (i % 15);
    actx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(60,40,20,0.05)';
    actx.fillRect(x, y, w, w * 0.7);
    const rv = 205 + (i % 38);
    rctx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rctx.fillRect(x, y, w, w * 0.7);
  }
  // Monsoon rain stain near cornice + lower dust
  const rain = actx.createLinearGradient(0, 0, 0, 86);
  rain.addColorStop(0, 'rgba(38,28,18,0.22)');
  rain.addColorStop(1, 'rgba(38,28,18,0)');
  actx.fillStyle = rain;
  actx.fillRect(0, 0, size, 86);
  const dust = actx.createLinearGradient(0, 196, 0, size);
  dust.addColorStop(0, 'rgba(85,65,42,0)');
  dust.addColorStop(1, 'rgba(85,65,42,0.18)');
  actx.fillStyle = dust;
  actx.fillRect(0, 196, size, 60);

  // Subtle horizontal concrete slab bands
  actx.fillStyle = 'rgba(0,0,0,0.1)';
  actx.fillRect(0, 84, size, 4);
  actx.fillRect(0, 170, size, 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const band = (y >= 84 && y <= 88) || (y >= 170 && y <= 174) ? 0.25 : 0;
      heights[y * size + x] = 0.55 + hash2D(x * 0.7, y * 0.7) * 0.18 - band;
    }
  }

  return {
    map: finalizeTexture(albedoC, true, 1, 1, maxAniso),
    normalMap: heightToNormalTexture(heights, size, 1.9, 1, 1, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 1, 1, maxAniso),
  };
}

/**
 * Paired Corrugated Steel Shutter PBR Set
 */
function buildShutterPBR(maxAniso = 4, size = 128) {
  const albedoC = createCanvas(size);
  const roughC = createCanvas(size);
  const actx = albedoC.getContext('2d');
  const rctx = roughC.getContext('2d');
  const heights = new Float32Array(size * size);

  actx.fillStyle = '#475569';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#8a8a8a'; // metallic painted steel ~0.54
  rctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const wave = Math.sin((y / 8) * Math.PI * 2);
    if (wave > 0.3) {
      actx.fillStyle = '#64748b';
      actx.fillRect(0, y, size, 1);
    } else if (wave < -0.3) {
      actx.fillStyle = '#334155';
      actx.fillRect(0, y, size, 1);
    }
    for (let x = 0; x < size; x++) {
      heights[y * size + x] = 0.5 + wave * 0.38;
    }
  }
  actx.fillStyle = '#1e293b';
  actx.fillRect(52, 92, 24, 8);

  return {
    map: finalizeTexture(albedoC, true, 1, 1, maxAniso),
    normalMap: heightToNormalTexture(heights, size, 3.0, 1, 1, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 1, 1, maxAniso),
  };
}

/**
 * Paired Temple / Monument Carved Sandstone PBR Set
 */
function buildTempleStonePBR(baseHex = '#dfd0b6', lineHex = '#b29b76', maxAniso = 4, size = 256) {
  const albedoC = createCanvas(size);
  const roughC = createCanvas(size);
  const actx = albedoC.getContext('2d');
  const rctx = roughC.getContext('2d');
  const heights = new Float32Array(size * size);

  actx.fillStyle = baseHex;
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#d8d8d8';
  rctx.fillRect(0, 0, size, size);
  heights.fill(0.75);

  actx.strokeStyle = lineHex;
  actx.lineWidth = 3;
  for (let y = 0; y < size; y += 32) {
    actx.beginPath(); actx.moveTo(0, y); actx.lineTo(size, y); actx.stroke();
    for (let x = 0; x < size; x++) {
      heights[y * size + x] = 0.2;
      if (y + 1 < size) heights[(y + 1) * size + x] = 0.25;
    }
    const off = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = off; x < size; x += 64) {
      actx.beginPath(); actx.moveTo(x, y); actx.lineTo(x, y + 32); actx.stroke();
      for (let yy = y; yy < Math.min(size, y + 32); yy++) heights[yy * size + (x % size)] = 0.22;
    }
  }
  for (let i = 0; i < 360; i++) {
    actx.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(60,40,20,0.05)';
    actx.fillRect((i * 73) % size, (i * 119) % size, 5, 5);
  }

  return {
    map: finalizeTexture(albedoC, true, 1, 1, maxAniso),
    normalMap: heightToNormalTexture(heights, size, 2.5, 1, 1, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 1, 1, maxAniso),
  };
}

/**
 * Paired Window Glass PBR Set with Night Emissive Map
 */
function buildShopGlassPBR(maxAniso = 4, size = 128) {
  const albedoC = createCanvas(size);
  const emissiveC = createCanvas(size);
  const roughC = createCanvas(size);
  const actx = albedoC.getContext('2d');
  const ectx = emissiveC.getContext('2d');
  const rctx = roughC.getContext('2d');

  actx.fillStyle = '#1f3b52';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#1c1c1c'; // glossy reflective glass (~0.11)
  rctx.fillRect(0, 0, size, size);

  // Subtle dark mullions & glowing warm room panes
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);
  const paneCols = ['#ffd580', '#ffbe55', '#1b2838', '#ffe6a3'];
  for (let py = 0; py < 2; py++) {
    for (let px = 0; px < 2; px++) {
      const col = paneCols[(py * 2 + px) % paneCols.length];
      ectx.fillStyle = col;
      ectx.fillRect(px * 64 + 8, py * 64 + 8, 48, 48);
    }
  }
  actx.strokeStyle = '#0f172a';
  actx.lineWidth = 6;
  actx.strokeRect(0, 0, size, size);
  actx.beginPath();
  actx.moveTo(64, 0); actx.lineTo(64, 128);
  actx.moveTo(0, 64); actx.lineTo(128, 64);
  actx.stroke();

  return {
    map: finalizeTexture(albedoC, true, 1, 1, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 1, 1, maxAniso),
    emissiveMap: finalizeTexture(emissiveC, true, 1, 1, maxAniso),
  };
}

/**
 * Create the complete PBR material library and check /textures/manifest.json for optional external overrides.
 */
export function createMaterialLibrary(renderer) {
  const maxAniso = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() || 4);
  const texLoader = new THREE.TextureLoader();

  const asphaltPBR = buildAsphaltPBR(maxAniso);
  const shutterPBR = buildShutterPBR(maxAniso);
  const templeStonePBR = buildTempleStonePBR('#dfd0b6', '#b29b76', maxAniso);
  const shopGlassPBR = buildShopGlassPBR(maxAniso);

  const brickMat = new THREE.MeshStandardMaterial({
    ...buildBrickPBR('#c46c51', '#9e4c36', maxAniso),
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.92,
    metalness: 0.02,
  });

  const plasterColors = ['#ebd5b3', '#e9ad72', '#a5c4b8', '#9cb9cf', '#e7cf85', '#dfbbb5', '#e3dcd0'];
  const facadeMaterials = [
    ...plasterColors.slice(0, 2).map(
      (hex) =>
        new THREE.MeshStandardMaterial({
          ...buildPlasterPBR(hex, maxAniso),
          normalScale: new THREE.Vector2(0.55, 0.55),
          roughness: 0.9,
          metalness: 0.02,
        })
    ),
    brickMat,
    ...plasterColors.slice(2).map(
      (hex) =>
        new THREE.MeshStandardMaterial({
          ...buildPlasterPBR(hex, maxAniso),
          normalScale: new THREE.Vector2(0.55, 0.55),
          roughness: 0.9,
          metalness: 0.02,
        })
    ),
  ];

  const shutterMat = new THREE.MeshStandardMaterial({
    ...shutterPBR,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.56,
    metalness: 0.55,
  });

  const templeStoneMat = new THREE.MeshStandardMaterial({
    ...templeStonePBR,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.86,
    metalness: 0.03,
  });

  const windowGlassMat = new THREE.MeshStandardMaterial({
    map: shopGlassPBR.map,
    roughnessMap: shopGlassPBR.roughnessMap,
    emissive: new THREE.Color(0xffcf78),
    emissiveMap: shopGlassPBR.emissiveMap,
    emissiveIntensity: 0.18, // ramps up at night!
    roughness: 0.18,
    metalness: 0.72,
    envMapIntensity: 1.4,
  });

  // Track emissive materials so Day/Night transition smoothly powers neon boards, windows & lamps!
  const emissiveRegistry = {
    windows: [windowGlassMat],
    signboards: [],
    shops: [],
    lamps: [],
    headlights: [],
    taillights: [],
  };

  // Optional external PBR override loader (zero 404 errors via manifest.json check)
  async function loadExternalOverrides() {
    if (typeof fetch !== 'function') return;
    try {
      const res = await fetch('/textures/manifest.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const manifest = await res.json();
      const list = Array.isArray(manifest?.available) ? manifest.available : [];
      for (const key of list) {
        if (key === 'brick') {
          tryApplyExternal(brickMat, '/textures/brick');
        } else if (key === 'shutter') {
          tryApplyExternal(shutterMat, '/textures/shutter');
        } else if (key === 'templeStone') {
          tryApplyExternal(templeStoneMat, '/textures/templeStone');
        }
      }
    } catch {
      // Silently stick with crisp procedural PBR maps
    }
  }

  function tryApplyExternal(mat, prefix) {
    const apply = (prop, suffix, isColor) => {
      texLoader.load(
        `${prefix}_${suffix}.jpg`,
        (tex) => {
          tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.wrapS = THREE.RepeatWrapping;
          tex.wrapT = THREE.RepeatWrapping;
          tex.anisotropy = maxAniso;
          mat[prop] = tex;
          mat.needsUpdate = true;
        },
        undefined,
        () => {}
      );
    };
    apply('map', 'albedo', true);
    apply('normalMap', 'normal', false);
    apply('roughnessMap', 'roughness', false);
  }

  function setNightFactor(nightFactor) {
    const n = THREE.MathUtils.clamp(nightFactor, 0, 1);
    emissiveRegistry.windows.forEach((m) => {
      m.emissiveIntensity = 0.12 + n * 1.45;
    });
    emissiveRegistry.signboards.forEach((m) => {
      m.emissiveIntensity = 0.1 + n * 1.25;
    });
    emissiveRegistry.shops.forEach((m) => {
      m.emissiveIntensity = 0.35 + n * 1.4;
    });
    emissiveRegistry.lamps.forEach((m) => {
      m.emissiveIntensity = 0.35 + n * 2.8;
    });
    emissiveRegistry.headlights.forEach((m) => {
      m.emissiveIntensity = 0.45 + n * 3.1;
    });
    emissiveRegistry.taillights.forEach((m) => {
      m.emissiveIntensity = 0.35 + n * 2.2;
    });
  }

  return {
    maxAniso,
    asphaltPBR,
    templeStoneTex: templeStonePBR.map,
    templeStoneMat,
    facadeMaterials,
    shutterMat,
    windowGlassMat,
    emissiveRegistry,
    setNightFactor,
    loadExternalOverrides,
  };
}

/**
 * Helper to create crisp automotive clearcoat MeshPhysicalMaterial for vehicles
 */
export function createVehicleClearcoatMaterial(color, opts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: opts.roughness ?? 0.24,
    metalness: opts.metalness ?? 0.25,
    clearcoat: opts.clearcoat ?? 1.0,
    clearcoatRoughness: opts.clearcoatRoughness ?? 0.12,
    envMapIntensity: opts.envMapIntensity ?? 1.35,
  });
}

/**
 * Procedural chevron V-tread Tire PBR set (matches Jeep/SUV/Bus tires!)
 */
export function createTireTreadPBR(maxAniso = 4, size = 256) {
  const albedoC = createCanvas(size);
  const roughC = createCanvas(size);
  const actx = albedoC.getContext('2d');
  const rctx = roughC.getContext('2d');
  const heights = new Float32Array(size * size);

  actx.fillStyle = '#1b1f26';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#e0e0e0';
  rctx.fillRect(0, 0, size, size);

  // Diagonal V-chevron tread lugs
  actx.strokeStyle = '#090b0f';
  actx.lineWidth = 7;
  rctx.strokeStyle = '#f5f5f5';
  rctx.lineWidth = 7;
  for (let y = -size; y < size * 2; y += 26) {
    actx.beginPath();
    actx.moveTo(0, y + 28);
    actx.lineTo(size * 0.5, y);
    actx.lineTo(size, y + 28);
    actx.stroke();

    rctx.beginPath();
    rctx.moveTo(0, y + 28);
    rctx.lineTo(size * 0.5, y);
    rctx.lineTo(size, y + 28);
    rctx.stroke();
  }
  // Center rain channels
  for (const cx of [size * 0.28, size * 0.5, size * 0.72]) {
    actx.fillStyle = '#0a0c10';
    actx.fillRect(cx - 4, 0, 8, size);
  }

  const aData = actx.getImageData(0, 0, size, size).data;
  for (let i = 0; i < size * size; i++) {
    heights[i] = aData[i * 4] / 40;
  }

  return {
    map: finalizeTexture(albedoC, true, 1, 3, maxAniso),
    normalMap: heightToNormalTexture(heights, size, 2.8, 1, 3, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 1, 3, maxAniso),
  };
}

/**
 * Procedural woven Fabric / Denim PBR set (for character polo, jeans, sneakers!)
 */
export function createFabricPBR(baseHex = '#2563eb', weaveHex = '#1d4ed8', maxAniso = 4, size = 128, isDenim = false) {
  const albedoC = createCanvas(size);
  const roughC = createCanvas(size);
  const actx = albedoC.getContext('2d');
  const rctx = roughC.getContext('2d');
  const heights = new Float32Array(size * size);

  actx.fillStyle = baseHex;
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = isDenim ? '#e8e8e8' : '#d8d8d8';
  rctx.fillRect(0, 0, size, size);

  actx.strokeStyle = weaveHex;
  actx.lineWidth = isDenim ? 1.5 : 1;
  actx.globalAlpha = isDenim ? 0.36 : 0.24;

  for (let i = -size; i < size * 2; i += isDenim ? 4 : 6) {
    if (isDenim) {
      actx.beginPath();
      actx.moveTo(i, 0);
      actx.lineTo(i + size, size);
      actx.stroke();
    } else {
      actx.beginPath();
      actx.moveTo(i, 0);
      actx.lineTo(i, size);
      actx.moveTo(0, i);
      actx.lineTo(size, i);
      actx.stroke();
    }
  }
  actx.globalAlpha = 1;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = hash2D(x, y);
      const twill = isDenim ? Math.sin((x + y) * 1.4) * 0.15 : (Math.sin(x * 1.5) + Math.sin(y * 1.5)) * 0.08;
      heights[y * size + x] = 0.5 + twill + n * 0.15;
    }
  }

  return {
    map: finalizeTexture(albedoC, true, 2, 2, maxAniso),
    normalMap: heightToNormalTexture(heights, size, isDenim ? 1.4 : 0.85, 2, 2, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 2, 2, maxAniso),
  };
}

/**
 * Procedural Devkali Mandir Courtyard Terracotta Paving Tile PBR set
 */
export function createDevkaliCourtyardPBR(maxAniso = 4, size = 256) {
  const albedoC = createCanvas(size);
  const roughC = createCanvas(size);
  const actx = albedoC.getContext('2d');
  const rctx = roughC.getContext('2d');
  const heights = new Float32Array(size * size);

  actx.fillStyle = '#9c7864';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, size, size);

  const tiles = 4;
  const step = size / tiles;
  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const jitter = Math.round((hash2D(tx * 7, ty * 13) - 0.5) * 18);
      const r = Math.min(255, Math.max(90, 178 + jitter));
      const g = Math.min(255, Math.max(70, 134 + Math.round(jitter * 0.7)));
      const b = Math.min(255, Math.max(55, 114 + Math.round(jitter * 0.6)));
      actx.fillStyle = `rgb(${r},${g},${b})`;
      actx.fillRect(tx * step + 3, ty * step + 3, step - 6, step - 6);
      rctx.fillStyle = '#c8c8c8';
      rctx.fillRect(tx * step + 3, ty * step + 3, step - 6, step - 6);
    }
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gx = x % step;
      const gy = y % step;
      const seam = gx < 3 || gy < 3 || gx > step - 3 || gy > step - 3;
      heights[y * size + x] = seam ? 0.15 : 0.72 + hash2D(x, y) * 0.18;
    }
  }

  return {
    map: finalizeTexture(albedoC, true, 5, 5, maxAniso),
    normalMap: heightToNormalTexture(heights, size, 1.9, 5, 5, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 5, 5, maxAniso),
  };
}

/**
 * Procedural Brushed Alloy Metal PBR set (for rims, bumpers, temple bells)
 */
export function createBrushedMetalPBR(baseHex = '#cbd5e1', maxAniso = 4, size = 128) {
  const albedoC = createCanvas(size);
  const roughC = createCanvas(size);
  const actx = albedoC.getContext('2d');
  const rctx = roughC.getContext('2d');
  const heights = new Float32Array(size * size);

  actx.fillStyle = baseHex;
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#525252';
  rctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const line = (hash2D(0, y) - 0.5) * 0.12;
    actx.fillStyle = line > 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)';
    actx.fillRect(0, y, size, 1);
    for (let x = 0; x < size; x++) {
      heights[y * size + x] = 0.5 + line;
    }
  }

  return {
    map: finalizeTexture(albedoC, true, 1, 1, maxAniso),
    normalMap: heightToNormalTexture(heights, size, 0.9, 1, 1, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 1, 1, maxAniso),
  };
}

/**
 * Shared PBR Vehicle Glass Material (exact spec — zero z-fighting, clear sky reflections Day & Night!)
 */
export function createVehicleGlassMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: 0x1a2c3d,
    metalness: 0.2,
    roughness: 0.06,
    transparent: true,
    opacity: 0.58,
    clearcoat: 1.0,
    reflectivity: 0.9,
    side: THREE.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.5,
  });
}

/**
 * Procedural Cement-Concrete (CC) narrow mohalla lane PBR set
 */
export function createConcreteLanePBR(maxAniso = 4, size = 256) {
  const albedoC = createCanvas(size);
  const roughC = createCanvas(size);
  const actx = albedoC.getContext('2d');
  const rctx = roughC.getContext('2d');
  const heights = new Float32Array(size * size);

  actx.fillStyle = '#9aa0a6';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#dcdcdc';
  rctx.fillRect(0, 0, size, size);

  // Subtle expansion joints
  actx.strokeStyle = 'rgba(55, 65, 81, 0.48)';
  actx.lineWidth = 3;
  for (let i = 0; i < size; i += 64) {
    actx.beginPath(); actx.moveTo(0, i); actx.lineTo(size, i); actx.stroke();
    actx.beginPath(); actx.moveTo(i, 0); actx.lineTo(i, size); actx.stroke();
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = hash2D(x, y);
      const seam = x % 64 < 3 || y % 64 < 3;
      heights[y * size + x] = seam ? 0.15 : 0.62 + n * 0.2;
      if (n > 0.78) {
        actx.fillStyle = 'rgba(255,255,255,0.06)';
        actx.fillRect(x, y, 1, 1);
      } else if (n < 0.18) {
        actx.fillStyle = 'rgba(0,0,0,0.07)';
        actx.fillRect(x, y, 1, 1);
      }
    }
  }
  return {
    map: finalizeTexture(albedoC, true, 1, 6, maxAniso),
    normalMap: heightToNormalTexture(heights, size, 1.5, 1, 6, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 1, 6, maxAniso),
  };
}

/**
 * Procedural Interlocking Zig-Zag Tile PBR set (mohalla lanes & footpaths)
 */
export function createInterlockingTilePBR(maxAniso = 4, size = 256) {
  const albedoC = createCanvas(size);
  const roughC = createCanvas(size);
  const actx = albedoC.getContext('2d');
  const rctx = roughC.getContext('2d');
  const heights = new Float32Array(size * size);

  actx.fillStyle = '#7b746f';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, size, size);

  const colors = ['#9a7162', '#8f8882', '#a67b69', '#847e78'];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const off = (row % 2) * 16;
      actx.fillStyle = colors[(row * 3 + col) % colors.length];
      actx.fillRect(col * 32 + off - 14, row * 32 + 2, 28, 28);
    }
  }
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const seam = y % 32 < 2 || ((x + (Math.floor(y / 32) % 2) * 16) % 32) < 2;
      heights[y * size + x] = seam ? 0.1 : 0.78 + hash2D(x, y) * 0.12;
    }
  }
  return {
    map: finalizeTexture(albedoC, true, 1, 6, maxAniso),
    normalMap: heightToNormalTexture(heights, size, 1.8, 1, 6, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 1, 6, maxAniso),
  };
}

/**
 * Procedural Dirt Nehar Patri track PBR set
 */
export function createDirtPatriPBR(maxAniso = 4, size = 256) {
  const albedoC = createCanvas(size);
  const roughC = createCanvas(size);
  const actx = albedoC.getContext('2d');
  const rctx = roughC.getContext('2d');
  const heights = new Float32Array(size * size);

  actx.fillStyle = '#a0825d';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#ededed';
  rctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = hash2D(x, y);
      const track = Math.abs(x - size * 0.3) < 22 || Math.abs(x - size * 0.7) < 22;
      heights[y * size + x] = track ? 0.38 + n * 0.2 : 0.56 + n * 0.35;
      if (track) {
        actx.fillStyle = 'rgba(72, 52, 32, 0.28)';
        actx.fillRect(x, y, 1, 1);
      } else if (n > 0.7) {
        actx.fillStyle = 'rgba(220, 195, 150, 0.16)';
        actx.fillRect(x, y, 1, 1);
      }
    }
  }
  return {
    map: finalizeTexture(albedoC, true, 24, 1, maxAniso),
    normalMap: heightToNormalTexture(heights, size, 1.8, 24, 1, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 24, 1, maxAniso),
  };
}

/**
 * Procedural Yellow-Black Speed Breaker Stripe Texture
 */
export function createSpeedBreakerTexture(maxAniso = 4) {
  const c = createCanvas(256);
  c.height = 64;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#111827';
    ctx.fillRect(i * 32, 0, 32, 64);
  }
  return finalizeTexture(c, true, 1, 1, maxAniso);
}

/**
 * Procedural Dusty Sandy Indian Road Shoulder ("kacchi patri") PBR set
 */
export function createKacchiPatriPBR(maxAniso = 4, size = 256) {
  const albedoC = createCanvas(size);
  const roughC = createCanvas(size);
  const actx = albedoC.getContext('2d');
  const rctx = roughC.getContext('2d');
  const heights = new Float32Array(size * size);

  actx.fillStyle = '#a88f69';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#efefef';
  rctx.fillRect(0, 0, size, size);

  const aImg = actx.getImageData(0, 0, size, size);
  const ad = aImg.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = hash2D(x, y);
      const pebble = hash2D(x >> 2, y >> 2);
      const idx = (y * size + x) * 4;
      const d = (n - 0.5) * 26 + (pebble - 0.5) * 18;
      ad[idx] = Math.max(96, Math.min(204, Math.round(166 + d)));
      ad[idx + 1] = Math.max(76, Math.min(182, Math.round(140 + d * 0.9)));
      ad[idx + 2] = Math.max(52, Math.min(140, Math.round(100 + d * 0.72)));
      ad[idx + 3] = 255;
      heights[y * size + x] = 0.45 + n * 0.35 + pebble * 0.2;
    }
  }
  actx.putImageData(aImg, 0, 0);

  return {
    map: finalizeTexture(albedoC, true, 10, 1, maxAniso),
    normalMap: heightToNormalTexture(heights, size, 1.8, 10, 1, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 10, 1, maxAniso),
  };
}

/**
 * Weathered Yellow-Black Concrete Kerb / Median Stripe Texture
 */
export function createYellowBlackKerbTexture(maxAniso = 4, repeatX = 8) {
  const c = createCanvas(256);
  c.height = 64;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#eab308' : '#1f2937';
    ctx.fillRect(i * 64, 0, 64, 64);
  }
  // Subtle road dust grime at bottom edge
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(255,255,255,0.06)');
  g.addColorStop(0.65, 'rgba(120,95,62,0.0)');
  g.addColorStop(1, 'rgba(110,88,58,0.42)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 64);
  return finalizeTexture(c, true, repeatX, 1, maxAniso);
}

/**
 * Tiled Realistic North-Indian Dusty Ochre Soil & Dry Grass Ground PBR (replaces flat grey apron!)
 */
export function createIndianGroundPBR(maxAniso = 4, size = 256) {
  const albedoC = createCanvas(size);
  const roughC = createCanvas(size);
  const actx = albedoC.getContext('2d');
  const rctx = roughC.getContext('2d');
  const heights = new Float32Array(size * size);

  actx.fillStyle = '#b49467';
  actx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#f0f0f0';
  rctx.fillRect(0, 0, size, size);

  const aImg = actx.getImageData(0, 0, size, size);
  const ad = aImg.data;
  const tau = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const ny = (y / size) * tau;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * tau;
      const n = hash2D(x, y);
      const n2 = hash2D(x >> 2, y >> 2);
      // Seamless patches blending dusty ochre dirt & dry olive-green grass
      const patch =
        0.5 +
        0.24 * Math.sin(nx * 2 + Math.cos(ny * 2)) +
        0.18 * Math.cos(ny * 3 - Math.sin(nx));
      const grassMix = Math.max(0, Math.min(1, (patch - 0.56) * 2.4));
      const grit = (n - 0.5) * 26 + (n2 - 0.5) * 18;

      const dirtR = 178 + grit;
      const dirtG = 146 + grit * 0.88;
      const dirtB = 100 + grit * 0.72;
      const grR = 114 + grit * 0.7;
      const grG = 132 + grit * 0.85;
      const grB = 72 + grit * 0.55;

      const idx = (y * size + x) * 4;
      ad[idx] = Math.max(52, Math.min(220, Math.round(dirtR * (1 - grassMix) + grR * grassMix)));
      ad[idx + 1] = Math.max(52, Math.min(205, Math.round(dirtG * (1 - grassMix) + grG * grassMix)));
      ad[idx + 2] = Math.max(38, Math.min(160, Math.round(dirtB * (1 - grassMix) + grB * grassMix)));
      ad[idx + 3] = 255;

      heights[y * size + x] = 0.45 + n * 0.35 + n2 * 0.2;
    }
  }
  actx.putImageData(aImg, 0, 0);

  // Faint small pebbles & scattered dry twigs/dust flecks
  for (let i = 0; i < 160; i++) {
    const px = hash2D(i * 1.3, 7.1) * size;
    const py = hash2D(3.7, i * 2.9) * size;
    actx.fillStyle = i % 3 === 0 ? 'rgba(92,70,44,0.34)' : 'rgba(222,202,162,0.3)';
    actx.fillRect(px, py, 2 + (i % 3), 2);
  }

  return {
    map: finalizeTexture(albedoC, true, 56, 56, maxAniso),
    normalMap: heightToNormalTexture(heights, size, 1.5, 56, 56, maxAniso),
    roughnessMap: finalizeTexture(roughC, false, 56, 56, maxAniso),
  };
}
