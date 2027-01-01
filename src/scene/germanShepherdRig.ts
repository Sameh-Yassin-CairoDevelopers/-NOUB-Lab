import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { DogDrillId } from '../types/sports';
import { subdivideSkinnedGeometry } from './subdivideSkinnedMesh';

export interface GermanShepherdSpec {
  id: 'max' | 'luna';
  nameAr: string;
  nameEn: string;
  coatType: 'short' | 'long';
  shoulderHeightM: number;
  maxAnisotropy: number;
  isSoftwareGl: boolean;
}

export interface DogKennelContext {
  goal: 'yard' | 'kennel';
  thresholdLocal: THREE.Vector3;
  insideLocal: THREE.Vector3;
  facingYaw: number;
}

export type DogActivityMode =
  | { type: 'idle'; attentive?: boolean; wagSpeed?: number }
  | {
      type: 'drill';
      drillId: DogDrillId;
      time: number;
      duration: number;
      trainerZ: number;
      trainerX?: number;
      restingOffset: { x: number; z: number; yaw: number };
    };

export interface GermanShepherdController {
  root: THREE.Group;
  getKennelPhase: () => 'yard' | 'to_kennel' | 'in_kennel' | 'from_kennel';
  update: (
    dt: number,
    elapsed: number,
    mode: DogActivityMode,
    restingOffset: { x: number; z: number; yaw: number },
    kennelContext?: DogKennelContext,
  ) => void;
  dispose: () => void;
}

const _tmpBox = new THREE.Box3();
const _vPawA = new THREE.Vector3();
const _vPawB = new THREE.Vector3();
const _vPawC = new THREE.Vector3();
const _vPawD = new THREE.Vector3();
const _qAxis = new THREE.Quaternion();
const _qWorld = new THREE.Quaternion();
const _qInv = new THREE.Quaternion();
const _vDir = new THREE.Vector3();

interface BoneBasis {
  bone: THREE.Bone;
  rightLocal: THREE.Vector3;
  upLocal: THREE.Vector3;
  fwdLocal: THREE.Vector3;
}

function smooth01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function band01(t: number, t0: number, t1: number): number {
  if (t <= t0) return 0;
  if (t >= t1) return 1;
  return smooth01((t - t0) / (t1 - t0));
}

function applyBoneModelRot(
  basis: BoneBasis | undefined,
  axis: 'right' | 'up' | 'fwd',
  angleRad: number,
) {
  if (!basis || Math.abs(angleRad) < 1e-5) return;
  const vec =
    axis === 'right'
      ? basis.rightLocal
      : axis === 'up'
        ? basis.upLocal
        : basis.fwdLocal;
  _qAxis.setFromAxisAngle(vec, angleRad);
  basis.bone.quaternion.multiply(_qAxis);
}

