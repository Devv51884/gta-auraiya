import * as THREE from 'three';

/**
 * High-Poly Procedural 3D Asset Factory for GTA Auraiya:
 * - Sculpted organic player character (beard, hair, shades, polo, denim jeans, striped sneakers)
 * - Jeep-style White SUV (7-slot grille, round headlights, X-taillights, fender flares, alloy wheels)
 * - Rounded High-Poly E-Rickshaw (UP Toto)
 * - High-Poly UP Roadways Coach Bus (curved windshield, AC pods, destination board, twin wheels)
 * - Rounded High-Poly Sedan / Hatchback for AI traffic
 * - Detailed Parked Indian Commuter Motorcycle
 * - Authentic Devkali Mahadev Mandir (Auraiya) built directly from real temple photos
 */

/**
 * Contoured LatheGeometry tire + 5-petal alloy rim + hubcap + lug nuts
 */
export function buildHighPolyWheel(radius, width, tireMat, rimMat, darkMat, brakeMat = null) {
  const g = new THREE.Group();
  const hw = width * 0.5;
  const innerR = radius * 0.58;
  const profile = [
    new THREE.Vector2(innerR, -hw * 0.85),
    new THREE.Vector2(radius * 0.78, -hw * 0.98),
    new THREE.Vector2(radius * 0.94, -hw * 0.96),
    new THREE.Vector2(radius, -hw * 0.76),
    new THREE.Vector2(radius, hw * 0.76),
    new THREE.Vector2(radius * 0.94, hw * 0.96),
    new THREE.Vector2(radius * 0.78, hw * 0.98),
    new THREE.Vector2(innerR, hw * 0.85),
  ];
  const tireGeo = new THREE.LatheGeometry(profile, 22);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  g.add(tire);

  // Outer alloy barrel lip
  const lipGeo = new THREE.TorusGeometry(innerR * 0.98, radius * 0.045, 8, 22);
  lipGeo.rotateY(Math.PI / 2);
  for (const s of [-1, 1]) {
    const lip = new THREE.Mesh(lipGeo, rimMat);
    lip.position.x = s * hw * 0.68;
    g.add(lip);
  }

  // Central hub barrel
  const barrelGeo = new THREE.CylinderGeometry(innerR * 0.94, innerR * 0.94, width * 0.72, 18);
  barrelGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(barrelGeo, darkMat));

  // Optional brake disc visible behind spokes
  if (brakeMat) {
    const discGeo = new THREE.CylinderGeometry(innerR * 0.68, innerR * 0.68, width * 0.42, 16);
    discGeo.rotateZ(Math.PI / 2);
    g.add(new THREE.Mesh(discGeo, brakeMat));
  }

  // 5 sculpted alloy spokes on both faces + center cap
  const spokeGeo = new THREE.BoxGeometry(0.045, innerR * 0.74, radius * 0.14);
  const capGeo = new THREE.CylinderGeometry(innerR * 0.24, innerR * 0.28, width * 0.78, 12);
  capGeo.rotateZ(Math.PI / 2);
  g.add(new THREE.Mesh(capGeo, rimMat));

  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    for (const s of [-1, 1]) {
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.position.set(s * hw * 0.71, Math.cos(ang) * innerR * 0.5, Math.sin(ang) * innerR * 0.5);
      spoke.rotation.x = ang;
      g.add(spoke);
    }
  }
  return g;
}

/**
 * Helper to create a glowing red X-taillight CanvasTexture (Jeep Renegade signature!)
 */
function createXTaillightTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#200608';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 22;
  ctx.strokeRect(18, 18, 92, 92);
  ctx.fillStyle = '#f8fafc';
  ctx.save();
  ctx.translate(64, 64);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-10, -40, 20, 80);
  ctx.fillRect(-40, -10, 80, 20);
  ctx.restore();
  ctx.fillStyle = '#b91c1c';
  ctx.beginPath();
  ctx.arc(64, 64, 10, 0, Math.PI * 2);
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Helper to create a rounded headlamp projector CanvasTexture
 */
function createHeadlampTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, '#fef9c3');
  g.addColorStop(0.65, '#94a3b8');
  g.addColorStop(1, '#1e293b');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(64, 64, 46, 0, Math.PI * 2);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Build High-Poly White Jeep-style SUV matching user reference photos (ksu30i & g3q22r)
 */
