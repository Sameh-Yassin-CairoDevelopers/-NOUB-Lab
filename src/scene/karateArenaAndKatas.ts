import * as THREE from 'three';
import { BONE_INDEX, BoneName } from './humanSkeletonRig';
import { KataId } from '../types/sports';
import { KATA_CATALOG, KataMeta } from '../sports/kataCatalog';

export interface KataMoveWindow {
  start: number;
  end: number;
  index: number; // 1..totalSteps
  labelAr: string;
  labelEn: string;
  airborne?: boolean;
  kiai?: boolean;
}

export interface KataClipMeta {
  id: KataId;
  clip: THREE.AnimationClip;
  walkInEnd: number;
  bowInEnd: number;
  repEnd: number;
  bowOutEnd: number;
  duration: number;
  totalSteps: number;
  moveWindows: KataMoveWindow[];
}

export interface KarateArenaHandle {
  group: THREE.Group;
  setActive: (visible: boolean, kata: KataMeta | undefined) => void;
  update: (dt: number) => void;
  setFloorY: (y: number) => void;
  dispose: () => void;
}

type Side = 'L' | 'R';

interface PoseSpec {
  hipsOffset?: [number, number, number];
  hipsRot?: [number, number, number];
  bones?: Partial<Record<BoneName, [number, number, number]>>;
}

const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _quat = new THREE.Quaternion();

const MAT_CENTER_Z = 2.24;

/**
 * Generates an interlocking crimson-red EVA foam tatami tile texture used in official WKF karate arenas.
 */
function createTatamiTexture(
  baseHex: string,
  seamHex: string,
  maxAnisotropy: number,
  track: <T extends { dispose: () => void }>(res: T) => T,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 512, 512);

    // Subtle woven EVA tatami grip grain
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let y = 0; y < 512; y += 8) {
      for (let x = ((y / 8) % 2) * 8; x < 512; x += 16) {
        ctx.fillRect(x, y, 6, 4);
      }
    }

    // Interlocking tatami square seams (2x2 tiles per texture repeat)
    const step = 256;
    ctx.strokeStyle = seamHex;
    ctx.lineWidth = 4;
    for (let i = 0; i <= 512; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }
  const tex = track(new THREE.CanvasTexture(canvas));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function drawArenaPlaqueCanvas(
  canvas: HTMLCanvasElement,
  kata: KataMeta | undefined,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#09111d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 18, canvas.width - 36, canvas.height - 36);

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const title = kata
    ? `${kata.shortAr} · ${kata.nameAr}`
    : 'ساحة تدريب الكاراتيه';
  const sub = kata
    ? `${kata.shortEn.toUpperCase()} · ${kata.nameEn.toUpperCase()} · ${kata.totalSteps} MOVES`
    : 'SHIAI-JO · SHOTOKAN DOJO';

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px "Cairo", "Segoe UI", sans-serif';
  ctx.fillText(title, canvas.width / 2, 56);

  ctx.direction = 'ltr';
  ctx.fillStyle = '#fcd34d';
  ctx.font = '700 22px "IBM Plex Mono", sans-serif';
  ctx.fillText(sub, canvas.width / 2, 108);
}

/**
 * Builds an authentic WKF Crimson-Red & Royal-Blue Karate Tatami training square
 * anchored cleanly in front of Kenji (`z = 2.24m`, clear of pedestal #01) with smooth reveal animation and active Kata plaque.
 */
export function buildKarateTrainingArena(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  track: <T extends { dispose: () => void }>(res: T) => T,
): KarateArenaHandle {
  const group = new THREE.Group();
  group.name = 'kenji_karate_tatami_arena';
  group.position.set(0, 0, MAT_CENTER_Z);
  group.visible = false;

  const redTex = createTatamiTexture('#b91c1c', '#7f1d1d', maxAnisotropy, track);
  redTex.repeat.set(2, 2);

  const blueTex = createTatamiTexture('#1d4ed8', '#1e3a8a', maxAnisotropy, track);
  blueTex.repeat.set(3, 3);

  const blueBorderMat = track(
    new THREE.MeshStandardMaterial({
      map: blueTex,
      roughness: 0.72,
      metalness: 0.04,
    }),
  );
  const redMat = track(
    new THREE.MeshStandardMaterial({
      map: redTex,
      roughness: 0.68,
      metalness: 0.04,
    }),
  );
  const whiteLineMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      toneMapped: false,
    }),
  );
  const goldAccentMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      toneMapped: false,
    }),
  );

  // Outer royal-blue safety perimeter tatami border (3.52m × 3.52m)
  const outerBorder = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.52, 0.022, 3.52)),
    blueBorderMat,
  );
  outerBorder.position.y = -0.014;
  outerBorder.receiveShadow = !isSoftwareGl;
  group.add(outerBorder);

  // Subtle dark outer edge trim for clean studio separation
  const edgeTrim = new THREE.Mesh(
    track(new THREE.BoxGeometry(3.60, 0.018, 3.60)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.85,
        metalness: 0.12,
      }),
    ),
  );
  edgeTrim.position.y = -0.019;
  group.add(edgeTrim);

  // Central crimson-red karate training square (2.80m × 2.80m)
  const innerSquare = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.80, 0.024, 2.80)),
    redMat,
  );
  innerSquare.position.y = -0.010;
  innerSquare.receiveShadow = !isSoftwareGl;
  group.add(innerSquare);

  // Clean crisp white square boundary lines inside the mat
  const borderHalf = 1.40;
  const lineW = 0.045;
  for (const s of [-1, 1]) {
    const hBar = new THREE.Mesh(track(new THREE.BoxGeometry(2.89, 0.004, lineW)), whiteLineMat);
    hBar.position.set(0, 0.0025, s * borderHalf);
    group.add(hBar);

    const vBar = new THREE.Mesh(track(new THREE.BoxGeometry(lineW, 0.004, 2.89)), whiteLineMat);
    vBar.position.set(s * borderHalf, 0.0025, 0);
    group.add(vBar);
  }

  // Embusen center reference cross (faint white/gold tape)
  const centerCrossMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfef2f2,
      transparent: true,
      opacity: 0.42,
      toneMapped: false,
    }),
  );
  const crossX = new THREE.Mesh(track(new THREE.BoxGeometry(0.56, 0.003, 0.024)), centerCrossMat);
  crossX.position.set(0, 0.0026, 0);
  group.add(crossX);

  const crossZ = new THREE.Mesh(track(new THREE.BoxGeometry(0.024, 0.003, 0.56)), centerCrossMat);
  crossZ.position.set(0, 0.0026, 0);
  group.add(crossZ);

  // Starting position tape (`Musubi-dachi / Yoi` mark) where Kenji begins every kata
  const startBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.004, 0.05)), goldAccentMat);
  startBar.position.set(0, 0.0028, -0.02);
  group.add(startBar);

  // Clean entry threshold strip bridging pedestal #01 front edge (z≈0.43m) to the blue border (z=0.48m)
  const entryStrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.68, 0.016, 0.14)), blueBorderMat);
  entryStrip.position.set(0, -0.013, -1.79);
  group.add(entryStrip);

  const plaqueCanvas = document.createElement('canvas');
  plaqueCanvas.width = 640;
  plaqueCanvas.height = 148;
  drawArenaPlaqueCanvas(plaqueCanvas, undefined);
  const plaqueTex = track(new THREE.CanvasTexture(plaqueCanvas));
  plaqueTex.colorSpace = THREE.SRGBColorSpace;
  plaqueTex.anisotropy = maxAnisotropy;

  // Flush unclipped front plaque laid cleanly on top of the royal-blue safety border
  const plaqueBacking = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.54, 0.006, 0.34)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0x09111d,
        roughness: 0.65,
        metalness: 0.25,
      }),
    ),
  );
  plaqueBacking.position.set(0, 0.001, 1.59);
  group.add(plaqueBacking);

  const plaque = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.50, 0.32)),
    track(new THREE.MeshBasicMaterial({ map: plaqueTex, toneMapped: false })),
  );
  plaque.position.set(0, 0.0055, 1.59);
  plaque.rotation.x = -Math.PI / 2;
  group.add(plaque);

  let targetVisible = false;
  let revealScale = 0.01;
  let lastKataId: string | null = null;

  const setActive = (visible: boolean, kata: KataMeta | undefined) => {
    targetVisible = visible;
    if (visible) {
      group.visible = true;
      const nextId = kata?.id ?? null;
      if (nextId !== lastKataId) {
        lastKataId = nextId;
        drawArenaPlaqueCanvas(plaqueCanvas, kata);
        plaqueTex.needsUpdate = true;
      }
    }
  };

  const update = (dt: number) => {
    const goal = targetVisible ? 1 : 0;
    revealScale = THREE.MathUtils.damp(revealScale, goal, 9.5, dt);
    if (!targetVisible && revealScale < 0.03) {
      group.visible = false;
      revealScale = 0.01;
    } else {
      const s = Math.max(0.01, revealScale);
      group.scale.set(s, 1, s);
    }
  };

  const setFloorY = (y: number) => {
    group.position.y = y;
  };

  return {
    group,
    setActive,
    update,
    setFloorY,
    dispose: () => {
      // tracked resources disposed by scene owner
    },
  };
}

