import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * Hardened FBX + GLB Character Loader for GTA Auraiya (UP 79):
 * - Fixes dark/black FBX materials: enforces SRGBColorSpace on color maps,
 *   metalness=0.0, roughness=0.8, emissiveIntensity=0, and bright fallback
 *   reference outfit colors (blue polo, dark t-shirt, green t-shirt, white t-shirt, jeans).
 * - Properly initializes THREE.AnimationMixer with smooth fade cross-fading.
 * - Detects Mixamo/standard bone names for procedural fallback limb animation
 *   whenever an FBX/GLB lacks embedded animation clips!
 */
export const CHARACTER_FILES = {
  player: '/models/characters/Player.FBX',
  npc1: '/models/characters/npc1.fbx',
  npc2: '/models/characters/npc2.glb',
  npc3: '/models/characters/npc3.fbx',
  npc4: '/models/characters/npc4.FBX',
  npc5: '/models/characters/npc5.fbx',
};

export const CHARACTER_OUTFIT_PALETTES = {
  blue_polo: { shirt: 0x2596e8, pants: 0x1f3154, skin: 0xc68652, shoes: 0xf1f5f9, hair: 0x1b1614 },
  dark_tee: { shirt: 0x2c3440, pants: 0x22304a, skin: 0xc1804c, shoes: 0xe2e8f0, hair: 0x191512 },
  green_tee: { shirt: 0x2f8f46, pants: 0x1e293b, skin: 0xc88954, shoes: 0xf8fafc, hair: 0x1d1714 },
  white_tee: { shirt: 0xf1f5f9, pants: 0x243b6b, skin: 0xc2804e, shoes: 0x0f172a, hair: 0x181412 },
  red_hoodie: { shirt: 0xdc2626, pants: 0x1f3a63, skin: 0xc68652, shoes: 0xf8fafc, hair: 0x151210 },
  saffron_kurta: { shirt: 0xea580c, pants: 0xf1e7d0, skin: 0xbe7d4a, shoes: 0x451a03, hair: 0x1c1714 },
  yellow_saree: { shirt: 0xf59e0b, pants: 0xd946ef, skin: 0xc68652, shoes: 0x7c2d12, hair: 0x151210 },
  pink_kurti: { shirt: 0xec4899, pants: 0xfde047, skin: 0xc98b56, shoes: 0x78350f, hair: 0x151210 },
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

function getFallbackColorForMesh(name = '', palette = CHARACTER_OUTFIT_PALETTES.blue_polo) {
  const n = name.toLowerCase();
  if (/head|face|skin|neck|hand|arm|ear|body|tongue/.test(n)) return palette.skin;
  if (/hair|beard|brow|lash/.test(n)) return palette.hair;
  if (/shoe|boot|foot|sneaker|sole/.test(n)) return palette.shoes;
  if (/pant|jean|trouser|leg|lower|skirt|short/.test(n)) return palette.pants;
  return palette.shirt;
}

export function fixCharacterMaterials(root, { envMap = null, isPlayer = false, palette = CHARACTER_OUTFIT_PALETTES.blue_polo } = {}) {
  root.traverse((child) => {
    if (!child.isMesh && !child.isSkinnedMesh) return;
    child.castShadow = isPlayer;
    child.receiveShadow = true;
    if (child.isSkinnedMesh) child.frustumCulled = false;

    const mats = Array.isArray(child.material) ? child.material : [child.material];
    const fixed = mats.map((orig) => {
      const m = orig || new THREE.MeshStandardMaterial();
      const meshLabel = `${child.name || ''} ${m.name || ''}`;
      const hasUsableMap = Boolean(m.map && m.map.image);

      if (hasUsableMap) {
        m.map.colorSpace = THREE.SRGBColorSpace;
        m.map.needsUpdate = true;
      }
      if (m.emissiveMap) m.emissiveMap.colorSpace = THREE.SRGBColorSpace;

      const matColor = m.color ? m.color : new THREE.Color(0xffffff);
      const lum = matColor.r * 0.299 + matColor.g * 0.587 + matColor.b * 0.114;

      // If texture is missing/broken OR color is black/very dark, replace with clean bright MeshStandardMaterial!
      if (!hasUsableMap || lum < 0.12) {
        const fbColor = getFallbackColorForMesh(meshLabel, palette);
        return new THREE.MeshStandardMaterial({
          color: hasUsableMap ? 0xffffff : fbColor,
          map: hasUsableMap ? m.map : null,
          metalness: 0.0,
          roughness: 0.8,
          emissive: 0x000000,
          emissiveIntensity: 0,
          side: THREE.DoubleSide,
        });
      }

      // Convert Phong/Lambert/dark PBR safely so characters NEVER turn black in sunset/night!
      const std = new THREE.MeshStandardMaterial({
        color: matColor.clone(),
        map: m.map || null,
        normalMap: m.normalMap || null,
        metalness: 0.0,
        roughness: 0.8,
        emissive: 0x000000,
        emissiveIntensity: 0,
        envMap: envMap || null,
        envMapIntensity: 0.55,
        side: THREE.DoubleSide,
      });
      return std;
    });
    child.material = Array.isArray(child.material) ? fixed : fixed[0];
  });
}

function detectRigBones(root) {
  const bones = {};
  root.traverse((obj) => {
    if (!obj.isBone) return;
    const n = (obj.name || '').toLowerCase();
    if (!bones.hips && /hips|pelvis/.test(n)) bones.hips = obj;
    if (!bones.spine && /spine1|spine|torso|chest/.test(n)) bones.spine = obj;
    if (!bones.leftArm && /leftarm|leftupperarm|l_upperarm|upperarm_l/.test(n)) bones.leftArm = obj;
    if (!bones.rightArm && /rightarm|rightupperarm|r_upperarm|upperarm_r/.test(n)) bones.rightArm = obj;
    if (!bones.leftLeg && /leftupleg|leftthigh|l_thigh|thigh_l/.test(n)) bones.leftLeg = obj;
    if (!bones.rightLeg && /rightupleg|rightthigh|r_thigh|thigh_r/.test(n)) bones.rightLeg = obj;
  });
  return bones;
}

function applyProceduralBonePose(bones, stateName, t) {
  if (stateName === 'walk' || stateName === 'run') {
    const freq = stateName === 'run' ? 11 : 7;
    const amp = stateName === 'run' ? 0.62 : 0.38;
    const s = Math.sin(t * freq) * amp;
    if (bones.leftLeg) bones.leftLeg.rotation.x = s;
    if (bones.rightLeg) bones.rightLeg.rotation.x = -s;
    if (bones.leftArm) bones.leftArm.rotation.x = -s * 0.85;
    if (bones.rightArm) bones.rightArm.rotation.x = s * 0.85;
    if (bones.spine) bones.spine.rotation.x = stateName === 'run' ? 0.14 : 0.04;
  } else if (stateName === 'drive') {
    if (bones.leftLeg) bones.leftLeg.rotation.set(1.3, 0, -0.08);
    if (bones.rightLeg) bones.rightLeg.rotation.set(1.3, 0, 0.08);
    if (bones.leftArm) bones.leftArm.rotation.set(1.1, 0, -0.14);
    if (bones.rightArm) bones.rightArm.rotation.set(1.1, 0, 0.14);
    if (bones.spine) bones.spine.rotation.x = -0.06;
  } else if (stateName === 'bike') {
    if (bones.leftLeg) bones.leftLeg.rotation.set(0.75, 0, -0.26);
    if (bones.rightLeg) bones.rightLeg.rotation.set(0.75, 0, 0.26);
    if (bones.leftArm) bones.leftArm.rotation.set(1.1, 0, -0.16);
    if (bones.rightArm) bones.rightArm.rotation.set(1.1, 0, 0.16);
    if (bones.spine) bones.spine.rotation.x = -0.22;
  } else {
    if (bones.leftLeg) bones.leftLeg.rotation.set(0, 0, 0);
    if (bones.rightLeg) bones.rightLeg.rotation.set(0, 0, 0);
    if (bones.leftArm) bones.leftArm.rotation.set(0, 0, 0);
    if (bones.rightArm) bones.rightArm.rotation.set(0, 0, 0);
    if (bones.spine) bones.spine.rotation.x = Math.sin(t * 2.5) * 0.02;
  }
}

function normalizeCharacter(object) {
  const wrapper = new THREE.Group();
  wrapper.add(object);
  object.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(object);
  const size = new THREE.Vector3();
  box.getSize(size);

  const h = Math.max(0.01, size.y);
  object.scale.multiplyScalar(TARGET_HEIGHT / h);

  wrapper.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(object);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  object.position.x -= scaledCenter.x;
  object.position.z -= scaledCenter.z;
  object.position.y -= scaledBox.min.y;

  return wrapper;
}

function classifyClips(clips = []) {
  const map = { idle: null, walk: null, run: null, drive: null, bike: null };
  for (const clip of clips) {
    const n = (clip.name || '').toLowerCase();
    if (!map.idle && /(idle|stand|breath|t-pose|mixamo)/.test(n)) map.idle = clip;
    if (!map.walk && /(walk|strut|stroll)/.test(n)) map.walk = clip;
    if (!map.run && /(run|sprint|jog)/.test(n)) map.run = clip;
    if (!map.drive && /(drive|sit|seat)/.test(n)) map.drive = clip;
    if (!map.bike && /(bike|ride|moto)/.test(n)) map.bike = clip;
  }
  if (!map.idle && clips.length > 0) map.idle = clips[0];
  if (!map.walk && clips.length > 1) map.walk = clips[1];
  if (!map.run) map.run = map.walk || map.idle;
  if (!map.drive) map.drive = map.idle;
  if (!map.bike) map.bike = map.drive;
  return map;
}

function createAnimController(root, clips) {
  const bones = detectRigBones(root);
  const hasBones = Object.keys(bones).length > 0;
  let currentName = 'idle';
  let procTime = 0;

  if (!clips || clips.length === 0) {
    return {
      mixer: null,
      hasClips: false,
      hasBones,
      setState(nextState) { currentName = nextState; },
      update(dt) {
        procTime += dt;
        if (hasBones) applyProceduralBonePose(bones, currentName, procTime);
      },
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
  if (actions.idle) actions.idle.play();

  return {
    mixer,
    hasClips: true,
    hasBones,
    setState(nextState) {
      if (nextState === currentName) return;
      const prev = actions[currentName];
      const next = actions[nextState] || actions.idle;
      if (prev && prev !== next) prev.fadeOut(0.2);
      if (next) next.reset().fadeIn(0.2).play();
      currentName = nextState;
    },
    update(dt) {
      mixer.update(dt);
    },
  };
}

export async function loadCharacterModel(url, { envMap = null, isPlayer = false, palette = CHARACTER_OUTFIT_PALETTES.blue_polo } = {}) {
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

  fixCharacterMaterials(rawRoot, { envMap, isPlayer, palette });
  const group = normalizeCharacter(rawRoot);
  const anim = createAnimController(rawRoot, clips);

  return { group, rawRoot, anim, clips };
}
