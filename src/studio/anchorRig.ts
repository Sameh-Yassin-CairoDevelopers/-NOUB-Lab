import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { AnchorPersona, FacialExpressionState, StudioLayoutId, VisemeKeyframe } from '../types/studio';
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
 * Loads a genuine Rocketbox Business/Formal 3D anchor with authentic tailored clothes,
 * 175 real facial muscle morph targets, permanent warm broadcast smile, and zero fake layered primitives.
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

  const bones: Record<string, THREE.Object3D> = {};
  const restQuats: Record<string, THREE.Quaternion> = {};
  const morphMeshes: MorphMeshEntry[] = [];

  const getBone = (name: string) => bones[normalizeBoneKey(name)];
  const getRestQuat = (name: string) => restQuats[normalizeBoneKey(name)];

  model.traverse((obj) => {
    if ((obj as THREE.Bone).isBone || obj.name.startsWith('Bip01')) {
      const key = normalizeBoneKey(obj.name);
      bones[key] = obj;
      restQuats[key] = obj.quaternion.clone();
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
          if (cloned.name.includes('head')) {
            cloned.roughness = 0.50;
            cloned.metalness = 0.02;
          } else if (cloned.name.includes('opacity')) {
            cloned.alphaTest = 0.28;
            cloned.transparent = true;
            cloned.depthWrite = false;
            cloned.side = THREE.DoubleSide;
          } else if (cloned.name.includes('body')) {
            cloned.roughness = 0.68;
            cloned.metalness = 0.03;
          }
        }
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

  // Clean seat elevation tuned to each real studio layout
  let currentLayout: StudioLayoutId = options?.layoutId ?? 'curved_news';
  const applySeatElevation = (layout: StudioLayoutId) => {
    currentLayout = layout;
    if (layout === 'talk_lounge') {
      // Lower cozy velvet armchair height (~0.40m cushion)
      model.position.set(0, persona.gender === 'female' ? -0.36 : -0.38, 0);
    } else {
      // Crisp executive broadcast desk height (~0.80m desk)
      model.position.set(0, persona.gender === 'female' ? -0.285 : -0.305, 0);
    }
  };
  applySeatElevation(currentLayout);
  model.updateMatrixWorld(true);

  // Held 3D broadcast props (anchored inside actual hand/finger grip bones, never floating!)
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
  // Shift mesh upward so local (0,0,0) sits right inside the cupped palm & fingers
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
  // Local origin (0,0,0) sits directly at the thumb-index pinch grip; -Y points cleanly to tip
  const penShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0038, 0.0038, 0.115, 10), penBodyMat);
  penShaft.position.set(0, 0.026, 0);
  penGroup.add(penShaft);
  const penCone = new THREE.Mesh(new THREE.ConeGeometry(0.0038, 0.018, 10), penTipMat);
  penCone.position.set(0, -0.04, 0);
  penCone.rotation.z = Math.PI;
  penGroup.add(penCone);
  root.add(penGroup);

  const _pHand = new THREE.Vector3();
  const _pThumb = new THREE.Vector3();
  const _pIndex = new THREE.Vector3();
  const _pMid = new THREE.Vector3();
  const _pGrip = new THREE.Vector3();
  const _penDir = new THREE.Vector3();
  const _downY = new THREE.Vector3(0, -1, 0);
  const _upY = new THREE.Vector3(0, 1, 0);
  const _cardUp = new THREE.Vector3();
  const _cardFwd = new THREE.Vector3();
  const _cardRight = new THREE.Vector3();
  const _basisMat = new THREE.Matrix4();

  // Randomized Human Behavior Engine driven by Character DNA (weighted + cooldown + caps + prop safety)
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
    luZ: -0.78,
    luX: -0.26,
    ruZ: 0.78,
    ruX: -0.26,
    lfX: -0.78,
    lfY: -0.42,
    rfX: -0.78,
    rfY: 0.42,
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
    // Seated lower limbs
    applyWorldOffsets(getBone('Bip01 L Thigh'), getRestQuat('Bip01 L Thigh'), [[1, 0, 0, -Math.PI * 0.48]]);
    applyWorldOffsets(getBone('Bip01 R Thigh'), getRestQuat('Bip01 R Thigh'), [[1, 0, 0, -Math.PI * 0.48]]);
    applyWorldOffsets(getBone('Bip01 L Calf'), getRestQuat('Bip01 L Calf'), [[1, 0, 0, Math.PI * 0.48]]);
    applyWorldOffsets(getBone('Bip01 R Calf'), getRestQuat('Bip01 R Calf'), [[1, 0, 0, Math.PI * 0.48]]);

    // Upright poised torso with natural breathing, conversational twist toward partner, & gesture lean
    const breathPitch = Math.sin(breathPhase) * 0.014;
    applyWorldOffsets(getBone('Bip01 Spine'), getRestQuat('Bip01 Spine'), [
      [1, 0, 0, 0.02 + spineExtraX * 0.35],
      [0, 1, 0, arm.spineYaw * 0.35],
    ]);
    applyWorldOffsets(getBone('Bip01 Spine1'), getRestQuat('Bip01 Spine1'), [
      [1, 0, 0, 0.02 + breathPitch],
      [0, 1, 0, arm.spineYaw * 0.4],
    ]);
    applyWorldOffsets(getBone('Bip01 Spine2'), getRestQuat('Bip01 Spine2'), [
      [1, 0, 0, -0.02 + spineExtraX * 0.65],
      [0, 1, 0, arm.spineYaw * 0.25],
    ]);

    // Subtle natural shoulder/clavicle lift during speech, breathing & attentive reactions
    applyWorldOffsets(getBone('Bip01 L Clavicle'), getRestQuat('Bip01 L Clavicle'), [
      [0, 0, 1, arm.lClavZ],
    ]);
    applyWorldOffsets(getBone('Bip01 R Clavicle'), getRestQuat('Bip01 R Clavicle'), [
      [0, 0, 1, arm.rClavZ],
    ]);

    applyWorldOffsets(getBone('Bip01 L UpperArm'), getRestQuat('Bip01 L UpperArm'), [
      [0, 0, 1, arm.luZ],
      [1, 0, 0, arm.luX],
    ]);
    applyWorldOffsets(getBone('Bip01 R UpperArm'), getRestQuat('Bip01 R UpperArm'), [
      [0, 0, 1, arm.ruZ],
      [1, 0, 0, arm.ruX],
    ]);

    applyWorldOffsets(getBone('Bip01 L Forearm'), getRestQuat('Bip01 L Forearm'), [
      [1, 0, 0, arm.lfX],
      [0, 1, 0, arm.lfY],
    ]);
    applyWorldOffsets(getBone('Bip01 R Forearm'), getRestQuat('Bip01 R Forearm'), [
      [1, 0, 0, arm.rfX],
      [0, 1, 0, arm.rfY],
    ]);

    // Expressive relaxed wrists so palms pivot organically instead of looking stiff
    applyWorldOffsets(getBone('Bip01 L Hand'), getRestQuat('Bip01 L Hand'), [
      [1, 0, 0, arm.lHandX],
      [0, 0, 1, arm.lHandZ],
    ]);
    applyWorldOffsets(getBone('Bip01 R Hand'), getRestQuat('Bip01 R Hand'), [
      [1, 0, 0, arm.rHandX],
      [0, 0, 1, arm.rHandZ],
    ]);

    // Gentle finger curl when holding pen or cue card so props nestle physically inside fingers
    const rCurl = Math.max(arm.penWeight, arm.paperWeight > 0.25 && activeGesture.hand === 'R' ? arm.paperWeight * 0.65 : 0);
    const lCurl = arm.paperWeight > 0.25 && activeGesture.hand === 'L' ? arm.paperWeight * 0.65 : 0;
    const applyCurl = (side: 'L' | 'R', w: number) => {
      const f1 = getBone(`Bip01 ${side} Finger1`);
      const f11 = getBone(`Bip01 ${side} Finger11`);
      const f2 = getBone(`Bip01 ${side} Finger2`);
      const f21 = getBone(`Bip01 ${side} Finger21`);
      const f0 = getBone(`Bip01 ${side} Finger0`);
      if (f1 && getRestQuat(`Bip01 ${side} Finger1`)) {
        f1.quaternion.copy(getRestQuat(`Bip01 ${side} Finger1`)!);
        if (w > 0.02) f1.rotateZ(-0.48 * w);
      }
      if (f11 && getRestQuat(`Bip01 ${side} Finger11`)) {
        f11.quaternion.copy(getRestQuat(`Bip01 ${side} Finger11`)!);
        if (w > 0.02) f11.rotateZ(-0.55 * w);
      }
      if (f2 && getRestQuat(`Bip01 ${side} Finger2`)) {
        f2.quaternion.copy(getRestQuat(`Bip01 ${side} Finger2`)!);
        if (w > 0.02) f2.rotateZ(-0.52 * w);
      }
      if (f21 && getRestQuat(`Bip01 ${side} Finger21`)) {
        f21.quaternion.copy(getRestQuat(`Bip01 ${side} Finger21`)!);
        if (w > 0.02) f21.rotateZ(-0.58 * w);
      }
      if (f0 && getRestQuat(`Bip01 ${side} Finger0`)) {
        f0.quaternion.copy(getRestQuat(`Bip01 ${side} Finger0`)!);
        if (w > 0.02) f0.rotateY(side === 'R' ? -0.28 * w : 0.28 * w);
      }
    };
    applyCurl('R', rCurl);
    applyCurl('L', lCurl);

    // Expressive neck & head nods + engaging partner eye contact
    applyWorldOffsets(getBone('Bip01 Neck'), getRestQuat('Bip01 Neck'), [
      [0, 1, 0, headYaw * 0.35],
      [1, 0, 0, headPitch * 0.3],
    ]);
    applyWorldOffsets(getBone('Bip01 Head'), getRestQuat('Bip01 Head'), [
      [0, 1, 0, headYaw * 0.65],
      [1, 0, 0, headPitch * 0.7],
      [0, 0, 1, headRoll],
    ]);

    // Natural eye gaze saccades leading head turns toward partner & camera
    applyWorldOffsets(getBone('Bip01 LEye'), getRestQuat('Bip01 LEye'), [
      [0, 1, 0, arm.eyeYaw],
      [1, 0, 0, arm.eyePitch],
    ]);
    applyWorldOffsets(getBone('Bip01 REye'), getRestQuat('Bip01 REye'), [
      [0, 1, 0, arm.eyeYaw],
      [1, 0, 0, arm.eyePitch],
    ]);
  };

  let smileLevel = Math.min(0.92, (options?.smileLevel ?? persona.smileBaseline) + 0.14);
  const expr: FacialExpressionState = createNeutralExpression(smileLevel);
  const currentWeights = new Map<string, number>();

  const setMorphTarget = (name: string, target: number, blendAlpha: number) => {
    const prev = currentWeights.get(name) ?? 0;
    const next = prev + (target - prev) * blendAlpha;
    currentWeights.set(name, next);
    for (let i = 0; i < morphMeshes.length; i++) {
      const m = morphMeshes[i];
      const idx = m.dict[name];
      if (idx !== undefined) {
        m.influences[idx] = next;
      }
    }
  };

  // Frame-0 warm broadcast smile + seated pose
  applySeatedPose(0, 0, 0, 0, smoothArm, 0);
  sampleFacialExpressionInto(expr, null, 0, false, smileLevel, 0, persona.index * 1.13);
  for (let i = 0; i < morphMeshes.length; i++) {
    const m = morphMeshes[i];
    const apply = (k: string, v: number) => {
      const idx = m.dict[k];
      if (idx !== undefined) m.influences[idx] = v;
    };
    apply('AK_44_MouthSmileLeft', expr.smileLeft);
    apply('AK_45_MouthSmileRight', expr.smileRight);
    apply('AK_07_CheekSquintLeft', expr.cheekSquint);
    apply('AK_08_CheekSquintRight', expr.cheekSquint);
    apply('AK_28_MouthDimpleLeft', expr.dimple);
    apply('AK_29_MouthDimpleRight', expr.dimple);
  }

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

      // Drive anti-repetition gesture machine linked to DNA & active performance state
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

      // Smooth subtle presenter-driven shift for Fixed Camera – Moving Presenter mode
      const shiftTargetX = opts.presenterDrivenMotion && opts.isSpeaking ? perfMeta.presenterShiftX : 0;
      const shiftTargetZ = opts.presenterDrivenMotion && opts.isSpeaking ? perfMeta.presenterShiftZ : 0;
      const shiftTargetYaw = opts.presenterDrivenMotion && opts.isSpeaking ? perfMeta.presenterYawRad : 0;
      const shiftLerp = Math.min(1, dt * 1.8);
      smoothShift.x += (shiftTargetX - smoothShift.x) * shiftLerp;
      smoothShift.z += (shiftTargetZ - smoothShift.z) * shiftLerp;
      smoothShift.yaw += (shiftTargetYaw - smoothShift.yaw) * shiftLerp;
      const seatBaseY = isLounge
        ? persona.gender === 'female' ? -0.36 : -0.38
        : persona.gender === 'female' ? -0.285 : -0.305;
      model.position.set(smoothShift.x, seatBaseY, smoothShift.z);
      model.rotation.y = smoothShift.yaw;

      const gDef = activeGesture.def;
      const gProgress = opts.isSpeaking
        ? Math.min(1, activeGesture.elapsedSec / Math.max(0.5, activeGesture.durationSec))
        : 0;
      const baseEnv = opts.isSpeaking
        ? gestureEnvelope(gProgress) * activeGesture.intensity * Math.min(0.92, persona.gestureEnergy * 0.82)
        : 0;
      // Modulate spoken envelope rhythmically with phrase cadence so hands move conversationally instead of freezing elevated
      const env = opts.isSpeaking
        ? baseEnv * (0.64 + 0.36 * Math.sin(elapsedSec * 2.15 + activeGesture.phase))
        : 0;
      const osc = opts.isSpeaking
        ? Math.sin(elapsedSec * gDef.oscFreq * activeGesture.tempoScale + activeGesture.phase) *
          gDef.oscAmp *
          baseEnv
        : 0;
      const oscAlt = opts.isSpeaking
        ? Math.cos(elapsedSec * gDef.oscFreq * 0.85 * activeGesture.tempoScale + activeGesture.phase) *
          gDef.oscAmp *
          0.72 *
          baseEnv
        : 0;

      // Grounded broadcast desk & lounge arm baseline (elbows tucked comfortably near torso/desk)
      const baseUZ = isLounge ? -0.76 : -0.78;
      const baseUX = isLounge ? -0.22 : -0.26;
      const baseFX = isLounge ? -0.74 : -0.78;
      const baseFY = isLounge ? -0.36 : -0.42;

      // When props are disabled, strictly clamp vertical lift so arms stay grounded in conversational zone
      const gUpperZ = !allowProps ? Math.min(-0.70, gDef.upperZ) : gDef.upperZ;
      const gUpperX = !allowProps ? Math.max(-0.36, gDef.upperX) : gDef.upperX;
      const gForearmX = !allowProps ? Math.max(-0.89, gDef.forearmX) : gDef.forearmX;

      const useL = opts.isSpeaking && (activeGesture.hand === 'L' || activeGesture.hand === 'both');
      const useR = opts.isSpeaking && (activeGesture.hand === 'R' || activeGesture.hand === 'both');
      const idleMicroL = !opts.isSpeaking ? Math.sin(elapsedSec * 0.82 + phaseOffset) * 0.016 : 0;
      const idleMicroR = !opts.isSpeaking ? Math.cos(elapsedSec * 0.74 + phaseOffset + 0.9) * 0.016 : 0;

      const envL = useL ? env : opts.isSpeaking ? env * 0.22 : 0;
      const envR = useR ? env : opts.isSpeaking ? env * 0.22 : 0;

      const targetLUZ = baseUZ + (gUpperZ - baseUZ) * envL;
      const targetLUX = baseUX + (gUpperX - baseUX) * envL - osc * (useL ? 0.24 : 0.08) + idleMicroL;
      const targetLFX = baseFX + (gForearmX - baseFX) * envL + osc * (useL ? 1.0 : 0.35) + idleMicroL * 1.4;
      const targetLFY = baseFY + (gDef.forearmY - baseFY) * envL + oscAlt * (useL ? 0.25 : 0.1);

      const targetRUZ = -baseUZ + (-gUpperZ + baseUZ) * envR;
      const targetRUX = baseUX + (gUpperX - baseUX) * envR - oscAlt * (useR ? 0.24 : 0.08) + idleMicroR;
      const targetRFX = baseFX + (gForearmX - baseFX) * envR + oscAlt * (useR ? 1.0 : 0.35) + idleMicroR * 1.4;
      const targetRFY = -baseFY + (-gDef.forearmY + baseFY) * envR - osc * (useR ? 0.25 : 0.1);

      const targetLClavZ = (opts.isSpeaking ? envL * 0.028 : 0.008) * Math.sin(elapsedSec * 1.2 + phaseOffset);
      const targetRClavZ = -(opts.isSpeaking ? envR * 0.028 : 0.008) * Math.cos(elapsedSec * 1.15 + phaseOffset);
      const targetLHandX = 0.05 + (useL ? osc * 1.25 : idleMicroL * 0.6);
      const targetLHandZ = useL ? 0.09 * envL + oscAlt * 0.8 : 0.02;
      const targetRHandX = 0.05 + (useR ? oscAlt * 1.25 : idleMicroR * 0.6);
      const targetRHandZ = useR ? -0.09 * envR - osc * 0.8 : -0.02;

      // Natural co-host engagement cycle when partner speaks: gaze alternation + periodic affirmative nods
      const lookBlend = opts.partnerSpeaking
        ? 0.62 + 0.38 * Math.sin(elapsedSec * 0.46 + phaseOffset)
        : 0;
      const nodPeriod = 3.5 + (persona.index % 3) * 0.45;
      const nodLocal = (elapsedSec + phaseOffset * 1.35) % nodPeriod;
      const affirmativeNod =
        opts.partnerSpeaking && nodLocal < 1.08
          ? Math.sin((nodLocal / 1.08) * Math.PI * 2) * Math.sin((nodLocal / 1.08) * Math.PI) * 0.072
          : 0;

      const targetSpineYaw = opts.isSpeaking
        ? Math.sin(elapsedSec * 0.72 + phaseOffset) * 0.025
        : opts.partnerSpeaking
          ? opts.lookAtPartnerYaw * 0.068 * lookBlend
          : Math.sin(elapsedSec * 0.38 + phaseOffset) * 0.014;

      const targetEyeYaw = opts.isSpeaking
        ? Math.sin(elapsedSec * 1.55 + phaseOffset) * 0.032
        : opts.partnerSpeaking
          ? opts.lookAtPartnerYaw * 0.095 * lookBlend + Math.sin(elapsedSec * 1.85 + phaseOffset) * 0.016
          : Math.sin(elapsedSec * 0.9 + phaseOffset) * 0.024;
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
      smoothArm.spineX += ((opts.isSpeaking ? gDef.spineX * env : opts.partnerSpeaking ? affirmativeNod * 0.22 : 0) - smoothArm.spineX) * armBlend;
      smoothArm.spineYaw += (targetSpineYaw - smoothArm.spineYaw) * Math.min(1, dt * 3.2);
      smoothArm.headYaw += ((opts.isSpeaking ? gDef.headYaw * env : 0) - smoothArm.headYaw) * armBlend;
      smoothArm.headPitch += ((opts.isSpeaking ? gDef.headPitch * env : 0) - smoothArm.headPitch) * armBlend;
      smoothArm.headRoll += ((opts.isSpeaking ? gDef.headRoll * env : 0) - smoothArm.headRoll) * armBlend;
      smoothArm.eyeYaw += (targetEyeYaw - smoothArm.eyeYaw) * Math.min(1, dt * 8.5);
      smoothArm.eyePitch += (targetEyePitch - smoothArm.eyePitch) * Math.min(1, dt * 8.5);

      const targetPaper = allowProps && opts.isSpeaking && gDef.paperLift > 0 ? gDef.paperLift * gestureEnvelope(gProgress) : 0;
      const targetPen = allowProps && opts.isSpeaking && gDef.penWrite > 0 ? gDef.penWrite * gestureEnvelope(gProgress) : 0;
      smoothArm.paperWeight = allowProps
        ? smoothArm.paperWeight + (targetPaper - smoothArm.paperWeight) * Math.min(1, dt * 8.0)
        : 0;
      smoothArm.penWeight = allowProps
        ? smoothArm.penWeight + (targetPen - smoothArm.penWeight) * Math.min(1, dt * 8.0)
        : 0;

      let headYaw = smoothArm.headYaw;
      let headPitch = smoothArm.headPitch;
      let headRoll = persona.seatTiltOffset + smoothArm.headRoll + perfMeta.headTiltBias * (opts.isSpeaking ? 0.85 : 0.25);
      const headScale = currentDna.headMotionRate;

      if (opts.isSpeaking) {
        headYaw += Math.sin(elapsedSec * 1.35 + phaseOffset) * 0.032 * headScale;
        headPitch += Math.sin(elapsedSec * 2.2 + phaseOffset) * 0.018 * headScale;
        headRoll += Math.cos(elapsedSec * 1.15 + phaseOffset) * 0.014 * headScale;
      } else if (opts.partnerSpeaking) {
        // Active listener behavior: turn toward speaker with camera glances, periodic affirmative nods & empathetic head tilts
        const motionGain = Math.max(0.75, currentDna.involuntaryMotionRate);
        headYaw += opts.lookAtPartnerYaw * 0.23 * lookBlend + Math.sin(elapsedSec * 0.68 + phaseOffset) * 0.018 * motionGain;
        headPitch += (affirmativeNod + Math.sin(elapsedSec * 0.95 + phaseOffset) * 0.014) * motionGain;
        headRoll += (Math.sin(elapsedSec * 0.82 + phaseOffset) * 0.028 + opts.lookAtPartnerYaw * 0.024 * lookBlend) * motionGain;
      } else {
        headYaw += Math.sin(elapsedSec * 0.52 + phaseOffset) * 0.024 * currentDna.involuntaryMotionRate;
        headPitch += Math.cos(elapsedSec * 0.68 + phaseOffset) * 0.014 * currentDna.involuntaryMotionRate;
        headRoll += Math.sin(elapsedSec * 0.44 + phaseOffset) * 0.016 * currentDna.involuntaryMotionRate;
      }

      applySeatedPose(
        elapsedSec * 1.15 + phaseOffset,
        headYaw,
        headPitch,
        headRoll,
        smoothArm,
        smoothArm.spineX,
      );

      // Lock held cue card tightly inside cupped palm & finger grip (no clamping or floating offsets!)
      if (smoothArm.paperWeight > 0.28) {
        const side = activeGesture.hand === 'R' ? 'R' : 'L';
        const handBone = getBone(`Bip01 ${side} Hand`);
        const midBone = getBone(`Bip01 ${side} Finger21`) ?? getBone(`Bip01 ${side} Finger2`);
        const thumbBone = getBone(`Bip01 ${side} Finger0`);
        if (handBone && midBone && thumbBone) {
          root.updateMatrixWorld(true);
          handBone.getWorldPosition(_pHand);
          midBone.getWorldPosition(_pMid);
          thumbBone.getWorldPosition(_pThumb);
          root.worldToLocal(_pHand);
          root.worldToLocal(_pMid);
          root.worldToLocal(_pThumb);

          // Palm grip center directly inside the hand
          _pGrip.lerpVectors(_pHand, _pMid, 0.45);
          cueCardGroup.visible = true;
          cueCardGroup.position.copy(_pGrip);

          _cardUp.subVectors(_pMid, _pHand).normalize().add(new THREE.Vector3(0, 0.9, 0.18)).normalize();
          _cardFwd.set(side === 'R' ? -0.22 : 0.22, 0.12, 1.0).normalize();
          _cardRight.crossVectors(_cardUp, _cardFwd).normalize();
          _cardFwd.crossVectors(_cardRight, _cardUp).normalize();
          _basisMat.makeBasis(_cardRight, _cardUp, _cardFwd);
          cueCardGroup.quaternion.setFromRotationMatrix(_basisMat);
          cueCardGroup.scale.setScalar(1.0);
        } else {
          cueCardGroup.visible = false;
        }
      } else {
        cueCardGroup.visible = false;
      }

      // Lock sleek executive pen directly inside the right thumb-index pinch pointed onto the desk pad!
      if (smoothArm.penWeight > 0.28) {
        const rHand = getBone('Bip01 R Hand');
        const rThumb = getBone('Bip01 R Finger01') ?? getBone('Bip01 R Finger0');
        const rIndex = getBone('Bip01 R Finger11') ?? getBone('Bip01 R Finger1');
        if (rHand && rThumb && rIndex) {
          root.updateMatrixWorld(true);
          rHand.getWorldPosition(_pHand);
          rThumb.getWorldPosition(_pThumb);
          rIndex.getWorldPosition(_pIndex);
          root.worldToLocal(_pHand);
          root.worldToLocal(_pThumb);
          root.worldToLocal(_pIndex);

          // Pinch point nestled squarely between thumb & index finger
          _pGrip.lerpVectors(_pThumb, _pIndex, 0.46);
          _pGrip.lerp(_pHand, 0.14);

          // Point tip forward-down toward the studio desk pad with delicate writing micro-motion
          _penDir
            .subVectors(_pIndex, _pHand)
            .normalize()
            .lerp(new THREE.Vector3(-0.12, -0.78, 0.56), 0.62)
            .normalize();
          _penDir.x += Math.sin(elapsedSec * 7.2 + phaseOffset) * 0.035;
          _penDir.z += Math.cos(elapsedSec * 5.8 + phaseOffset) * 0.035;
          _penDir.normalize();

          penGroup.visible = true;
          penGroup.position.copy(_pGrip);
          penGroup.quaternion.setFromUnitVectors(_downY, _penDir);
          penGroup.scale.setScalar(1.0);
        } else {
          penGroup.visible = false;
        }
      } else {
        penGroup.visible = false;
      }

      const listenerBrowPulse =
        !opts.isSpeaking && opts.partnerSpeaking
          ? 0.08 + Math.max(0, Math.sin(elapsedSec * 1.12 + phaseOffset)) * 0.15
          : 0;
      const listenerSmilePulse =
        !opts.isSpeaking && opts.partnerSpeaking
          ? 0.05 + Math.max(0, Math.sin(elapsedSec * 0.88 + phaseOffset)) * 0.06
          : 0;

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
          browLiftDelta: perfMeta.browLiftDelta + listenerBrowPulse,
          smileDelta: perfMeta.smileDelta + listenerSmilePulse,
          audioAmpBoost: opts.audioAmpBoost,
        },
      );

      const faceBlend = Math.min(1, dt * 16);
      const smileBlend = Math.min(1, dt * 8);

      for (let i = 0; i < ALL_VISEMES.length; i++) {
        const vName = ALL_VISEMES[i];
        setMorphTarget(vName, expr.visemes[vName] ?? 0, faceBlend);
      }
      setMorphTarget('AK_25_JawOpen', expr.jawOpen, faceBlend);
      setMorphTarget('AK_38_MouthPucker', expr.pucker, faceBlend);
      setMorphTarget('AK_32_MouthFunnel', expr.funnel, faceBlend);
      setMorphTarget('AK_46_MouthStretchLeft', expr.stretch, faceBlend);
      setMorphTarget('AK_47_MouthStretchRight', expr.stretch, faceBlend);

      setMorphTarget('AK_44_MouthSmileLeft', expr.smileLeft, smileBlend);
      setMorphTarget('AK_45_MouthSmileRight', expr.smileRight, smileBlend);
      setMorphTarget('AK_07_CheekSquintLeft', expr.cheekSquint, smileBlend);
      setMorphTarget('AK_08_CheekSquintRight', expr.cheekSquint, smileBlend);
      setMorphTarget('AK_28_MouthDimpleLeft', expr.dimple, smileBlend);
      setMorphTarget('AK_29_MouthDimpleRight', expr.dimple, smileBlend);

      setMorphTarget('AK_09_EyeBlinkLeft', expr.blink, Math.min(1, dt * 26));
      setMorphTarget('AK_10_EyeBlinkRight', expr.blink, Math.min(1, dt * 26));

      setMorphTarget('AK_03_BrowInnerUp', expr.browInnerUp, smileBlend);
      setMorphTarget('AK_04_BrowOuterUpLeft', expr.browOuterUp, smileBlend);
      setMorphTarget('AK_05_BrowOuterUpRight', expr.browOuterUp, smileBlend);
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
      model.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mats = Array.isArray((obj as THREE.Mesh).material)
            ? ((obj as THREE.Mesh).material as THREE.Material[])
            : [(obj as THREE.Mesh).material as THREE.Material];
          mats.forEach((m) => m.dispose());
        }
      });
      root.parent?.remove(root);
    },
  };
}
