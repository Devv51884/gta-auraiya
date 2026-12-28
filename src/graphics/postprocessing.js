import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/**
 * Selective Bloom Post-Processing Pipeline:
 * - EffectComposer + RenderPass + UnrealBloomPass (high threshold ~0.85, moderate strength ~0.45 at night)
 * - Daytime bloom stays ultra-subtle (~0.06) so sunlit UP scenes never wash out.
 * - Dynamically scales resolution or bypasses completely on LOW quality for 60 FPS mobile play!
 */
export function createPostProcessing(renderer, scene, camera, initialQuality = 'MED') {
  let quality = initialQuality;
  let width = window.innerWidth;
  let height = window.innerHeight;

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
    0.08, // subtle daytime default
    0.42, // soft radius
    0.85  // high threshold for selective emissive glow!
  );
  composer.addPass(bloomPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  function setQuality(q) {
    quality = q;
    const scale = q === 'HIGH' ? 0.5 : 0.35;
    bloomPass.resolution.set(Math.max(1, Math.floor(width * scale)), Math.max(1, Math.floor(height * scale)));
    composer.setSize(width, height);
  }

  function resize(w, h) {
    width = w;
    height = h;
    composer.setSize(w, h);
    setQuality(quality);
  }

  function setNightFactor(nightFactor) {
    const n = THREE.MathUtils.clamp(nightFactor, 0, 1);
    bloomPass.threshold = THREE.MathUtils.lerp(0.88, 0.78, n);
    bloomPass.strength = THREE.MathUtils.lerp(0.06, 0.45, n);
    bloomPass.radius = THREE.MathUtils.lerp(0.32, 0.48, n);
  }

  function render() {
    if (quality === 'LOW') {
      renderer.render(scene, camera);
    } else {
      composer.render();
    }
  }

  setQuality(initialQuality);

  return {
    composer,
    bloomPass,
    setQuality,
    resize,
    setNightFactor,
    render,
  };
}
