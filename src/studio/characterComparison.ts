import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type {
  CharacterCandidateId,
  FacialExpressionState,
  VisemeKeyframe,
  VisemeName,
} from '../types/studio';
import type { LangId } from '../components/ThemeSystem';
import {
  ALL_VISEMES,
  createNeutralExpression,
  sampleFacialExpressionInto,
} from './lipSyncEngine';
import { gestureEnvelope, pickRandomGesture, type ActiveGestureInstance } from './anchorGestures';
import { COMPARISON_SLOT_X } from './characterComparisonData';
import { assetUrl } from '../utils/assetUrl';

const gltfLoader = new GLTFLoader();
gltfLoader.setMeshoptDecoder(MeshoptDecoder);
const cachedGltfs = new Map<string, Promise<GLTF>>();

function loadGltf(url: string): Promise<GLTF> {
  let p = cachedGltfs.get(url);
  if (!p) {
    p = new Promise<GLTF>((resolve, reject) => {
      gltfLoader.load(url, resolve, undefined, reject);
    });
    cachedGltfs.set(url, p);
  }
  return p;
}

function normBoneKey(name: string): string {
  return name.replace(/[\s_]+/g, '').toLowerCase();
}

const _tmpParentWorldQ = new THREE.Quaternion();
const _tmpWorldDeltaQ = new THREE.Quaternion();
const _tmpLocalDeltaQ = new THREE.Quaternion();
const _tmpAxis = new THREE.Vector3();
const _tmpStepQ = new THREE.Quaternion();

function applyWorldOffsets(
  bone: THREE.Object3D | undefined,
  restQuat: THREE.Quaternion | undefined,
  rotations: ReadonlyArray<[number, number, number, number]>,
) {
  if (!bone || !restQuat) return;
  if (bone.parent) {
    bone.parent.updateWorldMatrix(true, false);
    bone.parent.getWorldQuaternion(_tmpParentWorldQ);
  } else {
    _tmpParentWorldQ.identity();
  }
  _tmpWorldDeltaQ.identity();
  for (let i = 0; i < rotations.length; i++) {
    const [ax, ay, az, angleRad] = rotations[i];
    _tmpAxis.set(ax, ay, az).normalize();
    _tmpStepQ.setFromAxisAngle(_tmpAxis, angleRad);
    _tmpWorldDeltaQ.premultiply(_tmpStepQ);
  }
  _tmpLocalDeltaQ.copy(_tmpParentWorldQ).invert().multiply(_tmpWorldDeltaQ).multiply(_tmpParentWorldQ);
  bone.quaternion.copy(_tmpLocalDeltaQ).multiply(restQuat);
}

const VISEME_TO_RPM: Record<VisemeName, string> = {
  AA_VI_00_Sil: 'viseme_sil',
  AA_VI_01_PP: 'viseme_PP',
  AA_VI_02_FF: 'viseme_FF',
  AA_VI_03_TH: 'viseme_TH',
  AA_VI_04_DD: 'viseme_DD',
  AA_VI_05_KK: 'viseme_kk',
  AA_VI_06_CH: 'viseme_CH',
  AA_VI_07_SS: 'viseme_SS',
  AA_VI_08_nn: 'viseme_nn',
  AA_VI_09_RR: 'viseme_RR',
  AA_VI_10_aa: 'viseme_aa',
  AA_VI_11_E: 'viseme_E',
  AA_VI_12_I: 'viseme_I',
  AA_VI_13_O: 'viseme_O',
  AA_VI_14_U: 'viseme_U',
};

interface MorphMeshEntry {
  dict: Record<string, number>;
  influences: number[];
}

interface CandidateRigController {
  id: CharacterCandidateId;
  root: THREE.Group;
  update: (
    dt: number,
    elapsedSec: number,
    opts: { isSpeaking: boolean; timeline: VisemeKeyframe[] | null; progress01: number },
  ) => void;
  dispose: () => void;
}

function createNameplateTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 144;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c1524';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, c.width, 10);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, c.width - 8, c.height - 8);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 30px "Cairo", "Segoe UI", sans-serif';
  ctx.fillText(title, c.width / 2, 54);

  ctx.fillStyle = accentHex;
  ctx.font = '700 21px "Cairo", "Segoe UI", sans-serif';
  ctx.fillText(subtitle, c.width / 2, 102);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = Math.min(8, maxAniso);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildComparisonChair(
  leatherColor: number,
  x: number,
  z: number,
  track: <T extends { dispose: () => void }>(d: T) => T,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const leather = track(new THREE.MeshStandardMaterial({ color: leatherColor, roughness: 0.56, metalness: 0.08 }));
  const chrome = track(new THREE.MeshStandardMaterial({ color: 0xb6c2d2, roughness: 0.24, metalness: 0.88 }));

  const seat = new THREE.Mesh(track(new THREE.BoxGeometry(0.50, 0.09, 0.48)), leather);
  seat.position.set(0, 0.47, 0.02);
  g.add(seat);

  const back = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.62, 0.09)), leather);
  back.position.set(0, 0.81, -0.20);
  back.rotation.x = -0.07;
  g.add(back);

  const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.44, 14)), chrome);
  stem.position.set(0, 0.23, 0);
  g.add(stem);

  const base = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.28, 0.04, 24)), chrome);
  base.position.set(0, 0.02, 0);
  g.add(base);
  return g;
}

