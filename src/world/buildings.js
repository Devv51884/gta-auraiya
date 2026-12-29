import * as THREE from 'three';

/**
 * Procedural North-Indian (Auraiya, UP) Architecture Generator — 8 Distinct Archetypes!
 * ZERO copy-paste plain boxes:
 *   0) Old UP Brick & Lime-Plaster House (aged brick, carved chhajja, wooden double door, jaali parapet)
 *   1) Modern 2-3 Storey Residence (pastel/cream, stone cladding, steel-glass balcony, car porch gate)
 *   2) Ground-Floor Market Shop + Upper House (metal shutter open/half-shut, lit shelves, striped awning, stair)
 *   3) Under-Construction UP House (raw brick upper floor, vertical iron sariya rebar rods, brick stack)
 *   4) Corner Commercial / Coaching / Medical Complex (wrap-around balcony, boards, AC compressors)
 *   5) Compact Gali / Mohalla Row House (varied 1-3 floors, chabootra, iron mesh gate, handpump)
 *   6) Traditional Old Haveli / Courtyard Facade (arched entrance, ornate cornice, wooden balcony)
 *   7) Roadside Dhaba / Chai-Paan Tapri (corrugated tin shed, wooden benches, hanging lights)
 */

function makeAwningTex(c1, c2) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const ctx = c.getContext('2d');
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? c1 : c2;
    ctx.fillRect(i * 16, 0, 16, 64);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeMiniBoardTex(hi, en, bg, fg) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 72;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, 256, 72);
  ctx.strokeStyle = '#fde047'; ctx.lineWidth = 4; ctx.strokeRect(2, 2, 252, 68);
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 20px "Noto Sans Devanagari", Arial, sans-serif';
  ctx.fillText(hi, 128, 26);
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.fillText(en, 128, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createBuildingSharedAssets(materialLib) {
  const facadeMats = materialLib?.facadeMaterials || [];
  const winMat = materialLib?.windowGlassMat || new THREE.MeshStandardMaterial({ color: 0x264866, emissive: 0xffe4a1, emissiveIntensity: 0.35, roughness: 0.14 });
  const shutterMat = materialLib?.shutterMat || new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.45 });
  const litShopMat = new THREE.MeshStandardMaterial({ color: 0xffe4a1, emissive: 0xffb74d, emissiveIntensity: 0.72, roughness: 0.5 });
  materialLib?.emissiveRegistry?.shops?.push(litShopMat);

  const brickMat = new THREE.MeshStandardMaterial({ color: 0xa44a3f, roughness: 0.92 });
  const plasterCream = new THREE.MeshStandardMaterial({ color: 0xf1e5d1, roughness: 0.86 });
  const plasterMint = new THREE.MeshStandardMaterial({ color: 0xd5e8dc, roughness: 0.84 });
  const plasterOchre = new THREE.MeshStandardMaterial({ color: 0xdcb978, roughness: 0.88 });
  const stoneClad = new THREE.MeshStandardMaterial({ color: 0x8b7e74, roughness: 0.82 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.4 });
  const rebarMat = new THREE.MeshStandardMaterial({ color: 0x3b2f2a, metalness: 0.7, roughness: 0.6 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3820, roughness: 0.88 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xc2bcb0, roughness: 0.9 });
  const tinMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.48 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42 });
  const dishMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.5 });
  const handpumpMat = new THREE.MeshStandardMaterial({ color: 0x15803d, metalness: 0.65, roughness: 0.42 });
  const glassRailMat = new THREE.MeshPhysicalMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.42, roughness: 0.08, clearcoat: 1.0, side: THREE.DoubleSide });
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.1 });
  materialLib?.emissiveRegistry?.lamps?.push(bulbMat);

  const awnings = [
    new THREE.MeshStandardMaterial({ map: makeAwningTex('#dc2626', '#fef3c7'), roughness: 0.72, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ map: makeAwningTex('#0284c7', '#f8fafc'), roughness: 0.72, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ map: makeAwningTex('#15803d', '#fef08a'), roughness: 0.72, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ map: makeAwningTex('#ea580c', '#fffbeb'), roughness: 0.72, side: THREE.DoubleSide }),
  ];

  const miniBoards = [
    makeMiniBoardTex('रामा किराना स्टोर', 'KIRANA & GENERAL', '#1e3a8a', '#fde047'),
    makeMiniBoardTex('शर्मा कोचिंग सेंटर', 'CLASSES 9th–12th', '#7c2d12', '#fef08a'),
    makeMiniBoardTex('अग्रवाल मेडिकल', 'CHEMIST & CLINIC', '#14532d', '#ffffff'),
    makeMiniBoardTex('वर्मा चाय & पान', 'CHAI • SAMOSA • PAAN', '#831843', '#fde047'),
  ].map((tex) => {
    const m = new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.16, roughness: 0.4 });
    materialLib?.emissiveRegistry?.signboards?.push(m);
    return m;
  });

  // Shared Sintex water tank geometry
  const sintexGeo = new THREE.LatheGeometry([
    new THREE.Vector2(0, -0.58), new THREE.Vector2(0.58, -0.58), new THREE.Vector2(0.6, -0.2),
    new THREE.Vector2(0.56, 0.05), new THREE.Vector2(0.6, 0.3), new THREE.Vector2(0.52, 0.56),
    new THREE.Vector2(0.24, 0.65), new THREE.Vector2(0, 0.68),
  ], 10);

  return {
    facadeMats, winMat, shutterMat, litShopMat, brickMat, plasterCream, plasterMint, plasterOchre,
    stoneClad, ironMat, rebarMat, woodMat, concreteMat, tinMat, tankMat, dishMat, handpumpMat,
    glassRailMat, bulbMat, awnings, miniBoards, sintexGeo,
  };
}