// ============================================================================
// AUTHENTIC SHOTOKAN POSE & TECHNIQUE LIBRARY
// Bone coordinate convention verified on 01_kenji.glb (facing +Z, L=+X, R=-X):
// - Hips rot 'YXZ': ry>0 turns body LEFT (+X), ry<0 turns body RIGHT (-X)
// - Arm/Leg rot 'XYZ': rx<0 swings FORWARD (+Z), rz>0 swings LEFT (+X)
// - ForeArm rx<0 bends elbow upward; Leg rx>0 bends knee backward
// ============================================================================

function mergePose(...parts: PoseSpec[]): PoseSpec {
  const out: PoseSpec = {
    hipsOffset: [0, 0, 0],
    hipsRot: [0, 0, 0],
    bones: {},
  };
  for (const p of parts) {
    if (p.hipsOffset) out.hipsOffset = [...p.hipsOffset];
    if (p.hipsRot) out.hipsRot = [...p.hipsRot];
    if (p.bones) {
      out.bones = { ...out.bones, ...p.bones };
    }
  }
  return out;
}

const NEUTRAL_ARMS: PoseSpec = {
  bones: {
    LeftShoulder: [0, 0, 0],
    RightShoulder: [0, 0, 0],
    LeftForeArm: [-0.14, 0, 0],
    RightForeArm: [-0.14, 0, 0],
    LeftHand: [0, 0, 0],
    RightHand: [0, 0, 0],
  },
};

function hikite(side: Side): Partial<Record<BoneName, [number, number, number]>> {
  const s = side === 'L' ? 1 : -1;
  return side === 'L'
    ? {
        LeftShoulder: [0.44, 0.06, 0.04 * s],
        LeftForeArm: [-1.72, 1.35, 0],
        LeftHand: [0.1, 0, 0],
      }
    : {
        RightShoulder: [0.44, -0.06, 0.04 * s],
        RightForeArm: [-1.72, -1.35, 0],
        RightHand: [0.1, 0, 0],
      };
}

function otherSide(side: Side): Side {
  return side === 'L' ? 'R' : 'L';
}

// --- STANCES ---
function yoiStance(x = 0, z = MAT_CENTER_Z, yaw = 0): PoseSpec {
  return {
    hipsOffset: [x, -0.02, z],
    hipsRot: [0, yaw, 0],
    bones: {
      Spine: [0.02, 0, 0],
      Chest: [0, 0, 0],
      Neck: [0, 0, 0],
      Head: [0, 0, 0],
      LeftUpLeg: [-0.04, 0, 0.14],
      RightUpLeg: [-0.04, 0, -0.14],
      LeftLeg: [0.08, 0, 0],
      RightLeg: [0.08, 0, 0],
      LeftFoot: [-0.04, 0, 0],
      RightFoot: [-0.04, 0, 0],
      LeftShoulder: [-0.36, 0.16, 0.14],
      RightShoulder: [-0.36, -0.16, -0.14],
      LeftForeArm: [-0.46, -0.5, 0.15],
      RightForeArm: [-0.46, 0.5, -0.15],
    },
  };
}

function bowRei(x = 0, z = MAT_CENTER_Z): PoseSpec {
  return {
    hipsOffset: [x, -0.02, z],
    hipsRot: [0, 0, 0],
    bones: {
      Spine: [0.36, 0, 0],
      Chest: [0.28, 0, 0],
      Neck: [0.16, 0, 0],
      Head: [0.12, 0, 0],
      LeftUpLeg: [-0.02, 0, 0.04],
      RightUpLeg: [-0.02, 0, -0.04],
      LeftLeg: [0.04, 0, 0],
      RightLeg: [0.04, 0, 0],
      LeftShoulder: [0.12, 0, -0.04],
      RightShoulder: [0.12, 0, 0.04],
      LeftForeArm: [-0.14, 0, 0],
      RightForeArm: [-0.14, 0, 0],
    },
  };
}