const TARGET_SEATED_EYE_Y = 1.22;

function calibrateSeatedEyeHeight(
  root: THREE.Group,
  model: THREE.Object3D,
  eyeBone: THREE.Object3D | undefined,
  fallbackOffsetY: number,
) {
  if (!eyeBone) {
    model.position.y = fallbackOffsetY;
    return;
  }
  model.position.y = 0;
  root.updateMatrixWorld(true);
  const eyePos = new THREE.Vector3();
  eyeBone.getWorldPosition(eyePos);
  const deltaY = TARGET_SEATED_EYE_Y - eyePos.y;
  model.position.y = deltaY;
  root.updateMatrixWorld(true);
}

async function createRocketboxCandidate(
  mode: 'baseline' | 'enhanced',
  maxAnisotropy: number,
): Promise<CandidateRigController> {
  const gltf = await loadGltf(assetUrl('models/anchors/business-female-01.glb'));
  const root = new THREE.Group();
  root.name = `candidate_${mode}_rocketbox`;
  const model = SkeletonUtils.clone(gltf.scene);
  root.add(model);

  const bones: Record<string, THREE.Object3D> = {};
  const restQuats: Record<string, THREE.Quaternion> = {};
  const morphMeshes: MorphMeshEntry[] = [];
  const getBone = (n: string) => bones[normBoneKey(n)];
  const getRestQuat = (n: string) => restQuats[normBoneKey(n)];

  const createdMaterials: THREE.Material[] = [];

  model.traverse((obj) => {
    if ((obj as THREE.Bone).isBone || obj.name.startsWith('Bip01')) {
      const k = normBoneKey(obj.name);
      bones[k] = obj;
      restQuats[k] = obj.quaternion.clone();
    }
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;

      if (mode === 'enhanced' && mesh.geometry && !mesh.geometry.attributes.normal) {
        mesh.geometry.computeVertexNormals();
      }

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = mats.map((m) => {
        const cloned = m.clone();
        if (cloned instanceof THREE.MeshStandardMaterial) {
          if (cloned.map) {
            cloned.map.anisotropy = Math.min(8, maxAnisotropy);
            cloned.map.colorSpace = THREE.SRGBColorSpace;
          }

          if (mode === 'enhanced' && cloned.name.includes('head')) {
            // Upgrade raw head skin/eye material into MeshPhysicalMaterial with subtle warm skin sheen & specular eye gloss
            const phys = new THREE.MeshPhysicalMaterial({
              name: cloned.name,
              map: cloned.map,
              normalMap: cloned.normalMap,
              roughnessMap: cloned.roughnessMap,
              color: cloned.color.clone().lerp(new THREE.Color(0xfff1ea), 0.14),
              roughness: 0.44,
              metalness: 0.0,
              sheen: 0.62,
              sheenRoughness: 0.58,
              sheenColor: new THREE.Color(0xffb49a),
              clearcoat: 0.16,
              clearcoatRoughness: 0.36,
              emissive: new THREE.Color(0x28100a),
              emissiveIntensity: 0.075,
            });
            cloned.dispose();
            createdMaterials.push(phys);
            return phys;
          }

          if (cloned.name.includes('opacity')) {
            cloned.alphaTest = 0.28;
            cloned.transparent = true;
            cloned.depthWrite = false;
            cloned.side = THREE.DoubleSide;
          } else if (cloned.name.includes('body')) {
            cloned.roughness = mode === 'enhanced' ? 0.78 : 0.68;
            cloned.metalness = 0.02;
          }
        }
        createdMaterials.push(cloned);
        return cloned;
      });
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];

      if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
        morphMeshes.push({ dict: mesh.morphTargetDictionary, influences: mesh.morphTargetInfluences });
      }
    }
  });

  // Apply base seated pose before calibrating eye Y
  applyWorldOffsets(getBone('Bip01 L Thigh'), getRestQuat('Bip01 L Thigh'), [[1, 0, 0, -Math.PI * 0.48]]);
  applyWorldOffsets(getBone('Bip01 R Thigh'), getRestQuat('Bip01 R Thigh'), [[1, 0, 0, -Math.PI * 0.48]]);
  applyWorldOffsets(getBone('Bip01 L Calf'), getRestQuat('Bip01 L Calf'), [[1, 0, 0, Math.PI * 0.48]]);
  applyWorldOffsets(getBone('Bip01 R Calf'), getRestQuat('Bip01 R Calf'), [[1, 0, 0, Math.PI * 0.48]]);
  calibrateSeatedEyeHeight(root, model, getBone('Bip01 LEye') ?? getBone('Bip01 Head'), -0.285);

  const smoothArm = {
    luZ: -0.60,
    luX: -0.34,
    ruZ: 0.60,
    ruX: -0.34,
    lfX: -0.94,
    lfY: -0.46,
    rfX: -0.94,
    rfY: 0.46,
    spineX: 0,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
  };
  let activeGesture: ActiveGestureInstance = pickRandomGesture(false);
  let lastSpeaking = false;

  const smileBaseline = mode === 'enhanced' ? 0.56 : 0.50;
  const expr: FacialExpressionState = createNeutralExpression(smileBaseline);
  const currentWeights = new Map<string, number>();

  const setMorph = (name: string, target: number, alpha: number) => {
    const prev = currentWeights.get(name) ?? 0;
    const next = prev + (target - prev) * alpha;
    currentWeights.set(name, next);
    for (let i = 0; i < morphMeshes.length; i++) {
      const idx = morphMeshes[i].dict[name];
      if (idx !== undefined) morphMeshes[i].influences[idx] = next;
    }
  };

  return {
    id: mode === 'baseline' ? 'baseline_rocketbox' : 'enhanced_rocketbox',
    root,
    update(dt, elapsedSec, opts) {
      const phaseOffset = mode === 'enhanced' ? 1.7 : 0.4;
      if (opts.isSpeaking !== lastSpeaking) {
        lastSpeaking = opts.isSpeaking;
        activeGesture = pickRandomGesture(opts.isSpeaking, activeGesture.def.id);
      } else if (opts.isSpeaking) {
        activeGesture.elapsedSec += dt;
        if (activeGesture.elapsedSec >= activeGesture.durationSec) {
          activeGesture = pickRandomGesture(true, activeGesture.def.id);
        }
      }

      const gDef = activeGesture.def;
      const gProgress = opts.isSpeaking
        ? Math.min(1, activeGesture.elapsedSec / Math.max(0.5, activeGesture.durationSec))
        : 0;
      const env = opts.isSpeaking ? gestureEnvelope(gProgress) * activeGesture.intensity * 0.85 : 0;
      const osc = opts.isSpeaking
        ? Math.sin(elapsedSec * gDef.oscFreq * activeGesture.tempoScale + activeGesture.phase) * gDef.oscAmp * env
        : 0;
      const oscAlt = opts.isSpeaking
        ? Math.cos(elapsedSec * gDef.oscFreq * 0.85 + activeGesture.phase) * gDef.oscAmp * 0.65 * env
        : 0;

      const useL = opts.isSpeaking && (activeGesture.hand === 'L' || activeGesture.hand === 'both');
      const useR = opts.isSpeaking && (activeGesture.hand === 'R' || activeGesture.hand === 'both');
      const armBlend = Math.min(1, dt * 4.5);

      smoothArm.luZ += ((useL ? -0.60 + (gDef.upperZ + 0.60) * env : -0.60) - smoothArm.luZ) * armBlend;
      smoothArm.luX += ((useL ? -0.34 + (gDef.upperX + 0.34) * env - osc * 0.2 : -0.34) - smoothArm.luX) * armBlend;
      smoothArm.ruZ += ((useR ? 0.60 + (-gDef.upperZ - 0.60) * env : 0.60) - smoothArm.ruZ) * armBlend;
      smoothArm.ruX += ((useR ? -0.34 + (gDef.upperX + 0.34) * env - oscAlt * 0.2 : -0.34) - smoothArm.ruX) * armBlend;
      smoothArm.lfX += ((useL ? -0.94 + (gDef.forearmX + 0.94) * env + osc : -0.94) - smoothArm.lfX) * armBlend;
      smoothArm.lfY += ((useL ? -0.46 + (gDef.forearmY + 0.46) * env : -0.46) - smoothArm.lfY) * armBlend;
      smoothArm.rfX += ((useR ? -0.94 + (gDef.forearmX + 0.94) * env + oscAlt : -0.94) - smoothArm.rfX) * armBlend;
      smoothArm.rfY += ((useR ? 0.46 + (-gDef.forearmY - 0.46) * env : 0.46) - smoothArm.rfY) * armBlend;
      smoothArm.spineX += ((opts.isSpeaking ? gDef.spineX * env : 0) - smoothArm.spineX) * armBlend;
      smoothArm.headYaw += ((opts.isSpeaking ? gDef.headYaw * env : 0) - smoothArm.headYaw) * armBlend;
      smoothArm.headPitch += ((opts.isSpeaking ? gDef.headPitch * env : 0) - smoothArm.headPitch) * armBlend;
      smoothArm.headRoll += ((opts.isSpeaking ? gDef.headRoll * env : 0) - smoothArm.headRoll) * armBlend;

      applyWorldOffsets(getBone('Bip01 L Thigh'), getRestQuat('Bip01 L Thigh'), [[1, 0, 0, -Math.PI * 0.48]]);
      applyWorldOffsets(getBone('Bip01 R Thigh'), getRestQuat('Bip01 R Thigh'), [[1, 0, 0, -Math.PI * 0.48]]);
      applyWorldOffsets(getBone('Bip01 L Calf'), getRestQuat('Bip01 L Calf'), [[1, 0, 0, Math.PI * 0.48]]);
      applyWorldOffsets(getBone('Bip01 R Calf'), getRestQuat('Bip01 R Calf'), [[1, 0, 0, Math.PI * 0.48]]);

      const breath = Math.sin(elapsedSec * 1.15 + phaseOffset);
      applyWorldOffsets(getBone('Bip01 Spine'), getRestQuat('Bip01 Spine'), [[1, 0, 0, 0.02 + smoothArm.spineX * 0.35]]);
      applyWorldOffsets(getBone('Bip01 Spine1'), getRestQuat('Bip01 Spine1'), [[1, 0, 0, 0.02 + breath * 0.014]]);
      applyWorldOffsets(getBone('Bip01 Spine2'), getRestQuat('Bip01 Spine2'), [[1, 0, 0, -0.02 + smoothArm.spineX * 0.65]]);

      if (mode === 'enhanced') {
        // Unlocked Clavicles: subtle breathing lift & conversational emphasis shrug
        const clLift = breath * 0.015 + (opts.isSpeaking ? Math.max(0, Math.sin(elapsedSec * 2.4)) * 0.024 * env : 0);
        applyWorldOffsets(getBone('Bip01 L Clavicle'), getRestQuat('Bip01 L Clavicle'), [[0, 0, 1, clLift]]);
        applyWorldOffsets(getBone('Bip01 R Clavicle'), getRestQuat('Bip01 R Clavicle'), [[0, 0, 1, -clLift]]);
      }

      applyWorldOffsets(getBone('Bip01 L UpperArm'), getRestQuat('Bip01 L UpperArm'), [
        [0, 0, 1, smoothArm.luZ],
        [1, 0, 0, smoothArm.luX],
      ]);
      applyWorldOffsets(getBone('Bip01 R UpperArm'), getRestQuat('Bip01 R UpperArm'), [
        [0, 0, 1, smoothArm.ruZ],
        [1, 0, 0, smoothArm.ruX],
      ]);
      applyWorldOffsets(getBone('Bip01 L Forearm'), getRestQuat('Bip01 L Forearm'), [
        [1, 0, 0, smoothArm.lfX],
        [0, 1, 0, smoothArm.lfY],
      ]);
      applyWorldOffsets(getBone('Bip01 R Forearm'), getRestQuat('Bip01 R Forearm'), [
        [1, 0, 0, smoothArm.rfX],
        [0, 1, 0, smoothArm.rfY],
      ]);

      if (mode === 'enhanced') {
        // Unlocked Wrists: natural palm articulation synchronized with speaking gestures
        const lw = useL ? Math.sin(elapsedSec * 4.2 + 0.5) * 0.14 * env : 0;
        const rw = useR ? Math.cos(elapsedSec * 4.0) * 0.14 * env : 0;
        applyWorldOffsets(getBone('Bip01 L Hand'), getRestQuat('Bip01 L Hand'), [[1, 0, 0, -0.06 + lw], [0, 0, 1, lw * 0.5]]);
        applyWorldOffsets(getBone('Bip01 R Hand'), getRestQuat('Bip01 R Hand'), [[1, 0, 0, -0.06 + rw], [0, 0, 1, -rw * 0.5]]);
      }

      const hYaw = smoothArm.headYaw + (opts.isSpeaking ? Math.sin(elapsedSec * 1.45 + phaseOffset) * 0.035 : Math.sin(elapsedSec * 0.55) * 0.02);
      const hPitch = smoothArm.headPitch + (opts.isSpeaking ? Math.sin(elapsedSec * 2.25 + phaseOffset) * 0.022 : 0);
      const hRoll = smoothArm.headRoll + (opts.isSpeaking ? Math.cos(elapsedSec * 1.15 + phaseOffset) * 0.016 : 0);

      applyWorldOffsets(getBone('Bip01 Neck'), getRestQuat('Bip01 Neck'), [
        [0, 1, 0, hYaw * 0.36],
        [1, 0, 0, hPitch * 0.34],
      ]);
      applyWorldOffsets(getBone('Bip01 Head'), getRestQuat('Bip01 Head'), [
        [0, 1, 0, hYaw * 0.64],
        [1, 0, 0, hPitch * 0.66],
        [0, 0, 1, hRoll],
      ]);

      if (mode === 'enhanced') {
        // Unlocked LEye / REye Gaze Saccades (noticeably alive eyes looking around naturally!)
        const eyeYaw = Math.sin(elapsedSec * 1.7 + 0.6) * 0.048 + Math.sin(elapsedSec * 4.3) * 0.012;
        const eyePitch = Math.cos(elapsedSec * 1.3) * 0.028;
        applyWorldOffsets(getBone('Bip01 LEye'), getRestQuat('Bip01 LEye'), [
          [0, 1, 0, eyeYaw],
          [1, 0, 0, eyePitch],
        ]);
        applyWorldOffsets(getBone('Bip01 REye'), getRestQuat('Bip01 REye'), [
          [0, 1, 0, eyeYaw],
          [1, 0, 0, eyePitch],
        ]);
      }

      sampleFacialExpressionInto(
        expr,
        opts.timeline,
        opts.progress01,
        opts.isSpeaking,
        smileBaseline,
        elapsedSec,
        phaseOffset,
      );

      const faceBlend = Math.min(1, dt * 16);
      const smileBlend = Math.min(1, dt * 8);
      for (let i = 0; i < ALL_VISEMES.length; i++) {
        setMorph(ALL_VISEMES[i], expr.visemes[ALL_VISEMES[i]] ?? 0, faceBlend);
      }
      setMorph('AK_25_JawOpen', expr.jawOpen, faceBlend);
      setMorph('AK_38_MouthPucker', expr.pucker, faceBlend);
      setMorph('AK_32_MouthFunnel', expr.funnel, faceBlend);
      setMorph('AK_46_MouthStretchLeft', expr.stretch, faceBlend);
      setMorph('AK_47_MouthStretchRight', expr.stretch, faceBlend);

      setMorph('AK_44_MouthSmileLeft', expr.smileLeft, smileBlend);
      setMorph('AK_45_MouthSmileRight', expr.smileRight, smileBlend);
      setMorph('AK_07_CheekSquintLeft', expr.cheekSquint, smileBlend);
      setMorph('AK_08_CheekSquintRight', expr.cheekSquint, smileBlend);
      setMorph('AK_28_MouthDimpleLeft', expr.dimple, smileBlend);
      setMorph('AK_29_MouthDimpleRight', expr.dimple, smileBlend);
      setMorph('AK_09_EyeBlinkLeft', expr.blink, Math.min(1, dt * 26));
      setMorph('AK_10_EyeBlinkRight', expr.blink, Math.min(1, dt * 26));
      setMorph('AK_03_BrowInnerUp', expr.browInnerUp * (mode === 'enhanced' ? 1.25 : 1), smileBlend);
      setMorph('AK_04_BrowOuterUpLeft', expr.browOuterUp * (mode === 'enhanced' ? 1.22 : 1), smileBlend);
      setMorph('AK_05_BrowOuterUpRight', expr.browOuterUp * (mode === 'enhanced' ? 1.22 : 1), smileBlend);

      if (mode === 'enhanced') {
        const squintBoost = expr.cheekSquint * 0.45 + (opts.isSpeaking ? 0.12 : 0.05);
        setMorph('AK_11_EyeSquintLeft', squintBoost, smileBlend);
        setMorph('AK_12_EyeSquintRight', squintBoost, smileBlend);
      }
    },
    dispose() {
      createdMaterials.forEach((m) => m.dispose());
    },
  };
}

