import * as THREE from 'three';

export interface KennelTargetSpec {
  id: 'max' | 'luna';
  nameEn: string;
  accentHex: string;
  trimHex: string;
  worldX: number;
  worldZ: number;
  yaw: number;
  entryDistance: number;
  restOffsetZ: number;
}

export const KENNEL_SPECS: Record<'max' | 'luna', KennelTargetSpec> = {
  max: {
    id: 'max',
    nameEn: 'MAX',
    accentHex: '#b91c1c',
    trimHex: '#272930',
    worldX: -1.78,
    worldZ: -2.68,
    yaw: 0.14,
    entryDistance: 0.72,
    restOffsetZ: 0.28,
  },
  luna: {
    id: 'luna',
    nameEn: 'LUNA',
    accentHex: '#0f766e',
    trimHex: '#272930',
    worldX: 1.78,
    worldZ: -2.68,
    yaw: -0.14,
    entryDistance: 0.72,
    restOffsetZ: 0.28,
  },
};

export interface DogKennelsHandle {
  group: THREE.Group;
  getKennelWaypointsWorld: (id: 'max' | 'luna') => {
    threshold: THREE.Vector3;
    inside: THREE.Vector3;
    facingYaw: number;
  };
}

function createCedarWoodTexture(
  baseHex: string,
  grainHex: string,
  maxAnisotropy: number,
  track: <T extends { dispose: () => void }>(res: T) => T,
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  let seed = 4813;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const plankH = h / 8;
  for (let p = 0; p < 8; p++) {
    const y0 = p * plankH;
    const toneShift = (rand() - 0.5) * 14;
    ctx.fillStyle =
      toneShift > 0
        ? `rgba(255, 232, 196, ${Math.min(0.1, toneShift / 140)})`
        : `rgba(38, 18, 6, ${Math.min(0.14, -toneShift / 100)})`;
    ctx.fillRect(0, y0, w, plankH);

    // Subtle timber wood grain fibers
    ctx.strokeStyle = grainHex;
    ctx.lineWidth = 1.2;
    for (let g = 0; g < 18; g++) {
      const gy = y0 + rand() * plankH;
      ctx.globalAlpha = 0.08 + rand() * 0.12;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(
        w * 0.33,
        gy + (rand() - 0.5) * 5,
        w * 0.66,
        gy + (rand() - 0.5) * 5,
        w,
        gy + (rand() - 0.5) * 3,
      );
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Tongue-and-groove horizontal plank seam
    ctx.fillStyle = 'rgba(20, 10, 4, 0.42)';
    ctx.fillRect(0, y0 + plankH - 3, w, 3);
  }

  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createShingleRoofTexture(
  maxAnisotropy: number,
  track: <T extends { dispose: () => void }>(res: T) => T,
): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#252932';
  ctx.fillRect(0, 0, w, h);

  let seed = 9187;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const rows = 10;
  const rowH = h / rows;
  const cols = 8;
  const colW = w / cols;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let col = -1; col <= cols; col++) {
      const x = col * colW + offset;
      const shade = 34 + Math.floor(rand() * 18);
      ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 11})`;
      ctx.fillRect(x + 1, y + 1, colW - 2, rowH - 4);
    }
    ctx.fillStyle = 'rgba(10, 12, 16, 0.55)';
    ctx.fillRect(0, y + rowH - 3, w, 3);
  }

  // Asphalt slate granules
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }

  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createKennelNameplateTexture(
  label: string,
  accentHex: string,
  maxAnisotropy: number,
  track: <T extends { dispose: () => void }>(res: T) => T,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#151922';
  ctx.fillRect(0, 0, 512, 160);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.strokeStyle = '#e5b84b';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, 472, 120);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 72px "Plus Jakarta Sans", "IBM Plex Mono", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 84);

  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildSingleKennel(
  spec: KennelTargetSpec,
  cedarTex: THREE.CanvasTexture,
  roofTex: THREE.CanvasTexture,
  shadowTex: THREE.Texture,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  track: <T extends { dispose: () => void }>(res: T) => T,
): THREE.Group {
  const house = new THREE.Group();
  house.name = `k9_kennel_${spec.id}`;
  house.position.set(spec.worldX, 0, spec.worldZ);
  house.rotation.y = spec.yaw;

  const width = 0.92;
  const depth = 1.06;
  const wallH = 0.62;
  const gablePeakY = 0.98;
  const deckY = 0.04;

  const woodMat = track(
    new THREE.MeshStandardMaterial({
      map: cedarTex,
      roughness: 0.78,
      metalness: 0.03,
    }),
  );
  const darkWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1d2028,
      roughness: 0.56,
      metalness: 0.14,
    }),
  );
  const interiorWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x111319,
      roughness: 0.88,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.accentHex),
      roughness: 0.42,
      metalness: 0.12,
    }),
  );
  const roofMat = track(
    new THREE.MeshStandardMaterial({
      map: roofTex,
      roughness: 0.84,
      metalness: 0.06,
    }),
  );
  const cushionMat = track(
    new THREE.MeshPhysicalMaterial({
      color: spec.id === 'max' ? 0x3b271c : 0x263537,
      roughness: 0.88,
      sheen: 0.65,
      sheenRoughness: 0.7,
      sheenColor: new THREE.Color('#c8baa6'),
    }),
  );

  // Soft grounded floor contact shadow
  const shadowQuad = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.38, 1.52)),
    track(
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.58,
        depthWrite: false,
      }),
    ),
  );
  shadowQuad.rotation.x = -Math.PI / 2;
  shadowQuad.position.y = 0.002;
  house.add(shadowQuad);

  // Base Deck Platform (grounded flush at y = 0)
  const deck = new THREE.Mesh(track(new THREE.BoxGeometry(width + 0.06, deckY, depth + 0.06)), darkWoodMat);
  deck.position.set(0, deckY * 0.5, 0);
  deck.castShadow = !isSoftwareGl;
  deck.receiveShadow = !isSoftwareGl;
  house.add(deck);

  // Front Porch Threshold Step
  const porchStep = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.026, 0.18)), darkWoodMat);
  porchStep.position.set(0, 0.013, depth * 0.5 + 0.10);
  porchStep.receiveShadow = !isSoftwareGl;
  house.add(porchStep);

  // Interior Cushion Bedding inside the kennel
  const cushion = new THREE.Mesh(track(new THREE.BoxGeometry(width - 0.14, 0.045, depth - 0.16)), cushionMat);
  cushion.position.set(0, deckY + 0.022, -0.02);
  cushion.receiveShadow = !isSoftwareGl;
  house.add(cushion);

  // Back Wall (Gable-topped Pentagon extruded to wall thickness)
  const hw = width * 0.5;
  const hd = depth * 0.5;
  const wallT = 0.05;

  const backShape = new THREE.Shape();
  backShape.moveTo(-hw, deckY);
  backShape.lineTo(hw, deckY);
  backShape.lineTo(hw, wallH);
  backShape.lineTo(0, gablePeakY);
  backShape.lineTo(-hw, wallH);
  backShape.closePath();

  const backGeo = track(
    new THREE.ExtrudeGeometry(backShape, {
      depth: wallT,
      bevelEnabled: false,
    }),
  );
  const backWall = new THREE.Mesh(backGeo, woodMat);
  backWall.position.set(0, 0, -hd);
  backWall.castShadow = !isSoftwareGl;
  backWall.receiveShadow = !isSoftwareGl;
  house.add(backWall);

  // Dark inner back wall face so open doorway reveals a clean shadowed interior cavity
  const innerBack = new THREE.Mesh(
    track(new THREE.PlaneGeometry(width - wallT * 2, wallH - deckY)),
    interiorWoodMat,
  );
  innerBack.position.set(0, deckY + (wallH - deckY) * 0.5, -hd + wallT + 0.004);
  house.add(innerBack);

  // Front Wall built as a single open-arch polygon (left pier -> arch curve -> right pier) so doorway is 100% open!
  const doorHalfW = 0.24;
  const doorSpringY = 0.46;
  const doorArchTopY = 0.70;
  const frontShape = new THREE.Shape();
  frontShape.moveTo(-hw, deckY);
  frontShape.lineTo(-doorHalfW, deckY);
  frontShape.lineTo(-doorHalfW, doorSpringY);
  frontShape.absarc(0, doorSpringY, doorHalfW, Math.PI, 0, true);
  frontShape.lineTo(doorHalfW, deckY);
  frontShape.lineTo(hw, deckY);
  frontShape.lineTo(hw, wallH);
  frontShape.lineTo(0, gablePeakY);
  frontShape.lineTo(-hw, wallH);
  frontShape.closePath();

  const frontGeo = track(
    new THREE.ExtrudeGeometry(frontShape, {
      depth: wallT,
      bevelEnabled: false,
    }),
  );
  const frontWall = new THREE.Mesh(frontGeo, woodMat);
  frontWall.position.set(0, 0, hd - wallT);
  frontWall.castShadow = !isSoftwareGl;
  frontWall.receiveShadow = !isSoftwareGl;
  house.add(frontWall);

  // Dark Interior Lining on Side & Ceiling Panels (creates rich dark interior shadow depth!)
  const sideH = wallH - deckY;
  for (const sx of [-1, 1] as const) {
    const sideWall = new THREE.Mesh(
      track(new THREE.BoxGeometry(wallT, sideH, depth - wallT * 2)),
      woodMat,
    );
    sideWall.position.set(sx * (hw - wallT * 0.5), deckY + sideH * 0.5, 0);
    sideWall.castShadow = !isSoftwareGl;
    sideWall.receiveShadow = !isSoftwareGl;
    house.add(sideWall);

    // Corner Timber Post
    const cornerPost = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.065, sideH + 0.02, 0.065)),
      darkWoodMat,
    );
    cornerPost.position.set(sx * (hw - 0.025), deckY + sideH * 0.5, hd - 0.025);
    house.add(cornerPost);

    // Inner dark wall face
    const innerLining = new THREE.Mesh(
      track(new THREE.PlaneGeometry(depth - 0.12, sideH - 0.02)),
      interiorWoodMat,
    );
    innerLining.rotation.y = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
    innerLining.position.set(sx * (hw - wallT - 0.002), deckY + sideH * 0.5, 0);
    house.add(innerLining);
  }

  // Arched Doorway Trim Frame (dark slate arch framing + thin signature accent lip)
  const archRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(doorHalfW + 0.014, 0.018, 10, 28, Math.PI)),
    darkWoodMat,
  );
  archRing.position.set(0, doorSpringY, hd + 0.006);
  house.add(archRing);

  for (const sx of [-1, 1] as const) {
    const jambH = doorSpringY - deckY;
    const jamb = new THREE.Mesh(track(new THREE.BoxGeometry(0.038, jambH, 0.032)), darkWoodMat);
    jamb.position.set(sx * (doorHalfW + 0.014), deckY + jambH * 0.5, hd + 0.006);
    house.add(jamb);
  }

  // Sloped Gable Roof Panels with generous front/back & side overhang
  const rise = gablePeakY - wallH;
  const run = hw;
  const roofSlopeLen = Math.hypot(rise, run) + 0.14;
  const roofSlopeAngle = Math.atan2(rise, run);
  const roofDepth = depth + 0.22;

  for (const sx of [-1, 1] as const) {
    const panel = new THREE.Mesh(
      track(new THREE.BoxGeometry(roofSlopeLen, 0.042, roofDepth)),
      roofMat,
    );
    const midX = sx * (hw * 0.5 + 0.035);
    const midY = wallH + rise * 0.5 + 0.012;
    panel.position.set(midX, midY, 0.01);
    panel.rotation.z = -sx * roofSlopeAngle;
    panel.castShadow = !isSoftwareGl;
    panel.receiveShadow = !isSoftwareGl;
    house.add(panel);

    // Gable fascia trim strip along front eaves
    const fascia = new THREE.Mesh(
      track(new THREE.BoxGeometry(roofSlopeLen, 0.046, 0.022)),
      accentMat,
    );
    fascia.position.set(midX, midY - 0.002, roofDepth * 0.5 + 0.005);
    fascia.rotation.z = -sx * roofSlopeAngle;
    house.add(fascia);
  }

  // Roof Ridge Cap
  const ridge = new THREE.Mesh(track(new THREE.CylinderGeometry(0.034, 0.034, roofDepth + 0.02, 12)), darkWoodMat);
  ridge.rotation.x = Math.PI / 2;
  ridge.position.set(0, gablePeakY + 0.032, 0.01);
  house.add(ridge);

  // Engraved Front Nameplate (`MAX` / `LUNA`) centered above the doorway arch (`y = 0.785m`)
  const plateTex = createKennelNameplateTexture(spec.nameEn, spec.accentHex, maxAnisotropy, track);
  const plate = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.32, 0.10, 0.016)),
    track(
      new THREE.MeshStandardMaterial({
        map: plateTex,
        roughness: 0.36,
        metalness: 0.25,
      }),
    ),
  );
  plate.position.set(0, doorArchTopY + 0.088, hd + 0.012);
  house.add(plate);

  return house;
}

/**
 * Builds both architectural German Shepherd doghouses along the back edge of the arena
 * (`MAX` behind Kenji on -X, `LUNA` behind Maya on +X) grounded cleanly at floor `y = -0.02`.
 */
export function buildDogKennels(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  shadowTex: THREE.Texture,
  track: <T extends { dispose: () => void }>(res: T) => T,
): DogKennelsHandle {
  const group = new THREE.Group();
  group.name = 'k9_kennels_group';
  group.position.y = -0.02;

  const cedarTex = createCedarWoodTexture('#7c4d2b', '#412310', maxAnisotropy, track);
  const roofTex = createShingleRoofTexture(maxAnisotropy, track);

  const maxHouse = buildSingleKennel(
    KENNEL_SPECS.max,
    cedarTex,
    roofTex,
    shadowTex,
    maxAnisotropy,
    isSoftwareGl,
    track,
  );
  const lunaHouse = buildSingleKennel(
    KENNEL_SPECS.luna,
    cedarTex,
    roofTex,
    shadowTex,
    maxAnisotropy,
    isSoftwareGl,
    track,
  );

  group.add(maxHouse, lunaHouse);

  const getKennelWaypointsWorld = (id: 'max' | 'luna') => {
    const spec = KENNEL_SPECS[id];
    const sinY = Math.sin(spec.yaw);
    const cosY = Math.cos(spec.yaw);
    // House front faces local +Z -> rotated by yaw gives outward normal (sinY, 0, cosY)
    const threshold = new THREE.Vector3(
      spec.worldX + sinY * spec.entryDistance,
      0,
      spec.worldZ + cosY * spec.entryDistance,
    );
    const inside = new THREE.Vector3(
      spec.worldX + sinY * spec.restOffsetZ,
      0,
      spec.worldZ + cosY * spec.restOffsetZ,
    );
    return { threshold, inside, facingYaw: spec.yaw };
  };

  return { group, getKennelWaypointsWorld };
}