function zenkutsuStance(lead: Side, x: number, z: number, yaw: number): PoseSpec {
  const isL = lead === 'L';
  return {
    hipsOffset: [x, -0.22, z],
    hipsRot: [0.04, yaw, 0],
    bones: {
      Spine: [0.05, 0, 0],
      Chest: [0.04, isL ? -0.12 : 0.12, 0],
      LeftUpLeg: isL ? [-0.94, 0, 0.16] : [0.58, 0, 0.12],
      RightUpLeg: isL ? [0.58, 0, -0.12] : [-0.94, 0, -0.16],
      LeftLeg: isL ? [1.06, 0, 0] : [0.06, 0, 0],
      RightLeg: isL ? [0.06, 0, 0] : [1.06, 0, 0],
      LeftFoot: isL ? [-0.12, 0, 0] : [-0.28, 0, 0],
      RightFoot: isL ? [-0.28, 0, 0] : [-0.12, 0, 0],
    },
  };
}

function kokutsuStance(front: Side, x: number, z: number, yaw: number): PoseSpec {
  const isL = front === 'L';
  return {
    hipsOffset: [x, -0.20, z],
    hipsRot: [-0.04, yaw, 0],
    bones: {
      Spine: [-0.02, 0, 0],
      Chest: [0, isL ? -0.35 : 0.35, 0],
      Head: [0, isL ? 0.32 : -0.32, 0],
      LeftUpLeg: isL ? [-0.28, 0, 0.18] : [-0.74, 0, 0.22],
      RightUpLeg: isL ? [-0.74, 0, -0.22] : [-0.28, 0, -0.18],
      LeftLeg: isL ? [0.34, 0, 0] : [0.98, 0, 0],
      RightLeg: isL ? [0.98, 0, 0] : [0.34, 0, 0],
      LeftFoot: [-0.08, 0, 0],
      RightFoot: [-0.08, 0, 0],
    },
  };
}

function kibaStance(x: number, z: number, yaw = 0): PoseSpec {
  return {
    hipsOffset: [x, -0.29, z],
    hipsRot: [0.04, yaw, 0],
    bones: {
      Spine: [0.06, 0, 0],
      Chest: [0.02, 0, 0],
      LeftUpLeg: [-0.66, 0.18, 0.56],
      RightUpLeg: [-0.66, -0.18, -0.56],
      LeftLeg: [1.02, 0, 0],
      RightLeg: [1.02, 0, 0],
      LeftFoot: [-0.28, 0, 0],
      RightFoot: [-0.28, 0, 0],
    },
  };
}

function kosaStance(front: Side, x: number, z: number, yaw = 0): PoseSpec {
  const isL = front === 'L';
  return {
    hipsOffset: [x, -0.34, z],
    hipsRot: [0.06, yaw, 0],
    bones: {
      Spine: [0.16, 0, 0],
      Chest: [0.12, isL ? -0.22 : 0.22, 0],
      LeftUpLeg: isL ? [-0.95, 0, -0.12] : [-0.62, 0, 0.14],
      RightUpLeg: isL ? [-0.62, 0, -0.14] : [-0.95, 0, 0.12],
      LeftLeg: [1.18, 0, 0],
      RightLeg: [1.18, 0, 0],
      LeftFoot: [-0.18, 0, 0],
      RightFoot: [-0.18, 0, 0],
    },
  };
}

function lowDropStance(x: number, z: number, yaw = 0): PoseSpec {
  return {
    hipsOffset: [x, -0.44, z],
    hipsRot: [0.22, yaw, 0],
    bones: {
      Spine: [0.34, 0, 0],
      Chest: [0.22, 0, 0],
      Head: [-0.36, 0, 0],
      LeftUpLeg: [-1.42, 0, 0.22],
      RightUpLeg: [-1.12, 0, -0.22],
      LeftLeg: [1.65, 0, 0],
      RightLeg: [1.75, 0, 0],
      LeftFoot: [-0.24, 0, 0],
      RightFoot: [-0.24, 0, 0],
    },
  };
}

function tobiJumpStance(x: number, z: number, yaw = 0): PoseSpec {
  return {
    hipsOffset: [x, 0.34, z],
    hipsRot: [0.08, yaw, 0],
    bones: {
      Spine: [0.14, 0, 0],
      Chest: [0.10, 0, 0],
      Head: [-0.12, 0, 0],
      LeftUpLeg: [-1.32, 0, 0.16],
      RightUpLeg: [-1.20, 0, -0.16],
      LeftLeg: [1.92, 0, 0],
      RightLeg: [1.88, 0, 0],
      LeftFoot: [0.42, 0, 0],
      RightFoot: [0.42, 0, 0],
      LeftShoulder: [-1.62, 0, 0.55],
      RightShoulder: [-1.62, 0, -0.55],
      LeftForeArm: [-0.65, 0, 0],
      RightForeArm: [-0.65, 0, 0],
    },
  };
}

// --- TECHNIQUES (Upper Body + Kicks) ---
function gedanBarai(side: Side): PoseSpec {
  const s = side === 'L' ? 1 : -1;
  return {
    bones: {
      ...hikite(otherSide(side)),
      [side === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-0.72, 0, 0.22 * s],
      [side === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-0.20, 0, 0],
      Chest: [0.06, -0.26 * s, 0],
    },
  };
}

function ageUke(side: Side): PoseSpec {
  const s = side === 'L' ? 1 : -1;
  return {
    bones: {
      ...hikite(otherSide(side)),
      [side === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-2.28, -0.2 * s, 0.36 * s],
      [side === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-0.95, 0, -0.78 * s],
      Chest: [-0.04, -0.24 * s, 0],
    },
  };
}

function uchiUke(side: Side): PoseSpec {
  const s = side === 'L' ? 1 : -1;
  return {
    bones: {
      ...hikite(otherSide(side)),
      [side === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-1.32, 0.15 * s, 0.38 * s],
      [side === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-1.42, -0.55 * s, -0.25 * s],
      Chest: [0.02, -0.28 * s, 0],
    },
  };
}

function sotoUke(side: Side): PoseSpec {
  const s = side === 'L' ? 1 : -1;
  return {
    bones: {
      ...hikite(otherSide(side)),
      [side === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-1.22, -0.35 * s, 0.42 * s],
      [side === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-1.48, 0.52 * s, -0.38 * s],
      Chest: [0.02, 0.24 * s, 0],
    },
  };
}

function moroteUke(side: Side): PoseSpec {
  const s = side === 'L' ? 1 : -1;
  const opp = otherSide(side);
  return {
    bones: {
      [side === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-1.34, 0, 0.24 * s],
      [side === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-1.42, 0, -0.25 * s],
      [opp === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-1.18, 0, -0.32 * s],
      [opp === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-1.05, 0, 0.48 * s],
      Chest: [0.04, -0.20 * s, 0],
    },
  };
}