export function buildJeepSUVBody(bodyGroup, whiteMat, trimMat, chromeMat, glassMat, headLightMat, brakeLightMat, tireMat, rimMat) {
  const brakeDiscMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.35 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.4, roughness: 0.25 });

  // Smooth beveled side-profile body extruded along X (front = -Z, rear = +Z!)
  // Side profile coordinates: shape X = -z (so front is +2.25 in shape X), shape Y = y
  const profile = new THREE.Shape();
  profile.moveTo(-2.12, 0.56);   // lower rear bumper edge
  profile.lineTo(-2.18, 1.04);   // rear tailgate lower curve
  profile.quadraticCurveTo(-2.16, 1.56, -1.94, 1.98); // rear D-pillar slope
  profile.quadraticCurveTo(-1.82, 2.08, -1.5, 2.1);   // rear roof spoiler lip
  profile.lineTo(0.45, 2.12);    // smooth roof crown
  profile.quadraticCurveTo(0.72, 2.11, 0.84, 1.92);   // top of windshield
  profile.lineTo(1.18, 1.32);    // sloped A-pillar windshield
  profile.quadraticCurveTo(1.68, 1.29, 2.04, 1.21);   // muscular flat Jeep hood
  profile.quadraticCurveTo(2.26, 1.15, 2.26, 0.92);   // rounded grille nose
  profile.lineTo(2.24, 0.56);    // front bumper bottom
  profile.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(profile, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.17,
    bevelSize: 0.08,
    bevelSegments: 5,
    curveSegments: 16,
  });
  bodyGeo.center();
  // Rotate so shape +X -> local -Z (front!)
  bodyGeo.rotateY(Math.PI / 2);
  const shell = new THREE.Mesh(bodyGeo, whiteMat);
  shell.position.set(0, 1.29, -0.02);
  shell.castShadow = true;
  shell.receiveShadow = true;
  bodyGroup.add(shell);

  // Dark lower cladding skirt + front & rear sculpted off-road bumpers
  const skirt = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.24, 4.34), trimMat);
  skirt.position.set(0, 0.52, -0.02);
  bodyGroup.add(skirt);

  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.34, 0.32), trimMat);
  frontBumper.position.set(0, 0.62, -2.22);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.36, 0.34), trimMat);
  rearBumper.position.set(0, 0.63, 2.18);
  bodyGroup.add(frontBumper, rearBumper);

  // Trapezoidal black fender flares around all 4 wheel arches
  const flareGeo = new THREE.TorusGeometry(0.49, 0.09, 10, 18, Math.PI * 1.1);
  flareGeo.rotateY(Math.PI / 2);
  for (const [fx, fz] of [[-1.02, -1.36], [1.02, -1.36], [-1.02, 1.32], [1.02, 1.32]]) {
    const fl = new THREE.Mesh(flareGeo, trimMat);
    fl.position.set(fx, 0.44, fz);
    fl.rotation.x = -0.05;
    bodyGroup.add(fl);
  }

  // Signature 7-slot black/chrome front grille surround!
  const grilleSurround = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.4, 0.14), trimMat);
  grilleSurround.position.set(0, 1.0, -2.26);
  bodyGroup.add(grilleSurround);

  const slotOuterGeo = new THREE.BoxGeometry(0.145, 0.28, 0.06);
  const slotInnerGeo = new THREE.BoxGeometry(0.1, 0.23, 0.075);
  for (let i = 0; i < 7; i++) {
    const sx = (i - 3) * 0.175;
    const outer = new THREE.Mesh(slotOuterGeo, chromeMat);
    outer.position.set(sx, 1.0, -2.31);
    const inner = new THREE.Mesh(slotInnerGeo, trimMat);
    inner.position.set(sx, 1.0, -2.325);
    bodyGroup.add(outer, inner);
  }

  // Round recessed headlights + projector lens texture + amber side markers
  const hlTex = createHeadlampTexture();
  const hlRoundMat = new THREE.MeshStandardMaterial({
    map: hlTex,
    emissive: 0xfffbeb,
    emissiveMap: hlTex,
    emissiveIntensity: 0.75,
    roughness: 0.12,
    metalness: 0.3,
  });
  const hlGeo = new THREE.CylinderGeometry(0.165, 0.165, 0.12, 20);
  hlGeo.rotateX(Math.PI / 2);
  for (const sx of [-0.74, 0.74]) {
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.11, 20), trimMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(sx, 1.01, -2.28);
    const hl = new THREE.Mesh(hlGeo, hlRoundMat);
    hl.position.set(sx, 1.01, -2.3);
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.09), amberMat);
    marker.position.set(sx > 0 ? 1.03 : -1.03, 0.94, -1.94);
    const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 12), hlRoundMat);
    fog.rotation.x = Math.PI / 2;
    fog.position.set(sx * 0.85, 0.56, -2.36);
    bodyGroup.add(bezel, hl, marker, fog);
  }

  // Iconic square X-pattern rear taillights (matching g3q22r.jpg!)
  const xTex = createXTaillightTexture();
  const xTailMat = new THREE.MeshStandardMaterial({
    map: xTex,
    emissive: 0xdc2626,
    emissiveMap: xTex,
    emissiveIntensity: 0.45,
    roughness: 0.18,
  });
  for (const sx of [-0.76, 0.76]) {
    const tBezel = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.12), trimMat);
    tBezel.position.set(sx, 1.18, 2.16);
    const tLens = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.26), xTailMat);
    tLens.position.set(sx, 1.18, 2.23);
    bodyGroup.add(tBezel, tLens);
  }

  // Tapered dark tinted front windshield, side greenhouse, and rear glass
  const fWindshield = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.68, 0.08), glassMat);
  fWindshield.position.set(0, 1.63, -0.99);
  fWindshield.rotation.x = 0.52;
  const rGlass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.56, 0.08), glassMat);
  rGlass.position.set(0, 1.64, 1.98);
  rGlass.rotation.x = -0.34;
  const sGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 2.24), glassMat);
  sGlassL.position.set(-1.01, 1.65, 0.46);
  const sGlassR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 2.24), glassMat);
  sGlassR.position.set(1.01, 1.65, 0.46);
  // Black B-pillar & C-pillar trims
  for (const sx of [-1.03, 1.03]) {
    for (const pz of [0.18, 1.05]) {
      const bp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.54, 0.12), trimMat);
      bp.position.set(sx, 1.65, pz);
      bodyGroup.add(bp);
    }
  }
  bodyGroup.add(fWindshield, rGlass, sGlassL, sGlassR);

  // Rear roof spoiler + whip antenna + curved black roof rails
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.11, 0.34), trimMat);
  spoiler.position.set(0, 2.08, 1.88);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.42, 6), trimMat);
  antenna.position.set(0, 2.34, 1.4);
  antenna.rotation.x = -0.25;
  bodyGroup.add(spoiler, antenna);

  const railCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.76, 2.06, -0.58),
    new THREE.Vector3(-0.76, 2.22, -0.3),
    new THREE.Vector3(-0.76, 2.23, 1.15),
    new THREE.Vector3(-0.76, 2.06, 1.46),
  ]);
  const railCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.76, 2.06, -0.58),
    new THREE.Vector3(0.76, 2.22, -0.3),
    new THREE.Vector3(0.76, 2.23, 1.15),
    new THREE.Vector3(0.76, 2.06, 1.46),
  ]);
  bodyGroup.add(
    new THREE.Mesh(new THREE.TubeGeometry(railCurveL, 14, 0.045, 8, false), trimMat),
    new THREE.Mesh(new THREE.TubeGeometry(railCurveR, 14, 0.045, 8, false), trimMat)
  );

  // Sculpted side mirrors & chrome door handles
  for (const s of [-1, 1]) {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.12), trimMat);
    stalk.position.set(s * 1.07, 1.41, -0.68);
    const housing = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), whiteMat);
    housing.scale.set(1.15, 0.72, 0.9);
    housing.position.set(s * 1.18, 1.44, -0.68);
    bodyGroup.add(stalk, housing);

    for (const hz of [-0.08, 0.86]) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.22), chromeMat);
      handle.position.set(s * 1.04, 1.24, hz);
      bodyGroup.add(handle);
    }
  }

  return { brakeDiscMat, hlRoundMat, xTailMat };
}

