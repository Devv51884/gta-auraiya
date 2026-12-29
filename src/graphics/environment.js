import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

/**
 * Day & Night HDRI + Automatic 24-Hour Real-Time Cycle & Dynamic Physically Correct Lighting.
 * - 1 full 24h cycle takes ~6 minutes (360s), starting at warm Golden Afternoon (16.5 = 04:30 PM).
 * - Phases:
 *   • Morning (6:00 AM - 10:00 AM): soft warm golden low sun, light mist
 *   • Noon (10:00 AM - 4:00 PM): bright crisp Indian sky, strong overhead sunlight & clear shadows
 *   • Golden Hour / Sunset (4:00 PM - 6:45 PM): rich orange-amber sky gradient, long shadows
 *   • Night (7:00 PM - 5:30 AM): deep starlit indigo sky + moon, automatic fade-in of lights
 * - Supports Pause, Fast-Forward (24x), and manual Day/Night jump.
 * - Defaults HIGH shadow resolution to 2048px (MED: 1024px, LOW: 512px).
 */
export function createEnvironmentSystem(scene, renderer, isMobileLike = false) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  function makeProceduralSkyTexture(isNight) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 256);

    if (!isNight) {
      g.addColorStop(0.0, '#186bb8');
      g.addColorStop(0.36, '#5cb2e8');
      g.addColorStop(0.50, '#dceef9');
      g.addColorStop(0.56, '#fff1cf');
      g.addColorStop(0.64, '#c4aa7e');
      g.addColorStop(1.0, '#7c6b4d');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);

      const sunGrad = ctx.createRadialGradient(340, 68, 4, 340, 68, 56);
      sunGrad.addColorStop(0, 'rgba(255, 252, 232, 1.0)');
      sunGrad.addColorStop(0.25, 'rgba(255, 232, 170, 0.85)');
      sunGrad.addColorStop(1, 'rgba(255, 220, 140, 0.0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(280, 10, 120, 120);
    } else {
      g.addColorStop(0.0, '#050816');
      g.addColorStop(0.32, '#0c1633');
      g.addColorStop(0.49, '#1b2b52');
      g.addColorStop(0.54, '#2d2536');
      g.addColorStop(0.65, '#1d1614');
      g.addColorStop(1.0, '#090b10');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);

      for (let i = 0; i < 260; i++) {
        const sx = (i * 197 + 31) % 512;
        const sy = (i * 71 + 13) % 118;
        const a = 0.35 + ((i * 29) % 65) / 100;
        ctx.fillStyle = `rgba(255, 248, 230, ${a})`;
        const r = i % 11 === 0 ? 1.8 : 1.0;
        ctx.fillRect(sx, sy, r, r);
      }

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

  // Visible sky dome with smooth Night blend + Morning/Sunset warm horizon tint
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uDayMap: { value: daySkyTex },
      uNightMap: { value: nightSkyTex },
      uNightFactor: { value: 0 },
      uHorizonTint: { value: new THREE.Color(0xff9b4a) },
      uWarmth: { value: 0 },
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
      uniform vec3 uHorizonTint;
      uniform float uWarmth;
      varying vec2 vUv;
      void main() {
        vec3 dayC = texture2D(uDayMap, vUv).rgb;
        vec3 nightC = texture2D(uNightMap, vUv).rgb;
        vec3 col = mix(dayC, nightC, uNightFactor);
        float band = smoothstep(0.32, 0.52, vUv.y) * smoothstep(0.74, 0.52, vUv.y);
        col = mix(col, uHorizonTint, band * uWarmth * 0.72);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(860, 24, 16), skyMat);
  scene.add(skyDome);

  // Soft low-poly clouds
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
    const dist = 360 + ((i * 53) % 210);
    cdummy.position.set(Math.cos(ang) * dist, 122 + ((i * 19) % 44), Math.sin(ang) * dist);
    cdummy.scale.set(28 + (i % 5) * 6, 8 + (i % 3) * 2.5, 16 + (i % 4) * 4);
    cdummy.rotation.set(0, ang, 0);
    cdummy.updateMatrix();
    cloudInst.setMatrixAt(i, cdummy.matrix);
  }
  scene.add(cloudInst);

  // Physically correct lights (1024px mobile / 2048px desktop on HIGH, tight ~90m player-following frustum)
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
  const shadowBound = 90;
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

  // Visible glowing sun/moon disc following the 24-hour arc
  const sunDisc = new THREE.Mesh(
    new THREE.SphereGeometry(14, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe4a0, fog: false })
  );
  scene.add(sunDisc);

  scene.environment = dayEnvRT.texture;
  scene.background = new THREE.Color(0x90caf2);
  scene.fog = new THREE.FogExp2(0xdfeadf, 0.0018);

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
      // Keep procedural PMREM sky environments
    }
  }

  // Automatic 24-hour cycle state: 1 full 24h cycle every 360 seconds (6 min)
  const CYCLE_DURATION_SEC = 360;
  let timeHours = 16.5; // Starts at warm Golden Late Afternoon (04:30 PM)!
  let paused = false;
  let fastForward = false;
  let nightFactor = 0.08;
  let lastEnvIsNight = false;

  // Color anchors for smooth Morning -> Noon -> Golden Hour -> Night transitions
  const cNoonBg = new THREE.Color(0x88c4f0);
  const cGoldenBg = new THREE.Color(0xe58a4e);
  const cMorningBg = new THREE.Color(0xf0c99a);
  const cNightBg = new THREE.Color(0x0b142d);

  const cNoonFog = new THREE.Color(0xdde9e1);
  const cGoldenFog = new THREE.Color(0xe8a87c);
  const cMorningFog = new THREE.Color(0xf2e3cb);
  const cNightFog = new THREE.Color(0x13203d);

  const cNoonSun = new THREE.Color(0xfff5dc);
  const cGoldenSun = new THREE.Color(0xff9b45);
  const cMorningSun = new THREE.Color(0xffcf86);
  const cMoon = new THREE.Color(0xa6c4fa);

  const cNoonHemiSky = new THREE.Color(0xd9f0ff);
  const cGoldenHemiSky = new THREE.Color(0xffbe88);
  const cNightHemiSky = new THREE.Color(0x3f5da0);
  const cDayHemiGnd = new THREE.Color(0xb09468);
  const cNightHemiGnd = new THREE.Color(0x4b3522);

  const cDayCloud = new THREE.Color(0xffffff);
  const cGoldenCloud = new THREE.Color(0xffbe85);
  const cNightCloud = new THREE.Color(0x283657);

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function computePhase(h) {
    // Night factor: 1 during 19:00–05:30, fades cleanly during sunrise (5:30–6:45) and sunset (18:00–19:15)
    let nf = 0;
    if (h >= 19.25 || h < 5.25) nf = 1;
    else if (h >= 17.75 && h < 19.25) nf = smoothstep(17.75, 19.25, h);
    else if (h >= 5.25 && h < 6.75) nf = 1 - smoothstep(5.25, 6.75, h);

    // Morning warmth peak around 7:30 AM (6:00 - 10:00 AM)
    let morningWarm = 0;
    if (h >= 5.4 && h <= 10.2) {
      morningWarm = h < 7.4 ? smoothstep(5.4, 7.4, h) : 1 - smoothstep(7.4, 10.2, h);
    }

    // Golden Hour / Sunset warmth peak around 5:45 PM (16:00 - 18:45 PM)
    let goldenWarm = 0;
    if (h >= 15.8 && h <= 19.0) {
      goldenWarm = h < 17.6 ? smoothstep(15.8, 17.6, h) : 1 - smoothstep(17.6, 19.0, h);
    }

    let phaseLabel = 'Day';
    if (nf > 0.65) phaseLabel = 'Night';
    else if (goldenWarm > 0.35) phaseLabel = 'Sunset';
    else if (morningWarm > 0.35) phaseLabel = 'Morning';
    else phaseLabel = 'Noon';

    return { nf, morningWarm, goldenWarm, phaseLabel };
  }

  function setMode(mode) {
    timeHours = mode === 'night' ? 21.5 : 12.5;
  }

  function setTimeHours(h) {
    timeHours = ((h % 24) + 24) % 24;
  }

  function getFormattedTime() {
    const h24 = Math.floor(timeHours) % 24;
    const mins = Math.floor((timeHours - Math.floor(timeHours)) * 60);
    const ampm = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${String(h12).padStart(2, '0')}:${String(mins).padStart(2, '0')} ${ampm}`;
  }

  function applyQuality(quality) {
    const res = quality === 'HIGH' ? (isMobileLike ? 1024 : 2048) : quality === 'MED' ? 1024 : 512;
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

  const tmpColA = new THREE.Color();

  function update(dt, focusX, focusZ, focusY = 0) {
    cloudInst.rotation.y += dt * 0.004;

    if (!paused) {
      const rate = (24 / CYCLE_DURATION_SEC) * (fastForward ? 24 : 1);
      timeHours = (timeHours + dt * rate) % 24;
    }

    const { nf, morningWarm, goldenWarm, phaseLabel } = computePhase(timeHours);
    nightFactor = nf;
    const totalWarm = Math.max(morningWarm, goldenWarm);

    skyMat.uniforms.uNightFactor.value = nf;
    skyMat.uniforms.uWarmth.value = totalWarm;
    skyMat.uniforms.uHorizonTint.value.copy(goldenWarm >= morningWarm ? cGoldenBg : cMorningBg);

    // Background sky color
    tmpColA.copy(cNoonBg).lerp(cMorningBg, morningWarm * 0.65).lerp(cGoldenBg, goldenWarm * 0.85);
    scene.background.lerpColors(tmpColA, cNightBg, nf);

    // Fog color & density (subtle mist in morning, amber haze at sunset, clean at noon)
    tmpColA.copy(cNoonFog).lerp(cMorningFog, morningWarm * 0.72).lerp(cGoldenFog, goldenWarm * 0.85);
    scene.fog.color.lerpColors(tmpColA, cNightFog, nf);
    scene.fog.density = THREE.MathUtils.lerp(0.00138 + morningWarm * 0.00055, 0.00225, nf);

    // Sun & Moon arc across sky
    const sunAngle = ((timeHours - 6) / 12) * Math.PI; // 0 at 6am, PI/2 at noon, PI at 6pm
    const isDayArc = timeHours >= 5.5 && timeHours <= 18.8;
    const arcElev = isDayArc
      ? Math.max(0.16, Math.sin(Math.max(0.05, Math.min(Math.PI - 0.05, sunAngle))))
      : 0.72;
    const arcX = isDayArc ? Math.cos(sunAngle) * 95 : -52;
    const arcY = arcElev * 98;
    const arcZ = isDayArc ? 44 : -38;

    tmpColA.copy(cNoonSun).lerp(cMorningSun, morningWarm * 0.8).lerp(cGoldenSun, goldenWarm * 0.9);
    sunLight.color.lerpColors(tmpColA, cMoon, nf);
    sunLight.intensity = THREE.MathUtils.lerp(2.4 - totalWarm * 0.5, 0.96, nf);
    fillLight.intensity = THREE.MathUtils.lerp(0.52, 0.36, nf);

    tmpColA.copy(cNoonHemiSky).lerp(cGoldenHemiSky, totalWarm * 0.7);
    hemiLight.color.lerpColors(tmpColA, cNightHemiSky, nf);
    hemiLight.groundColor.lerpColors(cDayHemiGnd, cNightHemiGnd, nf);
    hemiLight.intensity = THREE.MathUtils.lerp(1.06 - totalWarm * 0.14, 0.82, nf);

    tmpColA.copy(cDayCloud).lerp(cGoldenCloud, totalWarm * 0.75);
    cloudMat.color.lerpColors(tmpColA, cNightCloud, nf);
    cloudMat.opacity = THREE.MathUtils.lerp(0.86, 0.44, nf);

    renderer.toneMappingExposure = THREE.MathUtils.lerp(1.06 + totalWarm * 0.06, 1.32, nf);

    // Move visible sun/moon disc
    sunDisc.position.set(focusX + arcX * 5.2, arcY * 3.8 + 40, focusZ + arcZ * 5.2);
    sunDisc.material.color.lerpColors(
      goldenWarm > 0.3 ? cGoldenSun : morningWarm > 0.3 ? cMorningSun : new THREE.Color(0xfff3c4),
      new THREE.Color(0xdbeafe),
      nf
    );

    const isNowNight = nf >= 0.5;
    if (isNowNight !== lastEnvIsNight) {
      lastEnvIsNight = isNowNight;
      scene.environment = isNowNight ? nightEnvRT.texture : dayEnvRT.texture;
    }

    sunLight.position.set(focusX + arcX, focusY + arcY, focusZ + arcZ);
    sunLight.target.position.set(focusX, focusY, focusZ);
    sunLight.target.updateMatrixWorld();

    return nf;
  }

  return {
    sunLight,
    setMode,
    getMode: () => (nightFactor >= 0.5 ? 'night' : 'day'),
    getNightFactor: () => nightFactor,
    getTimeHours: () => timeHours,
    setTimeHours,
    getFormattedTime,
    getPhaseLabel: () => computePhase(timeHours).phaseLabel,
    togglePause: () => { paused = !paused; return paused; },
    isPaused: () => paused,
    toggleFastForward: () => { fastForward = !fastForward; return fastForward; },
    isFastForward: () => fastForward,
    getActiveEnvMap: () => scene.environment,
    applyQuality,
    loadExternalHDRIs,
    update,
  };
}