function shutoUke(side: Side): PoseSpec {
  const s = side === 'L' ? 1 : -1;
  const opp = otherSide(side);
  return {
    bones: {
      [side === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-1.48, -0.18 * s, 0.24 * s],
      [side === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-0.92, -0.35 * s, 0],
      [opp === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-0.88, 0.25 * s, -0.18 * s],
      [opp === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-1.52, 0.65 * s, 0.28 * s],
      Chest: [0, -0.32 * s, 0],
      Head: [0, 0.28 * s, 0],
    },
  };
}

function punch(side: Side): PoseSpec {
  const s = side === 'L' ? 1 : -1;
  return {
    bones: {
      ...hikite(otherSide(side)),
      [side === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-1.54, 0.08 * s, 0.02 * s],
      [side === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-0.05, 0, 0],
      Chest: [0.06, -0.26 * s, 0],
    },
  };
}

function nukite(side: Side): PoseSpec {
  const s = side === 'L' ? 1 : -1;
  const opp = otherSide(side);
  return {
    bones: {
      [side === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-1.56, 0.1 * s, 0.0],
      [side === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-0.04, 0.6 * s, 0],
      [opp === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-1.06, 0, -0.18 * s],
      [opp === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-0.72, 0, 0.35 * s],
      Chest: [0.08, -0.30 * s, 0],
    },
  };
}

function ageTsuki(side: Side): PoseSpec {
  const s = side === 'L' ? 1 : -1;
  return {
    bones: {
      ...hikite(otherSide(side)),
      [side === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-1.62, 0, 0.08 * s],
      [side === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-1.55, 1.15 * s, 0],
      Chest: [-0.06, -0.24 * s, 0],
    },
  };
}

function uraken(side: Side): PoseSpec {
  const s = side === 'L' ? 1 : -1;
  return {
    bones: {
      ...hikite(otherSide(side)),
      [side === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-1.72, -0.35 * s, 0.68 * s],
      [side === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-0.18, 0, 0],
      Chest: [0, 0.25 * s, 0],
    },
  };
}

function tettsui(side: Side): PoseSpec {
  const s = side === 'L' ? 1 : -1;
  return {
    bones: {
      ...hikite(otherSide(side)),
      [side === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-1.18, 0, 0.62 * s],
      [side === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-1.08, 0, -0.38 * s],
      Chest: [0.06, -0.18 * s, 0],
    },
  };
}

function empiElbow(side: Side): PoseSpec {
  const s = side === 'L' ? 1 : -1;
  return {
    bones: {
      ...hikite(otherSide(side)),
      [side === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-1.35, -0.45 * s, 0.58 * s],
      [side === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-1.98, 0.4 * s, -0.25 * s],
      Chest: [0.04, -0.32 * s, 0],
    },
  };
}

function kagiTsuki(side: Side): PoseSpec {
  const s = side === 'L' ? 1 : -1;
  return {
    bones: {
      ...hikite(otherSide(side)),
      [side === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-1.28, -0.22 * s, 0.52 * s],
      [side === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-1.52, 0.35 * s, -0.58 * s],
      Chest: [0.04, -0.22 * s, 0],
    },
  };
}

function jujiUke(high: boolean): PoseSpec {
  const rx = high ? -2.18 : -0.78;
  return {
    bones: {
      LeftShoulder: [rx, 0, -0.32],
      RightShoulder: [rx, 0, 0.32],
      LeftForeArm: [-0.88, 0, -0.35],
      RightForeArm: [-0.88, 0, 0.35],
      Chest: [high ? -0.06 : 0.14, 0, 0],
    },
  };
}

function kakiwakeUke(): PoseSpec {
  return {
    bones: {
      LeftShoulder: [-1.28, 0, 0.36],
      RightShoulder: [-1.28, 0, -0.36],
      LeftForeArm: [-1.38, 0.55, -0.18],
      RightForeArm: [-1.38, -0.55, 0.18],
      Chest: [0.02, 0, 0],
    },
  };
}

function manjiUke(highSide: Side): PoseSpec {
  const lowSide = otherSide(highSide);
  const hs = highSide === 'L' ? 1 : -1;
  const ls = -hs;
  return {
    bones: {
      [highSide === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-2.12, 0, 0.32 * hs],
      [highSide === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-1.18, 0, -0.62 * hs],
      [lowSide === 'L' ? 'LeftShoulder' : 'RightShoulder']: [-0.68, 0, 0.28 * ls],
      [lowSide === 'L' ? 'LeftForeArm' : 'RightForeArm']: [-0.22, 0, 0],
      Chest: [0.04, -0.24 * hs, 0],
    },
  };
}

function yamaTsuki(): PoseSpec {
  return {
    bones: {
      LeftShoulder: [-1.92, 0, 0.16],
      RightShoulder: [-1.32, 0, -0.16],
      LeftForeArm: [-0.22, 0, 0],
      RightForeArm: [-0.14, 0, 0],
      Chest: [0.12, 0, 0],
    },
  };
}

function kankuDiamond(): PoseSpec {
  return {
    bones: {
      LeftShoulder: [-2.72, 0, 0.28],
      RightShoulder: [-2.72, 0, -0.28],
      LeftForeArm: [-0.62, 0, -0.55],
      RightForeArm: [-0.62, 0, 0.55],
      Head: [-0.34, 0, 0],
      Chest: [-0.12, 0, 0],
    },
  };
}

function saluteFistPalm(): PoseSpec {
  return {
    bones: {
      LeftShoulder: [-1.18, 0, -0.28],
      RightShoulder: [-1.18, 0, 0.28],
      LeftForeArm: [-1.25, -0.45, -0.35],
      RightForeArm: [-1.25, 0.45, 0.35],
      Chest: [0.04, 0, 0],
    },
  };
}

function maeGeriPose(side: Side, x: number, z: number, yaw: number): PoseSpec {
  const isL = side === 'L';
  return {
    hipsOffset: [x, -0.02, z],
    hipsRot: [-0.14, yaw, 0],
    bones: {
      Spine: [-0.1, 0, 0],
      Chest: [-0.08, 0, 0],
      LeftUpLeg: isL ? [-1.52, 0, 0.06] : [0.06, 0, 0.08],
      RightUpLeg: isL ? [0.06, 0, -0.08] : [-1.52, 0, -0.06],
      LeftLeg: isL ? [0.12, 0, 0] : [0.08, 0, 0],
      RightLeg: isL ? [0.08, 0, 0] : [0.12, 0, 0],
      LeftFoot: isL ? [0.42, 0, 0] : [-0.04, 0, 0],
      RightFoot: isL ? [-0.04, 0, 0] : [0.42, 0, 0],
      LeftShoulder: [-0.72, 0, 0.28],
      RightShoulder: [-0.72, 0, -0.28],
      LeftForeArm: [-1.42, 0, 0],
      RightForeArm: [-1.42, 0, 0],
    },
  };
}