/**
 * Build High-Poly rounded UP Roadways Coach Bus (for Bus Stand & AI Traffic!)
 */
export function buildHighPolyBusMesh(primaryMat, accentMat, glassMat, headMat, tailMat, tireMat, rimMat, darkMat) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-4.15, 0.56);
  shape.lineTo(-4.15, 2.95);
  shape.quadraticCurveTo(-4.12, 3.22, -3.82, 3.24);
  shape.lineTo(3.55, 3.24);
  shape.quadraticCurveTo(4.02, 3.2, 4.12, 2.75);
  shape.lineTo(4.2, 1.6);
  shape.quadraticCurveTo(4.24, 0.65, 3.98, 0.56);
  shape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 2.18,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.1,
    bevelSegments: 4,
    curveSegments: 14,
  });
  bodyGeo.center();
  bodyGeo.rotateY(Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, primaryMat);
  body.position.set(0, 1.9, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Accent UP Roadways lower livery band
  const band = new THREE.Mesh(new THREE.BoxGeometry(2.49, 0.62, 8.38), accentMat);
  band.position.set(0, 1.18, 0);
  g.add(band);

  // Sculpted front/rear dark bumpers
  const fBump = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.34, 0.36), darkMat);
  fBump.position.set(0, 0.68, -4.24);
  const rBump = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.34, 0.36), darkMat);
  rBump.position.set(0, 0.68, 4.2);
  g.add(fBump, rBump);

  // Panoramic curved front windshield + side window strip + black window mullions
  const fGlass = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.28, 0.1), glassMat);
  fGlass.position.set(0, 2.22, -4.18);
  fGlass.rotation.x = 0.08;
  const rGlass = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.92, 0.08), glassMat);
  rGlass.position.set(0, 2.26, 4.18);
  const sWinL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 7.25), glassMat);
  sWinL.position.set(-1.24, 2.24, 0.12);
  const sWinR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 7.25), glassMat);
  sWinR.position.set(1.24, 2.24, 0.12);
  g.add(fGlass, rGlass, sWinL, sWinR);

  for (let mz = -3.0; mz <= 3.0; mz += 1.2) {
    for (const s of [-1, 1]) {
      const mul = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.0, 0.09), darkMat);
      mul.position.set(s * 1.25, 2.24, mz);
      g.add(mul);
    }
  }

  // Front LED Destination Board ("औरैया ↔ कानपुर")
  const destC = document.createElement('canvas');
  destC.width = 256;
  destC.height = 48;
  const dctx = destC.getContext('2d');
  dctx.fillStyle = '#090d16';
  dctx.fillRect(0, 0, 256, 48);
  dctx.fillStyle = '#facc15';
  dctx.font = 'bold 20px "Noto Sans Devanagari", Arial, sans-serif';
  dctx.textAlign = 'center';
  dctx.textBaseline = 'middle';
  dctx.fillText('औरैया • कानपुर • इटावा', 128, 25);
  const destTex = new THREE.CanvasTexture(destC);
  destTex.colorSpace = THREE.SRGBColorSpace;
  const destBoard = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 0.34),
    new THREE.MeshStandardMaterial({ map: destTex, emissive: 0xfacc15, emissiveMap: destTex, emissiveIntensity: 0.7 })
  );
  destBoard.position.set(0, 2.98, -4.2);
  destBoard.rotation.y = Math.PI;
  g.add(destBoard);

  // Dual roof AC pods + luggage carrier rail
  for (const az of [-1.4, 1.2]) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.28, 1.45), new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }));
    ac.position.set(0, 3.4, az);
    ac.castShadow = true;
    g.add(ac);
  }

  // Twin headlights, rear brake lights & big wing mirrors
  for (const sx of [-0.88, 0.88]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 14), headMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(sx, 0.92, -4.3);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.08), tailMat);
    tl.position.set(sx, 0.96, 4.28);
    const mirArm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.48, 6), darkMat);
    mirArm.rotation.z = Math.PI / 2;
    mirArm.position.set(sx > 0 ? 1.38 : -1.38, 2.25, -4.1);
    const mirHead = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.22), darkMat);
    mirHead.position.set(sx > 0 ? 1.56 : -1.56, 2.1, -4.1);
    g.add(hl, tl, mirArm, mirHead);
  }

  // 4 high-poly alloy wheels (wide dual rear look!)
  const wFront = [[-1.16, -2.5], [1.16, -2.5]];
  for (const [wx, wz] of wFront) {
    const w = buildHighPolyWheel(0.46, 0.3, tireMat, rimMat, darkMat);
    w.position.set(wx, 0.46, wz);
    g.add(w);
  }
  for (const [wx, wz] of [[-1.14, 2.2], [1.14, 2.2]]) {
    const w = buildHighPolyWheel(0.46, 0.48, tireMat, rimMat, darkMat);
    w.position.set(wx, 0.46, wz);
    g.add(w);
  }

  return g;
}

