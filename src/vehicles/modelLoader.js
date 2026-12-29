import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { createPlateTexture } from './vehicleFactory.js';

/**
 * Shared GLB Model Loader with Draco + Meshopt decoders, auto-normalization,
 * glass material optimization for mobile FPS, safe isolated wheel detection,
 * HDRI envMap application, and "UP 79" license plates.
 */

const GLASS_NAME_RE =
  /windwos|windows|d_glass|red_glass|e_glass|glass|930_lights_refraction|windscreen|windshield/i;

export const GLB_VEHICLE_SPECS = {
  range_rover: {
    url: '/models/range_rover.glb',
    targetLength: 4.7,
    name: 'Range Rover GT',
    hasMergedWheels: true,
    isBike: false,
    plateY: 0.58,
  },
  bike: {
    url: '/models/bike.glb',
    targetLength: 2.1,
    name: 'Super Bike',
    hasMergedWheels: true,
    isBike: true,
    plateY: 0.48,
  },
  skoda: {
    url: '/models/skoda.glb',
    targetLength: 4.1,
    name: 'Skoda Fabia',
    hasMergedWheels: true,
    isBike: false,
    plateY: 0.46,
  },
  mercedes: {
    url: '/models/mercedes.glb',
    targetLength: 4.6,
    name: 'Mercedes A200L',
    hasMergedWheels: false,
    isBike: false,
    plateY: 0.46,
  },
  porsche: {
    url: '/models/porsche.glb',
    targetLength: 4.3,
    name: 'Porsche 911 Turbo',
    hasMergedWheels: true,
    isBike: false,
    plateY: 0.42,
  },
};

let sharedLoader = null;
let sharedContactShadowMat = null;
const templateCache = new Map();
const pendingLoads = new Map();

function getLoader() {
  if (sharedLoader) return sharedLoader;
  const draco = new DRACOLoader();
  draco.setDecoderPath('/draco/');
  draco.preload();

  sharedLoader = new GLTFLoader();
  sharedLoader.setDRACOLoader(draco);
  sharedLoader.setMeshoptDecoder(MeshoptDecoder);
  return sharedLoader;
}

/**
 * Fast glossy dark-tinted glass replacement so mobile GPUs never trigger
 * expensive full-scene transmission render passes.
 */
function createFastGlassMaterial(originalName = '') {
  const isRed = /red/i.test(originalName);
  return new THREE.MeshPhysicalMaterial({
    color: isRed ? 0x6b1414 : 0x162230,
    transmission: 0,
    transparent: true,
    opacity: isRed ? 0.65 : 0.48,
    roughness: 0.06,
    metalness: 0.25,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

function optimizeMaterials(root, envMap) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    let isGlassMesh = false;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const replaced = mats.map((m) => {
      if (!m) return m;
      const matName = m.name || '';
      const meshName = obj.name || '';
      const isTransmission = typeof m.transmission === 'number' && m.transmission > 0;
      const isGlassName = GLASS_NAME_RE.test(matName) || GLASS_NAME_RE.test(meshName);

      if (isTransmission || isGlassName) {
        isGlassMesh = true;
        const fast = createFastGlassMaterial(matName);
        if (envMap) fast.envMap = envMap;
        return fast;
      }

      let dirty = false;
      if (envMap && 'envMap' in m && m.envMap !== envMap) {
        m.envMap = envMap;
        if ('envMapIntensity' in m) m.envMapIntensity = Math.max(m.envMapIntensity || 1.0, 1.15);
        dirty = true;
      }
      if (m.map && m.map.colorSpace !== THREE.SRGBColorSpace) {
        m.map.colorSpace = THREE.SRGBColorSpace;
        dirty = true;
      }
      if (dirty) m.needsUpdate = true;
      return m;
    });

    obj.castShadow = false;
    obj.receiveShadow = !isGlassMesh;
    obj.material = Array.isArray(obj.material) ? replaced : replaced[0];
  });
}

/**
 * Detect clearly isolated single-wheel pivot groups (e.g. Mercedes Wheel_LF/RF/LB/RB).
 * Skips merged/single-mesh wheel models so geometry is never distorted.
 */