function yokoGeriPose(side: Side, x: number, z: number, yaw: number): PoseSpec {
  const isL = side === 'L';
  const s = isL ? 1 : -1;
  return {
    hipsOffset: [x, -0.04, z],
    hipsRot: [0, yaw, -0.28 * s],
    bones: {
      Spine: [0, 0, -0.14 * s],
      Chest: [0, 0, -0.10 * s],
      Head: [0, 0.36 * s, 0.16 * s],
      LeftUpLeg: isL ? [-0.28, 0, 1.46] : [0.08, 0, 0.06],
      RightUpLeg: isL ? [0.08, 0, -0.06] : [-0.28, 0, -1.46],
      LeftLeg: isL ? [0.14, 0, 0] : [0.08, 0, 0],
      RightLeg: isL ? [0.08, 0, 0] : [0.14, 0, 0],
      [isL ? 'LeftShoulder' : 'RightShoulder']: [-1.42, 0, 0.24 * s],
      [isL ? 'LeftForeArm' : 'RightForeArm']: [-0.14, 0, 0],
      ...hikite(otherSide(side)),
    },
  };
}

function hizaGeriPose(side: Side, x: number, z: number, yaw: number): PoseSpec {
  const isL = side === 'L';
  return {
    hipsOffset: [x, -0.02, z],
    hipsRot: [-0.08, yaw, 0],
    bones: {
      Spine: [0.12, 0, 0],
      Chest: [0.08, 0, 0],
      LeftUpLeg: isL ? [-1.62, 0, 0.08] : [0.06, 0, 0.08],
      RightUpLeg: isL ? [0.06, 0, -0.08] : [-1.62, 0, -0.08],
      LeftLeg: isL ? [1.72, 0, 0] : [0.1, 0, 0],
      RightLeg: isL ? [0.1, 0, 0] : [1.72, 0, 0],
      LeftShoulder: [-1.48, 0, 0.28],
      RightShoulder: [-1.48, 0, -0.28],
      LeftForeArm: [-0.95, 0, -0.45],
      RightForeArm: [-0.95, 0, 0.45],
    },
  };
}

// ============================================================================
// WALK-IN / BOW-IN / BOW-OUT / WALK-BACK SHARED SEGMENTS
// ============================================================================

function makeDojoWalkIn(): Array<{ t: number; pose: PoseSpec }> {
  return [
    { t: 0.0, pose: { hipsOffset: [0, 0, 0], ...NEUTRAL_ARMS } },
    {
      t: 0.45,
      pose: {
        hipsOffset: [0.015, 0.012, MAT_CENTER_Z * 0.22],
        hipsRot: [0.03, 0.04, -0.02],
        bones: {
          LeftUpLeg: [-0.46, 0, 0],
          LeftLeg: [0.62, 0, 0],
          RightUpLeg: [0.22, 0, 0],
          RightLeg: [0.14, 0, 0],
          RightShoulder: [-0.28, 0, 0],
          LeftShoulder: [0.22, 0, 0],
        },
      },
    },
    {
      t: 0.90,
      pose: {
        hipsOffset: [-0.01, -0.015, MAT_CENTER_Z * 0.46],
        hipsRot: [0.03, 0.02, 0.01],
        bones: {
          LeftUpLeg: [-0.24, 0, 0],
          LeftLeg: [0.22, 0, 0],
          RightUpLeg: [0.28, 0, 0],
          RightLeg: [0.36, 0, 0],
          RightShoulder: [-0.20, 0, 0],
          LeftShoulder: [0.16, 0, 0],
        },
      },
    },
    {
      t: 1.38,
      pose: {
        hipsOffset: [-0.015, 0.012, MAT_CENTER_Z * 0.70],
        hipsRot: [0.03, -0.04, 0.02],
        bones: {
          RightUpLeg: [-0.46, 0, 0],
          RightLeg: [0.62, 0, 0],
          LeftUpLeg: [0.22, 0, 0],
          LeftLeg: [0.14, 0, 0],
          LeftShoulder: [-0.28, 0, 0],
          RightShoulder: [0.22, 0, 0],
        },
      },
    },
    {
      t: 1.85,
      pose: {
        hipsOffset: [0.01, -0.012, MAT_CENTER_Z * 0.90],
        hipsRot: [0.02, 0.02, 0],
        bones: {
          LeftUpLeg: [-0.36, 0, 0],
          LeftLeg: [0.46, 0, 0],
          RightUpLeg: [0.16, 0, 0],
          RightLeg: [0.12, 0, 0],
          RightShoulder: [-0.18, 0, 0],
          LeftShoulder: [0.14, 0, 0],
        },
      },
    },
    {
      t: 2.25,
      pose: {
        hipsOffset: [0, 0, MAT_CENTER_Z],
        ...NEUTRAL_ARMS,
      },
    },
  ];
}

function makeDojoWalkBack(tStart: number): Array<{ t: number; pose: PoseSpec }> {
  return [
    { t: tStart + 0.42, pose: { hipsOffset: [0, -0.01, MAT_CENTER_Z], hipsRot: [0, Math.PI * 0.65, 0], ...NEUTRAL_ARMS } },
    { t: tStart + 0.78, pose: { hipsOffset: [0, 0, MAT_CENTER_Z * 0.95], hipsRot: [0.02, Math.PI, 0], ...NEUTRAL_ARMS } },
    {
      t: tStart + 1.25,
      pose: {
        hipsOffset: [0.015, 0.012, MAT_CENTER_Z * 0.66],
        hipsRot: [0.03, Math.PI + 0.04, -0.02],
        bones: {
          LeftUpLeg: [-0.46, 0, 0],
          LeftLeg: [0.60, 0, 0],
          RightUpLeg: [0.20, 0, 0],
          RightLeg: [0.14, 0, 0],
          RightShoulder: [-0.26, 0, 0],
          LeftShoulder: [0.20, 0, 0],
        },
      },
    },
    {
      t: tStart + 1.75,
      pose: {
        hipsOffset: [-0.015, 0.012, MAT_CENTER_Z * 0.34],
        hipsRot: [0.03, Math.PI - 0.04, 0.02],
        bones: {
          RightUpLeg: [-0.46, 0, 0],
          RightLeg: [0.60, 0, 0],
          LeftUpLeg: [0.20, 0, 0],
          LeftLeg: [0.14, 0, 0],
          LeftShoulder: [-0.26, 0, 0],
          RightShoulder: [0.20, 0, 0],
        },
      },
    },
    {
      t: tStart + 2.20,
      pose: {
        hipsOffset: [0, 0, 0.08],
        hipsRot: [0, Math.PI, 0],
        ...NEUTRAL_ARMS,
      },
    },
    {
      t: tStart + 2.62,
      pose: {
        hipsOffset: [0, 0, 0.0],
        hipsRot: [0, Math.PI * 0.35, 0],
        ...NEUTRAL_ARMS,
      },
    },
    {
      t: tStart + 2.95,
      pose: { hipsOffset: [0, 0, 0], hipsRot: [0, 0, 0], ...NEUTRAL_ARMS },
    },
  ];
}

