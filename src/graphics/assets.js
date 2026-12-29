import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

/**
 * High-Poly GLB Asset Pipeline (GLTFLoader + DRACOLoader):
 * - Ready to swap procedural player, E-Rickshaw, SUV, and Mandir landmarks with custom
 *   Draco-compressed GLBs placed in /public/models/ (listed in /public/models/manifest.json).
 * - Automatically enables shadow casting/receiving, injects active PBR envMap,
 *   scales cleanly to target height, and creates AnimationMixer hooks!
 */
export function createAssetPipeline(scene) {
  const gltfLoader = new GLTFLoader();
  const dracoLoader = new DRACOLoader();
  gltfLoader.setDRACOLoader(dracoLoader);

  const mixers = [];
  let manifestCache = null;

  async function loadManifest() {
    if (manifestCache !== null) return manifestCache;
    if (typeof fetch !== 'function') return { available: [] };
    try {
      const res = await fetch('/models/manifest.json', { cache: 'no-cache' });
      if (!res.ok) return { available: [] };
      manifestCache = await res.json();
      if (manifestCache?.dracoDecoderPath) {
        dracoLoader.setDecoderPath(manifestCache.dracoDecoderPath);
      }
      return manifestCache;
    } catch {
      manifestCache = { available: [] };
      return manifestCache;
    }
  }

  /**
   * Load a GLB only if listed in /models/manifest.json (zero 404 console errors!).
   * Returns { root, mixer, actions } or null.
   */
  async function loadModel(filename, { targetHeight = null, envMap = null, envMapIntensity = 1.2 } = {}) {
    const manifest = await loadManifest();
    if (!manifest?.available?.includes(filename)) return null;

    return new Promise((resolve) => {
      gltfLoader.load(
        `/models/${filename}`,
        (gltf) => {
          const root = gltf.scene;
          root.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
              if (obj.material) {
                const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
                for (const m of mats) {
                  if (envMap && 'envMap' in m) {
                    m.envMap = envMap;
                    m.envMapIntensity = envMapIntensity;
                    m.needsUpdate = true;
                  }
                }
              }
            }
          });

          if (targetHeight) {
            const box = new THREE.Box3().setFromObject(root);
            const h = box.max.y - box.min.y;
            if (h > 0.001) {
              const s = targetHeight / h;
              root.scale.setScalar(s);
              root.position.y = -box.min.y * s;
            }
          }

          let mixer = null;
          const actions = {};
          if (gltf.animations && gltf.animations.length > 0) {
            mixer = new THREE.AnimationMixer(root);
            gltf.animations.forEach((clip) => {
              actions[clip.name] = mixer.clipAction(clip);
            });
            mixers.push(mixer);
          }

          resolve({ root, mixer, actions, scene });
        },
        undefined,
        () => resolve(null)
      );
    });
  }

  /**
   * Auto-attempt swapping procedural models when manifest contains player.glb / suv.glb / erickshaw.glb / mandir.glb
   */
  async function hydrateOptionalModels({ player, vehicles, envMap }) {
    const playerModel = await loadModel('player.glb', { targetHeight: 1.95, envMap });
    if (playerModel && player?.group) {
      player.group.clear();
      player.group.add(playerModel.root);
      if (playerModel.actions.Idle) playerModel.actions.Idle.play();
    }

    for (const v of vehicles || []) {
      const file = v.isBus ? 'bus.glb' : v.id === 'auto' ? 'auto.glb' : v.id === 'rickshaw' ? 'erickshaw.glb' : 'suv.glb';
      const targetH = v.isBus ? 3.2 : v.id === 'suv' || v.id === 'police_suv' ? 2.08 : 2.04;
      const loaded = await loadModel(file, { targetHeight: targetH, envMap, envMapIntensity: 1.4 });
      if (loaded && v.group) {
        v.group.clear();
        v.group.add(loaded.root);
      }
    }
  }

  function update(dt) {
    for (const m of mixers) m.update(dt);
  }

  return {
    loadModel,
    hydrateOptionalModels,
    update,
  };
}
