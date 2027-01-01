import * as THREE from 'three';
import type {
  ActiveStudioSetId,
  DecorElementKey,
  ShowTheme,
  StudioDecorItem,
  StudioDecorState,
} from '../types/studio';
import type { LangId } from '../components/ThemeSystem';
import { createBrushedMetalTexture } from './studioTextures';
import {
  createConceptBackdropTexture,
  createDeskFrontTexture,
  createLambadaScreenTexture,
  createProductStageScreenTexture,
  createShowBackdropTexture,
  createSponsorMugTexture,
  createSponsorScreenTexture,
} from './studioBackdrops';
import { getStudioAnchorPlacements } from './showCatalog';
import { resolveDecorPlacement, type ResolvedPlacement } from './decorCatalog';
import { assetUrl } from '../utils/assetUrl';

export interface BroadcastStudioRig {
  root: THREE.Group;
  applyShowTheme: (show: ShowTheme, lang: LangId, activeSetOverride?: ActiveStudioSetId) => void;
  applyDecorState: (decor: StudioDecorState) => void;
  updateSponsorScreen: (opts: {
    visible: boolean;
    accentHex: string;
    label: string;
    tagline: string;
    logoUrl: string | null;
  }) => void;
  setThirdSeatActive: (active: boolean) => void;
  update: (dt: number, elapsedSec: number) => void;
  dispose: () => void;
}

function flipCylinderUvX(geo: THREE.BufferGeometry) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setX(i, 1 - uv.getX(i));
  }
  uv.needsUpdate = true;
}

function buildExecutiveChair(
  leatherMat: THREE.MeshStandardMaterial,
  metalMat: THREE.MeshStandardMaterial,
  x: number,
  z: number,
  rotY = 0,
): THREE.Group {
  const chair = new THREE.Group();
  chair.position.set(x, 0, z);
  chair.rotation.y = rotY;

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.44, 14), metalMat);
  stem.position.y = 0.22;
  chair.add(stem);

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.02, 16), metalMat);
  foot.position.y = 0.01;
  chair.add(foot);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.09, 0.50), leatherMat);
  seat.position.set(0, 0.45, 0.02);
  chair.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.72, 0.075), leatherMat);
  back.position.set(0, 0.86, -0.22);
  back.rotation.x = -0.09;
  chair.add(back);

  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.47, 10), leatherMat);
    rib.rotation.z = Math.PI / 2;
    rib.position.set(0, 0.62 + i * 0.145, -0.18 - i * 0.013);
    chair.add(rib);
  }

  const headRest = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.085), leatherMat);
  headRest.position.set(0, 1.24, -0.25);
  headRest.rotation.x = 0.05;
  chair.add(headRest);

  const railGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.66, 8);
  const railL = new THREE.Mesh(railGeo, metalMat);
  railL.position.set(-0.255, 0.84, -0.22);
  railL.rotation.x = -0.09;
  chair.add(railL);
  const railR = new THREE.Mesh(railGeo, metalMat);
  railR.position.set(0.255, 0.84, -0.22);
  railR.rotation.x = -0.09;
  chair.add(railR);

  return chair;
}

function buildVelvetArmchair(
  fabricMat: THREE.MeshStandardMaterial,
  woodLegMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial,
  x: number,
  z: number,
  rotY: number,
): THREE.Group {
  const chair = new THREE.Group();
  chair.position.set(x, 0, z);
  chair.rotation.y = rotY;

  // Tapered walnut legs with brass tips
  const legPositions: [number, number][] = [
    [-0.25, 0.22],
    [0.25, 0.22],
    [-0.25, -0.22],
    [0.25, -0.22],
  ];
  for (const [lx, lz] of legPositions) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.30, 8), woodLegMat);
    leg.position.set(lx, 0.15, lz);
    chair.add(leg);
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.06, 8), brassMat);
    tip.position.set(lx, 0.03, lz);
    chair.add(tip);
  }

  // Deep plush seat base + cushion (top sits ~0.41m matching talk_lounge anchor elevation)
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.62), fabricMat);
  base.position.set(0, 0.32, 0);
  chair.add(base);

  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.09, 0.54), fabricMat);
  cushion.position.set(0, 0.41, 0.03);
  chair.add(cushion);

  // Curved enveloping velvet backrest
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.54, 0.13), fabricMat);
  back.position.set(0, 0.68, -0.25);
  back.rotation.x = -0.14;
  chair.add(back);

  const backCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.66, 12), fabricMat);
  backCrest.rotation.z = Math.PI / 2;
  backCrest.position.set(0, 0.94, -0.28);
  chair.add(backCrest);

  // Sculpted wide low armrests clear of elbow gestures
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.24, 0.56), fabricMat);
    arm.position.set(side * 0.33, 0.52, -0.02);
    chair.add(arm);
    const armCap = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.56, 10), fabricMat);
    armCap.rotation.x = Math.PI / 2;
    armCap.position.set(side * 0.33, 0.64, -0.02);
    chair.add(armCap);
  }

  return chair;
}

function buildDeskMic(
  x: number,
  y: number,
  z: number,
  angleY: number,
  metalMat: THREE.MeshStandardMaterial,
  heightScale = 1.0,
): THREE.Group {
  const mic = new THREE.Group();
  mic.position.set(x, y, z);
  mic.rotation.y = angleY;

  const baseMat = new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.42, metalness: 0.65 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.05, 0.018, 16), baseMat);
  base.position.y = 0.009;
  mic.add(base);

  const neckLen = 0.24 * heightScale;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.006, neckLen, 8), metalMat);
  neck.position.set(0, neckLen / 2, -0.025 * heightScale);
  neck.rotation.x = -0.28;
  mic.add(neck);

  const capsule = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.032, 6, 10), baseMat);
  capsule.position.set(0, neckLen - 0.01, -0.068 * heightScale);
  capsule.rotation.x = -0.82;
  mic.add(capsule);

  return mic;
}

function buildScriptTablet(
  x: number,
  y: number,
  z: number,
  angleY: number,
  ledMat: THREE.MeshBasicMaterial,
): THREE.Group {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = angleY;

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1a2029, roughness: 0.35, metalness: 0.72 });
  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.01, 0.17), bodyMat);
  tablet.rotation.x = -0.08;
  grp.add(tablet);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.215, 0.145),
    new THREE.MeshBasicMaterial({ color: 0x1e293b }),
  );
  screen.rotation.x = -Math.PI / 2 - 0.08;
  screen.position.y = 0.0062;
  grp.add(screen);

  const card = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 0.005, 0.11),
    new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.82 }),
  );
  card.position.set(-0.18, 0.004, 0.01);
  card.rotation.y = 0.14;
  grp.add(card);

  const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.008), ledMat);
  bar.rotation.x = -Math.PI / 2 - 0.08;
  bar.position.set(0, 0.007, -0.045);
  grp.add(bar);

  return grp;
}

function buildStudioPlant(x: number, z: number, scale = 1.0): THREE.Group {
  const plant = new THREE.Group();
  plant.position.set(x, 0, z);
  plant.scale.setScalar(scale);

  const potMat = new THREE.MeshStandardMaterial({ color: 0xe6e1d6, roughness: 0.72, metalness: 0.04 });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.44, 16), potMat);
  pot.position.y = 0.22;
  plant.add(pot);

  const soil = new THREE.Mesh(
    new THREE.CircleGeometry(0.20, 14),
    new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.95 }),
  );
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.442;
  plant.add(soil);

  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4b3b2a, roughness: 0.9 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.036, 0.86, 8), stemMat);
  trunk.position.y = 0.82;
  plant.add(trunk);

  const leafColors = [0x2f6a44, 0x3d7d52, 0x265839];
  const clusters: [number, number, number, number][] = [
    [0, 1.38, 0, 0.28],
    [-0.18, 1.24, 0.12, 0.22],
    [0.20, 1.20, -0.10, 0.23],
    [0.08, 1.56, 0.06, 0.20],
    [-0.12, 1.46, -0.12, 0.19],
    [0.14, 1.36, 0.16, 0.18],
  ];
  clusters.forEach(([cx, cy, cz, r], i) => {
    const leaf = new THREE.Mesh(
      new THREE.DodecahedronGeometry(r, 1),
      new THREE.MeshStandardMaterial({ color: leafColors[i % leafColors.length], roughness: 0.78 }),
    );
    leaf.position.set(cx, cy, cz);
    leaf.scale.set(1.0, 0.82, 1.0);
    plant.add(leaf);
  });

  return plant;
}

function buildFloorLamp(
  x: number,
  z: number,
  brassMat: THREE.MeshStandardMaterial,
  shadeMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const lamp = new THREE.Group();
  lamp.position.set(x, 0, z);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.20, 0.03, 18), brassMat);
  base.position.y = 0.015;
  lamp.add(base);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 1.58, 10), brassMat);
  pole.position.y = 0.80;
  lamp.add(pole);

  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.34, 20, 1, true), shadeMat);
  shade.position.y = 1.62;
  lamp.add(shade);

  const bulbGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffefc2 }),
  );
  bulbGlow.position.y = 1.60;
  lamp.add(bulbGlow);

  return lamp;
}

/**
 * Builds the distinct 3D studio locations inside NOUB Studio (including A, C, and Extended Stage E):
 *  - curved_news   (panoramic curved LED newsroom + smoked-glass desk)
 *  - weather_glass (daylight glass skyline atrium + oak-slat desk + plants)
 *  - sports_arena  (overhead parabolic stadium ribs + angled neon sports desk + wing monitors)
 *  - talk_lounge   (warm walnut slat wall + velvet armchairs + circular marble coffee table + floor lamps)
 *  - tech_lab      (minimalist white/cyan keynote stage + glowing overhead halo + translucent holo fins)
 * Plus a shared 4B Smart Passenger Transport sponsor side-totem screen visible in wide/hero framing.
 */