function buildClipFromPoses(
  name: string,
  restHipsPos: THREE.Vector3,
  keyframes: Array<{ t: number; pose: PoseSpec }>,
): THREE.AnimationClip {
  const times = keyframes.map((k) => k.t);
  const hipsPosValues: number[] = [];
  const boneNames = Object.keys(BONE_INDEX) as BoneName[];
  const boneQuats: Record<BoneName, number[]> = {} as Record<BoneName, number[]>;
  for (const b of boneNames) boneQuats[b] = [];

  for (const kf of keyframes) {
    const off = kf.pose.hipsOffset ?? [0, 0, 0];
    hipsPosValues.push(restHipsPos.x + off[0], restHipsPos.y + off[1], restHipsPos.z + off[2]);

    for (const b of boneNames) {
      let rx = 0;
      let ry = 0;
      let rz = 0;
      if (b === 'Hips' && kf.pose.hipsRot) {
        [rx, ry, rz] = kf.pose.hipsRot;
      } else if (kf.pose.bones?.[b]) {
        [rx, ry, rz] = kf.pose.bones[b]!;
      }
      _euler.set(rx, ry, rz, b === 'Hips' ? 'YXZ' : 'XYZ');
      _quat.setFromEuler(_euler);
      boneQuats[b].push(_quat.x, _quat.y, _quat.z, _quat.w);
    }
  }

  const tracks: THREE.KeyframeTrack[] = [];
  const hipsTrack = new THREE.VectorKeyframeTrack('Hips.position', times, hipsPosValues);
  hipsTrack.setInterpolation(THREE.InterpolateSmooth);
  tracks.push(hipsTrack);

  for (const b of boneNames) {
    const trackName = b === 'Hips' ? '.quaternion' : `${b}.quaternion`;
    tracks.push(new THREE.QuaternionKeyframeTrack(trackName, times, boneQuats[b]));
  }

  const duration = times[times.length - 1] || 1;
  return new THREE.AnimationClip(name, duration, tracks);
}