/**
 * Build High-Poly rounded Sedan / Hatchback for AI Traffic
 */
export function buildHighPolySedanMesh(primaryMat, accentMat, glassMat, headMat, tailMat, tireMat, rimMat, darkMat) {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-1.82, 0.44);
  s.lineTo(-1.88, 0.88);
  s.quadraticCurveTo(-1.72, 1.02, -1.28, 1.08);
  s.lineTo(-0.92, 1.48);
  s.quadraticCurveTo(-0.68, 1.58, 0.35, 1.58);
  s.quadraticCurveTo(0.62, 1.56, 0.96, 1.12);
  s.quadraticCurveTo(1.56, 1.08, 1.84, 0.9);
  s.quadraticCurveTo(1.94, 0.72, 1.9, 0.44);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.54,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.06,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.center();
  geo.rotateY(Math.PI / 2);
  const body = new THREE.Mesh(geo, primaryMat);
  body.position.set(0, 0.98, 0);
  body.castShadow = true;
  g.add(body);

  // Tinted windshield, rear glass & side glass
  const fg = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.56, 0.08), glassMat);
  fg.position.set(0, 1.32, -0.78);
  fg.rotation.x = 0.65;
  const rg = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.52, 0.08), glassMat);
  rg.position.set(0, 1.32, 1.08);
  rg.rotation.x = -0.6;
  for (const sx of [-0.84, 0.84]) {
    const sg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 1.58), glassMat);
    sg.position.set(sx, 1.3, 0.15);
    const mir = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), primaryMat);
    mir.scale.set(1.2, 0.7, 0.8);
    mir.position.set(sx > 0 ? 0.95 : -0.95, 1.09, -0.64);
    g.add(sg, mir);
  }
  const fGrille = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 0.08), darkMat);
  fGrille.position.set(0, 0.68, -1.94);
  for (const sx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), headMat);
    hl.scale.set(1.4, 0.72, 0.5);
    hl.position.set(sx, 0.78, -1.92);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.15, 0.08), tailMat);
    tl.position.set(sx, 0.8, 1.9);
    g.add(hl, tl);
  }
  g.add(fg, rg, fGrille);

  for (const [wx, wz] of [[-0.84, -1.16], [0.84, -1.16], [-0.84, 1.16], [0.84, 1.16]]) {
    const w = buildHighPolyWheel(0.34, 0.22, tireMat, rimMat, darkMat);
    w.position.set(wx, 0.34, wz);
    g.add(w);
  }
  return g;
}

/**
 * Build High-Poly Indian Commuter Motorcycle (parked near Devkali Mandir & shops!)
 */
export function buildHighPolyMotorcycle(color = 0x111827, tireMat, rimMat, chromeMat) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.45 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.85 });

  // Sculpted fuel tank & elongated seat
  const tank = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), paint);
  tank.scale.set(0.82, 0.72, 1.45);
  tank.position.set(0, 0.88, -0.2);
  tank.castShadow = true;
  const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.52, 6, 10), seatMat);
  seat.rotation.x = Math.PI / 2;
  seat.position.set(0, 0.8, 0.35);
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.42), chromeMat);
  engine.position.set(0, 0.52, 0);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.92, 8), chromeMat);
  exhaust.rotation.x = Math.PI / 2 - 0.12;
  exhaust.position.set(0.18, 0.42, 0.42);

  // Forks, handlebar & headlight
  for (const fx of [-0.08, 0.08]) {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.72, 6), chromeMat);
    fork.rotation.x = 0.28;
    fork.position.set(fx, 0.68, -0.58);
    g.add(fork);
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.66, 6), chromeMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.02, -0.48);
  const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfef08a, emissiveIntensity: 0.4 }));
  hl.rotation.x = Math.PI / 2;
  hl.position.set(0, 0.92, -0.68);
  g.add(tank, seat, engine, exhaust, bar, hl);

  for (const wz of [-0.66, 0.66]) {
    const w = buildHighPolyWheel(0.32, 0.11, tireMat, rimMat, seatMat);
    w.position.set(0, 0.32, wz);
    g.add(w);
  }
  return g;
}

/**
 * Build High-Poly Procedural Player Character Rig
 * Matches user reference photos (mwrwzd.jpg, lwij2f.jpg, 7s3ybs.jpg):
 * sculpted organic head/jaw, styled voluminous hair, full beard/mustache, sunglasses,
 * sky-blue collared polo shirt, indigo denim jeans, smooth tapered skin arms/hands,
 * and white athletic sneakers with black stripes & rubber soles!
 */