/**
 * Adds a crisp DTH dish antenna or Sintex tank on rooftops
 */
function addRooftopProps(g, w, d, h, assets, seedIdx) {
  // Parapet wall edges
  const pH = 0.68, pT = 0.22;
  const pFront = new THREE.Mesh(new THREE.BoxGeometry(w, pH, pT), assets.concreteMat);
  pFront.position.set(0, h + pH * 0.5, d * 0.5 - pT * 0.5);
  const pBack = pFront.clone(); pBack.position.z = -(d * 0.5 - pT * 0.5);
  g.add(pFront, pBack);

  // Black Sintex water tank
  const tank = new THREE.Mesh(assets.sintexGeo, assets.tankMat);
  tank.position.set((seedIdx % 2 === 0 ? 1 : -1) * w * 0.25, h + 0.62, -d * 0.2);
  g.add(tank);

  // DTH Dish Antenna on every alternate building!
  if (seedIdx % 2 === 0) {
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.0, 6), assets.ironMat);
    mast.position.set(-w * 0.26, h + 0.9, d * 0.22);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.42), assets.dishMat);
    dish.position.set(-w * 0.26, h + 1.38, d * 0.22);
    dish.rotation.set(0.95, 0.4, 0);
    g.add(mast, dish);
  }
}

/**
 * Builds one authentic UP town building using archetype index (0..7).
 * Front face always faces local +Z.
 */
