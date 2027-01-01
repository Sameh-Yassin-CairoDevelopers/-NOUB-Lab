import * as THREE from 'three';
import type { ActiveStudioSetId, ShowTheme } from '../types/studio';
import type { LangId } from '../components/ThemeSystem';
import { createBrushedMetalTexture } from '../engine/textures';
import {
  createConceptBackdropTexture,
  createDeskFrontTexture,
  createLambadaScreenTexture,
  createProductStageScreenTexture,
  createShowBackdropTexture,
  createSponsorMugTexture,
  createSponsorScreenTexture,
} from './studioBackdrops';

export interface BroadcastStudioRig {
  root: THREE.Group;
  applyShowTheme: (show: ShowTheme, lang: LangId, activeSetOverride?: ActiveStudioSetId) => void;
  updateSponsorScreen: (opts: {
    visible: boolean;
    accentHex: string;
    label: string;
    tagline: string;
    logoUrl: string | null;
  }) => void;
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
 * Builds the 5 genuinely distinct 3D TV studio locations inside NOUB TV:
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
  root.name = 'noub_tv_studio';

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
    setCurvedNews.add(ledWall);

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
    setCurvedNews.add(deskTop);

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
    setCurvedNews.add(topTrim);
    const ledRail = new THREE.Mesh(trimGeo, ledAccentMat);
    ledRail.position.y = deskH - 0.048;
    setCurvedNews.add(ledRail);
    const botLedRail = new THREE.Mesh(trimGeo, ledAccentMat);
    botLedRail.position.y = 0.06;
    setCurvedNews.add(botLedRail);

    const frontSegGeo = track(
      new THREE.CylinderGeometry(1.72, 1.66, deskH - 0.04, 48, 1, true, -0.82, 1.64),
    );
    const deskFront = new THREE.Mesh(frontSegGeo, deskFrontMat);
    deskFront.position.set(0, (deskH - 0.04) / 2, deskZ - 1.38);
    setCurvedNews.add(deskFront);

    const backing = new THREE.Mesh(track(new THREE.BoxGeometry(2.58, deskH - 0.06, 0.34)), darkWoodMat);
    backing.position.set(0, (deskH - 0.06) / 2, deskZ + 0.04);
    setCurvedNews.add(backing);

    setCurvedNews.add(buildDeskMic(-0.26, deskH + 0.015, deskZ - 0.02, 0.48, metalMat));
    setCurvedNews.add(buildDeskMic(0.26, deskH + 0.015, deskZ - 0.02, -0.48, metalMat));
    setCurvedNews.add(buildScriptTablet(-0.62, deskH + 0.012, deskZ - 0.14, 0.14, ledAccentMat));
    setCurvedNews.add(buildScriptTablet(0.62, deskH + 0.012, deskZ - 0.14, -0.14, ledAccentMat));

    setCurvedNews.add(buildBrandedMug(-0.92, deskH + 0.022, deskZ - 0.12, -0.35));
    setCurvedNews.add(buildBrandedMug(0.92, deskH + 0.022, deskZ - 0.12, 0.35));

    setCurvedNews.add(buildExecutiveChair(leatherMat, metalMat, -0.62, -0.02, 0.14));
    setCurvedNews.add(buildExecutiveChair(leatherMat, metalMat, 0.62, -0.02, -0.14));