async function createRpmCandidate(maxAnisotropy: number): Promise<CandidateRigController> {
  const gltf = await loadGltf(assetUrl('models/candidates/rpm-pro-sample.glb'));
  const root = new THREE.Group();
  root.name = 'candidate_rpm_stylized_pro';
  const model = SkeletonUtils.clone(gltf.scene);
  root.add(model);

  const bones: Record<string, THREE.Object3D> = {};
  const restQuats: Record<string, THREE.Quaternion> = {};
  const morphMeshes: MorphMeshEntry[] = [];
  const getBone = (n: string) => bones[normBoneKey(n)];
  const getRestQuat = (n: string) => restQuats[normBoneKey(n)];
  const createdMaterials: THREE.Material[] = [];

  model.traverse((obj) => {
    if ((obj as THREE.Bone).isBone || obj.name === 'Hips' || obj.name === 'LeftEye' || obj.name === 'RightEye') {
      const k = normBoneKey(obj.name);
      bones[k] = obj;
      restQuats[k] = obj.quaternion.clone();
    }
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;

      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = mats.map((m) => {
        const cloned = m.clone();
        if (cloned instanceof THREE.MeshStandardMaterial) {
          if (cloned.map) {
            cloned.map.anisotropy = Math.min(8, maxAnisotropy);
            cloned.map.colorSpace = THREE.SRGBColorSpace;
          }
        }
        createdMaterials.push(cloned);
        return cloned;
      });
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];

      if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
        morphMeshes.push({ dict: mesh.morphTargetDictionary, influences: mesh.morphTargetInfluences });
      }
    }
  });

  // Apply Mixamo seated pose and align eye height to exact Rocketbox seated level
  applyWorldOffsets(getBone('LeftUpLeg'), getRestQuat('LeftUpLeg'), [[1, 0, 0, -Math.PI * 0.48]]);
  applyWorldOffsets(getBone('RightUpLeg'), getRestQuat('RightUpLeg'), [[1, 0, 0, -Math.PI * 0.48]]);
  applyWorldOffsets(getBone('LeftLeg'), getRestQuat('LeftLeg'), [[1, 0, 0, Math.PI * 0.48]]);
  applyWorldOffsets(getBone('RightLeg'), getRestQuat('RightLeg'), [[1, 0, 0, Math.PI * 0.48]]);
  calibrateSeatedEyeHeight(root, model, getBone('LeftEye') ?? getBone('Head'), -0.43);

  const smoothArm = {
    luZ: -0.38,
    luX: -0.26,
    ruZ: 0.38,
    ruX: -0.26,
    lfX: -1.04,
    lfY: -0.38,
    rfX: -1.04,
    rfY: 0.38,
    spineX: 0,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
  };
  let activeGesture: ActiveGestureInstance = pickRandomGesture(false);
  let lastSpeaking = false;

  const smileBaseline = 0.56;
  const expr: FacialExpressionState = createNeutralExpression(smileBaseline);
  const currentWeights = new Map<string, number>();

  const setMorph = (name: string, target: number, alpha: number) => {
    const prev = currentWeights.get(name) ?? 0;
    const next = prev + (target - prev) * alpha;
    currentWeights.set(name, next);
    for (let i = 0; i < morphMeshes.length; i++) {
      const idx = morphMeshes[i].dict[name];
      if (idx !== undefined) morphMeshes[i].influences[idx] = next;
    }
  };

  return {
    id: 'rpm_stylized_pro',
    root,
    update(dt, elapsedSec, opts) {
      const phaseOffset = 2.8;
      if (opts.isSpeaking !== lastSpeaking) {
        lastSpeaking = opts.isSpeaking;
        activeGesture = pickRandomGesture(opts.isSpeaking, activeGesture.def.id);
      } else if (opts.isSpeaking) {
        activeGesture.elapsedSec += dt;
        if (activeGesture.elapsedSec >= activeGesture.durationSec) {
          activeGesture = pickRandomGesture(true, activeGesture.def.id);
        }
      }

      const gDef = activeGesture.def;
      const gProgress = opts.isSpeaking
        ? Math.min(1, activeGesture.elapsedSec / Math.max(0.5, activeGesture.durationSec))
        : 0;
      const env = opts.isSpeaking ? gestureEnvelope(gProgress) * activeGesture.intensity * 0.72 : 0;
      const osc = opts.isSpeaking
        ? Math.sin(elapsedSec * gDef.oscFreq * activeGesture.tempoScale + activeGesture.phase) * gDef.oscAmp * 0.65 * env
        : 0;
      const oscAlt = opts.isSpeaking
        ? Math.cos(elapsedSec * gDef.oscFreq * 0.85 + activeGesture.phase) * gDef.oscAmp * 0.55 * env
        : 0;

      const useL = opts.isSpeaking && (activeGesture.hand === 'L' || activeGesture.hand === 'both');
      const useR = opts.isSpeaking && (activeGesture.hand === 'R' || activeGesture.hand === 'both');
      const armBlend = Math.min(1, dt * 4.5);

      smoothArm.luZ += ((useL ? -0.38 - (gDef.upperZ + 0.60) * 0.45 * env : -0.38) - smoothArm.luZ) * armBlend;
      smoothArm.luX += ((useL ? -0.26 + (gDef.upperX + 0.34) * 0.55 * env - osc * 0.18 : -0.26) - smoothArm.luX) * armBlend;
      smoothArm.ruZ += ((useR ? 0.38 + (gDef.upperZ + 0.60) * 0.45 * env : 0.38) - smoothArm.ruZ) * armBlend;
      smoothArm.ruX += ((useR ? -0.26 + (gDef.upperX + 0.34) * 0.55 * env - oscAlt * 0.18 : -0.26) - smoothArm.ruX) * armBlend;
      smoothArm.lfX += ((useL ? -1.04 + (gDef.forearmX + 0.94) * 0.65 * env + osc : -1.04) - smoothArm.lfX) * armBlend;
      smoothArm.lfY += ((useL ? -0.38 + (gDef.forearmY + 0.46) * 0.55 * env : -0.38) - smoothArm.lfY) * armBlend;
      smoothArm.rfX += ((useR ? -1.04 + (gDef.forearmX + 0.94) * 0.65 * env + oscAlt : -1.04) - smoothArm.rfX) * armBlend;
      smoothArm.rfY += ((useR ? 0.38 - (gDef.forearmY + 0.46) * 0.55 * env : 0.38) - smoothArm.rfY) * armBlend;
      smoothArm.spineX += ((opts.isSpeaking ? gDef.spineX * env : 0) - smoothArm.spineX) * armBlend;
      smoothArm.headYaw += ((opts.isSpeaking ? gDef.headYaw * env : 0) - smoothArm.headYaw) * armBlend;
      smoothArm.headPitch += ((opts.isSpeaking ? gDef.headPitch * env : 0) - smoothArm.headPitch) * armBlend;
      smoothArm.headRoll += ((opts.isSpeaking ? gDef.headRoll * env : 0) - smoothArm.headRoll) * armBlend;

      applyWorldOffsets(getBone('LeftUpLeg'), getRestQuat('LeftUpLeg'), [[1, 0, 0, -Math.PI * 0.48]]);
      applyWorldOffsets(getBone('RightUpLeg'), getRestQuat('RightUpLeg'), [[1, 0, 0, -Math.PI * 0.48]]);
      applyWorldOffsets(getBone('LeftLeg'), getRestQuat('LeftLeg'), [[1, 0, 0, Math.PI * 0.48]]);
      applyWorldOffsets(getBone('RightLeg'), getRestQuat('RightLeg'), [[1, 0, 0, Math.PI * 0.48]]);

      const breath = Math.sin(elapsedSec * 1.15 + phaseOffset);
      applyWorldOffsets(getBone('Spine'), getRestQuat('Spine'), [[1, 0, 0, 0.02 + smoothArm.spineX * 0.35]]);
      applyWorldOffsets(getBone('Spine1'), getRestQuat('Spine1'), [[1, 0, 0, 0.02 + breath * 0.014]]);
      applyWorldOffsets(getBone('Spine2'), getRestQuat('Spine2'), [[1, 0, 0, -0.02 + smoothArm.spineX * 0.65]]);

      const clLift = breath * 0.014 + (opts.isSpeaking ? Math.max(0, Math.sin(elapsedSec * 2.4)) * 0.02 * env : 0);
      applyWorldOffsets(getBone('LeftShoulder'), getRestQuat('LeftShoulder'), [[0, 0, 1, clLift]]);
      applyWorldOffsets(getBone('RightShoulder'), getRestQuat('RightShoulder'), [[0, 0, 1, -clLift]]);

      applyWorldOffsets(getBone('LeftArm'), getRestQuat('LeftArm'), [
        [0, 0, 1, smoothArm.luZ],
        [1, 0, 0, smoothArm.luX],
      ]);
      applyWorldOffsets(getBone('RightArm'), getRestQuat('RightArm'), [
        [0, 0, 1, smoothArm.ruZ],
        [1, 0, 0, smoothArm.ruX],
      ]);
      applyWorldOffsets(getBone('LeftForeArm'), getRestQuat('LeftForeArm'), [
        [1, 0, 0, smoothArm.lfX],
        [0, 1, 0, smoothArm.lfY],
      ]);
      applyWorldOffsets(getBone('RightForeArm'), getRestQuat('RightForeArm'), [
        [1, 0, 0, smoothArm.rfX],
        [0, 1, 0, smoothArm.rfY],
      ]);

      const lw = useL ? Math.sin(elapsedSec * 4.2 + 0.5) * 0.14 * env : 0;
      const rw = useR ? Math.cos(elapsedSec * 4.0) * 0.14 * env : 0;
      applyWorldOffsets(getBone('LeftHand'), getRestQuat('LeftHand'), [[1, 0, 0, -0.06 + lw]]);
      applyWorldOffsets(getBone('RightHand'), getRestQuat('RightHand'), [[1, 0, 0, -0.06 + rw]]);

      const hYaw = smoothArm.headYaw + (opts.isSpeaking ? Math.sin(elapsedSec * 1.45 + phaseOffset) * 0.035 : Math.sin(elapsedSec * 0.55) * 0.02);
      const hPitch = smoothArm.headPitch + (opts.isSpeaking ? Math.sin(elapsedSec * 2.25 + phaseOffset) * 0.022 : 0);
      const hRoll = smoothArm.headRoll + (opts.isSpeaking ? Math.cos(elapsedSec * 1.15 + phaseOffset) * 0.016 : 0);

      applyWorldOffsets(getBone('Neck'), getRestQuat('Neck'), [
        [0, 1, 0, hYaw * 0.36],
        [1, 0, 0, hPitch * 0.34],
      ]);
      applyWorldOffsets(getBone('Head'), getRestQuat('Head'), [
        [0, 1, 0, hYaw * 0.64],
        [1, 0, 0, hPitch * 0.66],
        [0, 0, 1, hRoll],
      ]);

      // RPM Eye bones gaze micro-saccades
      const eyeYaw = Math.sin(elapsedSec * 1.7 + 0.6) * 0.048 + Math.sin(elapsedSec * 4.3) * 0.012;
      const eyePitch = Math.cos(elapsedSec * 1.3) * 0.028;
      applyWorldOffsets(getBone('LeftEye'), getRestQuat('LeftEye'), [
        [0, 1, 0, eyeYaw],
        [1, 0, 0, eyePitch],
      ]);
      applyWorldOffsets(getBone('RightEye'), getRestQuat('RightEye'), [
        [0, 1, 0, eyeYaw],
        [1, 0, 0, eyePitch],
      ]);

      sampleFacialExpressionInto(
        expr,
        opts.timeline,
        opts.progress01,
        opts.isSpeaking,
        smileBaseline,
        elapsedSec,
        phaseOffset,
      );

      const faceBlend = Math.min(1, dt * 16);
      const smileBlend = Math.min(1, dt * 8);
      for (let i = 0; i < ALL_VISEMES.length; i++) {
        const vName = ALL_VISEMES[i];
        setMorph(VISEME_TO_RPM[vName], expr.visemes[vName] ?? 0, faceBlend);
      }
      setMorph('jawOpen', expr.jawOpen * 0.85, faceBlend);
      setMorph('mouthOpen', expr.jawOpen * 0.55, faceBlend);
      setMorph('mouthPucker', expr.pucker, faceBlend);
      setMorph('mouthFunnel', expr.funnel, faceBlend);
      setMorph('mouthStretchLeft', expr.stretch, faceBlend);
      setMorph('mouthStretchRight', expr.stretch, faceBlend);

      setMorph('mouthSmileLeft', expr.smileLeft * 0.72, smileBlend);
      setMorph('mouthSmileRight', expr.smileRight * 0.72, smileBlend);
      setMorph('cheekSquintLeft', expr.cheekSquint * 0.7, smileBlend);
      setMorph('cheekSquintRight', expr.cheekSquint * 0.7, smileBlend);
      setMorph('mouthDimpleLeft', expr.dimple * 0.65, smileBlend);
      setMorph('mouthDimpleRight', expr.dimple * 0.65, smileBlend);

      setMorph('eyeBlinkLeft', expr.blink, Math.min(1, dt * 26));
      setMorph('eyeBlinkRight', expr.blink, Math.min(1, dt * 26));
      setMorph('eyeSquintLeft', expr.cheekSquint * 0.35, smileBlend);
      setMorph('eyeSquintRight', expr.cheekSquint * 0.35, smileBlend);
      setMorph('browInnerUp', expr.browInnerUp, smileBlend);
      setMorph('browOuterUpLeft', expr.browOuterUp, smileBlend);
      setMorph('browOuterUpRight', expr.browOuterUp, smileBlend);
    },
    dispose() {
      createdMaterials.forEach((m) => m.dispose());
    },
  };
}

