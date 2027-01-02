import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { AnchorPersona, FacialExpressionState, StudioLayoutId, VisemeKeyframe, VisemeName } from '../types/studio';
import {
  ALL_VISEMES,
  createNeutralExpression,
  sampleFacialExpressionInto,
} from './lipSyncEngine';
import {
  gestureEnvelope,
  type ActiveGestureInstance,
} from './anchorGestures';
import {
  BehaviorStateMachine,
  createDefaultCharacterDna,
  getPerformanceStateMeta,
  type CharacterDnaProfile,
  type PerformanceStateId,
} from './characterDna';
import { createCueCardBackTexture } from './studioBackdrops';

const gltfCache = new Map<string, Promise<GLTF>>();
const sharedLoader = new GLTFLoader();
sharedLoader.setMeshoptDecoder(MeshoptDecoder);

function normalizeBoneKey(name: string): string {
  return name.replace(/[\s_]+/g, '').toLowerCase();
}

function loadCachedGltf(url: string): Promise<GLTF> {
  let promise = gltfCache.get(url);
  if (!promise) {
    promise = new Promise<GLTF>((resolve, reject) => {
      sharedLoader.load(url, resolve, undefined, reject);
    });
    gltfCache.set(url, promise);
  }
  return promise;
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

// Unified bone name resolver mapping standard humanoids & Rocketbox
const BONE_ROLE_MAP: Record<string, string[]> = {
  hips: ['hips', 'bip01pelvis', 'bip01', 'root'],
  spine: ['spine', 'bip01spine'],
  spine1: ['spine1', 'bip01spine1'],
  spine2: ['spine2', 'upperchest', 'bip01spine2'],
  neck: ['neck', 'bip01neck'],
  head: ['head', 'bip01head'],
  lefteye: ['lefteye', 'bip01leye'],
  righteye: ['righteye', 'bip01reye'],
  leftshoulder: ['leftshoulder', 'leftclavicle', 'bip01lclavicle'],
  rightshoulder: ['rightshoulder', 'rightclavicle', 'bip01rclavicle'],
  leftarm: ['leftarm', 'leftupperarm', 'bip01lupperarm'],
  rightarm: ['rightarm', 'rightupperarm', 'bip01rupperarm'],
  leftforearm: ['leftforearm', 'leftlowerarm', 'bip01lforearm'],
  rightforearm: ['rightforearm', 'rightlowerarm', 'bip01rforearm'],
  lefthand: ['lefthand', 'bip01lhand'],
  righthand: ['righthand', 'bip01rhand'],
  leftupleg: ['leftupleg', 'leftthigh', 'bip01lthigh'],
  rightupleg: ['rightupleg', 'rightthigh', 'bip01rthigh'],
  leftleg: ['leftleg', 'leftcalf', 'bip01lcalf'],
  rightleg: ['rightleg', 'rightcalf', 'bip01rcalf'],
  leftfoot: ['leftfoot', 'bip01lfoot'],
  rightfoot: ['rightfoot', 'bip01rfoot'],
  righthandthumb1: ['righthandthumb1', 'bip01rfinger0'],
  righthandthumb2: ['righthandthumb2', 'bip01rfinger01'],
  righthandindex1: ['righthandindex1', 'bip01rfinger1'],
  righthandindex2: ['righthandindex2', 'bip01rfinger11'],
  righthandmiddle1: ['righthandmiddle1', 'bip01rfinger2'],
  righthandmiddle2: ['righthandmiddle2', 'bip01rfinger21'],
  lefthandthumb1: ['lefthandthumb1', 'bip01lfinger0'],
  lefthandthumb2: ['lefthandthumb2', 'bip01lfinger01'],
  lefthandindex1: ['lefthandindex1', 'bip01lfinger1'],
  lefthandindex2: ['lefthandindex2', 'bip01lfinger11'],
  lefthandmiddle1: ['lefthandmiddle1', 'bip01lfinger2'],
  lefthandmiddle2: ['lefthandmiddle2', 'bip01lfinger21'],
};

interface MorphMeshEntry {
  dict: Record<string, number>;
  influences: number[];
}

export interface StudioAnchorController {
  root: THREE.Group;
  persona: AnchorPersona;
  setSmileLevel: (level: number) => void;
  setSeatMode: (layout: StudioLayoutId) => void;
  setSponsorLogoImage: (img: HTMLImageElement | null) => void;
  setCharacterDna: (dna: CharacterDnaProfile) => void;
  setPerformanceState: (state: PerformanceStateId) => void;
  getActiveGestureId: () => string;
  update: (
    dt: number,
    elapsedSec: number,
    opts: {
      isSpeaking: boolean;
      partnerSpeaking: boolean;
      timeline: VisemeKeyframe[] | null;
      progress01: number;
      lookAtPartnerYaw: number;
      presenterDrivenMotion?: boolean;
      performanceState?: PerformanceStateId;
      audioAmpBoost?: number;
      allowHeldProps?: boolean;
    },
  ) => void;
  dispose: () => void;
}

/**
 * Loads a commercial-safe, high-fidelity 3D Broadcast Presenter with:
 * - Upgraded Physical PBR skin, cornea specular highlights, tuned hair roughness
 * - Standard humanoid bone mapping & natural desk/lounge seated posture
 * - 65 multi-rig morph target support (VALID, ARKit, Visemes, Rocketbox)
 */
export async function createStudioAnchor(
  persona: AnchorPersona,
  maxAnisotropy: number,
  options?: { smileLevel?: number; layoutId?: StudioLayoutId },
): Promise<StudioAnchorController> {
  const gltf = await loadCachedGltf(persona.modelUrl);
  const root = new THREE.Group();
  root.name = `anchor_${persona.id}`;

  const model = SkeletonUtils.clone(gltf.scene);
  model.name = `rig_${persona.id}`;
  root.add(model);

  const rawBones: Record<string, THREE.Object3D> = {};
  const restQuats: Record<string, THREE.Quaternion> = {};
  const morphMeshes: MorphMeshEntry[] = [];
  const createdMaterials: THREE.Material[] = [];

  model.traverse((obj) => {
    if ((obj as THREE.Bone).isBone || obj.type === 'Bone' || obj.name.startsWith('Bip') || obj.name === 'Hips' || obj.name.includes('Hand') || obj.name.includes('Arm') || obj.name.includes('Leg')) {
      const k = normalizeBoneKey(obj.name);
      rawBones[k] = obj;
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

        // Priority 3: Realistic PBR Skin, Corneal Eye Specular, and Natural Hair materials
        if (cloned instanceof THREE.MeshStandardMaterial) {
          if (cloned.map) {
            cloned.map.anisotropy = Math.min(8, maxAnisotropy);
            cloned.map.colorSpace = THREE.SRGBColorSpace;
          }

          const meshName = mesh.name.toLowerCase();
          const matName = cloned.name.toLowerCase();

          // 1. Eyeball corneal refraction & glossy specular
          if (meshName.includes('eye') || matName.includes('eye')) {
            const eyePhys = new THREE.MeshPhysicalMaterial({
              name: cloned.name,
              map: cloned.map,
              roughness: 0.04,
              metalness: 0.0,
              clearcoat: 1.0,
              clearcoatRoughness: 0.04,
              ior: 1.38,
              envMapIntensity: 1.6,
            });
            cloned.dispose();
            createdMaterials.push(eyePhys);
            return eyePhys;
          }

          // 2. Teeth & tongue
          if (meshName.includes('teeth') || matName.includes('teeth')) {
            const teethMat = new THREE.MeshPhysicalMaterial({
              name: cloned.name,
              map: cloned.map,
              color: new THREE.Color(0xfcfcf9),
              roughness: 0.22,
              metalness: 0.0,
              clearcoat: 0.5,
              clearcoatRoughness: 0.1,
            });
            cloned.dispose();
            createdMaterials.push(teethMat);
            return teethMat;
          }

          // 3. Hair / wig
          if (meshName.includes('wig') || meshName.includes('hair') || matName.includes('hair')) {
            const hairMat = new THREE.MeshStandardMaterial({
              name: cloned.name,
              map: cloned.map,
              roughness: 0.65,
              metalness: 0.02,
            });
            cloned.dispose();
            createdMaterials.push(hairMat);
            return hairMat;
          }

          // 4. Main Body & Head Skin (convert to MeshPhysical with soft subsurface sheen & warm tone)
          if (meshName.includes('dds') || meshName.includes('head') || matName.includes('skin') || matName.includes('body')) {
            const skinPhys = new THREE.MeshPhysicalMaterial({
              name: cloned.name,
              map: cloned.map,
              normalMap: cloned.normalMap,
              roughnessMap: cloned.roughnessMap,
              color: cloned.color.clone().lerp(new THREE.Color(0xfff5ed), 0.12),
              roughness: 0.46,
              metalness: 0.0,
              sheen: 0.58,
              sheenRoughness: 0.65,
              sheenColor: new THREE.Color(0xffcfb8),
              clearcoat: 0.10,
              clearcoatRoughness: 0.35,
              emissive: new THREE.Color(0x1a0c06),
              emissiveIntensity: 0.06,
            });
            cloned.dispose();
            createdMaterials.push(skinPhys);
            return skinPhys;
          }
        }

        createdMaterials.push(cloned);
        return cloned;
      });

      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];

      if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
        morphMeshes.push({
          dict: mesh.morphTargetDictionary,
          influences: mesh.morphTargetInfluences,
        });
      }
    }
  });

  const getBoneByRole = (role: string): THREE.Object3D | undefined => {
    const list = BONE_ROLE_MAP[role.toLowerCase()] || [role.toLowerCase()];
    for (const cand of list) {
      const b = rawBones[normalizeBoneKey(cand)];
      if (b) return b;
    }
    return undefined;
  };

  const getRestQuatByRole = (role: string): THREE.Quaternion | undefined => {
    const list = BONE_ROLE_MAP[role.toLowerCase()] || [role.toLowerCase()];
    for (const cand of list) {
      const q = restQuats[normalizeBoneKey(cand)];
      if (q) return q;
    }
    return undefined;
  };

  // Seated elevation & eye-height calibration
  let currentLayout: StudioLayoutId = options?.layoutId ?? 'curved_news';
  const applySeatElevation = (layout: StudioLayoutId) => {
    currentLayout = layout;
    if (layout === 'talk_lounge') {
      model.position.set(0, persona.gender === 'female' ? -0.40 : -0.42, 0);
    } else {
      model.position.set(0, persona.gender === 'female' ? -0.32 : -0.34, 0);
    }
  };
  applySeatElevation(currentLayout);
  model.updateMatrixWorld(true);

  // Optional 3D Cue Card & Pen props (anchored only when allowHeldProps is enabled)
  let currentCueTex = createCueCardBackTexture(maxAnisotropy, null);
  const cueBackMat = new THREE.MeshStandardMaterial({
    map: currentCueTex,
    roughness: 0.34,
    metalness: 0.08,
  });
  const cueFrontMat = new THREE.MeshStandardMaterial({
    color: 0xf4f1ea,
    roughness: 0.85,
    metalness: 0.02,
  });
  const cueEdgeMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.5,
  });
  const cueCardGroup = new THREE.Group();
  cueCardGroup.name = `cue_card_${persona.id}`;
  cueCardGroup.visible = false;
  const cueCardMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.132, 0.185, 0.004),
    [cueEdgeMat, cueEdgeMat, cueEdgeMat, cueEdgeMat, cueBackMat, cueFrontMat],
  );
  cueCardMesh.position.set(0, 0.068, 0.006);
  cueCardGroup.add(cueCardMesh);
  root.add(cueCardGroup);

  const penBodyMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.28,
    metalness: 0.78,
  });
  const penTipMat = new THREE.MeshStandardMaterial({
    color: 0xeab308,
    roughness: 0.22,
    metalness: 0.92,
  });
  const penGroup = new THREE.Group();
  penGroup.name = `pen_${persona.id}`;
  penGroup.visible = false;
  const penShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.115, 10), penBodyMat);
  penShaft.position.set(0, 0.026, 0);
  penGroup.add(penShaft);
  const penCone = new THREE.Mesh(new THREE.ConeGeometry(0.0038, 0.018, 10), penTipMat);
  penCone.position.set(0, -0.04, 0);
  penCone.rotation.z = Math.PI;
  penGroup.add(penCone);
  root.add(penGroup);

  // Character DNA & Performance State Machine
  let currentDna: CharacterDnaProfile = createDefaultCharacterDna(persona.id, persona.index);
  let currentPerfState: PerformanceStateId = 'explain';
  const behaviorEngine = new BehaviorStateMachine(currentDna, persona.index * 137 + 17);
  let activeGesture: ActiveGestureInstance = behaviorEngine.pickNext({
    elapsedSec: 0,
    isSpeaking: false,
    moodMode: 'listening',
    performanceState: currentPerfState,
    allowPaperProp: false,
    allowPenProp: false,
  });
  let lastIsSpeaking = false;
  const smoothShift = { x: 0, z: 0, yaw: 0 };
  const smoothArm = {
    luZ: -0.72,
    luX: -0.28,
    ruZ: 0.72,
    ruX: -0.28,
    lfX: -0.82,
    lfY: -0.40,
    rfX: -0.82,
    rfY: 0.40,
    lClavZ: 0,
    rClavZ: 0,
    lHandX: 0.05,
    lHandZ: 0,
    rHandX: 0.05,
    rHandZ: 0,
    spineX: 0,
    spineYaw: 0,
    headYaw: 0,
    headPitch: 0,
    headRoll: 0,
    eyeYaw: 0,
    eyePitch: 0,
    paperWeight: 0,
    penWeight: 0,
  };

  const applySeatedPose = (
    breathPhase: number,
    headYaw: number,
    headPitch: number,
    headRoll: number,
    arm: typeof smoothArm,
    spineExtraX: number,
  ) => {
    // Seated lower limbs (calves down, thighs forward)
    applyWorldOffsets(getBoneByRole('leftupleg'), getRestQuatByRole('leftupleg'), [[1, 0, 0, -Math.PI * 0.48]]);
    applyWorldOffsets(getBoneByRole('rightupleg'), getRestQuatByRole('rightupleg'), [[1, 0, 0, -Math.PI * 0.48]]);
    applyWorldOffsets(getBoneByRole('leftleg'), getRestQuatByRole('leftleg'), [[1, 0, 0, Math.PI * 0.48]]);
    applyWorldOffsets(getBoneByRole('rightleg'), getRestQuatByRole('rightleg'), [[1, 0, 0, Math.PI * 0.48]]);

    // Upright broadcast posture with gentle breathing & conversational spine yaw
    const breathPitch = Math.sin(breathPhase) * 0.012;
    applyWorldOffsets(getBoneByRole('spine'), getRestQuatByRole('spine'), [
      [1, 0, 0, 0.02 + spineExtraX * 0.35],
      [0, 1, 0, arm.spineYaw * 0.35],
    ]);
    applyWorldOffsets(getBoneByRole('spine1'), getRestQuatByRole('spine1'), [
      [1, 0, 0, 0.02 + breathPitch],
      [0, 1, 0, arm.spineYaw * 0.4],
    ]);
    applyWorldOffsets(getBoneByRole('spine2'), getRestQuatByRole('spine2'), [
      [1, 0, 0, -0.02 + spineExtraX * 0.65],
      [0, 1, 0, arm.spineYaw * 0.25],
    ]);

    // Clavicles / Shoulders
    applyWorldOffsets(getBoneByRole('leftshoulder'), getRestQuatByRole('leftshoulder'), [
      [0, 0, 1, arm.lClavZ],
    ]);
    applyWorldOffsets(getBoneByRole('rightshoulder'), getRestQuatByRole('rightshoulder'), [
      [0, 0, 1, arm.rClavZ],
    ]);

    // Grounded Upper arms & forearms
    applyWorldOffsets(getBoneByRole('leftarm'), getRestQuatByRole('leftarm'), [
      [0, 0, 1, arm.luZ],
      [1, 0, 0, arm.luX],
    ]);
    applyWorldOffsets(getBoneByRole('rightarm'), getRestQuatByRole('rightarm'), [
      [0, 0, 1, arm.ruZ],
      [1, 0, 0, arm.ruX],
    ]);

    applyWorldOffsets(getBoneByRole('leftforearm'), getRestQuatByRole('leftforearm'), [
      [1, 0, 0, arm.lfX],
      [0, 1, 0, arm.lfY],
    ]);
    applyWorldOffsets(getBoneByRole('rightforearm'), getRestQuatByRole('rightforearm'), [
      [1, 0, 0, arm.rfX],
      [0, 1, 0, arm.rfY],
    ]);

    // Wrists
    applyWorldOffsets(getBoneByRole('lefthand'), getRestQuatByRole('lefthand'), [
      [1, 0, 0, arm.lHandX],
      [0, 0, 1, arm.lHandZ],
    ]);
    applyWorldOffsets(getBoneByRole('righthand'), getRestQuatByRole('righthand'), [
      [1, 0, 0, arm.rHandX],
      [0, 0, 1, arm.rHandZ],
    ]);

    // Head & Neck
    applyWorldOffsets(getBoneByRole('neck'), getRestQuatByRole('neck'), [
      [0, 1, 0, headYaw * 0.35],
      [1, 0, 0, headPitch * 0.3],
    ]);
    applyWorldOffsets(getBoneByRole('head'), getRestQuatByRole('head'), [
      [0, 1, 0, headYaw * 0.65],
      [1, 0, 0, headPitch * 0.7],
      [0, 0, 1, headRoll],
    ]);

    // Eye gaze saccades
    applyWorldOffsets(getBoneByRole('lefteye'), getRestQuatByRole('lefteye'), [
      [0, 1, 0, arm.eyeYaw],
      [1, 0, 0, arm.eyePitch],
    ]);
    applyWorldOffsets(getBoneByRole('righteye'), getRestQuatByRole('righteye'), [
      [0, 1, 0, arm.eyeYaw],
      [1, 0, 0, arm.eyePitch],
    ]);
  };

  let smileLevel = Math.min(0.92, (options?.smileLevel ?? persona.smileBaseline) + 0.12);
  const expr: FacialExpressionState = createNeutralExpression(smileLevel);
  const currentWeights = new Map<string, number>();

  // Multi-rig morph target resolver (VALID blendshapes, ARKit, Visemes, Rocketbox)
  const MORPH_ALIASES: Record<string, string[]> = {
    jawOpen: ['MouthOpen_h', 'jawOpen', 'AK_25_JawOpen', 'mouthOpen'],
    smileLeft: ['LsmileClose_h', 'LsmileOpen_h', 'mouthSmileLeft', 'AK_44_MouthSmileLeft'],
    smileRight: ['RsmileClose_h', 'RsmileOpen_h', 'mouthSmileRight', 'AK_45_MouthSmileRight'],
    blinkLeft: ['LeyeClose_h', 'eyeBlinkLeft', 'AK_09_EyeBlinkLeft'],
    blinkRight: ['ReyeClose_h', 'eyeBlinkRight', 'AK_10_EyeBlinkRight'],
    squintLeft: ['Lsquint_h', 'eyeSquintLeft', 'AK_11_EyeSquintLeft', 'AK_07_CheekSquintLeft'],
    squintRight: ['Rsquint_h', 'eyeSquintRight', 'AK_12_EyeSquintRight', 'AK_08_CheekSquintRight'],
    browInnerUp: ['LbrowUp_h', 'RbrowUp_h', 'browInnerUp', 'AK_03_BrowInnerUp'],
    browOuterUpLeft: ['LLbrowUp_h', 'browOuterUpLeft', 'AK_04_BrowOuterUpLeft'],
    browOuterUpRight: ['RRbrowUp_h', 'browOuterUpRight', 'AK_05_BrowOuterUpRight'],
    pucker: ['Kiss_h', 'mouthPucker', 'AK_38_MouthPucker'],
    funnel: ['MouthOpen_h', 'mouthFunnel', 'AK_32_MouthFunnel'],
    stretchLeft: ['LlipCorner_h', 'mouthStretchLeft', 'AK_46_MouthStretchLeft'],
    stretchRight: ['RlipCorner_h', 'mouthStretchRight', 'AK_47_MouthStretchRight'],
  };

  const VISEME_MAP: Record<VisemeName, string[]> = {
    AA_VI_00_Sil: ['viseme_sil'],
    AA_VI_01_PP: ['h_expressions.MPB_Up_h', 'h_expressions.MPB_Down_h', 'viseme_PP', 'AA_VI_01_PP'],
    AA_VI_02_FF: ['h_expressions.FV_h', 'viseme_FF', 'AA_VI_02_FF'],
    AA_VI_03_TH: ['h_expressions.TD_I_h', 'viseme_TH', 'AA_VI_03_TH'],
    AA_VI_04_DD: ['h_expressions.TD_I_h', 'viseme_DD', 'AA_VI_04_DD'],
    AA_VI_05_KK: ['h_expressions.KG_h', 'viseme_kk', 'AA_VI_05_KK'],
    AA_VI_06_CH: ['h_expressions.SH_CH_h', 'viseme_CH', 'AA_VI_06_CH'],
    AA_VI_07_SS: ['h_expressions.S_h', 'viseme_SS', 'AA_VI_07_SS'],
    AA_VI_08_nn: ['h_expressions.TD_I_h', 'viseme_nn', 'AA_VI_08_nn'],
    AA_VI_09_RR: ['h_expressions.TD_I_h', 'viseme_RR', 'AA_VI_09_RR'],
    AA_VI_10_aa: ['h_expressions.AE_AA_h', 'viseme_aa', 'AA_VI_10_aa'],
    AA_VI_11_E: ['h_expressions.Ax_E_h', 'viseme_E', 'AA_VI_11_E'],
    AA_VI_12_I: ['h_expressions.TD_I_h', 'viseme_I', 'AA_VI_12_I'],
    AA_VI_13_O: ['h_expressions.AO_a_h', 'viseme_O', 'AA_VI_13_O'],
    AA_VI_14_U: ['h_expressions.UH_OO_h', 'h_expressions.UW_U_h', 'viseme_U', 'AA_VI_14_U'],
  };

  const setMorphTarget = (canonicalKey: string, target: number, blendAlpha: number) => {
    const prev = currentWeights.get(canonicalKey) ?? 0;
    const next = prev + (target - prev) * blendAlpha;
    currentWeights.set(canonicalKey, next);

    const candidates = MORPH_ALIASES[canonicalKey] || [canonicalKey];

    for (let i = 0; i < morphMeshes.length; i++) {
      const m = morphMeshes[i];
      for (const cand of candidates) {
        const idx = m.dict[cand];
        if (idx !== undefined) {
          m.influences[idx] = next;
        }
      }
    }
  };

  const setVisemeMorph = (vName: VisemeName, target: number, blendAlpha: number) => {
    const prev = currentWeights.get(vName) ?? 0;
    const next = prev + (target - prev) * blendAlpha;
    currentWeights.set(vName, next);

    const candidates = VISEME_MAP[vName] || [vName];
    for (let i = 0; i < morphMeshes.length; i++) {
      const m = morphMeshes[i];
      for (const cand of candidates) {
        const idx = m.dict[cand];
        if (idx !== undefined) {
          m.influences[idx] = next;
        }
      }
    }
  };

  // Frame-0 warm neutral smile
  applySeatedPose(0, 0, 0, 0, smoothArm, 0);
  sampleFacialExpressionInto(expr, null, 0, false, smileLevel, 0, persona.index * 1.13);
  setMorphTarget('smileLeft', expr.smileLeft, 1.0);
  setMorphTarget('smileRight', expr.smileRight, 1.0);

  return {
    root,
    persona,
    setSmileLevel(level) {
      smileLevel = Math.max(0.24, Math.min(0.92, level));
    },
    setSeatMode(layout) {
      applySeatElevation(layout);
    },
    setSponsorLogoImage(img) {
      const nextTex = createCueCardBackTexture(maxAnisotropy, img);
      cueBackMat.map = nextTex;
      cueBackMat.needsUpdate = true;
      currentCueTex.dispose();
      currentCueTex = nextTex;
    },
    setCharacterDna(dna) {
      currentDna = { ...dna, categoryWeights: { ...dna.categoryWeights } };
      behaviorEngine.setDna(currentDna);
    },
    setPerformanceState(state) {
      currentPerfState = state;
    },
    getActiveGestureId() {
      return activeGesture.def.id;
    },
    update(dt, elapsedSec, opts) {
      const phaseOffset = persona.index * 1.13;
      const isLounge = currentLayout === 'talk_lounge';
      const perfState = opts.performanceState ?? currentPerfState;
      const perfMeta = getPerformanceStateMeta(perfState);
      const allowProps = opts.allowHeldProps !== false;

      // Gesture state machine
      if (opts.isSpeaking !== lastIsSpeaking) {
        lastIsSpeaking = opts.isSpeaking;
        activeGesture = behaviorEngine.pickNext({
          elapsedSec,
          isSpeaking: opts.isSpeaking,
          moodMode: opts.isSpeaking
            ? perfState === 'emphasis' || perfState === 'surprise'
              ? 'energetic'
              : 'speaking'
            : perfState === 'citation'
              ? 'thinking'
              : 'listening',
          performanceState: perfState,
          allowPaperProp: allowProps,
          allowPenProp: allowProps,
        });
      } else if (opts.isSpeaking) {
        activeGesture.elapsedSec += dt;
        const propConflict = !allowProps && (activeGesture.def.paperLift > 0 || activeGesture.def.penWrite > 0);
        if (activeGesture.elapsedSec >= activeGesture.durationSec || propConflict) {
          activeGesture = behaviorEngine.pickNext({
            elapsedSec,
            isSpeaking: true,
            moodMode: perfState === 'emphasis' || perfState === 'surprise' ? 'energetic' : 'speaking',
            performanceState: perfState,
            allowPaperProp: allowProps,
            allowPenProp: allowProps,
          });
        }
      }

      // Subtle presenter-driven shift for Fixed Camera – Moving Presenter mode
      const shiftTargetX = opts.presenterDrivenMotion && opts.isSpeaking ? perfMeta.presenterShiftX : 0;
      const shiftTargetZ = opts.presenterDrivenMotion && opts.isSpeaking ? perfMeta.presenterShiftZ : 0;
      const shiftTargetYaw = opts.presenterDrivenMotion && opts.isSpeaking ? perfMeta.presenterYawRad : 0;
      const shiftLerp = Math.min(1, dt * 1.8);
      smoothShift.x += (shiftTargetX - smoothShift.x) * shiftLerp;
      smoothShift.z += (shiftTargetZ - smoothShift.z) * shiftLerp;
      smoothShift.yaw += (shiftTargetYaw - smoothShift.yaw) * shiftLerp;
      const seatBaseY = isLounge
        ? persona.gender === 'female' ? -0.40 : -0.42
        : persona.gender === 'female' ? -0.32 : -0.34;
      model.position.set(smoothShift.x, seatBaseY, smoothShift.z);
      model.rotation.y = smoothShift.yaw;

      const gDef = activeGesture.def;
      const gProgress = opts.isSpeaking
        ? Math.min(1, activeGesture.elapsedSec / Math.max(0.5, activeGesture.durationSec))
        : 0;
      const baseEnv = opts.isSpeaking
        ? gestureEnvelope(gProgress) * activeGesture.intensity * Math.min(0.88, persona.gestureEnergy * 0.8)
        : 0;
      const env = opts.isSpeaking
        ? baseEnv * (0.68 + 0.32 * Math.sin(elapsedSec * 2.1 + activeGesture.phase))
        : 0;
      const osc = opts.isSpeaking
        ? Math.sin(elapsedSec * gDef.oscFreq * activeGesture.tempoScale + activeGesture.phase) *
          gDef.oscAmp *
          baseEnv
        : 0;
      const oscAlt = opts.isSpeaking
        ? Math.cos(elapsedSec * gDef.oscFreq * 0.85 * activeGesture.tempoScale + activeGesture.phase) *
          gDef.oscAmp *
          0.7 *
          baseEnv
        : 0;

      // Grounded resting pose near desk height
      const baseUZ = isLounge ? -0.70 : -0.74;
      const baseUX = isLounge ? -0.24 : -0.28;
      const baseFX = isLounge ? -0.78 : -0.82;
      const baseFY = isLounge ? -0.34 : -0.38;

      const gUpperZ = !allowProps ? Math.min(-0.68, gDef.upperZ) : gDef.upperZ;
      const gUpperX = !allowProps ? Math.max(-0.35, gDef.upperX) : gDef.upperX;
      const gForearmX = !allowProps ? Math.max(-0.90, gDef.forearmX) : gDef.forearmX;

      const useL = opts.isSpeaking && (activeGesture.hand === 'L' || activeGesture.hand === 'both');
      const useR = opts.isSpeaking && (activeGesture.hand === 'R' || activeGesture.hand === 'both');
      const idleMicroL = !opts.isSpeaking ? Math.sin(elapsedSec * 0.82 + phaseOffset) * 0.015 : 0;
      const idleMicroR = !opts.isSpeaking ? Math.cos(elapsedSec * 0.74 + phaseOffset + 0.9) * 0.015 : 0;

      const envL = useL ? env : opts.isSpeaking ? env * 0.2 : 0;
      const envR = useR ? env : opts.isSpeaking ? env * 0.2 : 0;

      const targetLUZ = baseUZ + (gUpperZ - baseUZ) * envL;
      const targetLUX = baseUX + (gUpperX - baseUX) * envL - osc * (useL ? 0.22 : 0.08) + idleMicroL;
      const targetLFX = baseFX + (gForearmX - baseFX) * envL + osc * (useL ? 1.0 : 0.35) + idleMicroL * 1.3;
      const targetLFY = baseFY + (gDef.forearmY - baseFY) * envL + oscAlt * (useL ? 0.25 : 0.1);

      const targetRUZ = -baseUZ + (-gUpperZ + baseUZ) * envR;
      const targetRUX = baseUX + (gUpperX - baseUX) * envR - oscAlt * (useR ? 0.22 : 0.08) + idleMicroR;
      const targetRFX = baseFX + (gForearmX - baseFX) * envR + oscAlt * (useR ? 1.0 : 0.35) + idleMicroR * 1.3;
      const targetRFY = -baseFY + (-gDef.forearmY + baseFY) * envR - osc * (useR ? 0.25 : 0.1);

      const targetLClavZ = (opts.isSpeaking ? envL * 0.026 : 0.008) * Math.sin(elapsedSec * 1.2 + phaseOffset);
      const targetRClavZ = -(opts.isSpeaking ? envR * 0.026 : 0.008) * Math.cos(elapsedSec * 1.15 + phaseOffset);
      const targetLHandX = 0.05 + (useL ? osc * 1.2 : idleMicroL * 0.5);
      const targetLHandZ = useL ? 0.08 * envL + oscAlt * 0.7 : 0.02;
      const targetRHandX = 0.05 + (useR ? oscAlt * 1.2 : idleMicroR * 0.5);
      const targetRHandZ = useR ? -0.08 * envR - osc * 0.7 : -0.02;

      // Active listener engagement
      const lookBlend = opts.partnerSpeaking
        ? 0.65 + 0.35 * Math.sin(elapsedSec * 0.46 + phaseOffset)
        : 0;
      const nodPeriod = 3.6 + (persona.index % 3) * 0.45;
      const nodLocal = (elapsedSec + phaseOffset * 1.35) % nodPeriod;
      const affirmativeNod =
        opts.partnerSpeaking && nodLocal < 1.08
          ? Math.sin((nodLocal / 1.08) * Math.PI * 2) * Math.sin((nodLocal / 1.08) * Math.PI) * 0.068
          : 0;

      const targetSpineYaw = opts.isSpeaking
        ? Math.sin(elapsedSec * 0.72 + phaseOffset) * 0.024
        : opts.partnerSpeaking
          ? opts.lookAtPartnerYaw * 0.065 * lookBlend
          : Math.sin(elapsedSec * 0.38 + phaseOffset) * 0.012;

      const targetEyeYaw = opts.isSpeaking
        ? Math.sin(elapsedSec * 1.55 + phaseOffset) * 0.03
        : opts.partnerSpeaking
          ? opts.lookAtPartnerYaw * 0.09 * lookBlend + Math.sin(elapsedSec * 1.85 + phaseOffset) * 0.015
          : Math.sin(elapsedSec * 0.9 + phaseOffset) * 0.02;
      const targetEyePitch = opts.partnerSpeaking
        ? affirmativeNod * 0.35 + Math.cos(elapsedSec * 1.4 + phaseOffset) * 0.012
        : Math.cos(elapsedSec * 0.75 + phaseOffset) * 0.01;

      const armBlend = Math.min(1, dt * (opts.isSpeaking ? 4.2 : 4.8));
      smoothArm.luZ += (targetLUZ - smoothArm.luZ) * armBlend;
      smoothArm.luX += (targetLUX - smoothArm.luX) * armBlend;
      smoothArm.ruZ += (targetRUZ - smoothArm.ruZ) * armBlend;
      smoothArm.ruX += (targetRUX - smoothArm.ruX) * armBlend;
      smoothArm.lfX += (targetLFX - smoothArm.lfX) * armBlend;
      smoothArm.lfY += (targetLFY - smoothArm.lfY) * armBlend;
      smoothArm.rfX += (targetRFX - smoothArm.rfX) * armBlend;
      smoothArm.rfY += (targetRFY - smoothArm.rfY) * armBlend;
      smoothArm.lClavZ += (targetLClavZ - smoothArm.lClavZ) * armBlend;
      smoothArm.rClavZ += (targetRClavZ - smoothArm.rClavZ) * armBlend;
      smoothArm.lHandX += (targetLHandX - smoothArm.lHandX) * armBlend;
      smoothArm.lHandZ += (targetLHandZ - smoothArm.lHandZ) * armBlend;
      smoothArm.rHandX += (targetRHandX - smoothArm.rHandX) * armBlend;
      smoothArm.rHandZ += (targetRHandZ - smoothArm.rHandZ) * armBlend;
      smoothArm.spineX += ((opts.isSpeaking ? gDef.spineX * env : opts.partnerSpeaking ? affirmativeNod * 0.2 : 0) - smoothArm.spineX) * armBlend;
      smoothArm.spineYaw += (targetSpineYaw - smoothArm.spineYaw) * Math.min(1, dt * 3.2);
      smoothArm.headYaw += ((opts.isSpeaking ? gDef.headYaw * env : 0) - smoothArm.headYaw) * armBlend;
      smoothArm.headPitch += ((opts.isSpeaking ? gDef.headPitch * env : 0) - smoothArm.headPitch) * armBlend;
      smoothArm.headRoll += ((opts.isSpeaking ? gDef.headRoll * env : 0) - smoothArm.headRoll) * armBlend;
      smoothArm.eyeYaw += (targetEyeYaw - smoothArm.eyeYaw) * Math.min(1, dt * 8.5);
      smoothArm.eyePitch += (targetEyePitch - smoothArm.eyePitch) * Math.min(1, dt * 8.5);

      let headYaw = smoothArm.headYaw;
      let headPitch = smoothArm.headPitch;
      let headRoll = persona.seatTiltOffset + smoothArm.headRoll + perfMeta.headTiltBias * (opts.isSpeaking ? 0.85 : 0.25);
      const headScale = currentDna.headMotionRate;

      if (opts.isSpeaking) {
        headYaw += Math.sin(elapsedSec * 1.35 + phaseOffset) * 0.03 * headScale;
        headPitch += Math.sin(elapsedSec * 2.2 + phaseOffset) * 0.016 * headScale;
        headRoll += Math.cos(elapsedSec * 1.15 + phaseOffset) * 0.012 * headScale;
      } else if (opts.partnerSpeaking) {
        const motionGain = Math.max(0.75, currentDna.involuntaryMotionRate);
        headYaw += opts.lookAtPartnerYaw * 0.22 * lookBlend + Math.sin(elapsedSec * 0.68 + phaseOffset) * 0.016 * motionGain;
        headPitch += (affirmativeNod + Math.sin(elapsedSec * 0.95 + phaseOffset) * 0.012) * motionGain;
        headRoll += (Math.sin(elapsedSec * 0.82 + phaseOffset) * 0.026 + opts.lookAtPartnerYaw * 0.022 * lookBlend) * motionGain;
      } else {
        headYaw += Math.sin(elapsedSec * 0.52 + phaseOffset) * 0.022 * currentDna.involuntaryMotionRate;
        headPitch += Math.cos(elapsedSec * 0.68 + phaseOffset) * 0.012 * currentDna.involuntaryMotionRate;
        headRoll += Math.sin(elapsedSec * 0.44 + phaseOffset) * 0.014 * currentDna.involuntaryMotionRate;
      }

      applySeatedPose(
        elapsedSec * 1.15 + phaseOffset,
        headYaw,
        headPitch,
        headRoll,
        smoothArm,
        smoothArm.spineX,
      );

      cueCardGroup.visible = false;
      penGroup.visible = false;

      // Facial Expression & Strict Silence Lip-Sync
      sampleFacialExpressionInto(
        expr,
        opts.timeline,
        opts.progress01,
        opts.isSpeaking,
        smileLevel,
        elapsedSec,
        phaseOffset,
        {
          blinkRatePerMin: currentDna.blinkRatePerMin,
          facialExpressiveness: currentDna.facialExpressiveness,
          browLiftDelta: perfMeta.browLiftDelta,
          smileDelta: perfMeta.smileDelta,
          audioAmpBoost: opts.audioAmpBoost,
        },
      );

      const faceBlend = Math.min(1, dt * 16);
      const smileBlend = Math.min(1, dt * 8);

      for (let i = 0; i < ALL_VISEMES.length; i++) {
        const vName = ALL_VISEMES[i];
        setVisemeMorph(vName, expr.visemes[vName] ?? 0, faceBlend);
      }

      setMorphTarget('jawOpen', expr.jawOpen, faceBlend);
      setMorphTarget('pucker', expr.pucker, faceBlend);
      setMorphTarget('funnel', expr.funnel, faceBlend);
      setMorphTarget('stretchLeft', expr.stretch, faceBlend);
      setMorphTarget('stretchRight', expr.stretch, faceBlend);

      setMorphTarget('smileLeft', expr.smileLeft, smileBlend);
      setMorphTarget('smileRight', expr.smileRight, smileBlend);
      setMorphTarget('squintLeft', expr.cheekSquint, smileBlend);
      setMorphTarget('squintRight', expr.cheekSquint, smileBlend);

      setMorphTarget('blinkLeft', expr.blink, Math.min(1, dt * 26));
      setMorphTarget('blinkRight', expr.blink, Math.min(1, dt * 26));

      setMorphTarget('browInnerUp', expr.browInnerUp, smileBlend);
      setMorphTarget('browOuterUpLeft', expr.browOuterUp, smileBlend);
      setMorphTarget('browOuterUpRight', expr.browOuterUp, smileBlend);
    },
    dispose() {
      currentCueTex.dispose();
      cueBackMat.dispose();
      cueFrontMat.dispose();
      cueEdgeMat.dispose();
      cueCardMesh.geometry.dispose();
      penBodyMat.dispose();
      penTipMat.dispose();
      penShaft.geometry.dispose();
      penCone.geometry.dispose();
      createdMaterials.forEach((m) => m.dispose());
      root.parent?.remove(root);
    },
  };
}