function createFurBumpTexture(
  isLong: boolean,
  maxAnisotropy: number,
  track: <T extends { dispose: () => void }>(res: T) => T,
): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  let seed = isLong ? 7393 : 2917;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const count = isLong ? 7200 : 8800;
  const lenMin = isLong ? 18 : 9;
  const lenMax = isLong ? 38 : 17;
  ctx.lineCap = 'round';

  for (let i = 0; i < count; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = lenMin + rand() * (lenMax - lenMin);
    const angle = Math.PI * 0.5 + (rand() - 0.5) * (isLong ? 0.34 : 0.16);
    const shade = 84 + Math.floor(rand() * 145);
    ctx.strokeStyle = `rgb(${shade}, ${shade}, ${shade})`;
    ctx.lineWidth = isLong ? 1.35 : 0.95;
    ctx.globalAlpha = 0.35 + rand() * 0.45;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = track(new THREE.CanvasTexture(c));
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createCanineEyeTexture(
  coatType: 'short' | 'long',
  maxAnisotropy: number,
  track: <T extends { dispose: () => void }>(res: T) => T,
): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#140c06';
  ctx.fillRect(0, 0, size, size);

  const cx = size / 2;
  const cy = size / 2;
  const irisR = size * 0.43;
  const grad = ctx.createRadialGradient(cx, cy, size * 0.14, cx, cy, irisR);
  if (coatType === 'short') {
    grad.addColorStop(0, '#040406');
    grad.addColorStop(0.36, '#050507');
    grad.addColorStop(0.42, '#5a3214');
    grad.addColorStop(0.72, '#9e5d24');
    grad.addColorStop(0.92, '#3b1f0a');
    grad.addColorStop(1, '#100904');
  } else {
    grad.addColorStop(0, '#040406');
    grad.addColorStop(0.36, '#050507');
    grad.addColorStop(0.42, '#693c18');
    grad.addColorStop(0.74, '#b87631');
    grad.addColorStop(0.92, '#49270e');
    grad.addColorStop(1, '#120a05');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    ctx.strokeStyle =
      i % 2 === 0 ? 'rgba(240, 175, 92, 0.28)' : 'rgba(25, 12, 5, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (size * 0.18), cy + Math.sin(a) * (size * 0.18));
    ctx.lineTo(cx + Math.cos(a) * (irisR * 0.92), cy + Math.sin(a) * (irisR * 0.92));
    ctx.stroke();
  }

  ctx.fillStyle = '#030305';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 250, 240, 0.36)';
  ctx.beginPath();
  ctx.arc(cx - 22, cy - 20, 9, 0, Math.PI * 2);
  ctx.fill();

  const tex = track(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Photorealistic German Shepherd Black-and-Tan PBR Coat Shader with directional fur-strand bump
 * and gentle anatomical chest-ruff & tail-plume feathering for the Long-Haired Shepherd (Luna).
 */
function buildGsdCoatMaterial(
  originalMap: THREE.Texture | null,
  furBumpMap: THREE.Texture,
  coatType: 'short' | 'long',
  normMin: THREE.Vector3,
  normMax: THREE.Vector3,
  track: <T extends { dispose: () => void }>(res: T) => T,
): THREE.MeshPhysicalMaterial {
  const isLong = coatType === 'long';
  const matParams: THREE.MeshPhysicalMaterialParameters = {
    roughness: isLong ? 0.74 : 0.62,
    metalness: 0.015,
    bumpMap: furBumpMap,
    bumpScale: isLong ? 0.0125 : 0.0065,
    sheen: isLong ? 0.58 : 0.24,
    sheenRoughness: isLong ? 0.62 : 0.7,
    sheenColor: new THREE.Color(isLong ? '#eddcc6' : '#d2c2b2'),
    envMapIntensity: 0.55,
    side: THREE.DoubleSide,
  };
  if (originalMap) {
    matParams.map = originalMap;
  }
  const mat = track(new THREE.MeshPhysicalMaterial(matParams));

  const tanRich = new THREE.Color(isLong ? '#d69748' : '#c66c26');
  const tanCream = new THREE.Color(isLong ? '#f5dcb4' : '#e2a462');
  const saddleBlack = new THREE.Color(isLong ? '#161210' : '#0c0c0f');
  const sableMid = new THREE.Color(isLong ? '#5e3b1e' : '#42220f');

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGsdMin = { value: normMin };
    shader.uniforms.uGsdMax = { value: normMax };
    shader.uniforms.uTanRich = { value: tanRich };
    shader.uniforms.uTanCream = { value: tanCream };
    shader.uniforms.uSaddleBlack = { value: saddleBlack };
    shader.uniforms.uSableMid = { value: sableMid };
    shader.uniforms.uIsLong = { value: isLong ? 1.0 : 0.0 };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uGsdMin;
        uniform vec3 uGsdMax;
        uniform float uIsLong;
        varying vec3 vGsdBindPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vGsdBindPos = position;
        if (uIsLong > 0.5) {
          vec3 spanV = max(uGsdMax - uGsdMin, vec3(0.001));
          vec3 pV = clamp((position - uGsdMin) / spanV, 0.0, 1.0);
          // Soft silky Langstockhaar ruff around neck/chest & feathered tail plume (smooth, zero jagged planes!)
          float ruffMask = smoothstep(0.56, 0.72, pV.z) * smoothstep(0.88, 0.72, pV.z) * smoothstep(0.32, 0.64, pV.y) * smoothstep(0.92, 0.74, pV.y);
          float tailPlume = smoothstep(0.30, 0.04, pV.z) * smoothstep(0.28, 0.62, pV.y);
          float earFringe = smoothstep(0.82, 0.94, pV.y) * smoothstep(0.70, 0.85, pV.z);
          float furWave = sin(pV.x * 48.0 + pV.z * 32.0) * 0.5 + 0.5;
          float puff = (ruffMask * 0.013 + tailPlume * 0.012 + earFringe * 0.006) * (0.72 + furWave * 0.55);
          transformed += normal * puff;
        }`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vGsdBindPos;
        uniform vec3 uGsdMin;
        uniform vec3 uGsdMax;
        uniform vec3 uTanRich;
        uniform vec3 uTanCream;
        uniform vec3 uSaddleBlack;
        uniform vec3 uSableMid;
        uniform float uIsLong;

        float gsdHash(vec3 p) {
          p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float gsdNoise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(gsdHash(i), gsdHash(i + vec3(1,0,0)), f.x),
                mix(gsdHash(i + vec3(0,1,0)), gsdHash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(gsdHash(i + vec3(0,0,1)), gsdHash(i + vec3(1,0,1)), f.x),
                mix(gsdHash(i + vec3(0,1,1)), gsdHash(i + vec3(1,1,1)), f.x), f.y),
            f.z
          );
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec3 span = max(uGsdMax - uGsdMin, vec3(0.001));
          vec3 p = clamp((vGsdBindPos - uGsdMin) / span, 0.0, 1.0);
          float ax = abs(p.x - 0.5) * 2.0;

          float mouthHint = smoothstep(0.12, 0.26, diffuseColor.r - max(diffuseColor.g, diffuseColor.b));

          float furStrand = gsdNoise(vec3(p.x * 68.0, p.y * 62.0, p.z * 32.0));
          float macroGuard = gsdNoise(vec3(p.x * 18.0, p.y * 18.0, p.z * 14.0));
          float furDelta = (furStrand - 0.5) * (0.12 + uIsLong * 0.08) + (macroGuard - 0.5) * 0.06;

          float creamZone = smoothstep(0.56, 0.26, p.y) * smoothstep(0.32, 0.72, p.z);
          float legLight = smoothstep(0.42, 0.14, p.y);
          vec3 coat = mix(uTanRich, uTanCream, clamp(creamZone * 0.52 + legLight * 0.74, 0.0, 1.0));

          float saddleZ = smoothstep(0.14, 0.27, p.z) * smoothstep(0.80, 0.64, p.z);
          float saddleY = smoothstep(0.45 + ax * 0.14, 0.63, p.y + furDelta * 0.24);
          float saddleMask = clamp(saddleZ * saddleY, 0.0, 1.0);

          float tailZone = smoothstep(0.28, 0.05, p.z) * smoothstep(0.50, 0.70, p.y);
          float tailTop = tailZone * smoothstep(0.32, 0.06, ax);

          float neckNape = smoothstep(0.66, 0.76, p.z) * smoothstep(0.86, 0.75, p.z) * smoothstep(0.70, 0.84, p.y) * smoothstep(0.36, 0.10, ax);

          float muzzleMask = smoothstep(0.82, 0.90, p.z) * smoothstep(0.58, 0.67, p.y) * smoothstep(0.86, 0.72, p.y) * smoothstep(0.36, 0.10, ax);
          float noseTip = smoothstep(0.925, 0.975, p.z) * smoothstep(0.62, 0.68, p.y) * smoothstep(0.84, 0.68, p.y) * smoothstep(0.22, 0.05, ax);

          float crownDark = smoothstep(0.76, 0.83, p.z) * smoothstep(0.91, 0.82, p.z) * smoothstep(0.76, 0.88, p.y) * smoothstep(0.38, 0.09, ax);
          float browPipL = 1.0 - smoothstep(0.02, 0.075, length(vec2(p.x - 0.57, p.z - 0.845)));
          float browPipR = 1.0 - smoothstep(0.02, 0.075, length(vec2(p.x - 0.43, p.z - 0.845)));
          float browPips = clamp((browPipL + browPipR) * smoothstep(0.73, 0.83, p.y), 0.0, 1.0);
          crownDark *= (1.0 - browPips * 0.95);

          float earZone = smoothstep(0.83, 0.92, p.y) * smoothstep(0.73, 0.83, p.z) * smoothstep(0.92, 0.82, p.z);
          float earBack = earZone * smoothstep(0.89, 0.79, p.z);

          float toePencil = smoothstep(0.16, 0.04, p.y) * smoothstep(0.12, 0.24, furStrand) * 0.28;

          float blackFactor = clamp(
            max(max(saddleMask, tailTop), max(max(muzzleMask, crownDark), earBack * 0.92)) + neckNape * 0.82,
            0.0,
            1.0
          );

          float sableHalo = smoothstep(0.08, 0.44, blackFactor) * (1.0 - smoothstep(0.46, 0.85, blackFactor));
          coat = mix(coat, uSableMid, sableHalo * 0.85);
          coat = mix(coat, uSaddleBlack, smoothstep(0.18, 0.66, blackFactor));
          coat = mix(coat, uSaddleBlack, toePencil);

          coat *= (0.91 + furStrand * 0.19);
          coat = mix(coat, vec3(0.03, 0.03, 0.035), noseTip);

          vec3 pinkMouth = max(diffuseColor.rgb * 1.15, vec3(0.52, 0.17, 0.21));
          diffuseColor.rgb = mix(coat, pinkMouth, mouthHint);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        {
          vec3 spanR = max(uGsdMax - uGsdMin, vec3(0.001));
          vec3 pR = clamp((vGsdBindPos - uGsdMin) / spanR, 0.0, 1.0);
          float axR = abs(pR.x - 0.5) * 2.0;
          float noseWet = smoothstep(0.95, 0.985, pR.z) * smoothstep(0.75, 0.66, pR.y) * smoothstep(0.16, 0.04, axR);
          roughnessFactor = mix(roughnessFactor, 0.14, noseWet);
        }`,
      );
  };

  mat.needsUpdate = true;
  return mat;
}