function detectIsolatedWheels(root, spec, modelSize) {
  if (spec.hasMergedWheels) return { wheels: [], frontWheelPivots: [] };

  const wheelCandidates = [];
  const tmpBox = new THREE.Box3();
  const tmpSize = new THREE.Vector3();

  root.traverse((obj) => {
    const n = obj.name || '';
    if (!/(^|_)(wheel|roll)_(lf|rf|lb|rb|fl|fr|rl|rr)/i.test(n) && !/^wheel_(lf|rf|lb|rb|fl|fr|rl|rr)/i.test(n)) {
      return;
    }
    if (!obj.children || obj.children.length === 0) {
      if (!obj.isMesh) return;
    }
    tmpBox.setFromObject(obj);
    if (tmpBox.isEmpty()) return;
    tmpBox.getSize(tmpSize);

    // Must look like a single wheel (not a full car or merged axle)
    const maxDim = Math.max(tmpSize.x, tmpSize.y, tmpSize.z);
    if (maxDim < 0.28 || maxDim > modelSize.z * 0.26) return;
    if (tmpSize.y > modelSize.y * 0.72) return;

    // Avoid adding descendants of an already selected wheel pivot
    if (wheelCandidates.some((w) => {
      let p = obj.parent;
      while (p) { if (p === w) return true; p = p.parent; }
      return false;
    })) return;

    wheelCandidates.push(obj);
  });

  const wheels = [];
  const frontWheelPivots = [];
  for (const w of wheelCandidates) {
    wheels.push(w);
    if (/(lf|rf|fl|fr|front)/i.test(w.name || '')) {
      frontWheelPivots.push(w);
    }
  }
  return { wheels, frontWheelPivots };
}

/**
 * Normalize a loaded GLTF scene:
 * - Detect longest horizontal axis (X vs Z) & rotate inner pivot so vehicle faces -Z (our controller's forward).
 * - Scale to targetLength (meters).
 * - Seat bottom tires precisely at y = 0 and center horizontally on X/Z.
 */
function normalizeGLB(gltfScene, spec) {
  const wrapper = new THREE.Group();
  const pivot = new THREE.Group();
  pivot.add(gltfScene);
  wrapper.add(pivot);

  gltfScene.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(gltfScene);
  const rawSize = new THREE.Vector3();
  const rawCenter = new THREE.Vector3();
  rawBox.getSize(rawSize);
  rawBox.getCenter(rawCenter);

  // Move raw model center to pivot origin
  gltfScene.position.sub(rawCenter);

  // Orient longest horizontal axis along Z (forward = -Z)
  if (rawSize.x > rawSize.z) {
    pivot.rotation.y = Math.PI / 2;
  }

  // Recompute bounds after rotation
  wrapper.updateMatrixWorld(true);
  const rotBox = new THREE.Box3().setFromObject(pivot);
  const rotSize = new THREE.Vector3();
  rotBox.getSize(rotSize);

  const scaleFactor = spec.targetLength / Math.max(0.01, rotSize.z);
  pivot.scale.setScalar(scaleFactor);

  // Ground bottom precisely at y = 0 and center X/Z
  wrapper.updateMatrixWorld(true);
  const finalBox = new THREE.Box3().setFromObject(pivot);
  const finalCenter = new THREE.Vector3();
  finalBox.getCenter(finalCenter);
  pivot.position.x -= finalCenter.x;
  pivot.position.z -= finalCenter.z;
  pivot.position.y -= finalBox.min.y;

  wrapper.updateMatrixWorld(true);
  const size = new THREE.Vector3();
  new THREE.Box3().setFromObject(pivot).getSize(size);

  return { wrapper, pivot, size };
}

/**
 * Attach crisp front & rear "UP 79" license plates onto any normalized vehicle.
 */
function attachPlates(bodyGroup, size, plate, isCommercial = false, isBike = false) {
  if (!plate) return;
  const tex = createPlateTexture(plate, isCommercial);
  const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide });
  const pw = isBike ? 0.24 : 0.62;
  const ph = isBike ? 0.08 : 0.16;
  const py = isBike ? 0.44 : Math.max(0.36, size.y * 0.28);

  const rear = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), mat);
  rear.position.set(0, py, size.z * 0.5 + 0.03);
  bodyGroup.add(rear);

  if (!isBike) {
    const front = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), mat);
    front.position.set(0, py, -size.z * 0.5 - 0.03);
    front.rotation.y = Math.PI;
    bodyGroup.add(front);
  }
}