export interface CharacterComparisonStage {
  root: THREE.Group;
  update: (
    dt: number,
    elapsedSec: number,
    opts: {
      activeSpeaker: 'all' | CharacterCandidateId | null;
      timeline: VisemeKeyframe[] | null;
      progress01: number;
    },
  ) => void;
  dispose: () => void;
}

export async function createCharacterComparisonStage(
  maxAnisotropy: number,
  lang: LangId,
): Promise<CharacterComparisonStage> {
  const root = new THREE.Group();
  root.name = 'character_comparison_stage';

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(d: T): T => {
    disposables.push(d);
    return d;
  };

  // Identical daylight evaluation stage: deep architectural floor + soft neutral studio backdrop
  const floor = new THREE.Mesh(
    track(new THREE.CylinderGeometry(3.2, 3.3, 0.04, 48)),
    track(new THREE.MeshStandardMaterial({ color: 0x1b2432, roughness: 0.42, metalness: 0.14 })),
  );
  floor.position.set(0, -0.02, 0);
  root.add(floor);

  const wallGeo = track(new THREE.CylinderGeometry(4.2, 4.2, 3.2, 48, 1, true, Math.PI - (Math.PI * 0.72) / 2, Math.PI * 0.72));
  const wallMat = track(new THREE.MeshStandardMaterial({ color: 0xd9e1eb, roughness: 0.9, metalness: 0.02, side: THREE.BackSide }));
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.set(0, 1.56, 0.35);
  root.add(wall);

  // Clean horizontal dark walnut dado rail behind hosts to give depth contrast & reference horizon
  const railGeo = track(new THREE.CylinderGeometry(3.85, 3.85, 0.09, 48, 1, true, Math.PI - (Math.PI * 0.68) / 2, Math.PI * 0.68));
  const railMat = track(new THREE.MeshStandardMaterial({ color: 0x2b1e15, roughness: 0.48, side: THREE.BackSide }));
  const rail = new THREE.Mesh(railGeo, railMat);
  rail.position.set(0, 1.06, 0.35);
  root.add(rail);

  // 3 Identical Charcoal Chairs + Label Plates
  const slotLabels: {
    id: CharacterCandidateId;
    titleAr: string;
    titleEn: string;
    sub: string;
    accent: string;
  }[] = [
    { id: 'baseline_rocketbox', titleAr: '1 · الحالي (Baseline)', titleEn: '1 · Baseline Rocketbox', sub: 'MIT · 8.9K Tris · Standard', accent: '#94A3B8' },
    { id: 'enhanced_rocketbox', titleAr: '2 · المطوّر (PBR+Rig)', titleEn: '2 · Enhanced Rocketbox', sub: 'MIT · Skin PBR + Gaze/Wrist', accent: '#38BDF8' },
    { id: 'rpm_stylized_pro', titleAr: '3 · Stylized-Pro (RPM)', titleEn: '3 · Stylized-Pro (RPM)', sub: '13.3K Tris · 72 Morphs', accent: '#F59E0B' },
  ];

  for (const s of slotLabels) {
    const x = COMPARISON_SLOT_X[s.id];
    root.add(buildComparisonChair(0x1e293b, x, -0.02, track));

    const tex = track(createNameplateTexture(lang === 'ar' ? s.titleAr : s.titleEn, s.sub, s.accent, maxAnisotropy));
    const plate = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.68, 0.19)),
      track(new THREE.MeshBasicMaterial({ map: tex })),
    );
    plate.position.set(x, 0.11, 0.56);
    plate.rotation.x = -0.32;
    root.add(plate);
  }

  // Balanced Uniform 3-Point Studio Daylight Rig (zero bias across X = -0.92, 0, +0.92)
  const hemi = new THREE.HemisphereLight(0xf8fbff, 0x334155, 1.15);
  root.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff8ed, 2.25);
  keyLight.position.set(0.4, 3.2, 4.2);
  root.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0xdceeff, 1.15);
  fillLight.position.set(-2.5, 2.2, 3.6);
  root.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0xfde68a, 1.35);
  rimLight.position.set(0, 2.8, -2.8);
  root.add(rimLight);

  // Load all 3 candidates concurrently
  const [c1, c2, c3] = await Promise.all([
    createRocketboxCandidate('baseline', maxAnisotropy),
    createRocketboxCandidate('enhanced', maxAnisotropy),
    createRpmCandidate(maxAnisotropy),
  ]);

  const candidates = [c1, c2, c3];
  for (const c of candidates) {
    c.root.position.set(COMPARISON_SLOT_X[c.id], 0, 0);
    c.root.rotation.y = 0;
    root.add(c.root);
  }

  return {
    root,
    update(dt, elapsedSec, opts) {
      for (const c of candidates) {
        const isSpeaking = opts.activeSpeaker === 'all' || opts.activeSpeaker === c.id;
        c.update(dt, elapsedSec, {
          isSpeaking,
          timeline: isSpeaking ? opts.timeline : null,
          progress01: isSpeaking ? opts.progress01 : 0,
        });
      }
    },
    dispose() {
      candidates.forEach((c) => c.dispose());
      disposables.forEach((d) => d.dispose());
      root.parent?.remove(root);
    },
  };
}
