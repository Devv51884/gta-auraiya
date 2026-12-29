import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * Shared FBX + GLB Character Loader for GTA Auraiya (UP 79):
 * - Loads Player.FBX and npc1..npc5 (handles both .fbx/.FBX and .glb seamlessly!)
 * - Auto-normalizes height to ~1.75m via THREE.Box3 and snaps feet precisely to y = 0.
 * - Fixes dark/black FBX materials, sets SRGBColorSpace on color maps, optimizes shadow casting.
 * - Provides THREE.AnimationMixer with smooth fadeIn(0.2)/fadeOut(0.2) cross-fading
 *   across Idle, Walk, Run, and Drive/Ride states.
 */
export const CHARACTER_FILES = {
  player: '/models/characters/Player.FBX',
  npc1: '/models/characters/npc1.fbx',
  npc2: '/models/characters/npc2.glb',
  npc3: '/models/characters/npc3.fbx',
  npc4: '/models/characters/npc4.FBX',
  npc5: '/models/characters/npc5.fbx',
};

const TARGET_HEIGHT = 1.75;
const fbxLoader = new FBXLoader();
let gltfLoader = null;

function getGltfLoader() {
  if (gltfLoader) return gltfLoader;
  const draco = new DRACOLoader();
  draco.setDecoderPath('/draco/');
  gltfLoader = new GLTFLoader();
  gltfLoader.setDRACOLoader(draco);
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  return gltfLoader;
}

function fixCharacterMaterials(root, envMap = null, isPlayer = false) {
  root.traverse((obj) => {
    if (!obj.isMesh && !obj.isSkinnedMesh) return;
    obj.castShadow = isPlayer; // Keep mobile FPS high: full shadows on player, lighter on distant NPCs
    obj.receiveShadow = true;
    if (obj.isSkinnedMesh) obj.frustumCulled = false;

    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const fixed = mats.map((m) => {
      if (!m) return m;
      // Fix common dark/black FBX Phong/Lambert materials
      if (m.map) {
        m.map.colorSpace = THREE.SRGBColorSpace;
        m.map.needsUpdate = true;
      }
      if (m.emissiveMap) m.emissiveMap.colorSpace = THREE.SRGBColorSpace;
      if (m.color && !m.map) {
        const lum = m.color.r * 0.299 + m.color.g * 0.587 + m.color.b * 0.114;
        if (lum < 0.06) m.color.setRGB(0.28, 0.28, 0.32);
      }
      if (typeof m.roughness === 'number') m.roughness = Math.max(0.45, Math.min(0.95, m.roughness));
      if (typeof m.metalness === 'number') m.metalness = Math.min(0.25, m.metalness);
      if ('shininess' in m) m.shininess = 18;
      if (envMap && 'envMap' in m) {
        m.envMap = envMap;
        if ('envMapIntensity' in m) m.envMapIntensity = 0.65;
      }
      m.side = THREE.DoubleSide;
      m.needsUpdate = true;
      return m;
    });
    obj.material = Array.isArray(obj.material) ? fixed : fixed[0];
  });
}

function normalizeCharacter(object) {
  const wrapper = new THREE.Group();
  wrapper.add(object);
  object.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(object);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const h = Math.max(0.01, size.y);
  const s = TARGET_HEIGHT / h;
  object.scale.multiplyScalar(s);

  wrapper.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(object);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  object.position.x -= scaledCenter.x;
  object.position.z -= scaledCenter.z;
  object.position.y -= scaledBox.min.y; // Feet snapped accurately to y = 0!

  return wrapper;
}

function classifyClips(clips = []) {
  const map = { idle: null, walk: null, run: null, drive: null };
  for (const clip of clips) {
    const n = (clip.name || '').toLowerCase();
    if (!map.idle && /(idle|stand|breath|t-pose|mixamo)/.test(n)) map.idle = clip;
    if (!map.walk && /(walk|strut|stroll)/.test(n)) map.walk = clip;
    if (!map.run && /(run|sprint|jog)/.test(n)) map.run = clip;
    if (!map.drive && /(drive|sit|ride|seat)/.test(n)) map.drive = clip;
  }
  if (!map.idle && clips.length > 0) map.idle = clips[0];
  if (!map.walk && clips.length > 1) map.walk = clips[1];
  if (!map.run) map.run = map.walk || map.idle;
  if (!map.drive) map.drive = map.idle;
  return map;
}

function createAnimController(root, clips) {
  if (!clips || clips.length === 0) {
    return {
      mixer: null,
      setState: () => {},
      update: () => {},
      hasClips: false,
    };
  }
  const mixer = new THREE.AnimationMixer(root);
  const clipMap = classifyClips(clips);
  const actions = {};
  for (const key of Object.keys(clipMap)) {
    if (clipMap[key]) {
      actions[key] = mixer.clipAction(clipMap[key]);
      actions[key].setLoop(THREE.LoopRepeat, Infinity);
    }
  }
  let currentName = 'idle';
  if (actions.idle) {
    actions.idle.play();
  }

  function setState(nextState) {
    if (nextState === currentName) return;
    const prev = actions[currentName];
    const next = actions[nextState] || actions.idle;
    if (!next) return;
    if (prev && prev !== next) prev.fadeOut(0.2);
    next.reset().fadeIn(0.2).play();
    currentName = nextState;
  }

  return {
    mixer,
    setState,
    update: (dt) => mixer.update(dt),
    hasClips: true,
  };
}

export async function loadCharacterModel(url, { envMap = null, isPlayer = false } = {}) {
  const lower = url.toLowerCase();
  let rawRoot = null;
  let clips = [];

  if (lower.endsWith('.glb') || lower.endsWith('.gltf')) {
    const gltf = await new Promise((resolve, reject) => {
      getGltfLoader().load(url, resolve, undefined, reject);
    });
    rawRoot = gltf.scene;
    clips = gltf.animations || [];
  } else {
    const fbx = await new Promise((resolve, reject) => {
      fbxLoader.load(url, resolve, undefined, reject);
    });
    rawRoot = fbx;
    clips = fbx.animations || [];
  }

  fixCharacterMaterials(rawRoot, envMap, isPlayer);
  const group = normalizeCharacter(rawRoot);
  const anim = createAnimController(rawRoot, clips);

  return { group, rawRoot, anim, clips };
}
