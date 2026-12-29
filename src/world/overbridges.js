import * as THREE from 'three';
import { FLYOVERS } from '../data/auraiyaLocations.js';

/**
 * Mandatory 3 Elevated NH-19 Overbridges (Flyovers):
 *   1) Jalaun Chauraha (x = -230, z = -240)
 *   2) Khanpur Chauraha (x = 20, z = -240)
 *   3) Dayalpur Chauraha (x = 260, z = -240)
 * STRICT RULE: Subhash Chowk & JC Chauraha remain GROUND-LEVEL (NO overbridge!).
 * Uses strictly WORLD-SPACE UV mapping (1 repeat per 4m) on crash barriers & asphalt decks.
 */
export function buildOverbridges(
  worldGroup,
  collision,
  materialLib,
  { concreteMat, pierMat, deckAsphaltMat, kerbTex, reflectorMat, createRoadSignTexture }
) {
  const flyoverBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xfde68a,
    emissiveIntensity: 0.75,
  });
  const flyoverUnderBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffedd5,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.65,
  });
  materialLib?.emissiveRegistry?.lamps?.push(flyoverBulbMat, flyoverUnderBulbMat);
  const railSteelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.36 });

  // World-space repeating kerb material factory (1 repeat per 4 meters — zero UV stretch!)
  const makeRailMat = (lenMeters) => {
    const tex = kerbTex.clone();
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(Math.max(1, lenMeters / 4), 1);
    tex.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.84, metalness: 0.04 });
  };

  for (const f of FLYOVERS) {
    const fg = new THREE.Group();
    const halfFlat = f.flatLen * 0.5;
    const rampHyp = Math.hypot(f.deckY, f.rampLen);
    const slopeAngle = Math.atan2(f.deckY, f.rampLen);

    // Central flat elevated deck (top surface exactly at y = f.deckY = 6.2m)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(f.flatLen, 1.1, f.w), concreteMat);
    deck.position.set(f.x, f.deckY - 0.55, f.z);
    deck.castShadow = true;
    deck.receiveShadow = true;
    fg.add(deck);

    // Asphalt driving layer with world-space UV scale
    const deckTop = new THREE.Mesh(new THREE.PlaneGeometry(f.flatLen, f.w - 1.6), deckAsphaltMat);
    deckTop.rotation.x = -Math.PI / 2;
    deckTop.position.set(f.x, f.deckY + 0.02, f.z);
    deckTop.receiveShadow = true;
    fg.add(deckTop);

    const flatRailMat = makeRailMat(f.flatLen);
    const rampRailMat = makeRailMat(rampHyp);

    // Sloped West (s=-1) & East (s=+1) approach ramps — fully drivable!
    for (const s of [-1, 1]) {
      const rx = f.x + s * (halfFlat + f.rampLen * 0.5);
      const rampBase = new THREE.Mesh(new THREE.BoxGeometry(rampHyp, 0.9, f.w), concreteMat);
      rampBase.position.set(rx, f.deckY * 0.5 - 0.45, f.z);
      rampBase.rotation.z = -s * slopeAngle;
      rampBase.castShadow = true;
      rampBase.receiveShadow = true;
      fg.add(rampBase);

      const rampTop = new THREE.Mesh(new THREE.PlaneGeometry(rampHyp, f.w - 1.6), deckAsphaltMat);
      rampTop.rotation.order = 'ZYX';
      rampTop.rotation.z = -s * slopeAngle;
      rampTop.rotation.x = -Math.PI / 2;
      rampTop.position.set(rx, f.deckY * 0.5 + 0.03, f.z);
      rampTop.receiveShadow = true;
      fg.add(rampTop);

      // Solid embankment side walls beneath ramp
      const wallShape = new THREE.Shape([
        new THREE.Vector2(s === -1 ? -f.rampLen : 0, 0),
        new THREE.Vector2(s === -1 ? 0 : f.rampLen, 0),
        new THREE.Vector2(s === -1 ? 0 : f.rampLen, s === -1 ? f.deckY : 0),
        new THREE.Vector2(s === -1 ? -f.rampLen : 0, s === -1 ? 0 : f.deckY),
      ]);
      const wallGeo = new THREE.ExtrudeGeometry(wallShape, { depth: f.w - 0.6, bevelEnabled: false });
      wallGeo.translate(0, 0, -(f.w - 0.6) * 0.5);
      const embWall = new THREE.Mesh(wallGeo, pierMat);
      embWall.position.set(f.x + s * halfFlat, 0, f.z);
      embWall.receiveShadow = true;
      fg.add(embWall);

      // Ramp crash barrier guardrails (world-space UVs + height-filtered colliders)
      for (const sz of [-1, 1]) {
        const rz = f.z + sz * (f.w * 0.5 - 0.45);
        const rRail = new THREE.Mesh(new THREE.BoxGeometry(rampHyp, 1.05, 0.72), rampRailMat);
        rRail.position.set(rx, f.deckY * 0.5 + 0.5, rz);
        rRail.rotation.z = -s * slopeAngle;
        rRail.castShadow = true;
        fg.add(rRail);
        for (let step = 0; step < 5; step++) {
          const frac = (step + 0.5) / 5;
          const cxStep = f.x + s * (halfFlat + f.rampLen * frac);
          const cyStep = f.deckY * (1 - frac);
          collision.addCenterBox(
            cxStep,
            rz,
            f.rampLen / 5,
            0.85,
            cyStep + 2.2,
            'Flyover Ramp Rail',
            'static',
            null,
            Math.max(0, cyStep - 0.35)
          );
        }
      }
      // NOTE: No center-lane blocking wall so vehicles & pedestrians climb smoothly up & down ramps!
    }

    // Flat deck crash barrier guardrails & reflectors (height-filtered minY = deckY - 0.4!)
    for (const sz of [-1, 1]) {
      const rz = f.z + sz * (f.w * 0.5 - 0.45);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(f.flatLen, 1.15, 0.75), flatRailMat);
      rail.position.set(f.x, f.deckY + 0.55, rz);
      rail.castShadow = true;
      fg.add(rail);
      collision.addCenterBox(f.x, rz, f.flatLen, 0.9, f.deckY + 2.6, 'Flyover Railing', 'static', null, f.deckY - 0.4);

      for (let px = f.x - halfFlat + 4; px <= f.x + halfFlat - 4; px += 8) {
        const ref = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.25, 0.82), reflectorMat);
        ref.position.set(px, f.deckY + 0.95, rz);
        fg.add(ref);
      }
      for (const lx of [f.x - 20, f.x, f.x + 20]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 8), railSteelMat);
        pole.position.set(lx, f.deckY + 2.6, rz);
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.16, 0.36), flyoverBulbMat);
        bulb.position.set(lx, f.deckY + 5.15, rz - sz * 0.7);
        fg.add(pole, bulb);
      }
    }

    // Signboard banners on both N & S faces
    const bannerMat = new THREE.MeshStandardMaterial({
      map: createRoadSignTexture(f.hi, f.en, '#14532d', '#fde047', 'NH-19 OVERBRIDGE • KANPUR ↔ ETAWAH'),
      emissive: 0xffffff,
      emissiveIntensity: 0.12,
      roughness: 0.45,
    });
    materialLib?.emissiveRegistry?.signboards?.push(bannerMat);
    const bN = new THREE.Mesh(new THREE.PlaneGeometry(18, 1.85), bannerMat);
    bN.position.set(f.x, f.deckY - 0.1, f.z - f.w * 0.5 - 0.12);
    bN.rotation.y = Math.PI;
    const bS = new THREE.Mesh(new THREE.PlaneGeometry(18, 1.85), bannerMat);
    bS.position.set(f.x, f.deckY - 0.1, f.z + f.w * 0.5 + 0.12);
    fg.add(bN, bS);

    // Circular concrete piers outside the N-S underpass lane
    for (const pxOff of [-27, -13.5, 13.5, 27]) {
      for (const pzOff of [-6.8, 6.8]) {
        const px = f.x + pxOff;
        const pz = f.z + pzOff;
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.15, f.deckY - 0.6, 14), pierMat);
        pier.position.set(px, (f.deckY - 0.6) * 0.5, pz);
        pier.castShadow = true;
        pier.receiveShadow = true;
        fg.add(pier);
        collision.addCircle(px, pz, 1.15, f.deckY, 'Flyover Pier');
      }
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.85, f.w - 1.2), concreteMat);
      cap.position.set(f.x + pxOff, f.deckY - 1.1, f.z);
      fg.add(cap);
    }

    // Warm underpass ceiling lamps
    for (const ux of [-8, 0, 8]) {
      for (const uz of [-5.5, 5.5]) {
        const ub = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 0.4), flyoverUnderBulbMat);
        ub.position.set(f.x + ux, f.deckY - 1.12, f.z + uz);
        fg.add(ub);
      }
    }

    worldGroup.add(fg);
  }

  // ── PROCEDURAL YAMUNA BRIDGE (connecting Jalaun Rd / Devkali Mandir across Yamuna River) ──
  const ybX = -230;
  const ybZ = 416;
  const ybW = 16;
  const ybFlat = 88;
  const ybRamp = 32;
  const ybY = 5.4;
  const ybGroup = new THREE.Group();
  const ybDeck = new THREE.Mesh(new THREE.BoxGeometry(ybW, 1.0, ybFlat), concreteMat);
  ybDeck.position.set(ybX, ybY - 0.5, ybZ);
  ybDeck.castShadow = true;
  ybDeck.receiveShadow = true;
  const ybTop = new THREE.Mesh(new THREE.PlaneGeometry(ybW - 1.4, ybFlat), deckAsphaltMat);
  ybTop.rotation.x = -Math.PI / 2;
  ybTop.position.set(ybX, ybY + 0.02, ybZ);
  ybTop.receiveShadow = true;
  ybGroup.add(ybDeck, ybTop);

  const ybRailMat = makeRailMat(ybFlat);
  for (const sx of [-1, 1]) {
    const rx = ybX + sx * (ybW * 0.5 - 0.4);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.2, ybFlat), ybRailMat);
    rail.position.set(rx, ybY + 0.6, ybZ);
    ybGroup.add(rail);
    collision.addCenterBox(rx, ybZ, 0.85, ybFlat, ybY + 2.4, 'Yamuna Bridge Rail', 'static', null, ybY - 0.3);
  }

  const ybRampHyp = Math.hypot(ybY, ybRamp);
  const ybSlope = Math.atan2(ybY, ybRamp);
  for (const sz of [-1, 1]) {
    const rz = ybZ + sz * (ybFlat * 0.5 + ybRamp * 0.5);
    const rMesh = new THREE.Mesh(new THREE.BoxGeometry(ybW, 0.85, ybRampHyp), concreteMat);
    rMesh.position.set(ybX, ybY * 0.5 - 0.42, rz);
    rMesh.rotation.x = sz * ybSlope;
    rMesh.receiveShadow = true;
    const rTop = new THREE.Mesh(new THREE.PlaneGeometry(ybW - 1.4, ybRampHyp), deckAsphaltMat);
    rTop.rotation.order = 'XYZ';
    rTop.rotation.x = -Math.PI / 2 + sz * ybSlope;
    rTop.position.set(ybX, ybY * 0.5 + 0.03, rz);
    rTop.receiveShadow = true;
    ybGroup.add(rMesh, rTop);
  }

  // Concrete piers descending into Yamuna riverbed
  for (let pz = ybZ - 34; pz <= ybZ + 34; pz += 17) {
    for (const px of [ybX - 5.2, ybX + 5.2]) {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, ybY + 2.5, 12), pierMat);
      pier.position.set(px, (ybY - 2.5) * 0.5, pz);
      pier.castShadow = true;
      ybGroup.add(pier);
    }
  }
  const ybSignMat = new THREE.MeshStandardMaterial({
    map: createRoadSignTexture('यमुना पुल • औरैया', 'YAMUNA BRIDGE • JALAUN ROAD', '#0e7490', '#fde047', 'YAMUNA RIVER CROSSING'),
    emissive: 0xffffff,
    emissiveIntensity: 0.12,
    roughness: 0.45,
  });
  materialLib?.emissiveRegistry?.signboards?.push(ybSignMat);
  const ybBoard = new THREE.Mesh(new THREE.BoxGeometry(10, 1.6, 0.2), ybSignMat);
  ybBoard.position.set(ybX, ybY + 4.4, ybZ - ybFlat * 0.5);
  ybGroup.add(ybBoard);
  worldGroup.add(ybGroup);
}