export async function preloadGLBTemplate(key) {
  if (templateCache.has(key)) return templateCache.get(key);
  if (pendingLoads.has(key)) return pendingLoads.get(key);

  const spec = GLB_VEHICLE_SPECS[key];
  if (!spec) throw new Error(`Unknown GLB vehicle key: ${key}`);

  const promise = new Promise((resolve, reject) => {
    getLoader().load(
      spec.url,
      (gltf) => {
        templateCache.set(key, gltf.scene);
        pendingLoads.delete(key);
        resolve(gltf.scene);
      },
      undefined,
      (err) => {
        pendingLoads.delete(key);
        reject(err);
      }
    );
  });

  pendingLoads.set(key, promise);
  return promise;
}

export async function preloadAllVehicleGLBs() {
  const keys = Object.keys(GLB_VEHICLE_SPECS);
  const results = await Promise.allSettled(keys.map((k) => preloadGLBTemplate(k)));
  const loaded = {};
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') loaded[keys[i]] = r.value;
    else console.warn(`[modelLoader] Could not load ${keys[i]}:`, r.reason?.message || r.reason);
  });
  return loaded;
}

/**
 * Instantiate a normalized, drivable-ready vehicle model object matching vehicleFactory's contract.
 * Returns null if the GLB template failed to load (caller can fall back cleanly).
 */
export function instantiateGLBVehicle(key, { plate = 'UP 79 AQ 0001', isCommercial = false, envMap = null } = {}) {
  const spec = GLB_VEHICLE_SPECS[key];
  const tpl = templateCache.get(key);
  if (!spec || !tpl) return null;

  const clone = tpl.clone(true);
  // Clone materials only when needed so envMap & glass replacements apply cleanly
  optimizeMaterials(clone, envMap);

  const { wrapper, pivot, size } = normalizeGLB(clone, spec);
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  bodyGroup.add(wrapper);
  group.add(bodyGroup);

  const { wheels, frontWheelPivots } = detectIsolatedWheels(pivot, spec, size);
  attachPlates(bodyGroup, size, plate, isCommercial, spec.isBike);

  // Soft grounded contact shadow (near-zero GPU cost instead of 1.68M shadow-map tris!)
  if (!sharedContactShadowMat) {
    const sc = document.createElement('canvas');
    sc.width = 128; sc.height = 128;
    const sctx = sc.getContext('2d');
    const sg = sctx.createRadialGradient(64, 64, 14, 64, 64, 62);
    sg.addColorStop(0.0, 'rgba(0,0,0,0.62)');
    sg.addColorStop(0.65, 'rgba(0,0,0,0.34)');
    sg.addColorStop(1.0, 'rgba(0,0,0,0.0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 128, 128);
    const st = new THREE.CanvasTexture(sc);
    sharedContactShadowMat = new THREE.MeshBasicMaterial({
      map: st,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  }
  const shadowDisc = new THREE.Mesh(
    new THREE.PlaneGeometry(size.x * 1.18, size.z * 1.12),
    sharedContactShadowMat
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.03;
  group.add(shadowDisc);

  const halfWidth = Math.max(0.45, size.x * 0.5);
  const halfLength = Math.max(1.0, size.z * 0.5);
  const doorOffsetX = halfWidth + (spec.isBike ? 0.55 : 0.65);

  return {
    group,
    bodyGroup,
    wheels,
    frontWheelPivots,
    sirenLights: null,
    halfWidth,
    halfLength,
    isBike: spec.isBike,
    doors: [
      { lx: -doorOffsetX, lz: -0.1 },
      { lx: doorOffsetX, lz: -0.1 },
    ],
  };
}

export function applyEnvMapToGLBVehicle(group, envMap) {
  if (!group || !envMap) return;
  group.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (m && 'envMap' in m) {
        m.envMap = envMap;
        m.needsUpdate = true;
      }
    }
  });
}