export function buildHighPolyCharacter({ skinMat, hairMat, shirtMat, collarMat, jeansMat, shoeMat, stripeMat, watchMat, shadesMat }) {
  const bodyRoot = new THREE.Group();

  // Contoured LatheGeometry torso (sky-blue collared polo shirt!)
  const torsoPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.21, 0.02),   // waist hem
    new THREE.Vector2(0.225, 0.16),  // abdomen
    new THREE.Vector2(0.255, 0.38),  // chest ribcage
    new THREE.Vector2(0.265, 0.56),  // upper pecs
    new THREE.Vector2(0.20, 0.66),   // shoulder slope
    new THREE.Vector2(0.11, 0.69),   // collar base
    new THREE.Vector2(0.0, 0.69),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 20);
  torsoGeo.scale(1.08, 1.0, 0.68);
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.position.y = 0.9;
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyRoot.add(torso);

  // Polo collar ring + front button placket (on -Z front face!)
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.028, 10, 20), collarMat);
  collar.rotation.x = Math.PI / 2 + 0.14;
  collar.position.set(0, 1.59, -0.01);
  const placket = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.025), collarMat);
  placket.position.set(0, 1.47, -0.175);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.226, 0.226, 0.065, 20), watchMat);
  belt.scale.set(1.04, 1, 0.72);
  belt.position.set(0, 0.91, 0);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.025), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 }));
  buckle.position.set(0, 0.91, -0.165);
  bodyRoot.add(collar, placket, belt, buckle);

  // Smooth sculpted neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.088, 0.16, 16), skinMat);
  neck.position.set(0, 1.63, 0);
  bodyRoot.add(neck);

  // High-Poly Sculpted Head (facing -Z local forward!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.82, 0);
  const headPts = [
    new THREE.Vector2(0.0, -0.145),   // chin
    new THREE.Vector2(0.075, -0.13),  // jawline
    new THREE.Vector2(0.125, -0.06),  // lower cheeks
    new THREE.Vector2(0.142, 0.03),   // cheekbones
    new THREE.Vector2(0.146, 0.11),   // temples
    new THREE.Vector2(0.128, 0.18),   // forehead
    new THREE.Vector2(0.07, 0.22),
    new THREE.Vector2(0.0, 0.23),     // crown
  ];
  const headGeo = new THREE.LatheGeometry(headPts, 24);
  headGeo.scale(0.95, 1.0, 1.04);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.castShadow = true;
  headGroup.add(head);

  // Ears & sculpted nose bridge
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), skinMat);
    ear.scale.set(0.48, 1.15, 0.72);
    ear.position.set(s * 0.135, 0.02, 0.01);
    headGroup.add(ear);
  }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.068, 8), skinMat);
  nose.rotation.x = -Math.PI * 0.44;
  nose.position.set(0, 0.01, -0.16);
  headGroup.add(nose);

  // Voluminous styled swept-up black hair (matching reference character!)
  const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), hairMat);
  hairCrown.scale.set(0.96, 0.78, 1.06);
  hairCrown.position.set(0, 0.115, 0.02);
  const hairQuiff = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), hairMat);
  hairQuiff.scale.set(1.06, 0.65, 1.05);
  hairQuiff.position.set(0, 0.175, -0.045);
  hairQuiff.rotation.x = -0.25;
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 10), hairMat);
  hairBack.scale.set(0.96, 1.05, 0.65);
  hairBack.position.set(0, 0.05, 0.09);
  headGroup.add(hairCrown, hairQuiff, hairBack);

  // Sculpted full beard & mustache (matching mwrwzd & lwij2f!)
  const beard = new THREE.Mesh(new THREE.SphereGeometry(0.132, 18, 12, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52), hairMat);
  beard.scale.set(0.98, 0.92, 1.04);
  beard.position.set(0, -0.032, -0.022);
  const stache = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.055, 6, 8), hairMat);
  stache.rotation.z = Math.PI / 2;
  stache.position.set(0, -0.038, -0.145);
  const lips = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.016), new THREE.MeshStandardMaterial({ color: 0x995343, roughness: 0.6 }));
  lips.position.set(0, -0.06, -0.142);
  headGroup.add(beard, stache, lips);

  // Stylish dark aviator/wayfarer sunglasses with thin metallic rims
  const lensGeo = new THREE.CylinderGeometry(0.042, 0.038, 0.018, 14);
  lensGeo.rotateX(Math.PI / 2);
  for (const s of [-1, 1]) {
    const lens = new THREE.Mesh(lensGeo, shadesMat);
    lens.scale.set(1.16, 0.92, 1);
    lens.position.set(s * 0.054, 0.048, -0.146);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.012, 0.14), watchMat);
    arm.position.set(s * 0.125, 0.055, -0.07);
    headGroup.add(lens, arm);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.012, 0.015), watchMat);
  bridge.position.set(0, 0.058, -0.15);
  headGroup.add(bridge);
  bodyRoot.add(headGroup);

  // Smooth articulated arms (polo short sleeve + tapered skin bicep/forearm + watch + sculpted hands!)
  function buildArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.3, 1.48, 0);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 12), shirtMat);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.076, 0.22, 14), shirtMat);
    sleeve.position.y = -0.1;
    sleeve.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 6, 14), collarMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.2;

    const upperSkin = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.16, 6, 12), skinMat);
    upperSkin.position.y = -0.32;
    upperSkin.castShadow = true;
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.2, 6, 12), skinMat);
    forearm.position.set(0, -0.51, -0.015);
    forearm.castShadow = true;
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.054, 12, 10), skinMat);
    palm.scale.set(0.75, 1.15, 0.9);
    palm.position.set(0, -0.66, -0.02);
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.015, 0.04, 4, 8), skinMat);
    thumb.position.set(-side * 0.032, -0.635, -0.055);
    thumb.rotation.x = -0.5;
    pivot.add(shoulder, sleeve, cuff, upperSkin, forearm, palm, thumb);
    if (side === -1) {
      const watch = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.012, 6, 14), watchMat);
      watch.rotation.x = Math.PI / 2;
      watch.position.set(0, -0.585, -0.018);
      pivot.add(watch);
    }
    return pivot;
  }

  const leftArmPivot = buildArm(-1);
  const rightArmPivot = buildArm(1);

  // Pelvis/hips seamlessly connecting torso to indigo denim jeans
  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.225, 16, 12), jeansMat);
  pelvis.scale.set(1.06, 0.65, 0.76);
  pelvis.position.set(0, 0.85, 0);
  bodyRoot.add(pelvis);

  // Smooth articulated legs (indigo denim jeans + white sneakers with black stripes & rubber soles!)
  function buildLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.125, 0.82, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.098, 0.28, 6, 14), jeansMat);
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.3, 6, 14), jeansMat);
    calf.position.y = -0.54;
    calf.castShadow = true;
    const hem = new THREE.Mesh(new THREE.TorusGeometry(0.076, 0.014, 6, 14), jeansMat);
    hem.rotation.x = Math.PI / 2;
    hem.position.y = -0.69;

    // White athletic sneaker with black side stripes & rubber sole
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.045, 0.3), watchMat);
    sole.position.set(0, -0.795, -0.055);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.14, 8, 12), shoeMat);
    upper.rotation.x = Math.PI / 2;
    upper.scale.set(1.02, 1, 0.76);
    upper.position.set(0, -0.745, -0.05);
    upper.castShadow = true;
    for (const st of [-0.072, 0.072]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.11), stripeMat);
      stripe.position.set(st, -0.745, -0.045);
      stripe.rotation.x = -0.22;
      pivot.add(stripe);
    }
    pivot.add(thigh, calf, hem, sole, upper);
    return pivot;
  }

  const leftLegPivot = buildLeg(-1);
  const rightLegPivot = buildLeg(1);

  bodyRoot.add(leftArmPivot, rightArmPivot, leftLegPivot, rightLegPivot);
  return { bodyRoot, leftArmPivot, rightArmPivot, leftLegPivot, rightLegPivot, headGroup };
}