// Embusen sequences (exact pose list for each of the 10 Shotokan katas)
function getKataPoses(id: KataId): PoseSpec[] {
  const Z = MAT_CENTER_Z;
  const PI = Math.PI;
  const HPI = Math.PI / 2;

  switch (id) {
    case 'kata_1': // Heian Shodan (12)
      return [
        mergePose(zenkutsuStance('L', -0.45, Z, HPI), gedanBarai('L')),
        mergePose(zenkutsuStance('R', -0.82, Z, HPI), punch('R')),
        mergePose(zenkutsuStance('R', -0.15, Z, -HPI), gedanBarai('R')),
        mergePose(kibaStance(0.15, Z, -HPI), tettsui('R')),
        mergePose(zenkutsuStance('L', 0.68, Z, -HPI), punch('L')),
        mergePose(zenkutsuStance('L', 0.0, Z - 0.15, 0), ageUke('L')),
        mergePose(zenkutsuStance('R', 0.0, Z + 0.18, 0), ageUke('R')),
        mergePose(zenkutsuStance('L', 0.0, Z + 0.52, 0), ageUke('L')),
        mergePose(zenkutsuStance('L', -0.48, Z + 0.18, HPI * 1.45), gedanBarai('L')),
        mergePose(kokutsuStance('L', -0.42, Z, HPI * 0.6), shutoUke('L')),
        mergePose(kokutsuStance('R', 0.12, Z - 0.12, -HPI * 0.55), shutoUke('R')),
        mergePose(kokutsuStance('L', 0.56, Z - 0.25, -HPI * 0.8), shutoUke('L')),
      ];

    case 'kata_2': // Heian Nidan (12)
      return [
        mergePose(kokutsuStance('L', -0.35, Z, HPI), ageUke('L'), { bones: { RightForeArm: [-1.62, 0, 0.45] } }),
        mergePose(kokutsuStance('L', -0.45, Z, HPI), kagiTsuki('R')),
        mergePose(kokutsuStance('R', 0.25, Z, -HPI), ageUke('R'), { bones: { LeftForeArm: [-1.62, 0, -0.45] } }),
        mergePose(kibaStance(0.32, Z, -HPI * 0.5), { bones: hikite('L') }),
        mergePose(yokoGeriPose('R', 0.12, Z, -HPI * 0.3), uraken('R')),
        mergePose(kokutsuStance('L', -0.22, Z - 0.05, HPI * 0.8), shutoUke('L')),
        mergePose(kokutsuStance('R', 0.15, Z - 0.05, -HPI * 0.7), shutoUke('R')),
        mergePose(zenkutsuStance('R', 0.0, Z + 0.48, 0), nukite('R')),
        mergePose(zenkutsuStance('L', -0.38, Z + 0.22, HPI), uchiUke('L')),
        mergePose(maeGeriPose('R', -0.2, Z + 0.12, 0)),
        mergePose(zenkutsuStance('R', 0.32, Z + 0.12, -HPI), moroteUke('R')),
        mergePose(zenkutsuStance('L', 0.0, Z + 0.42, 0), ageUke('L')),
      ];

    case 'kata_3': // Heian Sandan (12)
      return [
        mergePose(kokutsuStance('L', -0.38, Z, HPI), uchiUke('L')),
        mergePose(kibaStance(-0.18, Z, 0), uchiUke('R'), { bones: { LeftShoulder: [-0.72, 0, 0.22], LeftForeArm: [-0.2, 0, 0] } }),
        mergePose(kibaStance(0.18, Z, 0), uchiUke('L'), { bones: { RightShoulder: [-0.72, 0, -0.22], RightForeArm: [-0.2, 0, 0] } }),
        mergePose(kokutsuStance('R', 0.42, Z, -HPI), moroteUke('R')),
        mergePose(zenkutsuStance('R', 0.0, Z + 0.38, 0), nukite('R')),
        mergePose(zenkutsuStance('L', 0.0, Z + 0.46, PI), uraken('L')),
        mergePose(zenkutsuStance('R', 0.0, Z + 0.62, 0), punch('R')),
        mergePose(kibaStance(-0.28, Z + 0.12, 0), empiElbow('R')),
        mergePose(kibaStance(0.0, Z + 0.12, 0), uraken('R')),
        mergePose(kibaStance(0.32, Z + 0.12, 0), empiElbow('L')),
        mergePose(kibaStance(0.55, Z + 0.12, -HPI), punch('R')),
        mergePose(kibaStance(0.0, Z + 0.05, 0), { bones: { RightShoulder: [-2.1, -0.35, -0.3], RightForeArm: [-1.8, 0, 0], LeftShoulder: [0.35, 0, -0.45], LeftForeArm: [-1.35, 0, 0] } }),
      ];

    case 'kata_4': // Heian Yondan (12)
      return [
        mergePose(kokutsuStance('L', -0.36, Z, HPI), { bones: { LeftShoulder: [-1.45, 0, 0.45], LeftForeArm: [-1.15, 0, 0], RightShoulder: [-1.45, 0, -0.45], RightForeArm: [-1.15, 0, 0] } }),
        mergePose(kokutsuStance('R', 0.36, Z, -HPI), { bones: { LeftShoulder: [-1.45, 0, 0.45], LeftForeArm: [-1.15, 0, 0], RightShoulder: [-1.45, 0, -0.45], RightForeArm: [-1.15, 0, 0] } }),
        mergePose(zenkutsuStance('L', 0.0, Z + 0.18, 0), jujiUke(false)),
        mergePose(kokutsuStance('R', 0.0, Z + 0.42, 0), moroteUke('R')),
        mergePose(yokoGeriPose('R', -0.25, Z + 0.25, HPI * 0.5)),
        mergePose(yokoGeriPose('L', 0.25, Z + 0.25, -HPI * 0.5)),
        mergePose(zenkutsuStance('L', -0.15, Z + 0.18, 0.25), shutoUke('L')),
        mergePose(maeGeriPose('R', 0.0, Z + 0.28, 0)),
        mergePose(kokutsuStance('L', 0.0, Z + 0.48, 0), kakiwakeUke()),
        mergePose(maeGeriPose('R', 0.0, Z + 0.56, 0)),
        mergePose(hizaGeriPose('R', 0.0, Z + 0.32, 0)),
        mergePose(kokutsuStance('L', 0.0, Z + 0.04, 0), shutoUke('L')),
      ];

    case 'kata_5': // Heian Godan (12 — includes authentic airborne TOBI jump!)
      return [
        mergePose(kokutsuStance('L', -0.36, Z, HPI), uchiUke('L')),
        mergePose(zenkutsuStance('L', -0.42, Z, HPI), punch('R')),
        mergePose(kokutsuStance('R', 0.36, Z, -HPI), uchiUke('R')),
        mergePose(zenkutsuStance('R', 0.42, Z, -HPI), moroteUke('R')),
        mergePose(zenkutsuStance('L', 0.0, Z + 0.28, 0), jujiUke(false)),
        mergePose(zenkutsuStance('L', 0.0, Z + 0.48, 0), punch('R')),
        mergePose(maeGeriPose('R', 0.0, Z + 0.38, 0)),
        mergePose(kosaStance('R', 0.0, Z + 0.22, 0), jujiUke(true)),
        tobiJumpStance(0.0, Z + 0.05, 0.2), // TRUE AIRBORNE JUMP
        mergePose(kosaStance('L', 0.0, Z - 0.12, 0), jujiUke(false)),
        mergePose(zenkutsuStance('R', 0.44, Z, -HPI), manjiUke('R')),
        mergePose(zenkutsuStance('L', -0.44, Z, HPI), manjiUke('L')),
      ];

    case 'kata_6': // Tekki Shodan (12 — pure Kiba-dachi iron horse lateral line!)
      return [
        mergePose(kibaStance(0.45, Z, 0), empiElbow('R')),
        mergePose(kibaStance(0.62, Z, 0), gedanBarai('R')),
        mergePose(kibaStance(0.75, Z, 0), kagiTsuki('L')),
        mergePose(kibaStance(0.45, Z, 0), { bones: { LeftUpLeg: [-0.95, 0, 0.35], LeftLeg: [1.35, 0, 0] } }),
        mergePose(kibaStance(0.18, Z, 0), moroteUke('R')),
        mergePose(kibaStance(0.0, Z, 0), punch('R')),
        mergePose(kibaStance(-0.48, Z, 0), empiElbow('L')),
        mergePose(kibaStance(-0.62, Z, 0), { bones: { RightUpLeg: [-0.95, 0, -0.35], RightLeg: [1.35, 0, 0] } }),
        mergePose(kibaStance(-0.45, Z, 0), uchiUke('L')),
        mergePose(kibaStance(-0.12, Z, 0), punch('L')),
        mergePose(kibaStance(0.18, Z, 0), uraken('R')),
        mergePose(kibaStance(0.0, Z, 0), kagiTsuki('R')),
      ];

    case 'kata_7': // Bassai Dai (13 — Storming the Fortress!)
      return [
        mergePose(zenkutsuStance('R', 0.0, Z + 0.35, 0), moroteUke('R')),
        mergePose(zenkutsuStance('L', -0.22, Z + 0.2, 0.35), uchiUke('L')),
        mergePose(zenkutsuStance('R', 0.22, Z + 0.2, -0.35), gedanBarai('R')),
        mergePose(zenkutsuStance('L', 0.0, Z + 0.45, 0), yamaTsuki()),
        mergePose(zenkutsuStance('R', 0.32, Z + 0.15, -0.45), sotoUke('R')),
        mergePose(yokoGeriPose('R', 0.0, Z + 0.25, HPI * 0.45)),
        mergePose(kokutsuStance('L', -0.42, Z + 0.1, HPI * 0.65), shutoUke('L')),
        mergePose(kokutsuStance('R', 0.0, Z + 0.25, 0), shutoUke('R')),
        mergePose(kokutsuStance('L', 0.42, Z + 0.1, -HPI * 0.65), shutoUke('L')),
        mergePose(kibaStance(0.0, Z + 0.35, 0), punch('R')),
        mergePose(zenkutsuStance('L', 0.0, Z + 0.12, 0), yamaTsuki()),
        mergePose(kokutsuStance('R', -0.28, Z - 0.1, 0.4), manjiUke('L')),
        mergePose(kokutsuStance('L', 0.28, Z - 0.1, -0.4), shutoUke('R')),
      ];

    case 'kata_8': // Kanku Dai (13 — Viewing the Sky + deep drop + leap!)
      return [
        mergePose(yoiStance(0.0, Z, 0), kankuDiamond()),
        mergePose(lowDropStance(0.0, Z, 0), jujiUke(false)),
        mergePose(kokutsuStance('L', -0.36, Z, HPI), shutoUke('L')),
        mergePose(zenkutsuStance('R', 0.0, Z + 0.32, 0), punch('R')),
        mergePose(maeGeriPose('R', 0.0, Z + 0.42, 0)),
        mergePose(yokoGeriPose('R', -0.38, Z + 0.22, HPI * 0.65)),
        mergePose(yokoGeriPose('L', 0.38, Z + 0.22, -HPI * 0.65)),
        mergePose(lowDropStance(0.0, Z + 0.36, 0), punch('R')),
        mergePose(zenkutsuStance('L', 0.0, Z + 0.25, 0), moroteUke('L')),
        tobiJumpStance(0.0, Z + 0.12, -0.15), // Nidan-geri aerial leap!
        mergePose(kokutsuStance('R', 0.32, Z, -HPI * 0.8), shutoUke('R')),
        mergePose(zenkutsuStance('L', -0.28, Z - 0.08, HPI * 0.5), manjiUke('L')),
        mergePose(zenkutsuStance('R', 0.0, Z + 0.18, 0), yamaTsuki()),
      ];

    case 'kata_9': // Empi (12 — Flying Swallow rapid highs/lows + leap!)
      return [
        mergePose(lowDropStance(-0.32, Z, HPI * 0.4), gedanBarai('L')),
        mergePose(zenkutsuStance('R', -0.18, Z + 0.22, 0), punch('R')),
        mergePose(zenkutsuStance('L', 0.0, Z + 0.42, 0), ageTsuki('L')),
        mergePose(zenkutsuStance('R', 0.38, Z + 0.12, -HPI), gedanBarai('R')),
        mergePose(zenkutsuStance('L', 0.15, Z + 0.38, -HPI * 0.35), ageTsuki('R')),
        mergePose(zenkutsuStance('L', 0.0, Z + 0.52, 0), kakiwakeUke()),
        mergePose(maeGeriPose('R', 0.0, Z + 0.48, 0)),
        mergePose(zenkutsuStance('R', 0.0, Z + 0.32, 0), ageTsuki('R')),
        mergePose(kokutsuStance('L', -0.34, Z + 0.1, HPI * 0.6), shutoUke('L')),
        tobiJumpStance(0.0, Z + 0.08, PI * 0.25), // Flying swallow leap!
        mergePose(kokutsuStance('R', 0.22, Z - 0.06, -HPI * 0.6), shutoUke('R')),
        mergePose(zenkutsuStance('L', 0.0, Z - 0.04, 0), gedanBarai('L')),
      ];

    case 'kata_10': // Jion (12 — Temple Bell!)
      return [
        mergePose(yoiStance(0.0, Z, 0), saluteFistPalm()),
        mergePose(zenkutsuStance('L', -0.38, Z + 0.15, HPI * 0.45), kakiwakeUke()),
        mergePose(maeGeriPose('R', 0.0, Z + 0.24, 0)),
        mergePose(zenkutsuStance('R', 0.0, Z + 0.46, 0), punch('R')),
        mergePose(zenkutsuStance('L', 0.0, Z + 0.68, 0), punch('L')),
        mergePose(zenkutsuStance('R', 0.42, Z + 0.25, -HPI * 0.6), kakiwakeUke()),
        mergePose(zenkutsuStance('R', 0.35, Z + 0.08, -HPI * 0.8), manjiUke('R')),
        mergePose(zenkutsuStance('L', -0.35, Z + 0.08, HPI * 0.8), manjiUke('L')),
        mergePose(zenkutsuStance('R', 0.0, Z + 0.32, 0), jujiUke(true)),
        mergePose(kibaStance(0.0, Z + 0.28, 0), jujiUke(false)),
        mergePose(kibaStance(-0.32, Z + 0.08, 0), kagiTsuki('L')),
        mergePose(kibaStance(0.0, Z + 0.02, 0), kagiTsuki('R')),
      ];
  }
}