    for (const lx of [-1.45, 0, 1.45]) {
      const bar = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.88, 0.045, 0.18)),
        track(new THREE.MeshBasicMaterial({ color: 0xf8fafc })),
      );
      bar.position.set(lx, 2.95, 0.6);
      bar.rotation.x = 0.25;
      setCurvedNews.add(bar);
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
    setWeatherGlass.add(skyWall);

    // Bright champagne-steel atrium mullions offset from center so NOUB TV stays unobstructed
    const mullionMat = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.78 }));
    for (const i of [-3.1, -2.05, -1.0, 1.0, 2.05, 3.1]) {
      const theta = Math.PI + (i / 6.5) * skyArc;
      const mx = Math.sin(theta) * (skyR - 0.25);
      const mz = 0.35 + Math.cos(theta) * (skyR - 0.25);
      const mullion = new THREE.Mesh(track(new THREE.BoxGeometry(0.085, skyH, 0.14)), mullionMat);
      mullion.position.set(mx, skyH / 2 - 0.02, mz);
      mullion.lookAt(0, skyH / 2 - 0.02, 0.35);
      setWeatherGlass.add(mullion);
    }
    for (const ty of [0.92, 2.55, 3.85]) {
      const transGeo = track(new THREE.TorusGeometry(skyR - 0.25, 0.04, 8, 56, skyArc));
      const trans = new THREE.Mesh(transGeo, mullionMat);
      trans.rotation.x = Math.PI / 2;
      trans.rotation.z = -Math.PI / 2 - skyArc / 2;
      trans.position.set(0, ty, 0.35);
      setWeatherGlass.add(trans);
    }

    // Light oak-slat & white quartz morning/weather desk
    const deskTop = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.65, 0.06, 0.76)),
      frostedWhiteMat,
    );
    deskTop.position.set(0, deskH + 0.015, deskZ + 0.06);
    setWeatherGlass.add(deskTop);

    const deskBody = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.50, deskH - 0.02, 0.56)),
      warmOakMat,
    );
    deskBody.position.set(0, (deskH - 0.02) / 2, deskZ + 0.06);
    setWeatherGlass.add(deskBody);

    // Architectural vertical oak slats across front facade
    for (let i = -11; i <= 11; i++) {
      const slat = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.055, deskH - 0.14, 0.04)),
        darkWoodMat,
      );
      slat.position.set(i * 0.105, deskH / 2, deskZ + 0.35);
      setWeatherGlass.add(slat);
    }
    const frontEmblem = new THREE.Mesh(track(new THREE.PlaneGeometry(1.15, 0.28)), deskFrontMat);
    frontEmblem.position.set(0, deskH - 0.20, deskZ + 0.38);
    setWeatherGlass.add(frontEmblem);

    setWeatherGlass.add(buildDeskMic(-0.26, deskH + 0.045, deskZ - 0.04, 0.45, metalMat));
    setWeatherGlass.add(buildDeskMic(0.26, deskH + 0.045, deskZ - 0.04, -0.45, metalMat));
    setWeatherGlass.add(buildScriptTablet(-0.62, deskH + 0.045, deskZ - 0.12, 0.12, ledAccentMat));
    setWeatherGlass.add(buildScriptTablet(0.62, deskH + 0.045, deskZ - 0.12, -0.12, ledAccentMat));
    setWeatherGlass.add(buildBrandedMug(-0.92, deskH + 0.045, deskZ - 0.10, -0.35));
    setWeatherGlass.add(buildBrandedMug(0.92, deskH + 0.045, deskZ - 0.10, 0.35));

    const ivoryLeather = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.04 }));
    setWeatherGlass.add(buildExecutiveChair(ivoryLeather, metalMat, -0.62, -0.02, 0.14));
    setWeatherGlass.add(buildExecutiveChair(ivoryLeather, metalMat, 0.62, -0.02, -0.14));

    // Lush architectural studio plants placed clear of the 4B sponsor totem
    setWeatherGlass.add(buildStudioPlant(-2.68, -1.65, 1.08));
    setWeatherGlass.add(buildStudioPlant(2.35, -1.15, 1.05));
    setWeatherGlass.add(buildStudioPlant(1.95, 0.65, 0.72));

    // Floating side weather radar monitor on the right wing
    const wingFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.22, 0.88, 0.05)), mullionMat);
    wingFrame.position.set(2.05, 1.55, -0.82);
    wingFrame.rotation.y = -0.42;
    setWeatherGlass.add(wingFrame);
    const wingScr = new THREE.Mesh(track(new THREE.PlaneGeometry(1.12, 0.78)), sharedFlatScreenMat);
    wingScr.position.set(2.025, 1.55, -0.785);
    wingScr.rotation.y = -0.42;
    setWeatherGlass.add(wingScr);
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
    setSportsArena.add(backWall);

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
    setSportsArena.add(topDeck);

    const centerFacet = new THREE.Mesh(track(new THREE.BoxGeometry(1.75, deskH - 0.04, 0.56)), darkMetalMat);
    centerFacet.position.set(0, (deskH - 0.04) / 2, deskZ + 0.12);
    setSportsArena.add(centerFacet);

    const frontFace = new THREE.Mesh(track(new THREE.PlaneGeometry(1.64, 0.42)), deskFrontMat);
    frontFace.position.set(0, deskH - 0.24, deskZ + 0.405);
    setSportsArena.add(frontFace);

    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, deskH - 0.06, 0.52)), darkMetalMat);
      wing.position.set(side * 1.05, (deskH - 0.06) / 2, deskZ - 0.02);
      wing.rotation.y = side * -0.45;
      setSportsArena.add(wing);

      const slash = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, deskH + 0.02, 0.04)), ledAccentMat);
      slash.position.set(side * 0.87, deskH / 2, deskZ + 0.41);
      slash.rotation.z = side * -0.18;
      setSportsArena.add(slash);

      // Floating angled wing LED monitor flanking the anchors
      const mFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.18, 0.78, 0.05)), darkMetalMat);
      mFrame.position.set(side * 2.18, 1.56, -0.82);
      mFrame.rotation.y = side * -0.48;
      setSportsArena.add(mFrame);

      const mScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(1.08, 0.68)), sharedFlatScreenMat);
      mScreen.position.set(side * 2.155, 1.56, -0.785);
      mScreen.rotation.y = side * -0.48;
      setSportsArena.add(mScreen);
    }

    setSportsArena.add(buildDeskMic(-0.26, deskH + 0.042, deskZ - 0.04, 0.45, metalMat));
    setSportsArena.add(buildDeskMic(0.26, deskH + 0.042, deskZ - 0.04, -0.45, metalMat));
    setSportsArena.add(buildScriptTablet(-0.62, deskH + 0.042, deskZ - 0.14, 0.14, ledAccentMat));
    setSportsArena.add(buildScriptTablet(0.62, deskH + 0.042, deskZ - 0.14, -0.14, ledAccentMat));
    setSportsArena.add(buildBrandedMug(-0.92, deskH + 0.044, deskZ - 0.12, -0.35));
    setSportsArena.add(buildBrandedMug(0.92, deskH + 0.044, deskZ - 0.12, 0.35));

    setSportsArena.add(buildExecutiveChair(leatherMat, metalMat, -0.62, -0.02, 0.14));
    setSportsArena.add(buildExecutiveChair(leatherMat, metalMat, 0.62, -0.02, -0.14));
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
      setTalkLounge.add(slat);
    }

    // Large framed studio lounge LED screen behind the hosts
    const frameW = 3.55;
    const frameH = 1.98;
    const frameBox = new THREE.Mesh(track(new THREE.BoxGeometry(frameW + 0.18, frameH + 0.18, 0.10)), goldTrimMat);
    frameBox.position.set(0, 1.56, -2.55);
    setTalkLounge.add(frameBox);

    const screenMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(frameW, frameH)), sharedFlatScreenMat);
    screenMesh.position.set(0, 1.56, -2.49);
    setTalkLounge.add(screenMesh);

    // Two plush velvet lounge armchairs matching anchorRig talk_lounge seat height (-0.36 / -0.38)
    const velvetMat = track(new THREE.MeshStandardMaterial({ color: 0x3b2a4a, roughness: 0.88, metalness: 0.04 }));
    setTalkLounge.add(buildVelvetArmchair(velvetMat, darkWoodMat, goldTrimMat, -0.62, -0.02, 0.16));
    setTalkLounge.add(buildVelvetArmchair(velvetMat, darkWoodMat, goldTrimMat, 0.62, -0.02, -0.16));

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
    setTalkLounge.add(tableTop);

    const tableRim = new THREE.Mesh(track(new THREE.TorusGeometry(0.56, 0.012, 8, 40)), goldTrimMat);
    tableRim.rotation.x = Math.PI / 2;
    tableRim.position.set(0, tableH - 0.01, tableZ);
    setTalkLounge.add(tableRim);

    const tableBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.30, tableH - 0.02, 24)), darkMetalMat);
    tableBase.position.set(0, (tableH - 0.02) / 2, tableZ);
    setTalkLounge.add(tableBase);

    // Compact table props: 4B-branded ceramic coffee mugs, saucer & stacked art books
    const cupMat = track(new THREE.MeshStandardMaterial({ color: 0xf7f2e8, roughness: 0.28 }));
    for (const cx of [-0.26, 0.26]) {
      const saucer = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.052, 0.01, 16)), cupMat);
      saucer.position.set(cx, tableH + 0.026, tableZ - 0.06);
      setTalkLounge.add(saucer);
      setTalkLounge.add(buildBrandedMug(cx, tableH + 0.031, tableZ - 0.06, cx < 0 ? -0.3 : 0.3, 0.85));
    }
    const book = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.26, 0.026, 0.19)),
      track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })),
    );
    book.position.set(0, tableH + 0.034, tableZ + 0.04);
    book.rotation.y = 0.22;
    setTalkLounge.add(book);

    setTalkLounge.add(buildDeskMic(-0.18, tableH + 0.02, tableZ - 0.26, 0.35, goldTrimMat, 0.78));
    setTalkLounge.add(buildDeskMic(0.18, tableH + 0.02, tableZ - 0.26, -0.35, goldTrimMat, 0.78));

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
    setTalkLounge.add(buildFloorLamp(-1.55, -1.58, goldTrimMat, shadeMat));
    setTalkLounge.add(buildFloorLamp(1.55, -1.58, goldTrimMat, shadeMat));
    setTalkLounge.add(buildStudioPlant(-2.68, -1.55, 0.92));
    setTalkLounge.add(buildStudioPlant(2.45, -0.35, 0.96));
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
    setTechLab.add(techWall);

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
      setTechLab.add(fin);

      const finRail = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 1.98, 0.03)), ledAccentMat);
      finRail.position.set(side * 2.40, 1.38, -1.40);
      setTechLab.add(finRail);
    }

    // Minimalist sculptural white floating keynote desk
    const deskTop = new THREE.Mesh(track(new THREE.BoxGeometry(2.58, 0.05, 0.72)), frostedWhiteMat);
    deskTop.position.set(0, deskH + 0.015, deskZ + 0.04);
    setTechLab.add(deskTop);

    const pedestal = new THREE.Mesh(track(new THREE.CylinderGeometry(0.72, 0.52, deskH - 0.02, 32)), frostedWhiteMat);
    pedestal.scale.set(1.55, 1, 0.42);
    pedestal.position.set(0, (deskH - 0.02) / 2, deskZ + 0.04);
    setTechLab.add(pedestal);

    const deskGlow = new THREE.Mesh(track(new THREE.BoxGeometry(2.60, 0.016, 0.02)), ledAccentMat);
    deskGlow.position.set(0, deskH - 0.015, deskZ + 0.405);
    setTechLab.add(deskGlow);

    const frontFace = new THREE.Mesh(track(new THREE.PlaneGeometry(1.42, 0.34)), deskFrontMat);
    frontFace.position.set(0, deskH - 0.24, deskZ + 0.355);
    setTechLab.add(frontFace);

    setTechLab.add(buildDeskMic(-0.26, deskH + 0.04, deskZ - 0.05, 0.45, metalMat));
    setTechLab.add(buildDeskMic(0.26, deskH + 0.04, deskZ - 0.05, -0.45, metalMat));
    setTechLab.add(buildScriptTablet(-0.62, deskH + 0.04, deskZ - 0.14, 0.12, ledAccentMat));
    setTechLab.add(buildScriptTablet(0.62, deskH + 0.04, deskZ - 0.14, -0.12, ledAccentMat));
    setTechLab.add(buildBrandedMug(-0.92, deskH + 0.04, deskZ - 0.12, -0.35));
    setTechLab.add(buildBrandedMug(0.92, deskH + 0.04, deskZ - 0.12, 0.35));

    const whiteLeather = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42, metalness: 0.08 }));
    setTechLab.add(buildExecutiveChair(whiteLeather, metalMat, -0.62, -0.02, 0.14));
    setTechLab.add(buildExecutiveChair(whiteLeather, metalMat, 0.62, -0.02, -0.14));
  }

  // ===========================================================================
  // PREVIEW CONCEPT A: daylight_loft — Daylight Editorial Loft (Warm Sunlit Asymmetry)
  // ===========================================================================
  const setDaylightLoft = new THREE.Group();
  setDaylightLoft.name = 'set_daylight_loft';
  root.add(setDaylightLoft);
  let conceptWallTexA = createConceptBackdropTexture('daylight_loft', initialShow, maxAnisotropy, lang);
  const conceptWallMatA = track(new THREE.MeshBasicMaterial({ map: conceptWallTexA, side: THREE.BackSide }));
  const conceptFlatMatA = track(new THREE.MeshBasicMaterial({ map: conceptWallTexA }));
  {
    const travertineFloor = new THREE.Mesh(
      track(new THREE.CylinderGeometry(3.4, 3.5, 0.032, 56)),
      track(new THREE.MeshStandardMaterial({ color: 0xd9cfc0, roughness: 0.72, metalness: 0.02 })),
    );
    travertineFloor.position.set(0.15, -0.01, -0.05);
    setDaylightLoft.add(travertineFloor);

    // Subtle oak perimeter border (zero neon)
    const woodRim = new THREE.Mesh(track(new THREE.TorusGeometry(3.42, 0.025, 8, 64)), warmOakMat);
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
    setDaylightLoft.add(loftWall);

    // Tall sunlit timber-mullioned loft windows streaming natural daylight from right architectural bay
    const windowBay = new THREE.Group();
    windowBay.position.set(1.65, 1.95, -2.55);
    windowBay.rotation.y = -0.34;
    setDaylightLoft.add(windowBay);

    const windowGlowMat = track(
      new THREE.MeshBasicMaterial({ color: 0xfff9ea, transparent: true, opacity: 0.78 }),
    );
    const windowPane = new THREE.Mesh(track(new THREE.PlaneGeometry(2.15, 3.2)), windowGlowMat);
    windowBay.add(windowPane);
    for (const mx of [-1.08, -0.36, 0.36, 1.08]) {
      const mBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.065, 3.25, 0.10)), darkWoodMat);
      mBar.position.set(mx, 0, 0.03);
      windowBay.add(mBar);
    }
    for (const my of [-1.58, -0.52, 0.54, 1.6]) {
      const hBar = new THREE.Mesh(track(new THREE.BoxGeometry(2.22, 0.065, 0.10)), darkWoodMat);
      hBar.position.set(0, my, 0.03);
      windowBay.add(hBar);
    }

    // Off-center asymmetrical editorial L-desk crafted in natural light oak & honed travertine
    const loftDesk = new THREE.Group();
    loftDesk.position.set(0.20, 0, 0.56);
    loftDesk.rotation.y = -0.09;
    setDaylightLoft.add(loftDesk);

    const travertineMat = track(
      new THREE.MeshStandardMaterial({ color: 0xede7dc, roughness: 0.48, metalness: 0.04 }),
    );
    const brassMat = track(
      new THREE.MeshStandardMaterial({ color: 0xc2954e, roughness: 0.28, metalness: 0.85 }),
    );

    const mainTop = new THREE.Mesh(track(new THREE.BoxGeometry(2.38, 0.055, 0.74)), warmOakMat);
    mainTop.position.set(0, deskH + 0.015, 0);
    loftDesk.add(mainTop);

    // L-return wing hugging Host B slightly forward
    const sideWing = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.055, 0.68)), warmOakMat);
    sideWing.position.set(0.98, deskH + 0.015, -0.24);
    loftDesk.add(sideWing);

    const frontSlab = new THREE.Mesh(track(new THREE.BoxGeometry(2.16, deskH - 0.04, 0.42)), travertineMat);
    frontSlab.position.set(0.02, (deskH - 0.04) / 2, 0.11);
    loftDesk.add(frontSlab);

    const brassInlay = new THREE.Mesh(track(new THREE.BoxGeometry(2.18, 0.018, 0.03)), brassMat);
    brassInlay.position.set(0.02, deskH - 0.09, 0.325);
    loftDesk.add(brassInlay);

    // Editorial props (Single ceramic mug on Host A side, reading lamp on right wing, clean books)
    setDaylightLoft.add(buildBrandedMug(-0.56, deskH + 0.044, 0.48, -0.22));
    setDaylightLoft.add(buildDeskMic(-0.18, deskH + 0.044, 0.46, 0.42, brassMat));
    setDaylightLoft.add(buildDeskMic(0.46, deskH + 0.044, 0.56, -0.46, brassMat));
    setDaylightLoft.add(buildScriptTablet(-0.34, deskH + 0.044, 0.42, 0.24, ledAccentMat));

    // Small brass editorial desk lamp on right L-corner
    const dLampBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.075, 0.085, 0.02, 16)), brassMat);
    dLampBase.position.set(1.18, deskH + 0.05, 0.36);
    setDaylightLoft.add(dLampBase);
    const dLampStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.01, 0.012, 0.34, 8)), brassMat);
    dLampStem.position.set(1.18, deskH + 0.22, 0.36);
    setDaylightLoft.add(dLampStem);
    const dLampHead = new THREE.Mesh(track(new THREE.ConeGeometry(0.09, 0.12, 16)), brassMat);
    dLampHead.position.set(1.12, deskH + 0.37, 0.36);
    dLampHead.rotation.z = 0.6;
    setDaylightLoft.add(dLampHead);

    // Cognac camel leather chairs matched strictly to Concept A asymmetric seating
    const camelLeather = track(new THREE.MeshStandardMaterial({ color: 0x8b5a36, roughness: 0.58, metalness: 0.05 }));
    setDaylightLoft.add(buildExecutiveChair(camelLeather, brassMat, -0.34, -0.05, 0.30));
    setDaylightLoft.add(buildExecutiveChair(camelLeather, brassMat, 0.76, 0.14, -0.44));

    // Left wing: Tall floating vertical editorial screen (replacing symmetrical totems)
    const edFrame = new THREE.Mesh(track(new THREE.BoxGeometry(0.84, 1.62, 0.06)), darkWoodMat);
    edFrame.position.set(-1.90, 1.44, -0.92);
    edFrame.rotation.y = 0.36;
    setDaylightLoft.add(edFrame);
    const edScreen = new THREE.Mesh(track(new THREE.PlaneGeometry(0.74, 1.46)), conceptFlatMatA);
    edScreen.position.set(-1.88, 1.44, -0.885);
    edScreen.rotation.y = 0.36;
    setDaylightLoft.add(edScreen);

    // Right wing: Architectural oak bookcase credenza + brass floor lamp + indoor plants
    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(2.22, 0, -1.06);
    shelfGroup.rotation.y = -0.36;
    setDaylightLoft.add(shelfGroup);
    for (const sx of [-0.52, 0.52]) {
      const side = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 2.05, 0.36)), warmOakMat);
      side.position.set(sx, 1.02, 0);
      shelfGroup.add(side);
    }
    for (const sy of [0.16, 0.74, 1.32, 1.90]) {
      const board = new THREE.Mesh(track(new THREE.BoxGeometry(1.10, 0.04, 0.36)), warmOakMat);
      board.position.set(0, sy, 0);
      shelfGroup.add(board);
    }
    const bookColors = [0x1e3a5f, 0x92400e, 0x334155, 0xb45309, 0x3f6212];
    for (let bi = 0; bi < 6; bi++) {
      const bk = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.042, 0.22 + (bi % 3) * 0.04, 0.24)),
        track(new THREE.MeshStandardMaterial({ color: bookColors[bi % bookColors.length], roughness: 0.75 })),
      );
      bk.position.set(-0.34 + bi * 0.06, 0.87, 0);
      shelfGroup.add(bk);
    }
    const warmShade = track(
      new THREE.MeshStandardMaterial({ color: 0xfff7e2, emissive: new THREE.Color(0xfef3c7), emissiveIntensity: 0.4, side: THREE.DoubleSide }),
    );
    setDaylightLoft.add(buildFloorLamp(1.52, -1.48, brassMat, warmShade));
    setDaylightLoft.add(buildStudioPlant(-2.48, -1.45, 0.86));
    setDaylightLoft.add(buildStudioPlant(2.58, -0.35, 1.04));
  }

  // ===========================================================================
  // PREVIEW CONCEPT C: brand_demo_stage — Bright Commercial & 3D Product Demo Stage
  // ===========================================================================
  const setBrandDemoStage = new THREE.Group();
  setBrandDemoStage.name = 'set_brand_demo_stage';
  root.add(setBrandDemoStage);
  let conceptWallTexC = createConceptBackdropTexture('brand_demo_stage', initialShow, maxAnisotropy, lang);
  const conceptWallMatC = track(new THREE.MeshBasicMaterial({ map: conceptWallTexC, side: THREE.BackSide }));
  let productScreenTex = createProductStageScreenTexture(maxAnisotropy, lang, null, null);
  const productScreenMat = track(new THREE.MeshBasicMaterial({ map: productScreenTex }));
  let productHeroBoxMat = track(
    new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.28, metalness: 0.14 }),
  );
  let productHeroPod: THREE.Group | null = null;
  {
    // Bright matte off-white studio plinth
    const stagePlinth = new THREE.Mesh(
      track(new THREE.CylinderGeometry(3.55, 3.68, 0.04, 56)),
      track(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.36, metalness: 0.06 })),
    );
    stagePlinth.position.set(-0.15, -0.015, 0);
    setBrandDemoStage.add(stagePlinth);

    const wallR = 4.95;
    const wallH = 3.95;
    const wallArc = Math.PI * 0.78;
    const stageWallGeo = track(
      new THREE.CylinderGeometry(wallR, wallR, wallH, 56, 1, true, Math.PI - wallArc / 2, wallArc),
    );
    flipCylinderUvX(stageWallGeo);
    const stageWall = new THREE.Mesh(stageWallGeo, conceptWallMatC);
    stageWall.position.set(0, wallH / 2 - 0.02, 0.42);
    setBrandDemoStage.add(stageWall);

    // Overhead diffused studio softbox light panels (clean daylight architecture, zero neon rings)
    const softboxMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    for (const sx of [-1.45, 0.35]) {
      const panelFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.36, 0.07, 0.68)), metalMat);
      panelFrame.position.set(sx, 2.75, 0.10);
      panelFrame.rotation.x = 0.18;
      setBrandDemoStage.add(panelFrame);
      const diffuser = new THREE.Mesh(track(new THREE.PlaneGeometry(1.26, 0.58)), softboxMat);
      diffuser.position.set(sx, 2.71, 0.11);
      diffuser.rotation.x = Math.PI / 2 + 0.18;
      setBrandDemoStage.add(diffuser);
    }

    // LEFT STAGE (X = -1.46): Illuminated Multi-Tier 3D Product Hero Pedestal + 145deg Broken-Angle Spec Screen
    const pedestalMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.12 }));
    const slateBaseMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.34, metalness: 0.45 }));
    const skyGlowMat = track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

    const pedX = -1.46;
    const pedZ = 0.14;
    const pBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.46, 0.52, 0.08, 36)), slateBaseMat);
    pBase.position.set(pedX, 0.04, pedZ);
    setBrandDemoStage.add(pBase);

    const pCol = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.38, 0.84, 36)), pedestalMat);
    pCol.position.set(pedX, 0.50, pedZ);
    setBrandDemoStage.add(pCol);

    const pHalo = new THREE.Mesh(track(new THREE.TorusGeometry(0.35, 0.014, 10, 40)), skyGlowMat);
    pHalo.rotation.x = Math.PI / 2;
    pHalo.position.set(pedX, 0.93, pedZ);
    setBrandDemoStage.add(pHalo);

    const pTop = new THREE.Mesh(track(new THREE.CylinderGeometry(0.37, 0.34, 0.04, 36)), frostedWhiteMat);
    pTop.position.set(pedX, 0.94, pedZ);
    setBrandDemoStage.add(pTop);

    // Floating rotating 3D Commercial Hero Display Pod on top of the pedestal
    const pod = new THREE.Group();
    pod.position.set(pedX, 1.18, pedZ);
    setBrandDemoStage.add(pod);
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

    // Broken-Angle (145deg) Crisp Brand & Product Wall Screen behind pedestal
    const wallScrFrame = new THREE.Mesh(track(new THREE.BoxGeometry(1.74, 1.28, 0.07)), metalMat);
    wallScrFrame.position.set(-1.76, 1.44, -1.10);
    wallScrFrame.rotation.y = 0.44;
    setBrandDemoStage.add(wallScrFrame);
    const wallScrFace = new THREE.Mesh(track(new THREE.PlaneGeometry(1.64, 1.18)), productScreenMat);
    wallScrFace.position.set(-1.74, 1.44, -1.06);
    wallScrFace.rotation.y = 0.44;
    setBrandDemoStage.add(wallScrFace);

    // RIGHT STAGE: Sleek Shifted Curved Brand Podium matching (-0.06, 0.84) asymmetric host seating
    const podiumGroup = new THREE.Group();
    podiumGroup.position.set(0.38, 0, 0.54);
    podiumGroup.rotation.y = -0.08;
    setBrandDemoStage.add(podiumGroup);

    const podiumTop = new THREE.Mesh(track(new THREE.BoxGeometry(1.94, 0.055, 0.72)), frostedWhiteMat);
    podiumTop.position.set(0, deskH + 0.015, 0);
    podiumGroup.add(podiumTop);

    const podiumBody = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, deskH - 0.03, 0.46)), pedestalMat);
    podiumBody.position.set(0, (deskH - 0.03) / 2, 0.04);
    podiumGroup.add(podiumBody);

    const podiumTrim = new THREE.Mesh(track(new THREE.BoxGeometry(1.80, 0.024, 0.03)), skyGlowMat);
    podiumTrim.position.set(0, deskH - 0.05, 0.28);
    podiumGroup.add(podiumTrim);

    // Pearl-slate studio chairs matched to Concept C shifted seating (-0.06, -0.04) & (0.84, 0.10)
    const pearlLeather = track(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.48, metalness: 0.06 }));
    setBrandDemoStage.add(buildExecutiveChair(pearlLeather, metalMat, -0.06, -0.04, 0.18));
    setBrandDemoStage.add(buildExecutiveChair(pearlLeather, metalMat, 0.84, 0.10, -0.32));

    setBrandDemoStage.add(buildDeskMic(0.14, deskH + 0.044, 0.42, 0.34, metalMat));
    setBrandDemoStage.add(buildDeskMic(0.58, deskH + 0.044, 0.46, -0.34, metalMat));
    setBrandDemoStage.add(buildScriptTablet(-0.04, deskH + 0.044, 0.36, 0.18, skyGlowMat));
    setBrandDemoStage.add(buildBrandedMug(1.06, deskH + 0.044, 0.42, 0.35));

    // Clean vertical architectural baffle fins behind right hosts
    for (let i = 0; i < 6; i++) {
      const fin = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 3.1, 0.22)), pedestalMat);
      fin.position.set(0.35 + i * 0.46, 1.52, -2.55 + i * 0.14);
      fin.rotation.y = -0.22;
      setBrandDemoStage.add(fin);
    }
  }

  const layoutGroups: Record<ActiveStudioSetId, THREE.Group> = {
    curved_news: setCurvedNews,
    weather_glass: setWeatherGlass,
    sports_arena: setSportsArena,
    talk_lounge: setTalkLounge,
    tech_lab: setTechLab,
    daylight_loft: setDaylightLoft,
    brand_demo_stage: setBrandDemoStage,
  };

  let currentActiveSet: ActiveStudioSetId = initialShow.layoutId;
  const applyLayoutVisibility = (setId: ActiveStudioSetId) => {
    currentActiveSet = setId;
    (Object.keys(layoutGroups) as ActiveStudioSetId[]).forEach((key) => {
      layoutGroups[key].visible = key === setId;
    });
    if (setId === 'daylight_loft') {
      floorMat.color.setHex(0xe5ddd0);
    } else if (setId === 'brand_demo_stage') {
      floorMat.color.setHex(0xe8eef5);
    } else if (setId === 'weather_glass') {
      floorMat.color.setHex(0x1f2e3c);
    } else if (setId === 'tech_lab') {
      floorMat.color.setHex(0x152232);
    } else if (setId === 'talk_lounge') {
      floorMat.color.setHex(0x1d1612);
    } else if (setId === 'sports_arena') {
      floorMat.color.setHex(0x091712);
    } else {
      floorMat.color.setHex(0x0d131d);
    }
  };
  applyLayoutVisibility(initialShow.layoutId);

  // ===========================================================================
  // SHARED: 4B Smart Passenger Transport 3D Sponsor Side-Totem Display
  // Positioned gracefully left of the anchor frame so wide & hero shots showcase it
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
  const sponsorScreenMat = track(
    new THREE.MeshBasicMaterial({
      map: currentSponsorTex,
    }),
  );
  const sponsorScreenMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.60, 1.38)), sponsorScreenMat);
  sponsorScreenMesh.position.set(0, 0.88, 0.048);
  sponsorGroup.add(sponsorScreenMesh);

  let loadedLogoUrl: string | null = null;
  let loadedLogoImg: HTMLImageElement | null = null;

  // ===========================================================================
  // SHARED: Ocean Foods Lambada Right-Wing 3D Sponsor Totem Display
  // Symmetric counterpart to left 4B totem, showcasing real Lambada X5 & Mix packs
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
  const lambadaScreenMat = track(
    new THREE.MeshBasicMaterial({
      map: currentLambadaTex,
    }),
  );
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
    x5.src = '/assets/aistudio/images__1__d286d020.jpg';

    const mix = new Image();
    mix.crossOrigin = 'anonymous';
    mix.onload = () => {
      lambadaMixImg = mix;
      rebuildLambadaTex();
    };
    mix.src = '/assets/aistudio/images_8d3265df.jpg';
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

  let currentShowRef: ShowTheme = initialShow;
  let currentLangRef: LangId = lang;
  let desiredSponsorVisible = true;

  const syncTotemVisibility = () => {
    const isConceptPreview =
      currentActiveSet === 'daylight_loft' || currentActiveSet === 'brand_demo_stage';
    sponsorGroup.visible = desiredSponsorVisible && !isConceptPreview;
    lambadaGroup.visible = desiredSponsorVisible && !isConceptPreview;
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

        targetKeyColor.set('#FFF5E0');
        targetFillColor.set('#E0F2FE');
        targetRimColor.set('#FDE68A');
        targetLedColor.set('#B45309');
        targetGoldColor.set('#C2954E');
        targetAmbient = 1.38;
        return;
      }

      if (targetSet === 'brand_demo_stage') {
        const nextConceptC = createConceptBackdropTexture('brand_demo_stage', show, maxAnisotropy, nextLang);
        conceptWallMatC.map = nextConceptC;
        conceptWallMatC.needsUpdate = true;
        conceptWallTexC.dispose();
        conceptWallTexC = nextConceptC;
        rebuildProductStageTex(nextLang);

        targetKeyColor.set('#FFFFFF');
        targetFillColor.set('#E0F2FE');
        targetRimColor.set('#BAE6FD');
        targetLedColor.set('#0284C7');
        targetGoldColor.set('#0EA5E9');
        targetAmbient = 1.44;
        return;
      }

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

      targetKeyColor.set(show.keyLightHex);
      targetFillColor.set(show.fillLightHex);
      targetRimColor.set(show.rimLightHex);
      targetLedColor.set(show.deskLedHex);
      targetGoldColor.set(show.accentHex);
      targetAmbient = show.ambientIntensity;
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
      currentBackdropTex.dispose();
      currentDeskTex.dispose();
      currentSponsorTex.dispose();
      currentLambadaTex.dispose();
      currentMugTex.dispose();
      conceptWallTexA.dispose();
      conceptWallTexC.dispose();
      productScreenTex.dispose();
      disposables.forEach((d) => d.dispose());
      root.parent?.remove(root);
    },
  };
}