export function buildBroadcastStudio(
  initialShow: ShowTheme,
  maxAnisotropy: number,
  lang: LangId = 'ar',
): BroadcastStudioRig {
  const root = new THREE.Group();
  root.name = 'noub_studio';

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  const brushed = createBrushedMetalTexture(Math.min(8, maxAnisotropy));
  track(brushed.map);
  track(brushed.roughnessMap);

  const metalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xd0d6e0,
      map: brushed.map,
      roughnessMap: brushed.roughnessMap,
      roughness: 0.32,
      metalness: 0.88,
    }),
  );

  const darkMetalMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1b222c,
      roughness: 0.36,
      metalness: 0.82,
    }),
  );

  const goldTrimMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(initialShow.accentHex),
      roughness: 0.28,
      metalness: 0.86,
    }),
  );

  const ledAccentMat = track(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(initialShow.deskLedHex),
    }),
  );

  const darkWoodMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x261a12,
      roughness: 0.54,
      metalness: 0.08,
    }),
  );

  const warmOakMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x8e6946,
      roughness: 0.56,
      metalness: 0.04,
    }),
  );

  const deskGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b121c,
      roughness: 0.14,
      metalness: 0.24,
      reflectivity: 0.85,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
    }),
  );

  const frostedWhiteMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0xeaf0f6,
      roughness: 0.24,
      metalness: 0.08,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    }),
  );

  const leatherMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x181c24,
      roughness: 0.62,
      metalness: 0.08,
    }),
  );

  const floorMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0d131d,
      roughness: 0.28,
      metalness: 0.36,
    }),
  );

  // Shared studio textures swapped dynamically per show
  let currentBackdropTex = createShowBackdropTexture(initialShow, maxAnisotropy, lang);
  const sharedWallMat = track(
    new THREE.MeshBasicMaterial({
      map: currentBackdropTex,
      side: THREE.BackSide,
    }),
  );
  const sharedFlatScreenMat = track(
    new THREE.MeshBasicMaterial({
      map: currentBackdropTex,
    }),
  );

  let currentDeskTex = createDeskFrontTexture(initialShow, maxAnisotropy);
  const deskFrontMat = track(
    new THREE.MeshStandardMaterial({
      map: currentDeskTex,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: currentDeskTex,
      emissiveIntensity: 0.62,
      roughness: 0.32,
      metalness: 0.22,
    }),
  );

  // Shared 4B-branded studio coffee mug material (swapped when real 4B logo finishes loading)
  let currentMugTex = createSponsorMugTexture(maxAnisotropy, null);
  const sponsorMugMat = track(
    new THREE.MeshStandardMaterial({
      map: currentMugTex,
      color: 0xffffff,
      roughness: 0.22,
      metalness: 0.06,
    }),
  );
  const mugInnerMat = track(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.04 }),
  );
  const mugCoffeeMat = track(
    new THREE.MeshStandardMaterial({ color: 0x2f1b10, roughness: 0.14, metalness: 0.08 }),
  );
  const buildBrandedMug = (x: number, y: number, z: number, rotY = 0, scale = 1): THREE.Group => {
    const grp = new THREE.Group();
    grp.position.set(x, y, z);
    grp.rotation.y = rotY;
    grp.scale.setScalar(scale);

    const body = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.036, 0.032, 0.092, 22, 1, true)),
      sponsorMugMat,
    );
    body.position.y = 0.046;
    body.rotation.y = -Math.PI / 2;
    grp.add(body);

    const inner = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.033, 0.03, 0.088, 18, 1, true)),
      mugInnerMat,
    );
    inner.material = mugInnerMat;
    inner.position.y = 0.046;
    grp.add(inner);

    const bottom = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 18)),
      mugInnerMat,
    );
    bottom.position.y = 0.004;
    grp.add(bottom);

    const coffee = new THREE.Mesh(track(new THREE.CircleGeometry(0.032, 18)), mugCoffeeMat);
    coffee.rotation.x = -Math.PI / 2;
    coffee.position.y = 0.081;
    grp.add(coffee);

    const handle = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.022, 0.0048, 8, 16, Math.PI * 1.15)),
      mugInnerMat,
    );
    handle.position.set(0.034, 0.047, 0);
    handle.rotation.z = -Math.PI * 0.58;
    grp.add(handle);

    return grp;
  };

  // Shared wide studio base floor (colors smoothly per layout!)
  const floor = new THREE.Mesh(track(new THREE.CircleGeometry(11, 56)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  root.add(floor);

  const deskZ = 0.56;
  const deskH = 0.80;

  const makeEmptyBucket = (): Record<DecorElementKey, THREE.Object3D[]> => ({
    desk: [],
    chairs: [],
    mainScreen: [],
    sideScreens: [],
    bookcase: [],
    plants: [],
    lamps: [],
    mugs: [],
    micsTablets: [],
    productStage: [],
  });
  const setBuckets: Record<ActiveStudioSetId, Record<DecorElementKey, THREE.Object3D[]>> = {
    curved_news: makeEmptyBucket(),
    weather_glass: makeEmptyBucket(),
    sports_arena: makeEmptyBucket(),
    talk_lounge: makeEmptyBucket(),
    tech_lab: makeEmptyBucket(),
    daylight_loft: makeEmptyBucket(),
    brand_demo_stage: makeEmptyBucket(),
    extended_stage: makeEmptyBucket(),
  };
  const tag = <T extends THREE.Object3D>(
    setId: ActiveStudioSetId,
    key: DecorElementKey,
    obj: T,
  ): T => {
    setBuckets[setId][key].push(obj);
    return obj;
  };

  // ===========================================================================
  // SET 1: curved_news — Classic Panoramic Curved LED Newsroom
  // ===========================================================================
  const setCurvedNews = new THREE.Group();
  setCurvedNews.name = 'set_curved_news';
  root.add(setCurvedNews);
  {
    const riser = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.85, 2.95, 0.025, 48)),
      track(new THREE.MeshStandardMaterial({ color: 0x131a26, roughness: 0.38, metalness: 0.28 })),
    );
    riser.position.set(0, -0.01, -0.1);
    setCurvedNews.add(riser);

    const floorLed = new THREE.Mesh(track(new THREE.TorusGeometry(2.91, 0.014, 8, 64)), ledAccentMat);
    floorLed.rotation.x = Math.PI / 2;
    floorLed.position.set(0, 0.004, -0.1);
    setCurvedNews.add(floorLed);

    const wallR = 4.65;
    const wallH = 3.55;
    const wallArc = Math.PI * 0.72;
    const wallGeo = track(
      new THREE.CylinderGeometry(wallR, wallR, wallH, 64, 1, true, Math.PI - wallArc / 2, wallArc),
    );
    flipCylinderUvX(wallGeo);
    const ledWall = new THREE.Mesh(wallGeo, sharedWallMat);
    ledWall.position.set(0, wallH / 2 - 0.02, 0.45);
    setCurvedNews.add(tag('curved_news', 'mainScreen', ledWall));

    const bezelGeo = track(new THREE.TorusGeometry(wallR - 0.02, 0.032, 8, 64, wallArc));
    const topBezel = new THREE.Mesh(bezelGeo, metalMat);
    topBezel.rotation.x = Math.PI / 2;
    topBezel.rotation.z = -Math.PI / 2 - wallArc / 2;
    topBezel.position.set(0, wallH - 0.02, 0.45);
    setCurvedNews.add(topBezel);

    const botBezel = new THREE.Mesh(bezelGeo, metalMat);
    botBezel.rotation.x = Math.PI / 2;
    botBezel.rotation.z = -Math.PI / 2 - wallArc / 2;
    botBezel.position.set(0, 0.04, 0.45);
    setCurvedNews.add(botBezel);

    const wallLedGeo = track(new THREE.TorusGeometry(wallR - 0.045, 0.014, 8, 64, wallArc));
    const wallTopLed = new THREE.Mesh(wallLedGeo, ledAccentMat);
    wallTopLed.rotation.x = Math.PI / 2;
    wallTopLed.rotation.z = -Math.PI / 2 - wallArc / 2;
    wallTopLed.position.set(0, wallH - 0.06, 0.45);
    setCurvedNews.add(wallTopLed);

    const wallBotLed = new THREE.Mesh(wallLedGeo, ledAccentMat);
    wallBotLed.rotation.x = Math.PI / 2;
    wallBotLed.rotation.z = -Math.PI / 2 - wallArc / 2;
    wallBotLed.position.set(0, 0.09, 0.45);
    setCurvedNews.add(wallBotLed);

    for (const frac of [-0.46, -0.22, 0.22, 0.46]) {
      const theta = Math.PI + frac * wallArc;
      const cx = Math.sin(theta) * (wallR - 0.05);
      const cz = 0.45 + Math.cos(theta) * (wallR - 0.05);
      const col = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, wallH + 0.1, 0.085)), metalMat);
      col.position.set(cx, wallH / 2 - 0.02, cz);
      col.lookAt(0, wallH / 2 - 0.02, 0.45);
      setCurvedNews.add(col);
    }

    // Curved Smoked-Glass Executive Anchor Desk
    const deskW = 2.68;
    const deskShape = new THREE.Shape();
    deskShape.moveTo(-deskW / 2, -0.34);
    deskShape.quadraticCurveTo(0, 0.14, deskW / 2, -0.34);
    deskShape.lineTo(deskW / 2 + 0.06, 0.18);
    deskShape.quadraticCurveTo(0, 0.48, -deskW / 2 - 0.06, 0.18);
    deskShape.closePath();

    const deskTopGeo = track(
      new THREE.ExtrudeGeometry(deskShape, {
        depth: 0.048,
        bevelEnabled: true,
        bevelThickness: 0.012,
        bevelSize: 0.012,
        bevelSegments: 2,
      }),
    );
    const deskTop = new THREE.Mesh(deskTopGeo, deskGlassMat);
    deskTop.rotation.x = Math.PI / 2;
    deskTop.position.set(0, deskH + 0.018, deskZ + 0.02);
    setCurvedNews.add(tag('curved_news', 'desk', deskTop));

    const frontCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.32, 0, deskZ - 0.04),
      new THREE.Vector3(-0.75, 0, deskZ + 0.24),
      new THREE.Vector3(0, 0, deskZ + 0.34),
      new THREE.Vector3(0.75, 0, deskZ + 0.24),
      new THREE.Vector3(1.32, 0, deskZ - 0.04),
    ]);
    const trimGeo = track(new THREE.TubeGeometry(frontCurve, 40, 0.014, 8, false));
    const topTrim = new THREE.Mesh(trimGeo, goldTrimMat);
    topTrim.position.y = deskH - 0.02;
    setCurvedNews.add(tag('curved_news', 'desk', topTrim));
    const ledRail = new THREE.Mesh(trimGeo, ledAccentMat);
    ledRail.position.y = deskH - 0.048;
    setCurvedNews.add(tag('curved_news', 'desk', ledRail));
    const botLedRail = new THREE.Mesh(trimGeo, ledAccentMat);
    botLedRail.position.y = 0.06;
    setCurvedNews.add(tag('curved_news', 'desk', botLedRail));

    const frontSegGeo = track(
      new THREE.CylinderGeometry(1.72, 1.66, deskH - 0.04, 48, 1, true, -0.82, 1.64),
    );
    const deskFront = new THREE.Mesh(frontSegGeo, deskFrontMat);
    deskFront.position.set(0, (deskH - 0.04) / 2, deskZ - 1.38);
    setCurvedNews.add(tag('curved_news', 'desk', deskFront));

    const backing = new THREE.Mesh(track(new THREE.BoxGeometry(2.58, deskH - 0.06, 0.34)), darkWoodMat);
    backing.position.set(0, (deskH - 0.06) / 2, deskZ + 0.04);
    setCurvedNews.add(tag('curved_news', 'desk', backing));

    setCurvedNews.add(tag('curved_news', 'micsTablets', buildDeskMic(-0.26, deskH + 0.015, deskZ - 0.02, 0.48, metalMat)));
    setCurvedNews.add(tag('curved_news', 'micsTablets', buildDeskMic(0.26, deskH + 0.015, deskZ - 0.02, -0.48, metalMat)));
    setCurvedNews.add(tag('curved_news', 'micsTablets', buildScriptTablet(-0.62, deskH + 0.012, deskZ - 0.14, 0.14, ledAccentMat)));
    setCurvedNews.add(tag('curved_news', 'micsTablets', buildScriptTablet(0.62, deskH + 0.012, deskZ - 0.14, -0.14, ledAccentMat)));

    setCurvedNews.add(tag('curved_news', 'mugs', buildBrandedMug(-0.92, deskH + 0.022, deskZ - 0.12, -0.35)));
    setCurvedNews.add(tag('curved_news', 'mugs', buildBrandedMug(0.92, deskH + 0.022, deskZ - 0.12, 0.35)));

    setCurvedNews.add(tag('curved_news', 'chairs', buildExecutiveChair(leatherMat, metalMat, -0.62, -0.02, 0.14)));
    setCurvedNews.add(tag('curved_news', 'chairs', buildExecutiveChair(leatherMat, metalMat, 0.62, -0.02, -0.14)));

    for (const lx of [-1.45, 0, 1.45]) {
      const bar = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.88, 0.045, 0.18)),
        track(new THREE.MeshBasicMaterial({ color: 0xf8fafc })),
      );
      bar.position.set(lx, 2.95, 0.6);
      bar.rotation.x = 0.25;
      setCurvedNews.add(tag('curved_news', 'lamps', bar));
    }
  }

  // ===========================================================================
  // SET 2: weather_glass — Bright Daylight Skyline Glass Atrium
  // ===========================================================================
  const setWeatherGlass = new THREE.Group();
  setWeatherGlass.name = 'set_weather_glass';
  root.add(setWeatherGlass);
  {
    const woodDeck = new THREE.Mesh(
      track(new THREE.CylinderGeometry(3.2, 3.3, 0.03, 48)),
      track(new THREE.MeshStandardMaterial({ color: 0x6f553c, roughness: 0.62, metalness: 0.04 })),
    );
    woodDeck.position.set(0, -0.008, -0.08);
    setWeatherGlass.add(woodDeck);

    // Panoramic open sky backdrop behind glass mullions
    const skyR = 4.9;
    const skyH = 4.1;
    const skyArc = Math.PI * 0.78;
    const skyGeo = track(
      new THREE.CylinderGeometry(skyR, skyR, skyH, 56, 1, true, Math.PI - skyArc / 2, skyArc),
    );
    flipCylinderUvX(skyGeo);
    const skyWall = new THREE.Mesh(skyGeo, sharedWallMat);
    skyWall.position.set(0, skyH / 2 - 0.02, 0.35);
    setWeatherGlass.add(tag('weather_glass', 'mainScreen', skyWall));

    // Bright champagne-steel atrium mullions offset from center so NOUB Studio stays unobstructed
    const mullionMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.78 }));
    for (const i of [-3.1, -2.05, -1.0, 1.0, 2.05, 3.1]) {
      const theta = Math.PI + (i / 6.5) * skyArc;
      const mx = Math.sin(theta) * (skyR - 0.25);
      const mz = 0.35 + Math.cos(theta) * (skyR - 0.25);
      const mullion = new THREE.Mesh(track(new THREE.BoxGeometry(0.085, skyH, 0.14)), mullionMat);
      mullion.position.set(mx, skyH / 2 - 0.02, mz);
      mullion.lookAt(0, skyH / 2 - 0.02, 0.35);
      setWeatherGlass.add(tag('weather_glass', 'bookcase', mullion));
    }
    for (const ty of [0.92, 2.55, 3.85]) {
      const transGeo = track(new THREE.TorusGeometry(skyR - 0.25, 0.04, 8, 56, skyArc));
      const trans = new THREE.Mesh(transGeo, mullionMat);
      trans.rotation.x = Math.PI / 2;
      trans.rotation.z = -Math.PI / 2 - skyArc / 2;
      trans.position.set(0, ty, 0.35);
      setWeatherGlass.add(tag('weather_glass', 'bookcase', trans));
    }

    // Light oak-slat & white quartz morning/weather desk
    const deskTop = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.65, 0.06, 0.76)),
      frostedWhiteMat,
    );
    deskTop.position.set(0, deskH + 0.015, deskZ + 0.06);
    setWeatherGlass.add(tag('weather_glass', 'desk', deskTop));

    const deskBody = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.50, deskH - 0.02, 0.56)),
      warmOakMat,
    );
    deskBody.position.set(0, (deskH - 0.02) / 2, deskZ + 0.06);
    setWeatherGlass.add(tag('weather_glass', 'desk', deskBody));

    // Architectural vertical oak slats across front facade
    for (let i = -11; i <= 11; i++) {
      const slat = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.055, deskH - 0.14, 0.04)),
        darkWoodMat,
      );
      slat.position.set(i * 0.105, deskH / 2, deskZ + 0.35);
      setWeatherGlass.add(tag('weather_glass', 'desk', slat));
    }
    const frontEmblem = new THREE.Mesh(track(new THREE.PlaneGeometry(1.15, 0.28)), deskFrontMat);
    frontEmblem.position.set(0, deskH - 0.20, deskZ + 0.38);
    setWeatherGlass.add(tag('weather_glass', 'desk', frontEmblem));

    setWeatherGlass.add(tag('weather_glass', 'micsTablets', buildDeskMic(-0.26, deskH + 0.045, deskZ - 0.04, 0.45, metalMat)));
    setWeatherGlass.add(tag('weather_glass', 'micsTablets', buildDeskMic(0.26, deskH + 0.045, deskZ - 0.04, -0.45, metalMat)));
    setWeatherGlass.add(tag('weather_glass', 'micsTablets', buildScriptTablet(-0.62, deskH + 0.045, deskZ - 0.12, 0.12, ledAccentMat)));
    setWeatherGlass.add(tag('weather_glass', 'micsTablets', buildScriptTablet(0.62, deskH + 0.045, deskZ - 0.12, -0.12, ledAccentMat)));
    setWeatherGlass.add(tag('weather_glass', 'mugs', buildBrandedMug(-0.92, deskH + 0.045, deskZ - 0.10, -0.35)));
    setWeatherGlass.add(tag('weather_glass', 'mugs', buildBrandedMug(0.92, deskH + 0.045, deskZ - 0.10, 0.35)));

    const ivoryLeather = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.04 }));
    setWeatherGlass.add(tag('weather_glass', 'chairs', buildExecutiveChair(ivoryLeather, metalMat, -0.62, -0.02, 0.14)));
    setWeatherGlass.add(tag('weather_glass', 'chairs', buildExecutiveChair(ivoryLeather, metalMat, 0.62, -0.02, -0.14)));

    // Lush architectural studio plants placed clear of the 4B sponsor totem
    setWeatherGlass.add(tag('weather_glass', 'plants', buildStudioPlant(-2.68, -1.65, 1.08)));
    setWeatherGlass.add(tag('weather_glass', 'plants', buildStudioPlant(2.35, -1.15, 1.05)));
    setWeatherGlass.add(tag('weather_glass', 'plants', buildStudioPlant(1.95, 0.65, 0.72)));

    // Floating side weather radar monitor on the right wing
    const wingFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.22, 0.88, 0.05)), mullionMat);
    wingFrame.position.set(2.05, 1.55, -0.82);
    wingFrame.rotation.y = -0.42;
    setWeatherGlass.add(tag('weather_glass', 'sideScreens', wingFrame));
    const wingScr = new THREE.Mesh(track(new THREE.PlaneGeometry(1.12, 0.78)), sharedFlatScreenMat);
    wingScr.position.set(2.025, 1.55, -0.785);
    wingScr.rotation.y = -0.42;
    setWeatherGlass.add(tag('weather_glass', 'sideScreens', wingScr));
  }

  // ===========================================================================
  // SET 3: sports_arena — Stadium Ribs + Angled Neon Desk + Dual Wing Screens
  // ===========================================================================
  const setSportsArena = new THREE.Group();
  setSportsArena.name = 'set_sports_arena';
  root.add(setSportsArena);
  {
    const arenaFloor = new THREE.Mesh(
      track(new THREE.CylinderGeometry(3.05, 3.25, 0.04, 8)),
      track(new THREE.MeshStandardMaterial({ color: 0x0b1f18, roughness: 0.25, metalness: 0.45 })),
    );
    arenaFloor.position.set(0, -0.015, 0);
    setSportsArena.add(arenaFloor);

    const floorRing = new THREE.Mesh(track(new THREE.TorusGeometry(3.0, 0.025, 8, 8)), ledAccentMat);
    floorRing.rotation.x = Math.PI / 2;
    floorRing.position.set(0, 0.01, 0);
    setSportsArena.add(floorRing);

    const backR = 4.6;
    const backH = 3.6;
    const backArc = Math.PI * 0.70;
    const backGeo = track(
      new THREE.CylinderGeometry(backR, backR, backH, 48, 1, true, Math.PI - backArc / 2, backArc),
    );
    flipCylinderUvX(backGeo);
    const backWall = new THREE.Mesh(backGeo, sharedWallMat);
    backWall.position.set(0, backH / 2 - 0.02, 0.4);
    setSportsArena.add(tag('sports_arena', 'mainScreen', backWall));

    // Sweeping parabolic overhead stadium rib arches
    for (let i = 0; i < 4; i++) {
      const z = -1.6 + i * 0.95;
      const arch = new THREE.Mesh(
        track(new THREE.TorusGeometry(3.55 - i * 0.14, 0.065, 8, 40, Math.PI)),
        darkMetalMat,
      );
      arch.position.set(0, 0.12, z);
      setSportsArena.add(arch);

      const archLed = new THREE.Mesh(
        track(new THREE.TorusGeometry(3.48 - i * 0.14, 0.016, 6, 40, Math.PI)),
        ledAccentMat,
      );
      archLed.position.set(0, 0.12, z + 0.04);
      setSportsArena.add(archLed);
    }

    // Sharp angled sports desk with bold neon side rails
    const topDeck = new THREE.Mesh(track(new THREE.BoxGeometry(2.74, 0.055, 0.82)), deskGlassMat);
    topDeck.position.set(0, deskH + 0.018, deskZ + 0.08);
    setSportsArena.add(tag('sports_arena', 'desk', topDeck));

    const centerFacet = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, deskH - 0.04, 0.56)), darkMetalMat);
    centerFacet.position.set(0, (deskH - 0.04) / 2, deskZ + 0.12);
    setSportsArena.add(tag('sports_arena', 'desk', centerFacet));

    const frontFace = new THREE.Mesh(track(new THREE.PlaneGeometry(1.64, 0.42)), deskFrontMat);
    frontFace.position.set(0, deskH - 0.24, deskZ + 0.405);
    setSportsArena.add(tag('sports_arena', 'desk', frontFace));

    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, deskH - 0.06, 0.52)), darkMetalMat);
      wing.position.set(side * 1.05, (deskH - 0.06) / 2, deskZ - 0.02);
      wing.rotation.y = side * -0.45;
      setSportsArena.add(tag('sports_arena', 'desk', wing));

      const slash = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, deskH + 0.02, 0.04)), ledAccentMat);
      slash.position.set(side * 0.87, deskH / 2, deskZ + 0.41);
      slash.rotation.z = side * -0.18;
      setSportsArena.add(tag('sports_arena', 'desk', slash));

      // Floating angled wing LED monitor flanking the anchors
      const mFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 0.78, 0.05)), darkMetalMat);
      mFrame.position.set(side * 2.18, 1.56, -0.82);
      mFrame.rotation.y = side * -0.48;
      setSportsArena.add(tag('sports_arena', 'sideScreens', mFrame));

      const mScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(1.08, 0.68)), sharedFlatScreenMat);
      mScreen.position.set(side * 2.155, 1.56, -0.785);
      mScreen.rotation.y = side * -0.48;
      setSportsArena.add(tag('sports_arena', 'sideScreens', mScreen));
    }

    setSportsArena.add(tag('sports_arena', 'micsTablets', buildDeskMic(-0.26, deskH + 0.042, deskZ - 0.04, 0.45, metalMat)));
    setSportsArena.add(tag('sports_arena', 'micsTablets', buildDeskMic(0.26, deskH + 0.042, deskZ - 0.04, -0.45, metalMat)));
    setSportsArena.add(tag('sports_arena', 'micsTablets', buildScriptTablet(-0.62, deskH + 0.042, deskZ - 0.14, 0.14, ledAccentMat)));
    setSportsArena.add(tag('sports_arena', 'micsTablets', buildScriptTablet(0.62, deskH + 0.042, deskZ - 0.14, -0.14, ledAccentMat)));
    setSportsArena.add(tag('sports_arena', 'mugs', buildBrandedMug(-0.92, deskH + 0.044, deskZ - 0.12, -0.35)));
    setSportsArena.add(tag('sports_arena', 'mugs', buildBrandedMug(0.92, deskH + 0.044, deskZ - 0.12, 0.35)));

    setSportsArena.add(tag('sports_arena', 'chairs', buildExecutiveChair(leatherMat, metalMat, -0.62, -0.02, 0.14)));
    setSportsArena.add(tag('sports_arena', 'chairs', buildExecutiveChair(leatherMat, metalMat, 0.62, -0.02, -0.14)));
  }

  // ===========================================================================
  // SET 4: talk_lounge — Cozy Luxury Salon + Velvet Armchairs + Marble Coffee Table
  // ===========================================================================
  const setTalkLounge = new THREE.Group();
  setTalkLounge.name = 'set_talk_lounge';
  root.add(setTalkLounge);
  {
    // Warm circular woven salon rug
    const rug = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.35, 2.38, 0.022, 48)),
      track(new THREE.MeshStandardMaterial({ color: 0x3a2e28, roughness: 0.94, metalness: 0.02 })),
    );
    rug.position.set(0, -0.008, 0.12);
    setTalkLounge.add(rug);

    // Warm architectural walnut curved wall
    const wallR = 4.25;
    const wallH = 3.45;
    const wallArc = Math.PI * 0.72;
    const woodWallGeo = track(
      new THREE.CylinderGeometry(wallR, wallR, wallH, 48, 1, true, Math.PI - wallArc / 2, wallArc),
    );
    const woodWall = new THREE.Mesh(
      woodWallGeo,
      track(new THREE.MeshStandardMaterial({ color: 0x2a1d17, roughness: 0.74, metalness: 0.06, side: THREE.BackSide })),
    );
    woodWall.position.set(0, wallH / 2 - 0.02, 0.55);
    setTalkLounge.add(woodWall);

    // Vertical acoustic walnut slats wrapping behind the lounge
    for (let i = -14; i <= 14; i++) {
      if (Math.abs(i) < 7) continue; // open center window for framed TV backdrop
      const theta = Math.PI + (i / 30) * wallArc;
      const sx = Math.sin(theta) * (wallR - 0.06);
      const sz = 0.55 + Math.cos(theta) * (wallR - 0.06);
      const slat = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, wallH, 0.08)), warmOakMat);
      slat.position.set(sx, wallH / 2 - 0.02, sz);
      slat.lookAt(0, wallH / 2 - 0.02, 0.55);
      setTalkLounge.add(tag('talk_lounge', 'bookcase', slat));
    }

    // Large framed studio lounge LED screen behind the hosts
    const frameW = 3.55;
    const frameH = 1.98;
    const frameBox = new THREE.Mesh(track(new THREE.BoxGeometry(frameW + 0.18, frameH + 0.18, 0.10)), goldTrimMat);
    frameBox.position.set(0, 1.56, -2.55);
    setTalkLounge.add(tag('talk_lounge', 'mainScreen', frameBox));

    const screenMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(frameW, frameH)), sharedFlatScreenMat);
    screenMesh.position.set(0, 1.56, -2.49);
    setTalkLounge.add(tag('talk_lounge', 'mainScreen', screenMesh));

    // Two plush velvet lounge armchairs matching anchorRig talk_lounge seat height (-0.36 / -0.38)
    const velvetMat = track(new THREE.MeshStandardMaterial({ color: 0x3b2a4a, roughness: 0.88, metalness: 0.04 }));
    setTalkLounge.add(tag('talk_lounge', 'chairs', buildVelvetArmchair(velvetMat, darkWoodMat, goldTrimMat, -0.62, -0.02, 0.16)));
    setTalkLounge.add(tag('talk_lounge', 'chairs', buildVelvetArmchair(velvetMat, darkWoodMat, goldTrimMat, 0.62, -0.02, -0.16)));

    // Low circular marble & brass coffee table (leaves anchor waist & gestures beautifully visible!)
    const tableH = 0.44;
    const tableZ = 0.72;
    const marbleMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xf1ece3,
        roughness: 0.22,
        metalness: 0.06,
        clearcoat: 0.7,
        clearcoatRoughness: 0.16,
      }),
    );
    const tableTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.56, 0.56, 0.042, 32)), marbleMat);
    tableTop.position.set(0, tableH, tableZ);
    setTalkLounge.add(tag('talk_lounge', 'desk', tableTop));

    const tableRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.56, 0.012, 8, 40)), goldTrimMat);
    tableRim.rotation.x = Math.PI / 2;
    tableRim.position.set(0, tableH - 0.01, tableZ);
    setTalkLounge.add(tag('talk_lounge', 'desk', tableRim));

    const tableBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.30, tableH - 0.02, 24)), darkMetalMat);
    tableBase.position.set(0, (tableH - 0.02) / 2, tableZ);
    setTalkLounge.add(tag('talk_lounge', 'desk', tableBase));

    // Compact table props: 4B-branded ceramic coffee mugs, saucer & stacked art books
    const cupMat = track(new THREE.MeshStandardMaterial({ color: 0xf7f2e8, roughness: 0.28 }));
    for (const cx of [-0.26, 0.26]) {
      const saucer = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.052, 0.01, 16)), cupMat);
      saucer.position.set(cx, tableH + 0.026, tableZ - 0.06);
      setTalkLounge.add(tag('talk_lounge', 'mugs', saucer));
      setTalkLounge.add(tag('talk_lounge', 'mugs', buildBrandedMug(cx, tableH + 0.031, tableZ - 0.06, cx < 0 ? -0.3 : 0.3, 0.85)));
    }
    const book = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.26, 0.026, 0.19)),
      track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })),
    );
    book.position.set(0, tableH + 0.034, tableZ + 0.04);
    book.rotation.y = 0.22;
    setTalkLounge.add(tag('talk_lounge', 'productStage', book));

    setTalkLounge.add(tag('talk_lounge', 'micsTablets', buildDeskMic(-0.18, tableH + 0.02, tableZ - 0.26, 0.35, goldTrimMat, 0.78)));
    setTalkLounge.add(tag('talk_lounge', 'micsTablets', buildDeskMic(0.18, tableH + 0.02, tableZ - 0.26, -0.35, goldTrimMat, 0.78)));

    // Warm architectural glowing floor lamps + indoor plants framing the salon
    const shadeMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfff0cc,
        emissive: new THREE.Color(0xffd27d),
        emissiveIntensity: 0.65,
        roughness: 0.85,
        side: THREE.DoubleSide,
      }),
    );
    setTalkLounge.add(tag('talk_lounge', 'lamps', buildFloorLamp(-1.55, -1.58, goldTrimMat, shadeMat)));
    setTalkLounge.add(tag('talk_lounge', 'lamps', buildFloorLamp(1.55, -1.58, goldTrimMat, shadeMat)));
    setTalkLounge.add(tag('talk_lounge', 'plants', buildStudioPlant(-2.68, -1.55, 0.92)));
    setTalkLounge.add(tag('talk_lounge', 'plants', buildStudioPlant(2.45, -0.35, 0.96)));
  }

  // ===========================================================================
  // SET 5: tech_lab — Futuristic White/Cyan Keynote Stage + Overhead Halo Ring
  // ===========================================================================
  const setTechLab = new THREE.Group();
  setTechLab.name = 'set_tech_lab';
  root.add(setTechLab);
  let haloMesh: THREE.Mesh | null = null;
  {
    const plinth = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.95, 3.12, 0.05, 56)),
      frostedWhiteMat,
    );
    plinth.position.set(0, -0.02, 0);
    setTechLab.add(plinth);

    const floorHalo = new THREE.Mesh(track(new THREE.TorusGeometry(2.98, 0.018, 8, 64)), ledAccentMat);
    floorHalo.rotation.x = Math.PI / 2;
    floorHalo.position.set(0, 0.008, 0);
    setTechLab.add(floorHalo);

    const wallR = 4.55;
    const wallH = 3.55;
    const wallArc = Math.PI * 0.72;
    const techGeo = track(
      new THREE.CylinderGeometry(wallR, wallR, wallH, 64, 1, true, Math.PI - wallArc / 2, wallArc),
    );
    flipCylinderUvX(techGeo);
    const techWall = new THREE.Mesh(techGeo, sharedWallMat);
    techWall.position.set(0, wallH / 2 - 0.02, 0.45);
    setTechLab.add(tag('tech_lab', 'mainScreen', techWall));

    // Sculptural glowing overhead keynote halo ring
    const haloRing = new THREE.Mesh(track(new THREE.TorusGeometry(1.92, 0.045, 16, 64)), ledAccentMat);
    haloRing.rotation.x = Math.PI / 2 + 0.08;
    haloRing.position.set(0, 2.52, -0.15);
    setTechLab.add(haloRing);
    haloMesh = haloRing;

    const haloFrame = new THREE.Mesh(track(new THREE.TorusGeometry(1.98, 0.028, 12, 64)), frostedWhiteMat);
    haloFrame.rotation.x = Math.PI / 2 + 0.08;
    haloFrame.position.set(0, 2.55, -0.15);
    setTechLab.add(haloFrame);

    // Translucent floating cyan holo fins flanking the presenters
    const holoMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x67e8f9,
        transparent: true,
        opacity: 0.22,
        roughness: 0.12,
        metalness: 0.1,
        side: THREE.DoubleSide,
      }),
    );
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(track(new THREE.PlaneGeometry(0.86, 1.98)), holoMat);
      fin.position.set(side * 2.75, 1.38, -1.52);
      fin.rotation.y = side * -0.45;
      setTechLab.add(tag('tech_lab', 'sideScreens', fin));

      const finRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 1.98, 0.03)), ledAccentMat);
      finRail.position.set(side * 2.40, 1.38, -1.40);
      setTechLab.add(tag('tech_lab', 'sideScreens', finRail));
    }

    // Minimalist sculptural white floating keynote desk
    const deskTop = new THREE.Mesh(track(new THREE.BoxGeometry(2.58, 0.05, 0.72)), frostedWhiteMat);
    deskTop.position.set(0, deskH + 0.015, deskZ + 0.04);
    setTechLab.add(tag('tech_lab', 'desk', deskTop));

    const pedestal = new THREE.Mesh(track(new THREE.CylinderGeometry(0.72, 0.52, deskH - 0.02, 32)), frostedWhiteMat);
    pedestal.scale.set(1.55, 1, 0.42);
    pedestal.position.set(0, (deskH - 0.02) / 2, deskZ + 0.04);
    setTechLab.add(tag('tech_lab', 'desk', pedestal));

    const deskGlow = new THREE.Mesh(track(new THREE.BoxGeometry(2.60, 0.016, 0.02)), ledAccentMat);
    deskGlow.position.set(0, deskH - 0.015, deskZ + 0.405);
    setTechLab.add(tag('tech_lab', 'desk', deskGlow));

    const frontFace = new THREE.Mesh(track(new THREE.PlaneGeometry(1.42, 0.34)), deskFrontMat);
    frontFace.position.set(0, deskH - 0.24, deskZ + 0.355);
    setTechLab.add(tag('tech_lab', 'desk', frontFace));

    setTechLab.add(tag('tech_lab', 'micsTablets', buildDeskMic(-0.26, deskH + 0.04, deskZ - 0.05, 0.45, metalMat)));
    setTechLab.add(tag('tech_lab', 'micsTablets', buildDeskMic(0.26, deskH + 0.04, deskZ - 0.05, -0.45, metalMat)));
    setTechLab.add(tag('tech_lab', 'micsTablets', buildScriptTablet(-0.62, deskH + 0.04, deskZ - 0.14, 0.12, ledAccentMat)));
    setTechLab.add(tag('tech_lab', 'micsTablets', buildScriptTablet(0.62, deskH + 0.04, deskZ - 0.14, -0.12, ledAccentMat)));
    setTechLab.add(tag('tech_lab', 'mugs', buildBrandedMug(-0.92, deskH + 0.04, deskZ - 0.12, -0.35)));
    setTechLab.add(tag('tech_lab', 'mugs', buildBrandedMug(0.92, deskH + 0.04, deskZ - 0.12, 0.35)));

    const whiteLeather = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.08 }));
    setTechLab.add(tag('tech_lab', 'chairs', buildExecutiveChair(whiteLeather, metalMat, -0.62, -0.02, 0.14)));
    setTechLab.add(tag('tech_lab', 'chairs', buildExecutiveChair(whiteLeather, metalMat, 0.62, -0.02, -0.14)));
  }

  // ===========================================================================
  // PREVIEW CONCEPT A (v2 Contrast): daylight_loft — Sunlit Editorial & Deep Petrol/Walnut
  // ===========================================================================
  const setDaylightLoft = new THREE.Group();
  setDaylightLoft.name = 'set_daylight_loft';
  root.add(setDaylightLoft);
  let conceptWallTexA = createConceptBackdropTexture('daylight_loft', initialShow, maxAnisotropy, lang);
  const conceptWallMatA = track(new THREE.MeshBasicMaterial({ map: conceptWallTexA, side: THREE.BackSide }));
  const conceptFlatMatA = track(new THREE.MeshBasicMaterial({ map: conceptWallTexA }));
  const brassMatShared = track(
    new THREE.MeshStandardMaterial({ color: 0xc2954e, roughness: 0.28, metalness: 0.85 }),
  );
  {
    // Deep smoked Espresso Herringbone Walnut stage floor + lighter woven center rug for clear depth separation
    const espressoFloor = new THREE.Mesh(
      track(new THREE.CylinderGeometry(3.48, 3.58, 0.032, 56)),
      track(new THREE.MeshStandardMaterial({ color: 0x2a1d14, roughness: 0.42, metalness: 0.06 })),
    );
    espressoFloor.position.set(0.15, -0.012, -0.05);
    setDaylightLoft.add(espressoFloor);

    const editorialRug = new THREE.Mesh(
      track(new THREE.CylinderGeometry(2.18, 2.20, 0.016, 48)),
      track(new THREE.MeshStandardMaterial({ color: 0xc4b39b, roughness: 0.92, metalness: 0.02 })),
    );
    editorialRug.position.set(0.18, 0.002, 0.08);
    setDaylightLoft.add(editorialRug);

    const woodRim = new THREE.Mesh(track(new THREE.TorusGeometry(3.48, 0.024, 8, 64)), brassMatShared);
    woodRim.rotation.x = Math.PI / 2;
    woodRim.position.set(0.15, 0.008, -0.05);
    setDaylightLoft.add(woodRim);

    const wallR = 4.9;
    const wallH = 3.9;
    const wallArc = Math.PI * 0.76;
    const loftWallGeo = track(
      new THREE.CylinderGeometry(wallR, wallR, wallH, 56, 1, true, Math.PI - wallArc / 2, wallArc),
    );
    flipCylinderUvX(loftWallGeo);
    const loftWall = new THREE.Mesh(loftWallGeo, conceptWallMatA);
    loftWall.position.set(0, wallH / 2 - 0.02, 0.35);
    setDaylightLoft.add(tag('daylight_loft', 'mainScreen', loftWall));

    // Architectural sunlit loft windows framed with deep espresso mullions
    const windowBay = new THREE.Group();
    windowBay.position.set(1.65, 1.95, -2.55);
    windowBay.rotation.y = -0.34;
    setDaylightLoft.add(tag('daylight_loft', 'bookcase', windowBay));

    const windowGlowMat = track(
      new THREE.MeshBasicMaterial({ color: 0xfff8e6, transparent: true, opacity: 0.84 }),
    );
    const windowPane = new THREE.Mesh(track(new THREE.PlaneGeometry(2.15, 3.2)), windowGlowMat);
    windowBay.add(windowPane);
    for (const mx of [-1.08, -0.36, 0.36, 1.08]) {
      const mBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 3.25, 0.11)), darkWoodMat);
      mBar.position.set(mx, 0, 0.03);
      windowBay.add(mBar);
    }
    for (const my of [-1.58, -0.52, 0.54, 1.6]) {
      const hBar = new THREE.Mesh(track(new THREE.BoxGeometry(2.22, 0.075, 0.11)), darkWoodMat);
      hBar.position.set(0, my, 0.03);
      windowBay.add(hBar);
    }

    // Off-center asymmetrical editorial L-desk: luminous cream travertine top over deep smoked walnut apron!
    const loftDesk = new THREE.Group();
    loftDesk.position.set(0.20, 0, 0.56);
    loftDesk.rotation.y = -0.09;
    setDaylightLoft.add(tag('daylight_loft', 'desk', loftDesk));

    const creamStoneMat = track(
      new THREE.MeshPhysicalMaterial({ color: 0xf3eee4, roughness: 0.28, metalness: 0.04, clearcoat: 0.35 }),
    );
    const petrolPanelMat = track(
      new THREE.MeshStandardMaterial({ color: 0x16323a, roughness: 0.45, metalness: 0.12 }),
    );

    const mainTop = new THREE.Mesh(track(new THREE.BoxGeometry(2.38, 0.055, 0.74)), creamStoneMat);
    mainTop.position.set(0, deskH + 0.015, 0);
    loftDesk.add(mainTop);

    const sideWing = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.055, 0.68)), creamStoneMat);
    sideWing.position.set(0.98, deskH + 0.015, -0.24);
    loftDesk.add(sideWing);

    const frontSlab = new THREE.Mesh(track(new THREE.BoxGeometry(2.18, deskH - 0.04, 0.42)), darkWoodMat);
    frontSlab.position.set(0.02, (deskH - 0.04) / 2, 0.11);
    loftDesk.add(frontSlab);

    const centerApron = new THREE.Mesh(track(new THREE.BoxGeometry(1.12, deskH - 0.16, 0.04)), petrolPanelMat);
    centerApron.position.set(0.02, (deskH - 0.04) / 2, 0.328);
    loftDesk.add(centerApron);

    const brassInlay = new THREE.Mesh(track(new THREE.BoxGeometry(2.20, 0.022, 0.03)), brassMatShared);
    brassInlay.position.set(0.02, deskH - 0.09, 0.334);
    loftDesk.add(brassInlay);

    // Editorial desk props
    setDaylightLoft.add(tag('daylight_loft', 'mugs', buildBrandedMug(-0.56, deskH + 0.044, 0.48, -0.22)));
    setDaylightLoft.add(tag('daylight_loft', 'micsTablets', buildDeskMic(-0.18, deskH + 0.044, 0.46, 0.42, brassMatShared)));
    setDaylightLoft.add(tag('daylight_loft', 'micsTablets', buildDeskMic(0.46, deskH + 0.044, 0.56, -0.46, brassMatShared)));
    setDaylightLoft.add(tag('daylight_loft', 'micsTablets', buildScriptTablet(-0.34, deskH + 0.044, 0.42, 0.24, ledAccentMat)));

    // Small brass editorial desk lamp on right L-corner
    const deskLampGrp = new THREE.Group();
    const dLampBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.085, 0.02, 16)), brassMatShared);
    dLampBase.position.set(1.18, deskH + 0.05, 0.36);
    deskLampGrp.add(dLampBase);
    const dLampStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.012, 0.34, 8)), brassMatShared);
    dLampStem.position.set(1.18, deskH + 0.22, 0.36);
    deskLampGrp.add(dLampStem);
    const dLampHead = new THREE.Mesh(track(new THREE.ConeGeometry(0.09, 0.12, 16)), brassMatShared);
    dLampHead.position.set(1.12, deskH + 0.37, 0.36);
    dLampHead.rotation.z = 0.6;
    deskLampGrp.add(dLampHead);
    setDaylightLoft.add(tag('daylight_loft', 'lamps', deskLampGrp));

    // Rich cognac-camel leather chairs with brushed brass framing contrasting against espresso floor & petrol wall
    const camelLeather = track(new THREE.MeshStandardMaterial({ color: 0x92542b, roughness: 0.54, metalness: 0.06 }));
    setDaylightLoft.add(tag('daylight_loft', 'chairs', buildExecutiveChair(camelLeather, brassMatShared, -0.34, -0.05, 0.30)));
    setDaylightLoft.add(tag('daylight_loft', 'chairs', buildExecutiveChair(camelLeather, brassMatShared, 0.76, 0.14, -0.44)));

    // Left wing: Tall vertical walnut-framed editorial screen
    const edFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 1.62, 0.06)), darkWoodMat);
    edFrame.position.set(-1.90, 1.44, -0.92);
    edFrame.rotation.y = 0.36;
    setDaylightLoft.add(tag('daylight_loft', 'sideScreens', edFrame));
    const edScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.74, 1.46)), conceptFlatMatA);
    edScreen.position.set(-1.88, 1.44, -0.885);
    edScreen.rotation.y = 0.36;
    setDaylightLoft.add(tag('daylight_loft', 'sideScreens', edScreen));

    // Right wing: Rich dark walnut bookcase credenza + brass floor lamp + greenery
    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(2.22, 0, -1.06);
    shelfGroup.rotation.y = -0.36;
    setDaylightLoft.add(tag('daylight_loft', 'bookcase', shelfGroup));
    for (const sx of [-0.52, 0.52]) {
      const side = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 2.05, 0.36)), darkWoodMat);
      side.position.set(sx, 1.02, 0);
      shelfGroup.add(side);
    }
    for (const sy of [0.16, 0.74, 1.32, 1.90]) {
      const board = new THREE.Mesh(track(new THREE.BoxGeometry(1.10, 0.04, 0.36)), warmOakMat);
      board.position.set(0, sy, 0);
      shelfGroup.add(board);
    }
    const bookColors = [0x1e3a5f, 0x92400e, 0x164e63, 0xb45309, 0x3f6212];
    for (let bi = 0; bi < 6; bi++) {
      const bk = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.042, 0.22 + (bi % 3) * 0.04, 0.24)),
        track(new THREE.MeshStandardMaterial({ color: bookColors[bi % bookColors.length], roughness: 0.72 })),
      );
      bk.position.set(-0.34 + bi * 0.06, 0.87, 0);
      shelfGroup.add(bk);
    }
    const warmShade = track(
      new THREE.MeshStandardMaterial({ color: 0xfff5d6, emissive: new THREE.Color(0xfef08a), emissiveIntensity: 0.45, side: THREE.DoubleSide }),
    );
    setDaylightLoft.add(tag('daylight_loft', 'lamps', buildFloorLamp(1.52, -1.48, brassMatShared, warmShade)));
    setDaylightLoft.add(tag('daylight_loft', 'plants', buildStudioPlant(-2.48, -1.45, 0.86)));
    setDaylightLoft.add(tag('daylight_loft', 'plants', buildStudioPlant(2.58, -0.35, 1.04)));
  }

  // ===========================================================================
  // PREVIEW CONCEPT C (v2 Contrast): brand_demo_stage — Deep Slate Plinth + Pearl Cyclorama
  // ===========================================================================
  const setBrandDemoStage = new THREE.Group();
  setBrandDemoStage.name = 'set_brand_demo_stage';
  root.add(setBrandDemoStage);
  let conceptWallTexC = createConceptBackdropTexture('brand_demo_stage', initialShow, maxAnisotropy, lang);
  const conceptWallMatC = track(new THREE.MeshBasicMaterial({ map: conceptWallTexC, side: THREE.BackSide }));
  let productScreenTex = createProductStageScreenTexture(maxAnisotropy, lang, null, null);
  const productScreenMat = track(new THREE.MeshBasicMaterial({ map: productScreenTex }));
  const productHeroBoxMat = track(
    new THREE.MeshStandardMaterial({ color: 0x3b0764, roughness: 0.26, metalness: 0.16 }),
  );
  let productHeroPod: THREE.Group | null = null;
  {
    // High-contrast Deep Architectural Slate Plinth with crisp matte-white perimeter ring
    const stagePlinth = new THREE.Mesh(
      track(new THREE.CylinderGeometry(3.55, 3.68, 0.04, 56)),
      track(new THREE.MeshStandardMaterial({ color: 0x182334, roughness: 0.34, metalness: 0.22 })),
    );
    stagePlinth.position.set(-0.15, -0.015, 0);
    setBrandDemoStage.add(stagePlinth);

    const stageCoveRim = new THREE.Mesh(
      track(new THREE.TorusGeometry(3.56, 0.025, 10, 64)),
      frostedWhiteMat,
    );
    stageCoveRim.rotation.x = Math.PI / 2;
    stageCoveRim.position.set(-0.15, 0.006, 0);
    setBrandDemoStage.add(stageCoveRim);

    const wallR = 4.95;
    const wallH = 3.95;
    const wallArc = Math.PI * 0.78;
    const stageWallGeo = track(
      new THREE.CylinderGeometry(wallR, wallR, wallH, 56, 1, true, Math.PI - wallArc / 2, wallArc),
    );
    flipCylinderUvX(stageWallGeo);
    const stageWall = new THREE.Mesh(stageWallGeo, conceptWallMatC);
    stageWall.position.set(0, wallH / 2 - 0.02, 0.42);
    setBrandDemoStage.add(tag('brand_demo_stage', 'mainScreen', stageWall));

    // Overhead diffused studio softbox light panels
    const softboxMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    for (const sx of [-1.45, 0.35]) {
      const boxGrp = new THREE.Group();
      const panelFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.36, 0.07, 0.68)), darkMetalMat);
      panelFrame.position.set(sx, 2.75, 0.10);
      panelFrame.rotation.x = 0.18;
      boxGrp.add(panelFrame);
      const diffuser = new THREE.Mesh(track(new THREE.PlaneGeometry(1.26, 0.58)), softboxMat);
      diffuser.position.set(sx, 2.71, 0.11);
      diffuser.rotation.x = Math.PI / 2 + 0.18;
      boxGrp.add(diffuser);
      setBrandDemoStage.add(tag('brand_demo_stage', 'lamps', boxGrp));
    }

    // LEFT STAGE (X = -1.46): Deep Cobalt Fluted 3D Product Hero Pedestal + Crisp White Display Top
    const cobaltColumnMat = track(new THREE.MeshStandardMaterial({ color: 0x0f2544, roughness: 0.28, metalness: 0.24 }));
    const slateBaseMat = track(new THREE.MeshStandardMaterial({ color: 0x0b1524, roughness: 0.32, metalness: 0.48 }));
    const skyGlowMat = track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

    const pedGrp = new THREE.Group();
    setBrandDemoStage.add(tag('brand_demo_stage', 'productStage', pedGrp));

    const pedX = -1.46;
    const pedZ = 0.14;
    const pBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.52, 0.08, 36)), slateBaseMat);
    pBase.position.set(pedX, 0.04, pedZ);
    pedGrp.add(pBase);

    const pCol = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.38, 0.84, 36)), cobaltColumnMat);
    pCol.position.set(pedX, 0.50, pedZ);
    pedGrp.add(pCol);

    const pGoldRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.34, 0.012, 10, 40)), brassMatShared);
    pGoldRing.rotation.x = Math.PI / 2;
    pGoldRing.position.set(pedX, 0.72, pedZ);
    pedGrp.add(pGoldRing);

    const pHalo = new THREE.Mesh(track(new THREE.TorusGeometry(0.35, 0.014, 10, 40)), skyGlowMat);
    pHalo.rotation.x = Math.PI / 2;
    pHalo.position.set(pedX, 0.93, pedZ);
    pedGrp.add(pHalo);

    const pTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.37, 0.34, 0.04, 36)), frostedWhiteMat);
    pTop.position.set(pedX, 0.94, pedZ);
    pedGrp.add(pTop);

    const pod = new THREE.Group();
    pod.position.set(pedX, 1.18, pedZ);
    pedGrp.add(pod);
    productHeroPod = pod;

    const heroBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.42, 0.28, 0.16)), productHeroBoxMat);
    pod.add(heroBox);
    const heroFace = new THREE.Mesh(track(new THREE.PlaneGeometry(0.39, 0.25)), productScreenMat);
    heroFace.position.z = 0.082;
    pod.add(heroFace);
    const heroFaceBack = new THREE.Mesh(track(new THREE.PlaneGeometry(0.39, 0.25)), productScreenMat);
    heroFaceBack.position.z = -0.082;
    heroFaceBack.rotation.y = Math.PI;
    pod.add(heroFaceBack);

    // Broken-Angle Crisp Brand & Product Wall Screen framed in dark brushed graphite
    const wallScrFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.74, 1.28, 0.07)), darkMetalMat);
    wallScrFrame.position.set(-1.76, 1.44, -1.10);
    wallScrFrame.rotation.y = 0.44;
    setBrandDemoStage.add(tag('brand_demo_stage', 'sideScreens', wallScrFrame));
    const wallScrFace = new THREE.Mesh(track(new THREE.PlaneGeometry(1.64, 1.18)), productScreenMat);
    wallScrFace.position.set(-1.74, 1.44, -1.06);
    wallScrFace.rotation.y = 0.44;
    setBrandDemoStage.add(tag('brand_demo_stage', 'sideScreens', wallScrFace));

    // RIGHT STAGE: Deep Navy-Slate Podium Base + Crisp White Beveled Top for bold separation!
    const podiumGroup = new THREE.Group();
    podiumGroup.position.set(0.38, 0, 0.54);
    podiumGroup.rotation.y = -0.08;
    setBrandDemoStage.add(tag('brand_demo_stage', 'desk', podiumGroup));

    const podiumTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.94, 0.055, 0.72)), frostedWhiteMat);
    podiumTop.position.set(0, deskH + 0.015, 0);
    podiumGroup.add(podiumTop);

    const podiumBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, deskH - 0.03, 0.46)), cobaltColumnMat);
    podiumBody.position.set(0, (deskH - 0.03) / 2, 0.04);
    podiumGroup.add(podiumBody);

    const podiumTrim = new THREE.Mesh(track(new THREE.BoxGeometry(1.80, 0.024, 0.03)), skyGlowMat);
    podiumTrim.position.set(0, deskH - 0.05, 0.28);
    podiumGroup.add(podiumTrim);

    // Charcoal-slate executive chairs with brushed metal rails contrasting sharply against pearl wall!
    const charcoalLeather = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52, metalness: 0.1 }));
    setBrandDemoStage.add(tag('brand_demo_stage', 'chairs', buildExecutiveChair(charcoalLeather, metalMat, -0.06, -0.04, 0.18)));
    setBrandDemoStage.add(tag('brand_demo_stage', 'chairs', buildExecutiveChair(charcoalLeather, metalMat, 0.84, 0.10, -0.32)));

    setBrandDemoStage.add(tag('brand_demo_stage', 'micsTablets', buildDeskMic(0.14, deskH + 0.044, 0.42, 0.34, metalMat)));
    setBrandDemoStage.add(tag('brand_demo_stage', 'micsTablets', buildDeskMic(0.58, deskH + 0.044, 0.46, -0.34, metalMat)));
    setBrandDemoStage.add(tag('brand_demo_stage', 'micsTablets', buildScriptTablet(-0.04, deskH + 0.044, 0.36, 0.18, skyGlowMat)));
    setBrandDemoStage.add(tag('brand_demo_stage', 'mugs', buildBrandedMug(1.06, deskH + 0.044, 0.42, 0.35)));

    // Deep midnight-cobalt architectural baffle fins behind right hosts
    for (let i = 0; i < 6; i++) {
      const fin = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.06, 3.1, 0.22)),
        i % 2 === 0 ? cobaltColumnMat : brassMatShared,
      );
      fin.position.set(0.35 + i * 0.46, 1.52, -2.55 + i * 0.14);
      fin.rotation.y = -0.22;
      setBrandDemoStage.add(tag('brand_demo_stage', 'bookcase', fin));
    }
  }

  // ===========================================================================
  // EXTENDED STUDIO: extended_stage — Spacious Multi-Zone Production Stage
  // ===========================================================================
  const setExtendedStage = new THREE.Group();
  setExtendedStage.name = 'set_extended_stage';
  root.add(setExtendedStage);
  let conceptWallTexE = createConceptBackdropTexture('extended_stage', initialShow, maxAnisotropy, lang);
  const conceptWallMatE = track(new THREE.MeshBasicMaterial({ map: conceptWallTexE, side: THREE.BackSide }));
  {
    const extFloor = new THREE.Mesh(
      track(new THREE.CylinderGeometry(5.2, 5.4, 0.04, 64)),
      track(new THREE.MeshStandardMaterial({ color: 0x162231, roughness: 0.36, metalness: 0.18 })),
    );
    extFloor.position.set(0, -0.015, -0.15);
    setExtendedStage.add(extFloor);

    const extRim = new THREE.Mesh(
      track(new THREE.TorusGeometry(5.2, 0.024, 10, 72)),
      ledAccentMat,
    );
    extRim.rotation.x = Math.PI / 2;
    extRim.position.set(0, 0.008, -0.15);
    setExtendedStage.add(extRim);

    const extWallR = 6.2;
    const extWallH = 4.2;
    const extArc = Math.PI * 0.82;
    const extWallGeo = track(
      new THREE.CylinderGeometry(extWallR, extWallR, extWallH, 64, 1, true, Math.PI - extArc / 2, extArc),
    );
    flipCylinderUvX(extWallGeo);
    const extWall = new THREE.Mesh(extWallGeo, conceptWallMatE);
    extWall.position.set(0, extWallH / 2 - 0.02, 0.35);
    setExtendedStage.add(tag('extended_stage', 'mainScreen', extWall));

    // Left acoustic oak slat zone framing the guest lounge area
    for (let i = 0; i < 6; i++) {
      const slat = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 3.4, 0.16)), warmOakMat);
      slat.position.set(-4.35 + i * 0.24, 1.68, -2.15 + i * 0.14);
      slat.rotation.y = 0.44;
      setExtendedStage.add(tag('extended_stage', 'bookcase', slat));
    }

    // Right commercial zone accent fins
    for (let i = 0; i < 6; i++) {
      const fin = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.08, 3.4, 0.20)),
        i % 2 === 0 ? metalMat : brassMatShared,
      );
      fin.position.set(3.25 + i * 0.26, 1.68, -2.15 + i * 0.14);
      fin.rotation.y = -0.44;
      setExtendedStage.add(tag('extended_stage', 'bookcase', fin));
    }

    // Spacious center curved anchor desk
    const extDeskTop = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.92, 0.06, 0.78)),
      frostedWhiteMat,
    );
    extDeskTop.position.set(0, deskH + 0.015, deskZ + 0.04);
    setExtendedStage.add(tag('extended_stage', 'desk', extDeskTop));

    const extDeskBody = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.68, deskH - 0.04, 0.50)),
      darkMetalMat,
    );
    extDeskBody.position.set(0, (deskH - 0.04) / 2, deskZ + 0.08);
    setExtendedStage.add(tag('extended_stage', 'desk', extDeskBody));

    const extEmblem = new THREE.Mesh(track(new THREE.PlaneGeometry(1.52, 0.34)), deskFrontMat);
    extEmblem.position.set(0, deskH - 0.22, deskZ + 0.34);
    setExtendedStage.add(tag('extended_stage', 'desk', extEmblem));

    const extDeskTrim = new THREE.Mesh(track(new THREE.BoxGeometry(2.74, 0.022, 0.03)), ledAccentMat);
    extDeskTrim.position.set(0, deskH - 0.03, deskZ + 0.34);
    setExtendedStage.add(tag('extended_stage', 'desk', extDeskTrim));

    // Left lounge rug & right display pad hints
    const leftPad = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.38, 1.42, 0.02, 40)),
      track(new THREE.MeshStandardMaterial({ color: 0x3b312a, roughness: 0.9 })),
    );
    leftPad.position.set(-3.1, 0.008, -0.45);
    setExtendedStage.add(leftPad);

    const rightPad = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.18, 1.24, 0.03, 40)),
      track(new THREE.MeshStandardMaterial({ color: 0x0f2544, roughness: 0.32, metalness: 0.28 })),
    );
    rightPad.position.set(3.15, 0.012, -0.45);
    setExtendedStage.add(tag('extended_stage', 'productStage', rightPad));

    // Overhead diffused studio light truss
    const trussMat = track(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
    for (const tx of [-2.4, 0, 2.4]) {
      const panel = new THREE.Mesh(track(new THREE.BoxGeometry(1.24, 0.06, 0.56)), darkMetalMat);
      panel.position.set(tx, 3.25, 0.15);
      panel.rotation.x = 0.16;
      setExtendedStage.add(tag('extended_stage', 'lamps', panel));
      const glow = new THREE.Mesh(track(new THREE.PlaneGeometry(1.16, 0.48)), trussMat);
      glow.position.set(tx, 3.21, 0.16);
      glow.rotation.x = Math.PI / 2 + 0.16;
      setExtendedStage.add(tag('extended_stage', 'lamps', glow));
    }

    // Center studio chairs & desk props
    const slateLeather = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.12 }));
    setExtendedStage.add(tag('extended_stage', 'chairs', buildExecutiveChair(slateLeather, metalMat, -0.68, -0.08, 0.18)));
    setExtendedStage.add(tag('extended_stage', 'chairs', buildExecutiveChair(slateLeather, metalMat, 0.68, -0.08, -0.18)));

    setExtendedStage.add(tag('extended_stage', 'micsTablets', buildDeskMic(-0.28, deskH + 0.044, deskZ - 0.04, 0.42, metalMat)));
    setExtendedStage.add(tag('extended_stage', 'micsTablets', buildDeskMic(0.28, deskH + 0.044, deskZ - 0.04, -0.42, metalMat)));
    setExtendedStage.add(tag('extended_stage', 'micsTablets', buildScriptTablet(-0.68, deskH + 0.044, deskZ - 0.12, 0.16, ledAccentMat)));
    setExtendedStage.add(tag('extended_stage', 'micsTablets', buildScriptTablet(0.68, deskH + 0.044, deskZ - 0.12, -0.16, ledAccentMat)));
    setExtendedStage.add(tag('extended_stage', 'mugs', buildBrandedMug(-1.04, deskH + 0.044, deskZ - 0.08, -0.32)));
    setExtendedStage.add(tag('extended_stage', 'mugs', buildBrandedMug(1.04, deskH + 0.044, deskZ - 0.08, 0.32)));

    // Wing monitors clear of center framing
    for (const side of [-1, 1]) {
      const mFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.42, 0.92, 0.06)), darkMetalMat);
      mFrame.position.set(side * 2.55, 1.62, -1.65);
      mFrame.rotation.y = side * -0.34;
      setExtendedStage.add(tag('extended_stage', 'sideScreens', mFrame));
      const mScr = new THREE.Mesh(track(new THREE.PlaneGeometry(1.32, 0.82)), sharedFlatScreenMat);
      mScr.position.set(side * 2.53, 1.62, -1.615);
      mScr.rotation.y = side * -0.34;
      setExtendedStage.add(tag('extended_stage', 'sideScreens', mScr));
    }

    setExtendedStage.add(tag('extended_stage', 'plants', buildStudioPlant(-3.85, -1.75, 1.1)));
    setExtendedStage.add(tag('extended_stage', 'plants', buildStudioPlant(3.85, -1.55, 1.05)));
  }

  // ===========================================================================
  // MODULAR DECOR RUNTIME CUSTOMIZER GROUPS (Swapped Chairs/Desk + Added Items)
  // ===========================================================================
  const customDeskGroup = new THREE.Group();
  customDeskGroup.name = 'custom_desk_swap';
  root.add(customDeskGroup);

  const customChairsGroup = new THREE.Group();
  customChairsGroup.name = 'custom_chairs_swap';
  root.add(customChairsGroup);

  const customAddedGroup = new THREE.Group();
  customAddedGroup.name = 'custom_added_decor';
  root.add(customAddedGroup);

  let dynamicDisposables: { dispose: () => void }[] = [];
  const disposeDynamic = () => {
    dynamicDisposables.forEach((d) => d.dispose());
    dynamicDisposables = [];
    while (customDeskGroup.children.length > 0) customDeskGroup.remove(customDeskGroup.children[0]);
    while (customChairsGroup.children.length > 0) customChairsGroup.remove(customChairsGroup.children[0]);
    while (customAddedGroup.children.length > 0) customAddedGroup.remove(customAddedGroup.children[0]);
  };
  const trackDyn = <T extends { dispose: () => void }>(d: T): T => {
    dynamicDisposables.push(d);
    return d;
  };

  let activeDecorState: StudioDecorState | null = null;

  const layoutGroups: Record<ActiveStudioSetId, THREE.Group> = {
    curved_news: setCurvedNews,
    weather_glass: setWeatherGlass,
    sports_arena: setSportsArena,
    talk_lounge: setTalkLounge,
    tech_lab: setTechLab,
    daylight_loft: setDaylightLoft,
    brand_demo_stage: setBrandDemoStage,
    extended_stage: setExtendedStage,
  };

  let currentActiveSet: ActiveStudioSetId = initialShow.layoutId;
  const resolveDefaultFloorHex = (setId: ActiveStudioSetId): number => {
    if (setId === 'daylight_loft') return 0x261a12;
    if (setId === 'brand_demo_stage') return 0x162030;
    if (setId === 'extended_stage') return 0x132030;
    if (setId === 'weather_glass') return 0x1f2e3c;
    if (setId === 'tech_lab') return 0x152232;
    if (setId === 'talk_lounge') return 0x1d1612;
    if (setId === 'sports_arena') return 0x091712;
    return 0x0d131d;
  };

  const applyLayoutVisibility = (setId: ActiveStudioSetId) => {
    currentActiveSet = setId;
    (Object.keys(layoutGroups) as ActiveStudioSetId[]).forEach((key) => {
      layoutGroups[key].visible = key === setId;
    });
    floorMat.color.setHex(resolveDefaultFloorHex(setId));
  };
  applyLayoutVisibility(initialShow.layoutId);

  // ===========================================================================
  // SHARED: 4B Smart Passenger Transport 3D Sponsor Side-Totem Display
  // ===========================================================================
  const sponsorGroup = new THREE.Group();
  sponsorGroup.name = 'sponsor_totem_4b';
  sponsorGroup.position.set(-1.90, 0.56, -0.92);
  sponsorGroup.rotation.y = 0.34;
  sponsorGroup.scale.setScalar(0.76);
  root.add(sponsorGroup);

  const totemPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.038, 0.046, 0.78, 16)), darkMetalMat);
  totemPole.position.y = -0.35;
  sponsorGroup.add(totemPole);
  const totemBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.08, 0.28)), darkMetalMat);
  totemBase.position.y = 0.04;
  sponsorGroup.add(totemBase);
  const totemBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 1.56, 0.09)), darkMetalMat);
  totemBody.position.y = 0.86;
  sponsorGroup.add(totemBody);
  const totemTrim = new THREE.Mesh(track(new THREE.BoxGeometry(0.70, 0.03, 0.11)), ledAccentMat);
  totemTrim.position.y = 1.65;
  sponsorGroup.add(totemTrim);

  let currentSponsorTex = createSponsorScreenTexture(
    initialShow.accentHex,
    'فور بي لنقل الركاب الذكي',
    'رحلتك أسرع وأكثر أماناً',
    maxAnisotropy,
  );
  const sponsorScreenMat = track(new THREE.MeshBasicMaterial({ map: currentSponsorTex }));
  const sponsorScreenMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.60, 1.38)), sponsorScreenMat);
  sponsorScreenMesh.position.set(0, 0.88, 0.048);
  sponsorGroup.add(sponsorScreenMesh);

  let loadedLogoUrl: string | null = null;
  let loadedLogoImg: HTMLImageElement | null = null;

  // ===========================================================================
  // SHARED: Ocean Foods Lambada Right-Wing 3D Sponsor Totem Display
  // ===========================================================================
  const lambadaGroup = new THREE.Group();
  lambadaGroup.name = 'sponsor_totem_lambada';
  lambadaGroup.position.set(1.90, 0.56, -0.92);
  lambadaGroup.rotation.y = -0.34;
  lambadaGroup.scale.setScalar(0.76);
  root.add(lambadaGroup);

  const lPole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.038, 0.046, 0.78, 16)), darkMetalMat);
  lPole.position.y = -0.35;
  lambadaGroup.add(lPole);
  const lBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.08, 0.28)), darkMetalMat);
  lBase.position.y = 0.04;
  lambadaGroup.add(lBase);
  const lBody = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 1.56, 0.09)), darkMetalMat);
  lBody.position.y = 0.86;
  lambadaGroup.add(lBody);
  const lTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.70, 0.03, 0.11)),
    track(new THREE.MeshBasicMaterial({ color: 0xf59e0b })),
  );
  lTrim.position.y = 1.65;
  lambadaGroup.add(lTrim);

  let currentLambadaTex = createLambadaScreenTexture(maxAnisotropy, null, null);
  const lambadaScreenMat = track(new THREE.MeshBasicMaterial({ map: currentLambadaTex }));
  const lambadaScreenMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.60, 1.38)), lambadaScreenMat);
  lambadaScreenMesh.position.set(0, 0.88, 0.048);
  lambadaGroup.add(lambadaScreenMesh);

  let lambadaX5Img: HTMLImageElement | null = null;
  let lambadaMixImg: HTMLImageElement | null = null;
  const rebuildLambadaTex = () => {
    const nextTex = createLambadaScreenTexture(maxAnisotropy, lambadaX5Img, lambadaMixImg);
    lambadaScreenMat.map = nextTex;
    lambadaScreenMat.needsUpdate = true;
    currentLambadaTex.dispose();
    currentLambadaTex = nextTex;
  };
  {
    const x5 = new Image();
    x5.crossOrigin = 'anonymous';
    x5.onload = () => {
      lambadaX5Img = x5;
      rebuildLambadaTex();
    };
    x5.src = assetUrl('assets/aistudio/images__1__d286d020.jpg');

    const mix = new Image();
    mix.crossOrigin = 'anonymous';
    mix.onload = () => {
      lambadaMixImg = mix;
      rebuildLambadaTex();
    };
    mix.src = assetUrl('assets/aistudio/images_8d3265df.jpg');
  }

  // Dynamic Broadcast Studio 3-Point + Rim Lighting Rig
  const hemi = new THREE.HemisphereLight(0xf6f9ff, 0x1c2530, initialShow.ambientIntensity);
  root.add(hemi);

  const keyLight = new THREE.DirectionalLight(initialShow.keyLightHex, 2.35);
  keyLight.position.set(2.4, 3.6, 4.2);
  root.add(keyLight);

  const fillLight = new THREE.DirectionalLight(initialShow.fillLightHex, 1.15);
  fillLight.position.set(-3.2, 2.6, 3.4);
  root.add(fillLight);

  const rimLight = new THREE.DirectionalLight(initialShow.rimLightHex, 1.65);
  rimLight.position.set(0.0, 2.9, -2.6);
  root.add(rimLight);

  const beautyBounce = new THREE.PointLight(0xfff4e6, 2.6, 8, 2);
  beautyBounce.position.set(0, 1.12, 1.95);
  root.add(beautyBounce);

  const targetKeyColor = new THREE.Color(initialShow.keyLightHex);
  const targetFillColor = new THREE.Color(initialShow.fillLightHex);
  const targetRimColor = new THREE.Color(initialShow.rimLightHex);
  const targetLedColor = new THREE.Color(initialShow.deskLedHex);
  const targetGoldColor = new THREE.Color(initialShow.accentHex);
  let targetAmbient = initialShow.ambientIntensity;
  let baseAmbientForSet = initialShow.ambientIntensity;
  const baseKeyHex = new THREE.Color(initialShow.keyLightHex);
  const baseFillHex = new THREE.Color(initialShow.fillLightHex);
  const baseRimHex = new THREE.Color(initialShow.rimLightHex);

  const rebuildSponsorTex = (accentHex: string, label: string, tagline: string, img: HTMLImageElement | null) => {
    const nextTex = createSponsorScreenTexture(accentHex, label, tagline, maxAnisotropy, img);
    sponsorScreenMat.map = nextTex;
    sponsorScreenMat.needsUpdate = true;
    currentSponsorTex.dispose();
    currentSponsorTex = nextTex;

    const nextMugTex = createSponsorMugTexture(maxAnisotropy, img);
    sponsorMugMat.map = nextMugTex;
    sponsorMugMat.needsUpdate = true;
    currentMugTex.dispose();
    currentMugTex = nextMugTex;
  };

  const rebuildProductStageTex = (nextLang: LangId) => {
    const nextTex = createProductStageScreenTexture(maxAnisotropy, nextLang, loadedLogoImg, lambadaX5Img);
    productScreenMat.map = nextTex;
    productScreenMat.needsUpdate = true;
    productScreenTex.dispose();
    productScreenTex = nextTex;
  };

  // Optional 3rd Presenter Executive Wing Chair (visible only on 3-anchor programs)
  const thirdSeatLeather = track(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.14 }),
  );
  const thirdChairGroup = buildExecutiveChair(thirdSeatLeather, metalMat, 1.56, 0.24, -0.38);
  thirdChairGroup.name = 'third_presenter_chair';
  thirdChairGroup.visible = false;
  root.add(thirdChairGroup);

  let currentShowRef: ShowTheme = initialShow;
  let currentLangRef: LangId = lang;
  let desiredSponsorVisible = true;

  const syncTotemVisibility = () => {
    const isConceptPreview =
      currentActiveSet === 'daylight_loft' ||
      currentActiveSet === 'brand_demo_stage' ||
      currentActiveSet === 'extended_stage';
    const sideScreensChecked = activeDecorState ? activeDecorState.visibility.sideScreens : true;
    sponsorGroup.visible = desiredSponsorVisible && !isConceptPreview && sideScreensChecked;
    lambadaGroup.visible = desiredSponsorVisible && !isConceptPreview && sideScreensChecked;
  };

  const buildCustomDecorItemGroup = (
    item: StudioDecorItem,
    resolved: ResolvedPlacement,
  ): THREE.Group => {
    const grp = new THREE.Group();
    grp.position.set(resolved.x, resolved.y, resolved.z);
    grp.rotation.y = resolved.rotY;
    const itemScale = Math.max(0.6, Math.min(1.6, item.scale ?? 1.0));
    grp.scale.setScalar(itemScale);
    const customTint = item.colorHex ? new THREE.Color(item.colorHex) : null;

    if (item.kind === 'ad_banner') {
      const standMat = trackDyn(new THREE.MeshStandardMaterial({ color: customTint ?? 0x1e293b, roughness: 0.35, metalness: 0.72 }));
      const base = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.24, 0.28, 0.04, 24)), standMat);
      base.position.y = 0.02;
      grp.add(base);
      const spine = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.02, 0.024, 1.58, 12)), standMat);
      spine.position.set(0, 0.80, -0.04);
      grp.add(spine);
      const frame = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.62, 1.48, 0.04)), brassMatShared);
      frame.position.set(0, 0.96, 0);
      grp.add(frame);
      const faceMat =
        item.brandVariant === 'lambada'
          ? lambadaScreenMat
          : item.brandVariant === 'noub'
            ? sharedFlatScreenMat
            : sponsorScreenMat;
      const panel = new THREE.Mesh(trackDyn(new THREE.PlaneGeometry(0.56, 1.38)), faceMat);
      panel.position.set(0, 0.96, 0.025);
      grp.add(panel);
    } else if (item.kind === 'armchair') {
      const fabric = trackDyn(new THREE.MeshStandardMaterial({ color: customTint ?? 0x14532d, roughness: 0.86, metalness: 0.04 }));
      grp.add(buildVelvetArmchair(fabric, darkWoodMat, brassMatShared, 0, 0, 0));
    } else if (item.kind === 'guest_chair') {
      const gLeather = trackDyn(new THREE.MeshStandardMaterial({ color: customTint ?? 0x8b5a36, roughness: 0.56, metalness: 0.06 }));
      grp.add(buildExecutiveChair(gLeather, metalMat, 0, 0, 0));
    } else if (item.kind === 'extra_screen') {
      const frameMat = customTint
        ? trackDyn(new THREE.MeshStandardMaterial({ color: customTint, roughness: 0.36, metalness: 0.65 }))
        : darkMetalMat;
      const base = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.28, 0.32, 0.05, 24)), frameMat);
      base.position.y = 0.025;
      grp.add(base);
      const stem = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.03, 0.035, 1.25, 12)), frameMat);
      stem.position.set(0, 0.65, -0.04);
      grp.add(stem);
      const bezel = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.92, 0.62, 0.05)), frameMat);
      bezel.position.set(0, 1.38, 0);
      grp.add(bezel);
      const scr = new THREE.Mesh(trackDyn(new THREE.PlaneGeometry(0.84, 0.54)), sharedFlatScreenMat);
      scr.position.set(0, 1.38, 0.028);
      grp.add(scr);
    } else if (item.kind === 'plant') {
      grp.add(buildStudioPlant(0, 0, 0.96));
    } else if (item.kind === 'product_display') {
      const base = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.32, 0.38, 0.08, 28)), darkMetalMat);
      base.position.y = 0.04;
      grp.add(base);
      const colMat = trackDyn(new THREE.MeshStandardMaterial({ color: customTint ?? 0x0f2544, roughness: 0.32, metalness: 0.25 }));
      const col = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.22, 0.26, 0.78, 28)), colMat);
      col.position.y = 0.47;
      grp.add(col);
      const cap = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.26, 0.24, 0.04, 28)), frostedWhiteMat);
      cap.position.y = 0.88;
      grp.add(cap);
      const glow = new THREE.Mesh(trackDyn(new THREE.TorusGeometry(0.25, 0.012, 8, 32)), ledAccentMat);
      glow.rotation.x = Math.PI / 2;
      glow.position.y = 0.86;
      grp.add(glow);
      const box = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.28, 0.20, 0.12)), productScreenMat);
      box.position.y = 1.04;
      grp.add(box);
    } else if (item.kind === 'side_table') {
      const base = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.16, 0.22, 0.04, 20)), brassMatShared);
      base.position.y = 0.02;
      grp.add(base);
      const leg = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.025, 0.025, 0.50, 12)), darkMetalMat);
      leg.position.y = 0.27;
      grp.add(leg);
      const marble = trackDyn(new THREE.MeshPhysicalMaterial({ color: customTint ?? 0xf4efe6, roughness: 0.24, clearcoat: 0.5 }));
      const top = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.32, 0.32, 0.032, 28)), marble);
      top.position.y = 0.53;
      grp.add(top);
      const mug = buildBrandedMug(0.06, 0.546, 0.02, -0.3, 0.82);
      grp.add(mug);
    } else if (item.kind === 'lighting_unit') {
      // Studio softbox tripod light stand
      const standMat = trackDyn(new THREE.MeshStandardMaterial({ color: customTint ?? 0x1e293b, roughness: 0.4, metalness: 0.72 }));
      for (let i = 0; i < 3; i++) {
        const ang = (i * Math.PI * 2) / 3;
        const leg = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.014, 0.016, 0.62, 8)), standMat);
        leg.position.set(Math.cos(ang) * 0.18, 0.24, Math.sin(ang) * 0.18);
        leg.rotation.z = -Math.cos(ang) * 0.48;
        leg.rotation.x = Math.sin(ang) * 0.48;
        grp.add(leg);
      }
      const mast = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.016, 0.022, 1.56, 10)), standMat);
      mast.position.y = 1.05;
      grp.add(mast);
      const headHousing = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.56, 0.42, 0.18)), standMat);
      headHousing.position.set(0, 1.84, 0.02);
      headHousing.rotation.x = 0.18;
      grp.add(headHousing);
      const diffuser = new THREE.Mesh(
        trackDyn(new THREE.PlaneGeometry(0.48, 0.34)),
        trackDyn(new THREE.MeshBasicMaterial({ color: 0xfff8eb })),
      );
      diffuser.position.set(0, 1.825, 0.115);
      diffuser.rotation.x = 0.18;
      grp.add(diffuser);
    } else if (item.kind === 'shelving_unit') {
      // Open architectural studio bookshelf unit
      const frameMat = trackDyn(new THREE.MeshStandardMaterial({ color: customTint ?? 0x3b2416, roughness: 0.56, metalness: 0.08 }));
      for (const sx of [-0.46, 0.46]) {
        const side = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.045, 1.92, 0.34)), frameMat);
        side.position.set(sx, 0.96, 0);
        grp.add(side);
      }
      for (const sy of [0.14, 0.64, 1.14, 1.64, 1.90]) {
        const shelf = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.96, 0.036, 0.34)), warmOakMat);
        shelf.position.set(0, sy, 0);
        grp.add(shelf);
      }
      const colors = [0x1e3a5f, 0x92400e, 0x0f766e, 0x475569, 0xb45309];
      for (let i = 0; i < 6; i++) {
        const bk = new THREE.Mesh(
          trackDyn(new THREE.BoxGeometry(0.044, 0.22 + (i % 3) * 0.04, 0.22)),
          trackDyn(new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.72 })),
        );
        bk.position.set(-0.30 + i * 0.062, 0.77, 0);
        grp.add(bk);
      }
      const vase = new THREE.Mesh(
        trackDyn(new THREE.CylinderGeometry(0.055, 0.042, 0.22, 16)),
        frostedWhiteMat,
      );
      vase.position.set(0.24, 1.27, 0);
      grp.add(vase);
    } else if (item.kind === 'wall_panel') {
      // Acoustic wood slat room divider panel
      const panelBack = new THREE.Mesh(
        trackDyn(new THREE.BoxGeometry(1.18, 2.08, 0.05)),
        trackDyn(new THREE.MeshStandardMaterial({ color: customTint ?? 0x1e293b, roughness: 0.85 })),
      );
      panelBack.position.y = 1.06;
      grp.add(panelBack);
      const baseFoot = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(1.22, 0.04, 0.26)), darkMetalMat);
      baseFoot.position.y = 0.02;
      grp.add(baseFoot);
      for (let i = -5; i <= 5; i++) {
        const slat = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.055, 2.04, 0.04)), warmOakMat);
        slat.position.set(i * 0.10, 1.06, 0.045);
        grp.add(slat);
      }
    }

    return grp;
  };

  const applyDecorStateRuntime = (decor: StudioDecorState) => {
    activeDecorState = decor;
    const buckets = setBuckets[currentActiveSet];

    // 1) Toggle built-in studio element visibility cleanly via Checkboxes
    const swapDeskActive = decor.swaps.deskShape !== 'studio_default';
    const swapChairsActive = decor.swaps.chairStyle !== 'studio_default';

    (Object.keys(buckets) as DecorElementKey[]).forEach((key) => {
      const checked = decor.visibility[key];
      const forceHiddenBySwap =
        (key === 'desk' && swapDeskActive) || (key === 'chairs' && swapChairsActive);
      const finalVis = checked && !forceHiddenBySwap;
      buckets[key].forEach((obj) => {
        obj.visible = finalVis;
      });
    });
    syncTotemVisibility();

    // 2) Clear and rebuild custom desk / chair swaps & added decor items
    disposeDynamic();

    // Resolve desk surface finish material for both custom & swapped finishes
    const deskFinishMap: Record<StudioDecorState['swaps']['deskFinish'], { color: number; roughness: number; metalness: number }> = {
      default: { color: 0xf1ede4, roughness: 0.32, metalness: 0.06 },
      walnut: { color: 0x3b2416, roughness: 0.52, metalness: 0.08 },
      warm_oak: { color: 0x9c734b, roughness: 0.54, metalness: 0.04 },
      marble_white: { color: 0xf5f5f4, roughness: 0.20, metalness: 0.05 },
      smoked_glass: { color: 0x0b121c, roughness: 0.14, metalness: 0.28 },
    };
    const chosenDeskSpec = deskFinishMap[decor.swaps.deskFinish];

    if (decor.swaps.deskFinish !== 'default') {
      warmOakMat.color.setHex(chosenDeskSpec.color);
      frostedWhiteMat.color.setHex(chosenDeskSpec.color);
      deskGlassMat.color.setHex(chosenDeskSpec.color);
    } else {
      warmOakMat.color.setHex(0x8e6946);
      frostedWhiteMat.color.setHex(0xeaf0f6);
      deskGlassMat.color.setHex(0x0b121c);
    }

    if (swapDeskActive && decor.visibility.desk) {
      const customTopMat = trackDyn(
        new THREE.MeshPhysicalMaterial({
          color: chosenDeskSpec.color,
          roughness: chosenDeskSpec.roughness,
          metalness: chosenDeskSpec.metalness,
          clearcoat: 0.45,
        }),
      );
      const customBodyMat = trackDyn(
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.14 }),
      );
      const ds = decor.swaps.deskShape;
      if (ds === 'round_lounge') {
        const t = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.62, 0.62, 0.045, 36)), customTopMat);
        t.position.set(0, 0.45, deskZ + 0.14);
        customDeskGroup.add(t);
        const leg = new THREE.Mesh(trackDyn(new THREE.CylinderGeometry(0.24, 0.30, 0.43, 24)), customBodyMat);
        leg.position.set(0, 0.215, deskZ + 0.14);
        customDeskGroup.add(leg);
      } else if (ds === 'l_editorial') {
        const top = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(2.38, 0.055, 0.72)), customTopMat);
        top.position.set(0.12, deskH + 0.015, deskZ);
        customDeskGroup.add(top);
        const wing = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(0.62, 0.055, 0.68)), customTopMat);
        wing.position.set(1.06, deskH + 0.015, deskZ - 0.24);
        customDeskGroup.add(wing);
        const body = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(2.14, deskH - 0.04, 0.44)), customBodyMat);
        body.position.set(0.12, (deskH - 0.04) / 2, deskZ + 0.10);
        customDeskGroup.add(body);
      } else if (ds === 'compact_podium') {
        const top = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(1.94, 0.055, 0.72)), customTopMat);
        top.position.set(0.32, deskH + 0.015, deskZ);
        customDeskGroup.add(top);
        const body = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(1.76, deskH - 0.03, 0.46)), customBodyMat);
        body.position.set(0.32, (deskH - 0.03) / 2, deskZ + 0.05);
        customDeskGroup.add(body);
      } else {
        // curved_news
        const top = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(2.58, 0.055, 0.76)), customTopMat);
        top.position.set(0, deskH + 0.015, deskZ + 0.02);
        customDeskGroup.add(top);
        const front = new THREE.Mesh(trackDyn(new THREE.BoxGeometry(2.40, deskH - 0.04, 0.46)), deskFrontMat);
        front.position.set(0, (deskH - 0.04) / 2, deskZ + 0.12);
        customDeskGroup.add(front);
      }
    }

    if (swapChairsActive && decor.visibility.chairs) {
      const seats = getStudioAnchorPlacements(currentActiveSet);
      const cs = decor.swaps.chairStyle;
      const matColor =
        cs === 'executive_camel'
          ? 0x92542b
          : cs === 'velvet_armchair'
            ? 0x3b2a4a
            : cs === 'emerald_armchair'
              ? 0x14532d
              : 0x181c24;
      const cMat = trackDyn(
        new THREE.MeshStandardMaterial({
          color: matColor,
          roughness: cs.includes('armchair') ? 0.88 : 0.56,
          metalness: 0.06,
        }),
      );
      const isLounge = cs === 'velvet_armchair' || cs === 'emerald_armchair';
      for (const seat of [seats.A, seats.B]) {
        const ch = isLounge
          ? buildVelvetArmchair(cMat, darkWoodMat, brassMatShared, seat.position[0], seat.position[2], seat.rotationY)
          : buildExecutiveChair(cMat, metalMat, seat.position[0], seat.position[2], seat.rotationY);
        customChairsGroup.add(ch);
      }
    }

    // 3) Floor & Wall Tonal Finishes
    const floorHexMap: Record<StudioDecorState['swaps']['floorFinish'], number | null> = {
      default: null,
      dark_espresso: 0x2a1d14,
      slate_graphite: 0x182230,
      warm_oak: 0x6f553c,
      travertine: 0xcabaa3,
    };
    const nextFloorHex = floorHexMap[decor.swaps.floorFinish] ?? resolveDefaultFloorHex(currentActiveSet);
    floorMat.color.setHex(nextFloorHex);

    const wallTintMap: Record<StudioDecorState['swaps']['wallTone'], number> = {
      default: 0xffffff,
      deep_teal: 0x8cc0c8,
      warm_sand: 0xf7e6cb,
      midnight_cobalt: 0x8aa8d8,
      studio_pearl: 0xffffff,
    };
    const wTint = wallTintMap[decor.swaps.wallTone];
    sharedWallMat.color.setHex(wTint);
    conceptWallMatA.color.setHex(wTint);
    conceptWallMatC.color.setHex(wTint);

    // 4) Lighting Mood Override (preserving crisp contrast or reverting cleanly)
    const mood = decor.swaps.lightingMood;
    if (mood === 'daylight_editorial') {
      targetKeyColor.set('#FFF6E3');
      targetFillColor.set('#CFE7FB');
      targetRimColor.set('#FDE68A');
      targetAmbient = 1.18;
    } else if (mood === 'warm_golden') {
      targetKeyColor.set('#FFE6BF');
      targetFillColor.set('#FCD9B8');
      targetRimColor.set('#F59E0B');
      targetAmbient = 1.05;
    } else if (mood === 'crisp_commercial') {
      targetKeyColor.set('#FFFFFF');
      targetFillColor.set('#E0F2FE');
      targetRimColor.set('#7DD3FC');
      targetAmbient = 1.24;
    } else if (mood === 'evening_dramatic') {
      targetKeyColor.set('#FFEEDD');
      targetFillColor.set('#64748B');
      targetRimColor.set('#F59E0B');
      targetAmbient = 0.72;
    } else {
      targetKeyColor.copy(baseKeyHex);
      targetFillColor.copy(baseFillHex);
      targetRimColor.copy(baseRimHex);
      targetAmbient = baseAmbientForSet;
    }

    const isExtendedSpace = decor.spaceMode === 'extended' || currentActiveSet === 'extended_stage';
    floor.scale.setScalar(isExtendedSpace ? 1.28 : 1.0);

    // 5) Build & Place Collision-Resolved Added Decor Items (skipping hidden items)
    const resolvedSoFar: ResolvedPlacement[] = [];
    for (const item of decor.addedItems) {
      if (item.visible === false) continue;
      const resolved = resolveDecorPlacement(item, resolvedSoFar, currentActiveSet);
      resolvedSoFar.push(resolved);
      const grp = buildCustomDecorItemGroup(item, resolved);
      if (item.layerOrder !== undefined) grp.renderOrder = item.layerOrder;
      if (item.opacity !== undefined && item.opacity < 0.99) {
        const clamped = Math.max(0.2, Math.min(1, item.opacity));
        grp.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => {
              if ('opacity' in m) {
                (m as THREE.Material & { opacity: number; transparent: boolean }).transparent = true;
                (m as THREE.Material & { opacity: number; transparent: boolean }).opacity = clamped;
              }
            });
          }
        });
      }
      customAddedGroup.add(grp);
    }
  };

  return {
    root,
    applyShowTheme(show, nextLang, activeSetOverride) {
      currentShowRef = show;
      currentLangRef = nextLang;
      const targetSet = activeSetOverride ?? show.layoutId;
      applyLayoutVisibility(targetSet);
      syncTotemVisibility();

      if (targetSet === 'daylight_loft') {
        const nextConceptA = createConceptBackdropTexture('daylight_loft', show, maxAnisotropy, nextLang);
        conceptWallMatA.map = nextConceptA;
        conceptWallMatA.needsUpdate = true;
        conceptFlatMatA.map = nextConceptA;
        conceptFlatMatA.needsUpdate = true;
        conceptWallTexA.dispose();
        conceptWallTexA = nextConceptA;

        baseKeyHex.set('#FFF5E0');
        baseFillHex.set('#CBE4FA');
        baseRimHex.set('#FDE68A');
        baseAmbientForSet = 1.18;

        targetKeyColor.copy(baseKeyHex);
        targetFillColor.copy(baseFillHex);
        targetRimColor.copy(baseRimHex);
        targetLedColor.set('#B45309');
        targetGoldColor.set('#C2954E');
        targetAmbient = baseAmbientForSet;
      } else if (targetSet === 'brand_demo_stage') {
        const nextConceptC = createConceptBackdropTexture('brand_demo_stage', show, maxAnisotropy, nextLang);
        conceptWallMatC.map = nextConceptC;
        conceptWallMatC.needsUpdate = true;
        conceptWallTexC.dispose();
        conceptWallTexC = nextConceptC;
        rebuildProductStageTex(nextLang);

        baseKeyHex.set('#FFFFFF');
        baseFillHex.set('#D4E8F8');
        baseRimHex.set('#7DD3FC');
        baseAmbientForSet = 1.22;

        targetKeyColor.copy(baseKeyHex);
        targetFillColor.copy(baseFillHex);
        targetRimColor.copy(baseRimHex);
        targetLedColor.set('#0284C7');
        targetGoldColor.set('#0EA5E9');
        targetAmbient = baseAmbientForSet;
      } else if (targetSet === 'extended_stage') {
        const nextConceptE = createConceptBackdropTexture('extended_stage', show, maxAnisotropy, nextLang);
        conceptWallMatE.map = nextConceptE;
        conceptWallMatE.needsUpdate = true;
        conceptWallTexE.dispose();
        conceptWallTexE = nextConceptE;

        baseKeyHex.set('#FFF9F0');
        baseFillHex.set('#C9E2F8');
        baseRimHex.set('#7DD3FC');
        baseAmbientForSet = 1.18;

        targetKeyColor.copy(baseKeyHex);
        targetFillColor.copy(baseFillHex);
        targetRimColor.copy(baseRimHex);
        targetLedColor.set('#0EA5E9');
        targetGoldColor.set('#D9A441');
        targetAmbient = baseAmbientForSet;
      } else {
        const nextWallTex = createShowBackdropTexture(show, maxAnisotropy, nextLang);
        sharedWallMat.map = nextWallTex;
        sharedWallMat.needsUpdate = true;
        sharedFlatScreenMat.map = nextWallTex;
        sharedFlatScreenMat.needsUpdate = true;
        currentBackdropTex.dispose();
        currentBackdropTex = nextWallTex;

        const nextDeskTex = createDeskFrontTexture(show, maxAnisotropy);
        deskFrontMat.map = nextDeskTex;
        deskFrontMat.emissiveMap = nextDeskTex;
        deskFrontMat.needsUpdate = true;
        currentDeskTex.dispose();
        currentDeskTex = nextDeskTex;

        baseKeyHex.set(show.keyLightHex);
        baseFillHex.set(show.fillLightHex);
        baseRimHex.set(show.rimLightHex);
        baseAmbientForSet = show.ambientIntensity;

        targetKeyColor.copy(baseKeyHex);
        targetFillColor.copy(baseFillHex);
        targetRimColor.copy(baseRimHex);
        targetLedColor.set(show.deskLedHex);
        targetGoldColor.set(show.accentHex);
        targetAmbient = baseAmbientForSet;
      }

      if (activeDecorState) {
        applyDecorStateRuntime(activeDecorState);
      }
    },
    applyDecorState(decor) {
      applyDecorStateRuntime(decor);
    },
    updateSponsorScreen({ visible, accentHex, label, tagline, logoUrl }) {
      desiredSponsorVisible = visible;
      syncTotemVisibility();
      if (!visible) return;

      if (logoUrl && logoUrl !== loadedLogoUrl) {
        loadedLogoUrl = logoUrl;
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          if (loadedLogoUrl === logoUrl) {
            loadedLogoImg = img;
            rebuildSponsorTex(accentHex, label, tagline, img);
            rebuildProductStageTex(currentLangRef);
          }
        };
        img.onerror = () => {
          loadedLogoImg = null;
          rebuildSponsorTex(accentHex, label, tagline, null);
          rebuildProductStageTex(currentLangRef);
        };
        img.src = logoUrl;
        return;
      }

      if (!logoUrl) {
        loadedLogoUrl = null;
        loadedLogoImg = null;
      }
      rebuildSponsorTex(accentHex, label, tagline, loadedLogoImg);
    },
    setThirdSeatActive(active) {
      const seat = getStudioAnchorPlacements(currentActiveSet).C;
      thirdChairGroup.position.set(seat.position[0], 0, seat.position[2]);
      thirdChairGroup.rotation.y = seat.rotationY;
      thirdChairGroup.visible = active;
    },
    update(dt, elapsedSec) {
      const blend = Math.min(1, dt * 4.5);
      keyLight.color.lerp(targetKeyColor, blend);
      fillLight.color.lerp(targetFillColor, blend);
      rimLight.color.lerp(targetRimColor, blend);
      ledAccentMat.color.lerp(targetLedColor, blend);
      goldTrimMat.color.lerp(targetGoldColor, blend);
      hemi.intensity += (targetAmbient - hemi.intensity) * blend;
      beautyBounce.intensity = 2.55 + Math.sin(elapsedSec * 0.8) * 0.12;
      if (haloMesh && setTechLab.visible) {
        haloMesh.rotation.z = elapsedSec * 0.12;
        haloMesh.position.y = 2.52 + Math.sin(elapsedSec * 0.9) * 0.025;
      }
      if (productHeroPod && setBrandDemoStage.visible) {
        productHeroPod.rotation.y = Math.sin(elapsedSec * 0.55) * 0.28;
        productHeroPod.position.y = 1.18 + Math.sin(elapsedSec * 1.4) * 0.018;
      }
    },
    dispose() {
      void currentShowRef;
      disposeDynamic();
      currentBackdropTex.dispose();
      currentDeskTex.dispose();
      currentSponsorTex.dispose();
      currentLambadaTex.dispose();
      currentMugTex.dispose();
      conceptWallTexA.dispose();
      conceptWallTexC.dispose();
      conceptWallTexE.dispose();
      productScreenTex.dispose();
      disposables.forEach((d) => d.dispose());
      root.parent?.remove(root);
    },
  };
}