export function createGermanShepherdController(
  baseScene: THREE.Object3D,
  baseClips: THREE.AnimationClip[],
  spec: GermanShepherdSpec,
  track: <T extends { dispose: () => void }>(res: T) => T,
): GermanShepherdController {
  const wrapper = new THREE.Group();
  wrapper.name = `gsd_wrapper_${spec.id}`;

  const clone = cloneSkinned(baseScene);
  clone.name = `gsd_model_${spec.id}`;

  const toRemove: THREE.Object3D[] = [];
  clone.traverse((obj) => {
    const nm = (obj.name || '').toLowerCase();
    if (nm === 'circle' || nm === 'sun' || (obj as THREE.Light).isLight) {
      toRemove.push(obj);
    }
  });
  for (const r of toRemove) {
    r.parent?.remove(r);
  }

  const furBump = createFurBumpTexture(spec.coatType === 'long', spec.maxAnisotropy, track);
  const eyeTex = createCanineEyeTexture(spec.coatType, spec.maxAnisotropy, track);

  let bodyMin = new THREE.Vector3(-0.2, -0.2, -0.5);
  let bodyMax = new THREE.Vector3(0.2, 0.5, 0.5);

  clone.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.frustumCulled = false;
    mesh.castShadow = !spec.isSoftwareGl;
    mesh.receiveShadow = !spec.isSoftwareGl;

    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const primaryName = (mats[0]?.name || mesh.name || '').toLowerCase();

    if (primaryName.includes('wolf_1') || mesh.name.toLowerCase().includes('wolf1')) {
      // Subdivide main coat mesh 1 pass (~7,088 silky triangles) so muzzle, forehead, chest, and hips look organic!
      mesh.geometry = track(subdivideSkinnedGeometry(mesh.geometry, 1));
      mesh.geometry.computeBoundingBox();
      if (mesh.geometry.boundingBox) {
        bodyMin.copy(mesh.geometry.boundingBox.min);
        bodyMax.copy(mesh.geometry.boundingBox.max);
      }
      const origStd = mats[0] as THREE.MeshStandardMaterial | undefined;
      mesh.material = buildGsdCoatMaterial(
        origStd?.map ?? null,
        furBump,
        spec.coatType,
        bodyMin,
        bodyMax,
        track,
      );
    } else if (primaryName.includes('fur') || mesh.name.toLowerCase().includes('wolf2_fur')) {
      // Permanently hide the jagged 240-tri planar sheet — Long-Haired Luna uses subdivided 7k-tri coat + smooth ruff displacement!
      mesh.visible = false;
    } else if (primaryName.includes('eye')) {
      mesh.geometry = track(subdivideSkinnedGeometry(mesh.geometry, 1));
      mesh.material = track(
        new THREE.MeshPhysicalMaterial({
          map: eyeTex,
          roughness: 0.06,
          metalness: 0.0,
          clearcoat: 1.0,
          clearcoatRoughness: 0.03,
          envMapIntensity: 1.35,
        }),
      );
    } else if (primaryName.includes('teeth')) {
      mesh.material = track(
        new THREE.MeshStandardMaterial({
          color: 0xf4efe4,
          roughness: 0.28,
          metalness: 0.02,
        }),
      );
    } else if (primaryName.includes('claw')) {
      mesh.material = track(
        new THREE.MeshStandardMaterial({
          color: 0x1e1b18,
          roughness: 0.42,
          metalness: 0.12,
        }),
      );
    }
  });

  // ZERO COLLAR — removed completely per user request!
  wrapper.add(clone);

  const mixer = new THREE.AnimationMixer(clone);
  const findClip = (needle: string) =>
    baseClips.find((c) => c.name.toLowerCase().includes(needle)) ?? null;

  const idleClip = findClip('idle') || baseClips[0] || null;
  const walkClip = findClip('walk');
  const runClip = findClip('run');
  const creepClip = findClip('creep');
  const sitClip = findClip('site');

  const actions = {
    idle: idleClip ? mixer.clipAction(idleClip) : null,
    walk: walkClip ? mixer.clipAction(walkClip) : null,
    run: runClip ? mixer.clipAction(runClip) : null,
    creep: creepClip ? mixer.clipAction(creepClip) : null,
    sit: sitClip ? mixer.clipAction(sitClip) : null,
  };

  for (const act of Object.values(actions)) {
    if (!act) continue;
    act.play();
    act.setEffectiveWeight(0);
    act.setEffectiveTimeScale(1);
  }
  if (actions.idle) {
    actions.idle.setEffectiveWeight(1);
    actions.idle.time = spec.id === 'max' ? 0.0 : 0.65;
  }

  // Capture untouched bind-pose jaw orientation BEFORE any animation clip evaluates (prevents clip yawns)
  const jawBindBone = clone.getObjectByName('Unterkiefer_012') as THREE.Bone | undefined;
  const jawRestQuat = jawBindBone ? jawBindBone.quaternion.clone() : new THREE.Quaternion();

  // Evaluate calm straight-ahead idle pose (t=0..2s) BEFORE measuring scale & bone-local world axes
  // (Prevents calibrating axes while the dog's head is whipped sideways at t=12..37s!)
  mixer.update(0.016);
  clone.updateMatrixWorld(true);
  const neckBindBone = clone.getObjectByName('Hals_013') as THREE.Bone | undefined;
  const headBindBone = clone.getObjectByName('Kopf_03') as THREE.Bone | undefined;
  const neckCalmQuat = neckBindBone ? neckBindBone.quaternion.clone() : new THREE.Quaternion();
  const headCalmQuat = headBindBone ? headBindBone.quaternion.clone() : new THREE.Quaternion();
  _tmpBox.setFromObject(clone);
  const rawHeight = Math.max(0.12, _tmpBox.max.y - _tmpBox.min.y);
  const targetTotalHeight = spec.shoulderHeightM * 1.24;
  const uniformScale = targetTotalHeight / rawHeight;
  clone.scale.set(
    uniformScale * (spec.coatType === 'long' ? 1.045 : 0.98),
    uniformScale,
    uniformScale * (spec.id === 'max' ? 1.02 : 1.0),
  );
  clone.updateMatrixWorld(true);
  _tmpBox.setFromObject(clone);
  const baseGroundY = -_tmpBox.min.y;
  clone.position.set(
    -(_tmpBox.min.x + _tmpBox.max.x) * 0.5,
    baseGroundY,
    -(_tmpBox.min.z + _tmpBox.max.z) * 0.5,
  );
  clone.updateMatrixWorld(true);

  // Calibrate exact bone-local axes from rest skeleton world orientations so head/neck/jaw/limbs NEVER roll/twist!
  const buildBasis = (name: string): BoneBasis | undefined => {
    const b = clone.getObjectByName(name) as THREE.Bone | undefined;
    if (!b) return undefined;
    b.getWorldQuaternion(_qWorld);
    _qInv.copy(_qWorld).invert();
    return {
      bone: b,
      rightLocal: new THREE.Vector3(1, 0, 0).applyQuaternion(_qInv).normalize(),
      upLocal: new THREE.Vector3(0, 1, 0).applyQuaternion(_qInv).normalize(),
      fwdLocal: new THREE.Vector3(0, 0, 1).applyQuaternion(_qInv).normalize(),
    };
  };

  const basisNeck = buildBasis('Hals_013');
  const basisHead = buildBasis('Kopf_03');
  const basisJaw = buildBasis('Unterkiefer_012');
  const basisEarL = buildBasis('Ohr_L_08');
  const basisEarR = buildBasis('Ohr_R_015');
  const basisChest = buildBasis('Brust_029');
  const basisPelvis = buildBasis('Becken_05');
  const basisFrontArmL = buildBasis('Oberarm_L_024');
  const basisFrontArmR = buildBasis('Oberarm_R_028');
  const tailBases = [
    buildBasis('Schwanz_037'),
    buildBasis('Schwanz_001_036'),
    buildBasis('Schwanz_002_039'),
    buildBasis('Schwanz_003_038'),
  ].filter(Boolean) as BoneBasis[];

  const pawFrontL = clone.getObjectByName('Vorderpfote_L_026');
  const pawFrontR = clone.getObjectByName('Vorderpfote_R_035');
  const pawHindL = clone.getObjectByName('Pfote2_L_043');
  const pawHindR = clone.getObjectByName('Pfote2_R_047');

  const weights = {
    idle: 1,
    walk: 0,
    run: 0,
    creep: 0,
    sit: 0,
  };

  let curSitTargetTime = 2.38;
  let curIdleTime = spec.id === 'max' ? 0.0 : 0.65;
  let curIdleDir = 1;

  // Kennel & world locomotion state machine
  let kennelPhase: 'yard' | 'to_kennel' | 'in_kennel' | 'from_kennel' = 'yard';
  let kennelStage: 0 | 1 | 2 = 0; // 0 = moving to/through threshold, 1 = stepping inside/out, 2 = turning & settling

  const getKennelPhase = () => kennelPhase;

  const update = (
    dt: number,
    elapsed: number,
    mode: DogActivityMode,
    restingOffset: { x: number; z: number; yaw: number },
    kennelContext?: DogKennelContext,
  ) => {
    const safeDt = Math.min(0.05, Math.max(0.0001, dt));
    const prevX = wrapper.position.x;
    const prevZ = wrapper.position.z;

    // Handle Dismiss / Recall kennel transitions cleanly
    if (kennelContext) {
      if (kennelContext.goal === 'kennel') {
        if (kennelPhase === 'yard' || kennelPhase === 'from_kennel') {
          kennelPhase = 'to_kennel';
          kennelStage = 0;
        }
      } else {
        if (kennelPhase === 'in_kennel' || (kennelPhase === 'to_kennel' && kennelStage >= 1)) {
          kennelPhase = 'from_kennel';
          kennelStage = 0;
        } else if (kennelPhase === 'to_kennel') {
          // Dog is still outside in the yard — turn and bound straight back to trainer without visiting threshold!
          kennelPhase = 'from_kennel';
          kennelStage = 1;
        }
      }
    }

    let wIdle = 1;
    let wWalk = 0;
    let wRun = 0;
    let wCreep = 0;
    let wSit = 0;
    let sitPoseT = 2.38;

    let targetX = restingOffset.x;
    let targetZ = restingOffset.z;
    let targetYaw = restingOffset.yaw;
    let faceVelocityHeading = true;
    let targetJumpY = 0;
    let pitchAngle = 0;
    let scaleShrink = 1;

    let tailWagFreq = 3.0;
    let tailWagAmp = 0.14;
    let earPerk = 0.14;
    let jawOpen = 0.012 + Math.max(0, Math.sin(elapsed * 2.1)) * 0.016;
    let headPitch = 0.03; // Positive = slight alert chin lift (around model Right axis!)
    let headYaw = 0;
    let playBowFactor = 0;
    let downSphinxFactor = 0;

    if (kennelContext && kennelPhase === 'to_kennel') {
      // Phase Dismiss: Turn smoothly & trot cleanly to threshold -> step inside doorway -> turn out & sit inside kennel!
      const thr = kennelContext.thresholdLocal;
      const ins = kennelContext.insideLocal;
      if (kennelStage === 0) {
        const dThr = Math.hypot(thr.x - prevX, thr.z - prevZ);
        if (dThr < 0.26) {
          kennelStage = 1;
        } else {
          const stepLen = Math.min(dThr, 1.48 * safeDt);
          _vDir.set(thr.x - prevX, 0, thr.z - prevZ).normalize();
          targetX = prevX + _vDir.x * stepLen;
          targetZ = prevZ + _vDir.z * stepLen;
          wIdle = 0;
          wRun = dThr > 1.25 ? 0.65 : 0;
          wWalk = dThr > 1.25 ? 0.35 : 1;
          tailWagFreq = 3.8;
          tailWagAmp = 0.14;
          headPitch = 0.04;
        }
      }
      if (kennelStage === 1) {
        const dIns = Math.hypot(ins.x - prevX, ins.z - prevZ);
        if (dIns < 0.11) {
          kennelStage = 2;
        } else {
          const stepLen = Math.min(dIns, 0.85 * safeDt);
          _vDir.set(ins.x - prevX, 0, ins.z - prevZ).normalize();
          targetX = prevX + _vDir.x * stepLen;
          targetZ = prevZ + _vDir.z * stepLen;
          wIdle = 0;
          wWalk = 1;
          scaleShrink = 0.92;
          tailWagFreq = 3.0;
          tailWagAmp = 0.10;
        }
      }
      if (kennelStage === 2) {
        targetX = ins.x;
        targetZ = ins.z;
        targetYaw = kennelContext.facingYaw;
        faceVelocityHeading = false;
        scaleShrink = 0.90;
        wIdle = 0;
        wSit = 1;
        sitPoseT = 2.38;
        headPitch = 0.05;
        tailWagFreq = 2.4;
        tailWagAmp = 0.08;
        const yawRemaining = Math.abs(
          Math.atan2(
            Math.sin(targetYaw - wrapper.rotation.y),
            Math.cos(targetYaw - wrapper.rotation.y),
          ),
        );
        if (yawRemaining < 0.08) {
          kennelPhase = 'in_kennel';
        }
      }
    } else if (kennelContext && kennelPhase === 'in_kennel') {
      targetX = kennelContext.insideLocal.x;
      targetZ = kennelContext.insideLocal.z;
      targetYaw = kennelContext.facingYaw;
      faceVelocityHeading = false;
      scaleShrink = 0.90;
      wIdle = 0;
      wSit = 1;
      sitPoseT = 2.38;
      earPerk = 0.18;
      headPitch = 0.05;
      headYaw = 0;
      tailWagFreq = 2.2;
      tailWagAmp = 0.07;
    } else if (kennelContext && kennelPhase === 'from_kennel') {
      // Phase Recall: Step cleanly out doorway threshold -> bound back enthusiastically to trainer's heel mark!
      const thr = kennelContext.thresholdLocal;
      if (kennelStage === 0) {
        const dThr = Math.hypot(thr.x - prevX, thr.z - prevZ);
        if (dThr < 0.22) {
          kennelStage = 1;
        } else {
          const stepLen = Math.min(dThr, 1.05 * safeDt);
          _vDir.set(thr.x - prevX, 0, thr.z - prevZ).normalize();
          targetX = prevX + _vDir.x * stepLen;
          targetZ = prevZ + _vDir.z * stepLen;
          wIdle = 0;
          wWalk = 1;
          scaleShrink = 0.97;
          tailWagFreq = 6.2;
          tailWagAmp = 0.24;
          headPitch = 0.12;
        }
      }
      if (kennelStage === 1) {
        const dMark = Math.hypot(restingOffset.x - prevX, restingOffset.z - prevZ);
        if (dMark < 0.14) {
          kennelPhase = 'yard';
        } else {
          const speedRecall = dMark > 0.8 ? 1.72 : 0.88;
          const stepLen = Math.min(dMark, speedRecall * safeDt);
          _vDir.set(restingOffset.x - prevX, 0, restingOffset.z - prevZ).normalize();
          targetX = prevX + _vDir.x * stepLen;
          targetZ = prevZ + _vDir.z * stepLen;
          wIdle = 0;
          wRun = dMark > 0.75 ? 1 : 0;
          wWalk = dMark <= 0.75 ? 1 : 0;
          tailWagFreq = 7.4;
          tailWagAmp = 0.30;
          earPerk = 0.26;
          headPitch = 0.14;
        }
      }
    } else if (mode.type === 'idle') {
      faceVelocityHeading = false;
      if (mode.attentive) {
        wIdle = 0.15;
        wSit = 0.85;
        sitPoseT = 2.38;
        earPerk = 0.2;
        headPitch = 0.1;
        headYaw = spec.id === 'max' ? -0.10 : 0.10;
      } else {
        wIdle = 1;
        tailWagFreq = mode.wagSpeed ?? 2.8;
        tailWagAmp = 0.12;
        earPerk = 0.16;
        headPitch = 0.04;
        headYaw = 0;
      }
    } else {
      const t = mode.time;
      const d = mode.duration;

      if (mode.drillId === 'dog_heel') {
        if (t < 3.6) {
          const p = band01(t, 0.4, 3.5);
          targetZ = THREE.MathUtils.lerp(restingOffset.z, 1.85, p);
          targetX = restingOffset.x;
          targetYaw = 0;
          faceVelocityHeading = false;
          if (t > 0.38 && t < 3.52) {
            wIdle = 0;
            wWalk = 1;
            headPitch = 0.12;
            headYaw = restingOffset.x > 0 ? -0.14 : 0.14;
            tailWagFreq = 4.4;
            tailWagAmp = 0.18;
            earPerk = 0.2;
          }
        } else if (t < 6.4) {
          targetZ = 1.85;
          targetYaw = 0;
          faceVelocityHeading = false;
          wIdle = 0;
          wSit = 1;
          sitPoseT = t < 4.5 ? THREE.MathUtils.lerp(0.15, 2.38, band01(t, 3.6, 4.45)) : 2.38;
          headPitch = 0.14;
          headYaw = restingOffset.x > 0 ? -0.14 : 0.14;
          tailWagFreq = 5.2;
          tailWagAmp = 0.24;
          earPerk = 0.24;
        } else if (t < d - 0.5) {
          const p = band01(t, 6.7, d - 0.6);
          targetZ = THREE.MathUtils.lerp(1.85, restingOffset.z, p);
          if (t > 6.68 && t < d - 0.6) {
            wIdle = 0;
            wWalk = 1;
            faceVelocityHeading = true;
          } else {
            faceVelocityHeading = false;
            targetYaw = restingOffset.yaw;
          }
        }
      } else if (mode.drillId === 'dog_sit_stay') {
        targetX = restingOffset.x;
        targetZ = restingOffset.z;
        targetYaw = restingOffset.yaw;
        faceVelocityHeading = false;
        if (t > 0.35 && t < d - 0.65) {
          wIdle = 0;
          wSit = 1;
          if (t < 1.3) {
            sitPoseT = THREE.MathUtils.lerp(0.15, 2.38, band01(t, 0.35, 1.25));
          } else if (t > d - 1.45) {
            sitPoseT = THREE.MathUtils.lerp(2.38, 0.15, band01(t, d - 1.45, d - 0.65));
          } else {
            sitPoseT = 2.38;
          }
          earPerk = 0.26;
          headPitch = t > 5.8 ? 0.16 : 0.08;
          tailWagFreq = t > 5.8 ? 7.2 : 3.0;
          tailWagAmp = t > 5.8 ? 0.30 : 0.11;
          jawOpen = t > 5.8 ? 0.16 + Math.sin(elapsed * 5) * 0.04 : 0.04;
        }
      } else if (mode.drillId === 'dog_down_crawl') {
        if (t < 1.6) {
          targetZ = restingOffset.z;
          faceVelocityHeading = false;
          downSphinxFactor = band01(t, 0.4, 1.35);
          earPerk = 0.16;
          tailWagAmp = 0.07;
        } else if (t < 6.4) {
          const p = band01(t, 1.6, 6.2);
          targetZ = THREE.MathUtils.lerp(restingOffset.z, 2.0, p);
          targetYaw = 0;
          faceVelocityHeading = false;
          wIdle = 0;
          wCreep = 1;
          tailWagAmp = 0.06;
          earPerk = 0.20;
        } else if (t < 7.5) {
          targetZ = 2.0;
          faceVelocityHeading = false;
          downSphinxFactor = 1.0 - band01(t, 6.45, 7.25);
          tailWagFreq = 5.4;
          tailWagAmp = 0.24;
        } else {
          const p = band01(t, 7.6, d - 0.65);
          targetZ = THREE.MathUtils.lerp(2.0, restingOffset.z, p);
          if (t > 7.58 && t < d - 0.65) {
            wIdle = 0;
            wWalk = 1;
            faceVelocityHeading = true;
          } else {
            faceVelocityHeading = false;
            targetYaw = restingOffset.yaw;
          }
        }
      } else if (mode.drillId === 'dog_agility_jump') {
        const laneX = restingOffset.x >= 0 ? 0.58 : -0.58;
        if (t < 1.1) {
          targetX = THREE.MathUtils.lerp(restingOffset.x, laneX, band01(t, 0.1, 0.9));
          targetZ = restingOffset.z;
          wIdle = 0;
          wWalk = band01(t, 0.1, 0.8);
          faceVelocityHeading = true;
        } else if (t < 5.0) {
          const p = band01(t, 1.1, 4.8);
          targetX = laneX;
          targetZ = THREE.MathUtils.lerp(restingOffset.z, 2.75, p);
          targetYaw = 0;
          faceVelocityHeading = false;
          wIdle = 0;
          wRun = 1;
          earPerk = 0.24;
          tailWagFreq = 5.8;
          tailWagAmp = 0.2;

          const jPhase = (p - 0.36) / 0.44;
          if (jPhase > 0 && jPhase < 1) {
            targetJumpY = Math.sin(jPhase * Math.PI) * 0.64;
            pitchAngle = -Math.cos(jPhase * Math.PI) * 0.38;
          }
        } else if (t < 6.4) {
          targetX = laneX;
          targetZ = 2.75;
          targetYaw = 0;
          faceVelocityHeading = false;
          wIdle = 0;
          wSit = 1;
          sitPoseT = 2.38;
          tailWagFreq = 6.8;
          tailWagAmp = 0.28;
          jawOpen = 0.16;
        } else {
          const p = band01(t, 6.5, d - 0.6);
          targetX = THREE.MathUtils.lerp(laneX, restingOffset.x, p);
          targetZ = THREE.MathUtils.lerp(2.75, restingOffset.z, p);
          if (t > 6.5 && t < d - 0.65) {
            wIdle = 0;
            wRun = p < 0.72 ? 1 : 0;
            wWalk = p >= 0.72 ? 1 : 0;
            faceVelocityHeading = true;
            const jBack = (p - 0.25) / 0.42;
            if (jBack > 0 && jBack < 1) {
              targetJumpY = Math.sin(jBack * Math.PI) * 0.58;
              pitchAngle = -Math.cos(jBack * Math.PI) * 0.34;
            }
          } else {
            faceVelocityHeading = false;
            targetYaw = restingOffset.yaw;
          }
        }
      } else if (mode.drillId === 'dog_play_speak') {
        targetX = restingOffset.x;
        targetZ = restingOffset.z + 0.32 * band01(t, 0.2, 1.2) * (1 - band01(t, d - 1.3, d - 0.4));
        faceVelocityHeading = false;
        if (t >= 0.6 && t < 3.4) {
          playBowFactor = band01(t, 0.6, 1.2) * (1 - band01(t, 2.8, 3.4));
          tailWagFreq = 8.4;
          tailWagAmp = 0.32;
          earPerk = 0.26;
          headPitch = 0.16;
          jawOpen = 0.18;
        } else if (t >= 3.4 && t < 6.4) {
          const bark1 = Math.exp(-Math.pow((t - 4.15) / 0.16, 2));
          const bark2 = Math.exp(-Math.pow((t - 5.25) / 0.16, 2));
          const barkAmp = bark1 + bark2;
          jawOpen = 0.06 + barkAmp * 0.36;
          headPitch = 0.08 + barkAmp * 0.18;
          targetJumpY = barkAmp * 0.05;
          tailWagFreq = 7.4;
          tailWagAmp = 0.26;
          earPerk = 0.28;
        } else if (t >= 6.4 && t < 8.6) {
          const spinP = band01(t, 6.5, 8.4);
          targetYaw = restingOffset.yaw + spinP * Math.PI * 2;
          wIdle = 0;
          wWalk = 1;
          tailWagFreq = 8.2;
          tailWagAmp = 0.3;
        }
      } else if (mode.drillId === 'dog_recall') {
        if (t < 3.8) {
          targetX = restingOffset.x;
          targetZ = restingOffset.z;
          targetYaw = 0;
          faceVelocityHeading = false;
          wIdle = 0;
          wSit = 1;
          sitPoseT = t < 0.8 ? THREE.MathUtils.lerp(0.15, 2.38, band01(t, 0.2, 0.8)) : 2.38;
          earPerk = 0.28;
          headPitch = 0.12;
        } else if (t < 5.7) {
          const p = band01(t, 3.8, 5.55);
          targetX = THREE.MathUtils.lerp(restingOffset.x, mode.trainerX ?? 0, p);
          targetZ = THREE.MathUtils.lerp(restingOffset.z, 1.48, p);
          faceVelocityHeading = true;
          wIdle = 0;
          wRun = 1;
          earPerk = 0.24;
          tailWagFreq = 7.6;
          tailWagAmp = 0.26;
        } else if (t < 7.5) {
          targetX = mode.trainerX ?? 0;
          targetZ = 1.48;
          targetYaw = 0;
          faceVelocityHeading = false;
          wIdle = 0;
          wSit = 1;
          sitPoseT = 2.38;
          headPitch = 0.18;
          tailWagFreq = 7.5;
          tailWagAmp = 0.3;
          jawOpen = 0.14;
        } else {
          const p = band01(t, 7.6, d - 0.6);
          targetX = THREE.MathUtils.lerp(mode.trainerX ?? 0, restingOffset.x, p);
          targetZ = THREE.MathUtils.lerp(1.48, restingOffset.z, p);
          if (t > 7.6 && t < d - 0.65) {
            wIdle = 0;
            wWalk = 1;
            faceVelocityHeading = true;
          } else {
            faceVelocityHeading = false;
            targetYaw = restingOffset.yaw;
          }
        }
      }
    }

    // Damped world XY position (or direct dt-integrated position during kennel Dismiss/Recall to preserve exact speed!)
    const directKennelStep = kennelPhase !== 'yard';
    const nextX = directKennelStep
      ? targetX
      : THREE.MathUtils.damp(prevX, targetX, 9.5, safeDt);
    const nextZ = directKennelStep
      ? targetZ
      : THREE.MathUtils.damp(prevZ, targetZ, 9.5, safeDt);
    const vx = (nextX - prevX) / safeDt;
    const vz = (nextZ - prevZ) / safeDt;
    const linearSpeed = Math.hypot(vx, vz);

    if (faceVelocityHeading && linearSpeed > 0.08) {
      targetYaw = Math.atan2(vx, vz);
    }

    // Velocity-matched gait playback rates (zero paw foot-sliding!)
    const walkSpeedScale = THREE.MathUtils.clamp(
      linearSpeed > 0.08 ? linearSpeed / 0.48 : 1.05,
      0.75,
      2.2,
    );
    const runSpeedScale = THREE.MathUtils.clamp(
      linearSpeed > 0.15 ? linearSpeed / 1.62 : 1.15,
      0.75,
      1.85,
    );
    const creepSpeedScale = THREE.MathUtils.clamp(
      linearSpeed > 0.04 ? linearSpeed / 0.31 : 1.0,
      0.75,
      1.75,
    );

    const blendAlpha = 1 - Math.exp(-10 * safeDt);
    weights.idle += (wIdle - weights.idle) * blendAlpha;
    weights.walk += (wWalk - weights.walk) * blendAlpha;
    weights.run += (wRun - weights.run) * blendAlpha;
    weights.creep += (wCreep - weights.creep) * blendAlpha;
    weights.sit += (wSit - weights.sit) * blendAlpha;

    const totalW =
      weights.idle + weights.walk + weights.run + weights.creep + weights.sit || 1;
    actions.idle?.setEffectiveWeight(weights.idle / totalW);
    if (actions.walk) {
      actions.walk.setEffectiveWeight(weights.walk / totalW);
      actions.walk.setEffectiveTimeScale(walkSpeedScale);
    }
    if (actions.run) {
      actions.run.setEffectiveWeight(weights.run / totalW);
      actions.run.setEffectiveTimeScale(runSpeedScale);
    }
    if (actions.creep) {
      actions.creep.setEffectiveWeight(weights.creep / totalW);
      actions.creep.setEffectiveTimeScale(creepSpeedScale);
    }
    if (actions.idle && idleClip) {
      // Lock strictly inside the calm straight-ahead breathing segment [0.0 .. 2.0s].
      // (t=3..39s of 04_Idle_Armature_0 whips the head ±64° sideways and dips down to sniff!)
      actions.idle.setEffectiveTimeScale(0);
      curIdleTime += safeDt * 0.55 * curIdleDir;
      if (curIdleTime >= 2.0) {
        curIdleTime = 2.0;
        curIdleDir = -1;
      } else if (curIdleTime <= 0.0) {
        curIdleTime = 0.0;
        curIdleDir = 1;
      }
      actions.idle.time = curIdleTime;
    }
    if (actions.sit && sitClip) {
      actions.sit.setEffectiveWeight(weights.sit / totalW);
      actions.sit.setEffectiveTimeScale(0);
      curSitTargetTime = THREE.MathUtils.damp(curSitTargetTime, sitPoseT, 9, safeDt);
      actions.sit.time = Math.max(0.05, Math.min(sitClip.duration - 0.05, curSitTargetTime));
    }

    mixer.update(safeDt);

    // Keep neck & head rock-steady on the calm straight-ahead pose when idle (zero unwanted head drift/rotation)
    if (weights.idle / totalW > 0.65) {
      if (basisNeck) basisNeck.bone.quaternion.slerp(neckCalmQuat, weights.idle / totalW);
      if (basisHead) basisHead.bone.quaternion.slerp(headCalmQuat, weights.idle / totalW);
    }

    // Expressive canine pose adjustments strictly around calibrated straight-ahead Model-Space axes
    applyBoneModelRot(basisNeck, 'right', -headPitch * 0.55);
    applyBoneModelRot(basisNeck, 'up', headYaw * 0.5);

    applyBoneModelRot(basisHead, 'right', -headPitch * 0.45 - playBowFactor * 0.38);
    applyBoneModelRot(basisHead, 'up', headYaw * 0.5);

    if (basisJaw) {
      basisJaw.bone.quaternion.copy(jawRestQuat);
      applyBoneModelRot(basisJaw, 'right', jawOpen);
    }

    // Erect radar Shepherd ears with subtle attentive micro-twitch around model-right (tilt slightly forward)
    const earTwitch =
      Math.pow(Math.max(0, Math.sin(elapsed * 2.1 + (spec.id === 'max' ? 0 : 2.3))), 18) * 0.06;
    applyBoneModelRot(basisEarL, 'right', -(earPerk * 0.12 + earTwitch));
    applyBoneModelRot(basisEarR, 'right', -(earPerk * 0.12 + earTwitch * 0.4));

    // Play-bow & sphinx-down anatomical shaping along true Right pitch axes
    if (playBowFactor > 0.005) {
      applyBoneModelRot(basisChest, 'right', playBowFactor * 0.36);
      applyBoneModelRot(basisPelvis, 'right', -playBowFactor * 0.2);
      applyBoneModelRot(basisFrontArmL, 'right', playBowFactor * 0.48);
      applyBoneModelRot(basisFrontArmR, 'right', playBowFactor * 0.48);
    }
    if (downSphinxFactor > 0.005) {
      if (basisPelvis) basisPelvis.bone.position.y -= downSphinxFactor * 0.14;
      applyBoneModelRot(basisFrontArmL, 'right', downSphinxFactor * 0.78);
      applyBoneModelRot(basisFrontArmR, 'right', downSphinxFactor * 0.78);
    }

    // Progressive sine-wave tail wagging along model Up (left/right wag!) & slight lift along model Right
    const tailLift = mode.type === 'idle' ? 0.03 : 0.14;
    tailBases.forEach((tb, idx) => {
      const wave = Math.sin(elapsed * tailWagFreq - idx * 0.52) * tailWagAmp * (0.55 + idx * 0.28);
      applyBoneModelRot(tb, 'up', wave);
      applyBoneModelRot(tb, 'right', -tailLift * (0.35 + idx * 0.15));
    });

    wrapper.position.x = nextX;
    wrapper.position.z = nextZ;
    const yawDiff = Math.atan2(
      Math.sin(targetYaw - wrapper.rotation.y),
      Math.cos(targetYaw - wrapper.rotation.y),
    );
    wrapper.rotation.y += yawDiff * (1 - Math.exp(-8.5 * safeDt));
    wrapper.scale.setScalar(THREE.MathUtils.damp(wrapper.scale.x, scaleShrink, 8, safeDt));
    clone.rotation.x = THREE.MathUtils.damp(clone.rotation.x, pitchAngle, 12, safeDt);

    // Ground-locking paw floor contact
    clone.position.y = baseGroundY;
    clone.updateMatrixWorld(true);
    let minPawY = Infinity;
    for (const [paw, v] of [
      [pawFrontL, _vPawA],
      [pawFrontR, _vPawB],
      [pawHindL, _vPawC],
      [pawHindR, _vPawD],
    ] as const) {
      if (!paw) continue;
      paw.getWorldPosition(v);
      if (v.y < minPawY) minPawY = v.y;
    }
    const pawPadAllowance = 0.018;
    if (Number.isFinite(minPawY)) {
      const floorCorrection = pawPadAllowance - minPawY;
      clone.position.y += THREE.MathUtils.clamp(floorCorrection, -0.18, 0.22);
    }
    wrapper.position.y = targetJumpY;
  };

  return {
    root: wrapper,
    getKennelPhase,
    update,
    dispose: () => {
      mixer.stopAllAction();
    },
  };
}