export function buildAllKataClips(restHipsPos: THREE.Vector3): Record<KataId, KataClipMeta> {
  const result = {} as Record<KataId, KataClipMeta>;

  for (const kata of KATA_CATALOG) {
    const poses = getKataPoses(kata.id);
    const walkInFrames = makeDojoWalkIn();
    const walkInEnd = 2.25;

    // Bow-in (`Ritsu-rei`) and Ready (`Yoi`)
    const bowInFrames: Array<{ t: number; pose: PoseSpec }> = [
      { t: walkInEnd + 0.45, pose: bowRei(0, MAT_CENTER_Z) },
      { t: walkInEnd + 0.90, pose: bowRei(0, MAT_CENTER_Z) },
      { t: walkInEnd + 1.40, pose: yoiStance(0, MAT_CENTER_Z) },
    ];
    const bowInEnd = walkInEnd + 1.40;

    const moveFrames: Array<{ t: number; pose: PoseSpec }> = [];
    const moveWindows: KataMoveWindow[] = [];
    let cursor = bowInEnd;

    for (let i = 0; i < poses.length; i++) {
      const moveMeta = kata.moves[i];
      const isAir = Boolean(moveMeta?.airborne);
      const transitionDur = isAir ? 0.50 : 0.62;
      const holdDur = moveMeta?.kiai ? 0.62 : isAir ? 0.34 : 0.48;

      const tPeak = cursor + transitionDur;
      const tHoldEnd = tPeak + holdDur;

      moveFrames.push({ t: tPeak, pose: poses[i] });
      moveFrames.push({ t: tHoldEnd, pose: poses[i] });

      moveWindows.push({
        start: cursor,
        end: tHoldEnd,
        index: i + 1,
        labelAr: moveMeta?.labelAr ?? `حركة ${i + 1}`,
        labelEn: moveMeta?.labelEn ?? `Move ${i + 1}`,
        airborne: isAir,
        kiai: moveMeta?.kiai,
      });

      cursor = tHoldEnd;
    }

    const repEnd = cursor;

    // Return to Yoi + Bow-out
    const bowOutFrames: Array<{ t: number; pose: PoseSpec }> = [
      { t: repEnd + 0.60, pose: yoiStance(0, MAT_CENTER_Z) },
      { t: repEnd + 1.05, pose: bowRei(0, MAT_CENTER_Z) },
      { t: repEnd + 1.50, pose: { hipsOffset: [0, 0, MAT_CENTER_Z], ...NEUTRAL_ARMS } },
    ];
    const bowOutEnd = repEnd + 1.50;

    const walkBackFrames = makeDojoWalkBack(bowOutEnd);
    const allFrames = [
      ...walkInFrames,
      ...bowInFrames,
      ...moveFrames,
      ...bowOutFrames,
      ...walkBackFrames,
    ];

    const clip = buildClipFromPoses(kata.id, restHipsPos, allFrames);

    result[kata.id] = {
      id: kata.id,
      clip,
      walkInEnd,
      bowInEnd,
      repEnd,
      bowOutEnd,
      duration: clip.duration,
      totalSteps: kata.totalSteps,
      moveWindows,
    };
  }

  return result;
}