export function buildBuildingArchetype(archetype, w, d, h, assets, seedIdx = 0) {
  const g = new THREE.Group();
  const faceZ = d * 0.5;

  switch (archetype % 8) {
    // ── 0) Old UP Brick & Lime-Plaster House ─────────────────────────────────
    case 0: {
      const mat = seedIdx % 2 === 0 ? assets.brickMat : assets.plasterOchre;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      body.position.y = h * 0.5; body.castShadow = true; body.receiveShadow = true;
      const chhajja = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.2, 0.9), assets.concreteMat);
      chhajja.position.set(0, 3.35, faceZ + 0.42); chhajja.rotation.x = 0.1;
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.35, 0.12), assets.woodMat);
      door.position.set(0, 1.18, faceZ + 0.05);
      const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.36, 1.3, 0.12), assets.winMat);
      win.position.set(0, Math.min(h - 1.2, 4.9), faceZ + 0.06);
      const jaali = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.72, 0.16), assets.brickMat);
      jaali.position.set(0, h + 0.36, faceZ - 0.1);
      g.add(body, chhajja, door, win, jaali);
      addRooftopProps(g, w, d, h, assets, seedIdx);
      break;
    }

    // ── 1) Modern 2-3 Storey Auraiya Residence ───────────────────────────────
    case 1: {
      const bodyMat = seedIdx % 2 === 0 ? assets.plasterCream : assets.plasterMint;
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bodyMat);
      body.position.y = h * 0.5; body.castShadow = true; body.receiveShadow = true;
      // Stone-tile front cladding panel
      const clad = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, h, 0.24), assets.stoneClad);
      clad.position.set(w * 0.24, h * 0.5, faceZ + 0.08);
      // Steel + Glass balcony railing
      const balcSlab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.24, 1.15), assets.concreteMat);
      balcSlab.position.set(-w * 0.14, 3.6, faceZ + 0.54);
      const balcGlass = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.6, 0.9), assets.glassRailMat);
      balcGlass.position.set(-w * 0.14, 4.18, faceZ + 1.08);
      const gate = new THREE.Mesh(new THREE.BoxGeometry(w * 0.42, 2.2, 0.12), assets.ironMat);
      gate.position.set(-w * 0.16, 1.1, faceZ + 0.06);
      const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.38, 1.5, 0.12), assets.winMat);
      win.position.set(-w * 0.14, 5.1, faceZ + 0.06);
      g.add(body, clad, balcSlab, balcGlass, gate, win);
      addRooftopProps(g, w, d, h, assets, seedIdx);
      break;
    }

    // ── 2) Ground-Floor Market Shop + Upper House ────────────────────────────
    case 2: {
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), assets.plasterCream);
      body.position.y = h * 0.5; body.castShadow = true; body.receiveShadow = true;
      const isOpen = seedIdx % 2 === 0;
      const shopFace = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, isOpen ? 2.7 : 1.5, 0.16), isOpen ? assets.litShopMat : assets.shutterMat);
      shopFace.position.set(-0.4, isOpen ? 1.45 : 2.1, faceZ + 0.06);
      const awning = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.85, 1.5), assets.awnings[seedIdx % assets.awnings.length]);
      awning.position.set(-0.2, 3.05, faceZ + 0.65); awning.rotation.x = 0.45;
      const board = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.82, 1.05), assets.miniBoards[seedIdx % assets.miniBoards.length]);
      board.position.set(0, 3.85, faceZ + 0.14);
      // Exterior narrow stair side hint
      const stair = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.6, 0.4), assets.concreteMat);
      stair.position.set(w * 0.42, 1.8, faceZ + 0.25); stair.rotation.x = 0.55;
      const upWin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.4, 1.35, 0.12), assets.winMat);
      upWin.position.set(0, Math.min(h - 1.1, 5.45), faceZ + 0.06);
      g.add(body, shopFace, awning, board, stair, upWin);
      addRooftopProps(g, w, d, h, assets, seedIdx);
      break;
    }

    // ── 3) Under-Construction UP House (raw brick + sariya rebar rods!) ──────
    case 3: {
      const gf = new THREE.Mesh(new THREE.BoxGeometry(w, 3.4, d), assets.plasterCream);
      gf.position.y = 1.7; gf.castShadow = true; gf.receiveShadow = true;
      const uf = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 3.0, d * 0.94), assets.brickMat);
      uf.position.y = 4.9; uf.castShadow = true;
      // Exposed concrete columns & vertical iron rebar (sariya) rods sticking out on roof!
      for (const sx of [-w * 0.44, 0, w * 0.44]) {
        for (const sz of [-d * 0.42, d * 0.42]) {
          const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.2, 0.36), assets.concreteMat);
          pillar.position.set(sx, 6.9, sz);
          const rebar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 4), assets.rebarMat);
          rebar.position.set(sx + 0.07, 7.6, sz);
          const rebar2 = rebar.clone(); rebar2.position.x = sx - 0.07;
          g.add(pillar, rebar, rebar2);
        }
      }
      // Stack of red bricks outside!
      const stack = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.72, 0.9), assets.brickMat);
      stack.position.set(-w * 0.28, 0.36, faceZ + 0.72);
      g.add(gf, uf, stack);
      break;
    }

    // ── 4) Corner Commercial / Coaching / Medical Complex ────────────────────
    case 4: {
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h + 1.2, d), assets.plasterCream);
      body.position.y = (h + 1.2) * 0.5; body.castShadow = true; body.receiveShadow = true;
      const wrap = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, 0.24, d + 1.0), assets.concreteMat);
      wrap.position.y = 3.55;
      const board1 = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.88, 1.15), assets.miniBoards[(seedIdx + 1) % assets.miniBoards.length]);
      board1.position.set(0, 4.35, faceZ + 0.14);
      const board2 = new THREE.Mesh(new THREE.PlaneGeometry(d * 0.8, 1.1), assets.miniBoards[(seedIdx + 2) % assets.miniBoards.length]);
      board2.position.set(w * 0.5 + 0.14, 4.35, 0); board2.rotation.y = Math.PI / 2;
      // Outdoor AC compressors
      for (const ax of [-w * 0.28, w * 0.28]) {
        const ac = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.55, 0.36), assets.dishMat);
        ac.position.set(ax, 5.8, faceZ + 0.22); g.add(ac);
      }
      const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 1.4, 0.12), assets.winMat);
      win.position.set(0, Math.min(h, 6.2), faceZ + 0.06);
      g.add(body, wrap, board1, board2, win);
      addRooftopProps(g, w, d, h + 1.2, assets, seedIdx);
      break;
    }

    // ── 5) Compact Gali / Mohalla Row House (chabootra, gate & handpump!) ────
    case 5: {
      const gh = Math.max(3.8, h * 0.72);
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, gh, d), seedIdx % 2 === 0 ? assets.plasterMint : assets.plasterOchre);
      body.position.y = gh * 0.5; body.castShadow = true; body.receiveShadow = true;
      const chab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.42, 1.15), assets.concreteMat);
      chab.position.set(0, 0.21, faceZ + 0.55);
      const gate = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.2, 0.1), assets.ironMat);
      gate.position.set(0, 1.32, faceZ + 0.05);
      // Iconic green UP India-Mark II Handpump outside!
      const hpPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.95, 6), assets.handpumpMat);
      hpPost.position.set(w * 0.3, 0.48, faceZ + 0.88);
      const hpArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.52), assets.ironMat);
      hpArm.position.set(w * 0.3, 0.88, faceZ + 1.1); hpArm.rotation.x = 0.25;
      g.add(body, chab, gate, hpPost, hpArm);
      addRooftopProps(g, w, d, gh, assets, seedIdx);
      break;
    }

    // ── 6) Traditional Old Haveli / Courtyard Facade ─────────────────────────
    case 6: {
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), assets.plasterOchre);
      body.position.y = h * 0.5; body.castShadow = true; body.receiveShadow = true;
      const arch = new THREE.Mesh(new THREE.CapsuleGeometry(1.25, 1.2, 6, 12), assets.woodMat);
      arch.scale.set(1, 1, 0.14); arch.position.set(0, 1.7, faceZ + 0.08);
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.45, 0.7), assets.brickMat);
      cornice.position.set(0, h - 0.1, faceZ + 0.2);
      const woodBalc = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 1.05, 0.9), assets.woodMat);
      woodBalc.position.set(0, 4.35, faceZ + 0.45);
      g.add(body, arch, cornice, woodBalc);
      addRooftopProps(g, w, d, h, assets, seedIdx);
      break;
    }

    // ── 7) Roadside Dhaba / Chai-Paan Tapri (tin shed + bench + bulbs!) ──────
    default: {
      const dh = 3.2;
      const back = new THREE.Mesh(new THREE.BoxGeometry(w * 0.84, dh, d * 0.62), assets.brickMat);
      back.position.set(0, dh * 0.5, -d * 0.15); back.castShadow = true;
      const tinRoof = new THREE.Mesh(new THREE.BoxGeometry(w * 0.96, 0.16, d * 0.95), assets.tinMat);
      tinRoof.position.set(0, dh + 0.12, 0.2); tinRoof.rotation.x = 0.12; tinRoof.castShadow = true;
      for (const px of [-w * 0.42, w * 0.42]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, dh, 6), assets.ironMat);
        pole.position.set(px, dh * 0.5, faceZ - 0.4); g.add(pole);
      }
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.46, 0.72), assets.woodMat);
      bench.position.set(0, 0.23, faceZ + 0.45);
      const board = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, 0.95), assets.miniBoards[3]);
      board.position.set(0, dh + 0.62, faceZ - 0.1);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 5), assets.bulbMat);
      bulb.position.set(0, dh - 0.18, faceZ - 0.35);
      g.add(back, tinRoof, bench, board, bulb);
      break;
    }
  }
  return g;
}