/**
 * Helper to create an ornate painted Devkali facade banner texture ("हर हर महादेव")
 */
function createHarHarMahadevTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ea580c';
  ctx.fillRect(0, 0, 512, 96);
  ctx.fillStyle = '#7f1d1d';
  ctx.font = '900 44px "Noto Sans Devanagari", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('हर हर महादेव', 256, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Build AUTHENTIC REAL DEVKALI MAHADAV MANDIR (Auraiya, UP)
 * Based directly on the user's real photographs (photo-20261229-012438-mltjyu.jpg & 1z763t.jpg):
 * - Wide 2-storey peach/terracotta-pink heritage haveli temple facade (~25m wide)
 * - Central scalloped turquoise/teal + orange Mughal arched entrance portal with "हर हर महादेव"
 * - Flanking green/magenta floral jharokha arches & peach blind-arch arcade wings
 * - Left octagonal corner burj tower with golden ribbed dome & waving saffron flag
 * - Central upper 5-arch open pavilion arcade with 7 golden kalash pinnacle spires & waving flags
 * - Paved terracotta stone courtyard + iconic red-white-green iron queue barricade railings
 * - Dark sanctum garbhagriha with Shivling & glowing diya PointLight + parked commuter motorcycle!
 */
export function buildRealDevkaliMandir({
  x = 42,
  z = 88,
  rotY = -Math.PI / 2,
  courtyardPBR = null,
  stoneTex = null,
  materialLib = null,
  signTex = null,
  tireMat = null,
  rimMat = null,
  chromeMat = null,
}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const peachMat = new THREE.MeshStandardMaterial({ color: 0xf4a88e, map: stoneTex, roughness: 0.78 });
  const pinkMat = new THREE.MeshStandardMaterial({ color: 0xe684b4, roughness: 0.72 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x0ea5a4, roughness: 0.58 });
  const saffronMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
  const yellowTrimMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.52 });
  const greenTrimMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 });
  const magentaTrimMat = new THREE.MeshStandardMaterial({ color: 0xc026d3, roughness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.88, roughness: 0.22 });
  const darkArchMat = new THREE.MeshStandardMaterial({ color: 0x1e1522, roughness: 0.92 });
  const redBarMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.45, roughness: 0.42 });
  const whiteBarMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.35, roughness: 0.45 });
  const greenBarMat = new THREE.MeshStandardMaterial({ color: 0x15803d, metalness: 0.45, roughness: 0.42 });

  // 1) Wide paved terracotta stone courtyard plaza (matching photo foreground!)
  const plazaMat = courtyardPBR
    ? new THREE.MeshStandardMaterial({
        map: courtyardPBR.map,
        normalMap: courtyardPBR.normalMap,
        roughnessMap: courtyardPBR.roughnessMap,
        roughness: 1.0,
      })
    : new THREE.MeshStandardMaterial({ color: 0xb6866c, roughness: 0.9 });
  const plaza = new THREE.Mesh(new THREE.BoxGeometry(28.5, 0.28, 22.0), plazaMat);
  plaza.position.set(0, 0.14, 3.2);
  plaza.receiveShadow = true;
  g.add(plaza);

  // 2) Main 2-storey Peach Haveli Facade Wings (left & right flanking main portal)
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(24.0, 8.2, 9.2), peachMat);
  mainBody.position.set(0, 4.24, -2.2);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  g.add(mainBody);

  // Yellow & green cornice bands running horizontally across wings
  for (const cy of [3.95, 7.65, 8.35]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(24.4, 0.28, 9.6), cy === 7.65 ? greenTrimMat : yellowTrimMat);
    band.position.set(0, cy, -2.2);
    g.add(band);
  }
  // Ornate wing blind-arch arcade (left 4 + right 4 painted arched niches!)
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const nx = side * (5.2 + i * 1.85);
      // Lower storey pink arch
      const lFrame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.45, 0.18), yellowTrimMat);
      lFrame.position.set(nx, 1.75, 2.45);
      const lArch = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 1.15, 6, 12), i % 2 === 0 ? pinkMat : peachMat);
      lArch.scale.set(1, 1, 0.2);
      lArch.position.set(nx, 1.7, 2.52);
      // Upper storey recessed blind arch with cyan/green border
      const uFrame = new THREE.Mesh(new THREE.BoxGeometry(1.46, 2.38, 0.2), i % 2 === 0 ? greenTrimMat : magentaTrimMat);
      uFrame.position.set(nx, 5.65, 2.46);
      const uNiche = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 1.1, 6, 12), peachMat);
      uNiche.scale.set(1, 1, 0.22);
      uNiche.position.set(nx, 5.62, 2.54);
      g.add(lFrame, lArch, uFrame, uNiche);
    }
  }

  // 3) Grand Central Scalloped Teal & Orange Entrance Portal!
  const portalBack = new THREE.Mesh(new THREE.BoxGeometry(8.8, 8.65, 1.2), peachMat);
  portalBack.position.set(0, 4.46, 2.32);
  portalBack.castShadow = true;
  g.add(portalBack);

  // Scalloped turquoise/teal outer pointed arch surround via ExtrudeGeometry
  const outerArchShape = new THREE.Shape();
  outerArchShape.moveTo(-2.7, 0);
  outerArchShape.lineTo(2.7, 0);
  outerArchShape.lineTo(2.7, 5.8);
  outerArchShape.lineTo(-2.7, 5.8);
  outerArchShape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-1.95, 0);
  hole.lineTo(1.95, 0);
  hole.lineTo(1.95, 3.6);
  hole.quadraticCurveTo(1.2, 4.85, 0, 5.45);
  hole.quadraticCurveTo(-1.2, 4.85, -1.95, 3.6);
  hole.closePath();
  outerArchShape.holes.push(hole);
  const tealArchGeo = new THREE.ExtrudeGeometry(outerArchShape, { depth: 0.48, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 });
  const tealPortal = new THREE.Mesh(tealArchGeo, tealMat);
  tealPortal.position.set(0, 0.28, 2.74);
  g.add(tealPortal);

  // Bright Saffron-Orange recessed inner pointed arch framing sanctum
  const innerShape = new THREE.Shape();
  innerShape.moveTo(-2.05, 0);
  innerShape.lineTo(2.05, 0);
  innerShape.lineTo(2.05, 3.7);
  innerShape.quadraticCurveTo(1.25, 4.9, 0, 5.5);
  innerShape.quadraticCurveTo(-1.25, 4.9, -2.05, 3.7);
  innerShape.closePath();
  const innerHole = new THREE.Path();
  innerHole.moveTo(-1.35, 0);
  innerHole.lineTo(1.35, 0);
  innerHole.lineTo(1.35, 2.65);
  innerHole.quadraticCurveTo(0.85, 3.55, 0, 3.92);
  innerHole.quadraticCurveTo(-0.85, 3.55, -1.35, 2.65);
  innerHole.closePath();
  innerShape.holes.push(innerHole);
  const orangeArchGeo = new THREE.ExtrudeGeometry(innerShape, { depth: 0.36, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04 });
  const orangePortal = new THREE.Mesh(orangeArchGeo, saffronMat);
  orangePortal.position.set(0, 0.28, 2.62);
  g.add(orangePortal);

  // Glowing "हर हर महादेव" painted plaque inside the orange arch!
  const hhmTex = createHarHarMahadevTexture();
  const hhmMat = new THREE.MeshStandardMaterial({
    map: hhmTex,
    emissive: 0xffa733,
    emissiveMap: hhmTex,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  materialLib?.emissiveRegistry?.signboards?.push(hhmMat);
  const hhmSign = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 0.46), hhmMat);
  hhmSign.position.set(0, 4.35, 3.04);
  g.add(hhmSign);

  // Flanking stacked green/magenta floral jharokha arches (exact match to photo!)
  for (const sx of [-3.45, 3.45]) {
    for (const [jy, col] of [[2.1, greenTrimMat], [5.35, magentaTrimMat]]) {
      const jf = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.35, 0.32), yellowTrimMat);
      jf.position.set(sx, jy, 2.86);
      const ja = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 1.05, 6, 12), col);
      ja.scale.set(1, 1, 0.28);
      ja.position.set(sx, jy, 3.0);
      g.add(jf, ja);
    }
  }

  // Dark sanctum garbhagriha doorway + stone Shivling + warm flickering temple diya PointLight!
  const garbh = new THREE.Mesh(new THREE.BoxGeometry(2.7, 3.55, 1.8), darkArchMat);
  garbh.position.set(0, 2.02, 1.85);
  g.add(garbh);
  const lingBase = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.56, 0.26, 14), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
  lingBase.position.set(0, 0.45, 2.1);
  const ling = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.42, 8, 12), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.35 }));
  ling.position.set(0, 0.85, 2.1);
  g.add(lingBase, ling);

  const diyaLight = new THREE.PointLight(0xffa733, 22, 28, 1.5);
  diyaLight.position.set(0, 3.4, 4.4);
  g.add(diyaLight);

  // 4) Central Upper 5-Arch Open Pavilion Arcade + Ornate Chhajja + 7 Golden Kalash Spires!
  const pavBox = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.1, 6.2), peachMat);
  pavBox.position.set(0, 9.95, -0.5);
  pavBox.castShadow = true;
  g.add(pavBox);
  const chhajja = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.26, 2.2), yellowTrimMat);
  chhajja.position.set(0, 8.65, 2.9);
  chhajja.rotation.x = 0.14;
  g.add(chhajja);
  for (let i = -2; i <= 2; i++) {
    const ax = i * 1.65;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.9, 0.26), magentaTrimMat);
    frame.position.set(ax, 9.95, 2.55);
    const holeArch = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.65, 6, 12), darkArchMat);
    holeArch.scale.set(1, 1, 0.35);
    holeArch.position.set(ax, 9.88, 2.62);
    g.add(frame, holeArch);
  }
  const pavCornice = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.35, 6.6), yellowTrimMat);
  pavCornice.position.set(0, 11.65, -0.5);
  g.add(pavCornice);

  // 7 Golden decorative pinnacle kalash spires lining the pavilion roof!
  for (let i = -3; i <= 3; i++) {
    const kx = i * 1.38;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.35, 10), goldMat);
    spire.position.set(kx, 12.48, 2.2);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), goldMat);
    orb.position.set(kx, 11.95, 2.2);
    g.add(spire, orb);
  }
  // Waving red/saffron temple flags on roofline
  for (const fx of [-2.1, 0, 2.1]) {
    const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.6, 6), goldMat);
    fp.position.set(fx, 13.0, 1.8);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.3, 3), saffronMat);
    fl.rotation.z = -Math.PI / 2;
    fl.position.set(fx + 0.65, 13.95, 1.8);
    g.add(fp, fl);
  }

  // 5) Iconic Left Octagonal Corner Tower (Burj) with Golden Ribbed Dome!
  const burjX = -12.6, burjZ = 0.2;
  const bLower = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.55, 6.2, 8), peachMat);
  bLower.position.set(burjX, 3.24, burjZ);
  bLower.castShadow = true;
  const bMid = new THREE.Mesh(new THREE.CylinderGeometry(2.42, 2.42, 2.4, 8), pinkMat);
  bMid.position.set(burjX, 7.5, burjZ);
  const bTop = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.22, 2.5, 8), tealMat);
  bTop.position.set(burjX, 9.95, burjZ);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.15, 0.2), darkArchMat);
    win.position.set(burjX + Math.sin(a) * 2.12, 9.9, burjZ + Math.cos(a) * 2.12);
    win.rotation.y = a;
    g.add(win);
  }
  const burjDome = new THREE.Mesh(new THREE.SphereGeometry(2.25, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), goldMat);
  burjDome.position.set(burjX, 11.1, burjZ);
  burjDome.castShadow = true;
  const burjKalash = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.65, 10), goldMat);
  burjKalash.position.set(burjX, 14.0, burjZ);
  const burjFlagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.6, 6), goldMat);
  burjFlagPole.position.set(burjX + 0.2, 14.8, burjZ);
  const burjFlag = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.5, 3), saffronMat);
  burjFlag.rotation.z = -Math.PI / 2;
  burjFlag.position.set(burjX + 0.9, 15.65, burjZ);
  g.add(bLower, bMid, bTop, burjDome, burjKalash, burjFlagPole, burjFlag);

  // 6) Red-White-Green Iron Queue Barricade Railings leading into the entrance portal (signature from photo!)
  const railGeoH = new THREE.CylinderGeometry(0.04, 0.04, 10.6, 6);
  railGeoH.rotateX(Math.PI / 2);
  const postGeo = new THREE.CylinderGeometry(0.055, 0.055, 1.25, 6);
  for (const laneX of [-2.4, -0.95, 0.95, 2.4]) {
    const rTop = new THREE.Mesh(railGeoH, redBarMat);
    rTop.position.set(laneX, 1.22, 8.6);
    const rMid = new THREE.Mesh(railGeoH, whiteBarMat);
    rMid.position.set(laneX, 0.85, 8.6);
    const rBot = new THREE.Mesh(railGeoH, greenBarMat);
    rBot.position.set(laneX, 0.48, 8.6);
    g.add(rTop, rMid, rBot);
    for (let pz = 3.5; pz <= 13.7; pz += 2.55) {
      const pTop = new THREE.Mesh(postGeo, redBarMat);
      pTop.position.set(laneX, 0.72, pz);
      g.add(pTop);
    }
  }
  // Red signage board on right side ("देवकली मंदिर • औरैया")
  if (signTex) {
    const sMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffffff,
      emissiveMap: signTex,
      emissiveIntensity: 0.16,
      roughness: 0.4,
    });
    materialLib?.emissiveRegistry?.signboards?.push(sMat);
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.55, 0.16), sMat);
    board.position.set(7.4, 2.25, 4.9);
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6), redBarMat);
    legL.position.set(6.1, 1.1, 4.9);
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6), redBarMat);
    legR.position.set(8.7, 1.1, 4.9);
    g.add(board, legL, legR);
  }

  // Parked Indian commuter motorcycle right outside entrance (just like photo-20261229-012438-1z763t.jpg!)
  if (tireMat && rimMat && chromeMat) {
    const bike = buildHighPolyMotorcycle(0x111827, tireMat, rimMat, chromeMat);
    bike.position.set(5.4, 0.28, 3.8);
    bike.rotation.y = Math.PI / 2 - 0.18;
    g.add(bike);
  }

  return { group: g, halfW: 13.8, halfD: 7.4 };
}
