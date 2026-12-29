import * as THREE from 'three';

/**
 * Custom GLSL Volumetric Light Cone System:
 * - Soft additive light shafts with Fresnel edge falloff and smooth vertical gradient fade.
 * - Supports street lamp pools (Instanced/shared material), Sanjay Gate/Mandir spotlights,
 *   and dynamic vehicle headlight beams that automatically intensify at night.
 */

const VOLUMETRIC_VERT = `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  void main() {
    vUv = uv;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const VOLUMETRIC_FRAG = `
  uniform vec3 uColor;
  uniform float uIntensity;
  uniform float uFresnelPower;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  void main() {
    vec3 viewDir = normalize(vViewPos);
    float edge = pow(abs(dot(normalize(vNormalView), viewDir)), uFresnelPower);
    float vertFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.08, vUv.y);
    float alpha = edge * vertFade * uIntensity;
    gl_FragColor = vec4(uColor * alpha, alpha);
  }
`;

export function createVolumetricsSystem(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const staticMaterials = [];
  const vehicleMaterials = [];
  const lampConeGeo = new THREE.ConeGeometry(2.6, 6.4, 14, 1, true);
  lampConeGeo.translate(0, -3.2, 0);

  const gateSpotGeo = new THREE.ConeGeometry(3.8, 9.2, 16, 1, true);
  gateSpotGeo.translate(0, -4.6, 0);

  const headlightGeo = new THREE.ConeGeometry(2.1, 10.5, 14, 1, true);
  headlightGeo.translate(0, -5.25, 0);
  headlightGeo.rotateX(Math.PI / 2); // cone extends cleanly forward along -Z!

  function makeConeMaterial(color, baseIntensity, fresnelPower = 1.65) {
    return new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(color) },
        uIntensity: { value: baseIntensity },
        uFresnelPower: { value: fresnelPower },
      },
      vertexShader: VOLUMETRIC_VERT,
      fragmentShader: VOLUMETRIC_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
  }

  /**
   * Add soft sodium-amber light cones under street lamps (single InstancedMesh => 1 draw call!)
   */
  function addStreetLampCones(polePositions) {
    if (!polePositions || !polePositions.length) return;
    const mat = makeConeMaterial(0xffbe5c, 0.02, 1.8);
    mat.userData.dayInt = 0.0;
    mat.userData.nightInt = 0.34;
    staticMaterials.push(mat);

    const inst = new THREE.InstancedMesh(lampConeGeo, mat, polePositions.length);
    const dummy = new THREE.Object3D();
    polePositions.forEach(([px, pz], i) => {
      dummy.position.set(px, 6.45, pz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    group.add(inst);
  }

  /**
   * Add warm spotlight shafts for Sanjay Gate & Main Market Mandir
   */
  function addLandmarkSpotlights(spots) {
    const mat = makeConeMaterial(0xffb454, 0.02, 1.7);
    mat.userData.dayInt = 0.02;
    mat.userData.nightInt = 0.42;
    staticMaterials.push(mat);

    const inst = new THREE.InstancedMesh(gateSpotGeo, mat, spots.length);
    const dummy = new THREE.Object3D();
    spots.forEach(({ x, y, z, rx = 0, rz = 0, scale = 1 }, i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(rx, 0, rz);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    group.add(inst);
  }

  /**
   * Attach volumetric headlight beam(s) directly to a vehicle group
   */
  function attachVehicleHeadlights(vehicleGroup, vehicleId) {
    const isToto = vehicleId === 'rickshaw' || vehicleId === 'auto';
    const mat = makeConeMaterial(isToto ? 0xfff3c4 : 0xeef6ff, 0.0, 1.9);
    mat.userData.dayInt = 0.0;
    mat.userData.nightInt = isToto ? 0.32 : 0.38;
    vehicleMaterials.push(mat);

    if (isToto) {
      const beam = new THREE.Mesh(headlightGeo, mat);
      beam.position.set(0, 0.84, -1.16);
      beam.rotation.x = -0.06;
      beam.scale.set(0.75, 0.75, 0.78);
      vehicleGroup.add(beam);
    } else {
      for (const bx of [-0.76, 0.76]) {
        const beam = new THREE.Mesh(headlightGeo, mat);
        beam.position.set(bx, 0.96, -2.32);
        beam.rotation.x = -0.05;
        vehicleGroup.add(beam);
      }
    }
  }

  function setQuality(quality) {
    group.visible = quality !== 'LOW';
  }

  function setNightFactor(nightFactor) {
    const n = THREE.MathUtils.clamp(nightFactor, 0, 1);
    for (const m of staticMaterials) {
      m.uniforms.uIntensity.value = THREE.MathUtils.lerp(m.userData.dayInt, m.userData.nightInt, n);
    }
    for (const m of vehicleMaterials) {
      m.uniforms.uIntensity.value = THREE.MathUtils.lerp(m.userData.dayInt, m.userData.nightInt, n);
    }
  }

  return {
    addStreetLampCones,
    addLandmarkSpotlights,
    attachVehicleHeadlights,
    setQuality,
    setNightFactor,
  };
}
