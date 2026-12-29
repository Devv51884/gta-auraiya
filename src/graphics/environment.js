import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

/**
 * Day & Night HDRI + Procedural PMREM Sky Environment & Dynamic Physically Correct Lighting.
 * - Checks /hdri/manifest.json and loads /hdri/day.hdr & /hdri/night.hdr with RGBELoader.
 * - Automatically falls back to rich procedural PMREM sky environments (warm Indian sunlit sky
 *   for Day; deep indigo starlight sky for Night) so PBR clearcoat & water reflections never break.
 */
export function createEnvironmentSystem(scene, renderer, isMobileLike = false) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  // Build procedural Equirectangular Day & Night sky textures
  function makeProceduralSkyTexture(isNight) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);

    if (!isNight) {
      // Warm North-Indian sunlit daytime sky + ochre ground bounce
      g.addColorStop(0.0, '#186bb8');
      g.addColorStop(0.36, '#5cb2e8');
      g.addColorStop(0.50, '#dceef9');
      g.addColorStop(0.56, '#fff1cf');
      g.addColorStop(0.64, '#c4aa7e');
      g.addColorStop(1.0, '#7c6b4d');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);

      // Glowing golden sun disc for crisp specular reflections on car hoods & Yamuna
      const sunGrad = ctx.createRadialGradient(340, 68, 4, 340, 68, 56);
      sunGrad.addColorStop(0, 'rgba(255, 252, 232, 1.0)');
      sunGrad.addColorStop(0.25, 'rgba(255, 232, 170, 0.85)');
      sunGrad.addColorStop(1, 'rgba(255, 220, 140, 0.0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(280, 10, 120, 120);
    } else {
      // Deep indigo UP night sky + moonlit horizon + subtle amber town bounce
      g.addColorStop(0.0, '#050816');
      g.addColorStop(0.32, '#0c1633');
      g.addColorStop(0.49, '#1b2b52');
      g.addColorStop(0.54, '#2d2536');
      g.addColorStop(0.65, '#1d1614');
      g.addColorStop(1.0, '#090b10');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);

      // Twinkling crisp stars
      for (let i = 0; i < 240; i++) {
        const sx = (i * 197 + 31) % 512;
        const sy = (i * 71 + 13) % 118;
        const a = 0.35 + ((i * 29) % 65) / 100;
        ctx.fillStyle = `rgba(255, 248, 230, ${a})`;
        const r = i % 11 === 0 ? 1.8 : 1.0;
        ctx.fillRect(sx, sy, r, r);
      }

      // Silvery glowing full moon disc
      const moonGrad = ctx.createRadialGradient(148, 52, 3, 148, 52, 36);
      moonGrad.addColorStop(0, 'rgba(235, 244, 255, 1.0)');
      moonGrad.addColorStop(0.28, 'rgba(180, 210, 255, 0.55)');
      moonGrad.addColorStop(1, 'rgba(120, 160, 240, 0.0)');
      ctx.fillStyle = moonGrad;
      ctx.fillRect(108, 12, 80, 80);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.mapping = THREE.EquirectangularReflectionMapping;
    return tex;
  }

  const daySkyTex = makeProceduralSkyTexture(false);
  const nightSkyTex = makeProceduralSkyTexture(true);

  let dayEnvRT = pmrem.fromEquirectangular(daySkyTex);
  let nightEnvRT = pmrem.fromEquirectangular(nightSkyTex);

  // Visible sky dome blending smoothly between Day & Night textures
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uDayMap: { value: daySkyTex },
      uNightMap: { value: nightSkyTex },
      uNightFactor: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uDayMap;
      uniform sampler2D uNightMap;
      uniform float uNightFactor;
      varying vec2 vUv;
      void main() {
        vec3 dayC = texture2D(uDayMap, vUv).rgb;
        vec3 nightC = texture2D(uNightMap, vUv).rgb;
        vec3 col = mix(dayC, nightC, uNightFactor);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(820, 24, 16), skyMat);
  scene.add(skyDome);

  // Soft low-poly daytime clouds (tint softly blue-gray at night)
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x101828,
    emissiveIntensity: 0.1,
    roughness: 1.0,
    metalness: 0.0,
    transparent: true,
    opacity: 0.86,
    fog: false,
  });
  const cloudInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), cloudMat, 28);
  const cdummy = new THREE.Object3D();
  for (let i = 0; i < 28; i++) {
    const ang = (i / 28) * Math.PI * 2;
    const dist = 340 + ((i * 53) % 210);
    cdummy.position.set(Math.cos(ang) * dist, 118 + ((i * 19) % 44), Math.sin(ang) * dist);
    cdummy.scale.set(28 + (i % 5) * 6, 8 + (i % 3) * 2.5, 16 + (i % 4) * 4);
    cdummy.rotation.set(0, ang, 0);
    cdummy.updateMatrix();
    cloudInst.setMatrixAt(i, cdummy.matrix);
  }
  scene.add(cloudInst);

  // Physically correct lights
  const hemiLight = new THREE.HemisphereLight(0xd9f0ff, 0xb09468, 1.05);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff0cc, 2.35);
  sunLight.position.set(68, 92, 54);
  sunLight.castShadow = true;
  const initShadowRes = isMobileLike ? 1024 : 2048;
  sunLight.shadow.mapSize.width = initShadowRes;
  sunLight.shadow.mapSize.height = initShadowRes;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 260;
  const shadowBound = 105;
  sunLight.shadow.camera.left = -shadowBound;
  sunLight.shadow.camera.right = shadowBound;
  sunLight.shadow.camera.top = shadowBound;
  sunLight.shadow.camera.bottom = -shadowBound;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const fillLight = new THREE.DirectionalLight(0xa5cdfa, 0.5);
  fillLight.position.set(-55, 36, -60);
  scene.add(fillLight);

  // Initialize Day environment
  scene.environment = dayEnvRT.texture;
  scene.background = new THREE.Color(0x90caf2);
  scene.fog = new THREE.FogExp2(0xdfeadf, 0.0029);

  // Optional RGBELoader for external /public/hdri/day.hdr & night.hdr (zero 404s via manifest.json)
  const rgbeLoader = new RGBELoader();
  async function loadExternalHDRIs() {
    if (typeof fetch !== 'function') return;
    try {
      const res = await fetch('/hdri/manifest.json', { cache: 'no-cache' });
      if (!res.ok) return;
      const manifest = await res.json();
      if (manifest?.day) {
        rgbeLoader.load(`/hdri/${manifest.day}`, (hdr) => {
          hdr.mapping = THREE.EquirectangularReflectionMapping;
          dayEnvRT.dispose();
          dayEnvRT = pmrem.fromEquirectangular(hdr);
          skyMat.uniforms.uDayMap.value = hdr;
          if (nightFactor < 0.5) scene.environment = dayEnvRT.texture;
        }, undefined, () => {});
      }
      if (manifest?.night) {
        rgbeLoader.load(`/hdri/${manifest.night}`, (hdr) => {
          hdr.mapping = THREE.EquirectangularReflectionMapping;
          nightEnvRT.dispose();
          nightEnvRT = pmrem.fromEquirectangular(hdr);
          skyMat.uniforms.uNightMap.value = hdr;
          if (nightFactor >= 0.5) scene.environment = nightEnvRT.texture;
        }, undefined, () => {});
      }
    } catch {
      // Procedural PMREM environments remain active
    }
  }

  // Smooth Day <-> Night interpolation state
  let targetMode = 'day';
  let nightFactor = 0;
  let lastEnvIsNight = false;

  const dayBg = new THREE.Color(0x90caf2);
  const nightBg = new THREE.Color(0x0c1630);
  const dayFog = new THREE.Color(0xdfeadf);
  const nightFog = new THREE.Color(0x14203d);
  const daySunCol = new THREE.Color(0xfff0cc);
  const moonCol = new THREE.Color(0xa6c4fa);
  const dayHemiSky = new THREE.Color(0xd9f0ff);
  const nightHemiSky = new THREE.Color(0x4160a6);
  const dayHemiGnd = new THREE.Color(0xb09468);
  const nightHemiGnd = new THREE.Color(0x523922);
  const dayCloudCol = new THREE.Color(0xffffff);
  const nightCloudCol = new THREE.Color(0x283657);

  function setMode(mode) {
    targetMode = mode === 'night' ? 'night' : 'day';
  }

  function applyQuality(quality) {
    const res = quality === 'HIGH' ? 1024 : 512;
    sunLight.castShadow = quality !== 'LOW';
    if (sunLight.shadow.mapSize.width !== res) {
      sunLight.shadow.mapSize.width = res;
      sunLight.shadow.mapSize.height = res;
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
    }
  }

  function update(dt, focusX, focusZ) {
    cloudInst.rotation.y += dt * 0.004;

    const target = targetMode === 'night' ? 1 : 0;
    const speed = 1.6;
    if (Math.abs(target - nightFactor) > 0.001) {
      nightFactor += Math.sign(target - nightFactor) * Math.min(Math.abs(target - nightFactor), speed * dt);
    } else {
      nightFactor = target;
    }

    skyMat.uniforms.uNightFactor.value = nightFactor;
    scene.background.lerpColors(dayBg, nightBg, nightFactor);
    scene.fog.color.lerpColors(dayFog, nightFog, nightFactor);
    scene.fog.density = THREE.MathUtils.lerp(0.00145, 0.00235, nightFactor);

    sunLight.color.lerpColors(daySunCol, moonCol, nightFactor);
    sunLight.intensity = THREE.MathUtils.lerp(2.35, 0.96, nightFactor);
    fillLight.intensity = THREE.MathUtils.lerp(0.5, 0.36, nightFactor);
    hemiLight.color.lerpColors(dayHemiSky, nightHemiSky, nightFactor);
    hemiLight.groundColor.lerpColors(dayHemiGnd, nightHemiGnd, nightFactor);
    hemiLight.intensity = THREE.MathUtils.lerp(1.05, 0.78, nightFactor);

    cloudMat.color.lerpColors(dayCloudCol, nightCloudCol, nightFactor);
    cloudMat.opacity = THREE.MathUtils.lerp(0.86, 0.44, nightFactor);

    renderer.toneMappingExposure = THREE.MathUtils.lerp(1.08, 1.3, nightFactor);

    // Swap PMREM environment smoothly at midpoint
    const isNowNight = nightFactor >= 0.5;
    if (isNowNight !== lastEnvIsNight) {
      lastEnvIsNight = isNowNight;
      scene.environment = isNowNight ? nightEnvRT.texture : dayEnvRT.texture;
    }

    // Keep shadow frustum centered on player/vehicle
    sunLight.position.set(focusX + THREE.MathUtils.lerp(62, -48, nightFactor), 88, focusZ + THREE.MathUtils.lerp(50, -40, nightFactor));
    sunLight.target.position.set(focusX, 0, focusZ);
    sunLight.target.updateMatrixWorld();

    return nightFactor;
  }

  return {
    sunLight,
    setMode,
    getMode: () => targetMode,
    getNightFactor: () => nightFactor,
    getActiveEnvMap: () => scene.environment,
    applyQuality,
    loadExternalHDRIs,
    update,
  };
}
