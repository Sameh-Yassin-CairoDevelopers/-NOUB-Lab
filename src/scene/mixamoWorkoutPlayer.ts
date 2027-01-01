import * as THREE from 'three';
import { AthleteRigFamily, AthleteSex, WorkoutId, WorkoutStatus } from '../types/sports';
import { buildWorkoutChoreography } from './workoutChoreography';
import { BONE_INDEX, BoneName } from './humanSkeletonRig';
import { isKataId } from '../sports/kataCatalog';
import { isDogDrillId } from '../sports/dogTrainingCatalog';

type MixamoRigMap = Partial<Record<BoneName, THREE.Bone>>;

const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vTarget = new THREE.Vector3();
const _qDeltaWorld = new THREE.Quaternion();
const _qParentWorld = new THREE.Quaternion();
const _qParentInv = new THREE.Quaternion();
const _qChildWorld = new THREE.Quaternion();
const _qFixedRest = new THREE.Quaternion();
const _hipsWorld = new THREE.Vector3();

function findRigBone(root: THREE.Object3D, name: BoneName): THREE.Bone | undefined {
  const candidatesByBone: Record<BoneName, string[]> = {
    Hips: ['mixamorigHips', 'mixamorig:Hips', 'Hips', 'Bip01_Pelvis', 'Bip01 Pelvis'],
    Spine: ['mixamorigSpine', 'mixamorig:Spine', 'Spine', 'Bip01_Spine', 'Bip01 Spine'],
    Chest: [
      'mixamorigSpine2',
      'mixamorig:Spine2',
      'Spine2',
      'Bip01_Spine2',
      'Bip01 Spine2',
      'mixamorigSpine1',
      'mixamorig:Spine1',
      'Spine1',
      'Bip01_Spine1',
      'Bip01 Spine1',
      'Chest',
    ],
    Neck: ['mixamorigNeck', 'mixamorig:Neck', 'Neck', 'Bip01_Neck', 'Bip01 Neck'],
    Head: ['mixamorigHead', 'mixamorig:Head', 'Head', 'Bip01_Head', 'Bip01 Head'],
    LeftShoulder: [
      'mixamorigLeftArm',
      'mixamorig:LeftArm',
      'LeftArm',
      'Bip01_L_UpperArm',
      'Bip01 L UpperArm',
      'mixamorigLeftShoulder',
      'LeftShoulder',
    ],
    LeftForeArm: [
      'mixamorigLeftForeArm',
      'mixamorig:LeftForeArm',
      'LeftForeArm',
      'Bip01_L_Forearm',
      'Bip01 L Forearm',
    ],
    LeftHand: [
      'mixamorigLeftHand',
      'mixamorig:LeftHand',
      'LeftHand',
      'Bip01_L_Hand',
      'Bip01 L Hand',
    ],
    LeftHandTip: [
      'mixamorigLeftHandIndex1',
      'mixamorig:LeftHandIndex1',
      'LeftHandIndex1',
      'Bip01_L_Finger2',
      'Bip01 L Finger2',
      'mixamorigLeftHand',
      'mixamorig:LeftHand',
      'LeftHand',
      'Bip01_L_Hand',
      'Bip01 L Hand',
    ],
    RightShoulder: [
      'mixamorigRightArm',
      'mixamorig:RightArm',
      'RightArm',
      'Bip01_R_UpperArm',
      'Bip01 R UpperArm',
      'mixamorigRightShoulder',
      'RightShoulder',
    ],
    RightForeArm: [
      'mixamorigRightForeArm',
      'mixamorig:RightForeArm',
      'RightForeArm',
      'Bip01_R_Forearm',
      'Bip01 R Forearm',
    ],
    RightHand: [
      'mixamorigRightHand',
      'mixamorig:RightHand',
      'RightHand',
      'Bip01_R_Hand',
      'Bip01 R Hand',
    ],
    RightHandTip: [
      'mixamorigRightHandIndex1',
      'mixamorig:RightHandIndex1',
      'RightHandIndex1',
      'Bip01_R_Finger2',
      'Bip01 R Finger2',
      'mixamorigRightHand',
      'mixamorig:RightHand',
      'RightHand',
      'Bip01_R_Hand',
      'Bip01 R Hand',
    ],
    LeftUpLeg: [
      'mixamorigLeftUpLeg',
      'mixamorig:LeftUpLeg',
      'LeftUpLeg',
      'Bip01_L_Thigh',
      'Bip01 L Thigh',
    ],
    LeftLeg: [
      'mixamorigLeftLeg',
      'mixamorig:LeftLeg',
      'LeftLeg',
      'Bip01_L_Calf',
      'Bip01 L Calf',
    ],
    LeftFoot: [
      'mixamorigLeftFoot',
      'mixamorig:LeftFoot',
      'LeftFoot',
      'Bip01_L_Foot',
      'Bip01 L Foot',
    ],
    LeftToeBase: [
      'mixamorigLeftToeBase',
      'mixamorig:LeftToeBase',
      'LeftToeBase',
      'Bip01_L_Toe0',
      'Bip01 L Toe0',
      'Bip01_L_Foot',
      'Bip01 L Foot',
    ],
    RightUpLeg: [
      'mixamorigRightUpLeg',
      'mixamorig:RightUpLeg',
      'RightUpLeg',
      'Bip01_R_Thigh',
      'Bip01 R Thigh',
    ],
    RightLeg: [
      'mixamorigRightLeg',
      'mixamorig:RightLeg',
      'RightLeg',
      'Bip01_R_Calf',
      'Bip01 R Calf',
    ],
    RightFoot: [
      'mixamorigRightFoot',
      'mixamorig:RightFoot',
      'RightFoot',
      'Bip01_R_Foot',
      'Bip01 R Foot',
    ],
    RightToeBase: [
      'mixamorigRightToeBase',
      'mixamorig:RightToeBase',
      'RightToeBase',
      'Bip01_R_Toe0',
      'Bip01 R Toe0',
      'Bip01_R_Foot',
      'Bip01 R Foot',
    ],
  };

  for (const c of candidatesByBone[name] ?? [name]) {
    const obj = root.getObjectByName(c);
    if (obj && (obj as THREE.Bone).isBone) return obj as THREE.Bone;
  }
  return undefined;
}

export interface MixamoWorkoutPlayer {
  propsGroup: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    workoutId: WorkoutId | null,
    playing: boolean,
    version: number,
    phaseOffset: number,
  ) => {
    status: WorkoutStatus;
    followZ: number;
  };
  dispose: () => void;
}

/**
 * Animates every loaded female/male athlete rig:
 * - Plays realistic `idle` clip (from model or shared clip) or relaxes T-pose arms down naturally
 * - Retargets `dumbbell_curl`, `barbell_curl`, and `pushup` cleanly via
 *   parent-world quaternion conjugation so dumbbells, barbell, and push-up posture work across all rigs!
 */
export function createMixamoWorkoutPlayer(
  modelRoot: THREE.Object3D,
  family: AthleteRigFamily,
  gender: AthleteSex,
  clips: THREE.AnimationClip[],
  track: <T extends { dispose: () => void }>(res: T) => T,
): MixamoWorkoutPlayer {
  const propRigBones: MixamoRigMap = {};
  const restQuats = new Map<BoneName, THREE.Quaternion>();
  const restWorldQuats = new Map<BoneName, THREE.Quaternion>();
  const boneRestAimDir = new Map<BoneName, THREE.Vector3>();

  modelRoot.updateMatrixWorld(true);

  for (const key of Object.keys(BONE_INDEX) as BoneName[]) {
    const b = findRigBone(modelRoot, key);
    if (b) {
      propRigBones[key] = b;
      restQuats.set(key, b.quaternion.clone());
      const wq = new THREE.Quaternion();
      b.getWorldQuaternion(wq);
      restWorldQuats.set(key, wq);
    }
  }

  const recordAim = (boneKey: BoneName, childKey: BoneName) => {
    const b = propRigBones[boneKey];
    const c = propRigBones[childKey];
    if (!b || !c) return;
    _vA.setFromMatrixPosition(b.matrixWorld);
    _vB.setFromMatrixPosition(c.matrixWorld);
    _vDir.copy(_vB).sub(_vA);
    if (_vDir.lengthSq() > 1e-6) {
      boneRestAimDir.set(boneKey, _vDir.clone().normalize());
    }
  };
  recordAim('LeftShoulder', 'LeftForeArm');
  recordAim('RightShoulder', 'RightForeArm');
  recordAim('LeftForeArm', 'LeftHand');
  recordAim('RightForeArm', 'RightHand');

  // Compute straight-down adduction correction for rigs exported in wide A-pose (e.g. 01_kenji.glb)
  const armRestFix = new Map<BoneName, THREE.Quaternion>();
  const registerArmFix = (
    shoulderKey: BoneName,
    foreArmKey: BoneName,
    handKey: BoneName,
    targetX: number,
    targetY: number,
    targetZ: number,
  ) => {
    const aim = boneRestAimDir.get(shoulderKey);
    if (!aim) return;
    const targetDir = new THREE.Vector3(targetX, targetY, targetZ).normalize();
    if (aim.dot(targetDir) < Math.cos(THREE.MathUtils.degToRad(12))) {
      const qFix = new THREE.Quaternion().setFromUnitVectors(aim, targetDir);
      armRestFix.set(shoulderKey, qFix);
      armRestFix.set(foreArmKey, qFix.clone());
      armRestFix.set(handKey, qFix.clone());
    }
  };
  registerArmFix('LeftShoulder', 'LeftForeArm', 'LeftHand', 0.08, -0.996, 0.02);
  registerArmFix('RightShoulder', 'RightForeArm', 'RightHand', -0.08, -0.996, 0.02);

  const idleClip =
    clips.find((c) => c.name.toLowerCase() === 'idle') ||
    clips[0] ||
    null;
  const idleMixer = idleClip ? new THREE.AnimationMixer(modelRoot) : null;
  const idleAction = idleMixer && idleClip ? idleMixer.clipAction(idleClip) : null;
  if (idleAction) {
    idleAction.play();
  }

  // Build synthetic rig proxy compatible with `buildWorkoutChoreography`
  const proxyJoints: Record<BoneName, THREE.Vector3> = {} as Record<BoneName, THREE.Vector3>;
  const proxyBones: Record<BoneName, THREE.Bone> = {} as Record<BoneName, THREE.Bone>;
  const proxyBoneList: THREE.Bone[] = [];

  for (const name of Object.keys(BONE_INDEX) as BoneName[]) {
    const pb = new THREE.Bone();
    pb.name = name;
    proxyBones[name] = pb;
    proxyBoneList.push(pb);

    const real = propRigBones[name];
    if (real) {
      const wp = new THREE.Vector3().setFromMatrixPosition(real.matrixWorld);
      modelRoot.worldToLocal(wp);
      proxyJoints[name] = wp;
    } else {
      proxyJoints[name] = new THREE.Vector3(0, 1.0, 0);
    }
  }

  const parentPairs: Array<[BoneName, BoneName]> = [
    ['Spine', 'Hips'],
    ['Chest', 'Spine'],
    ['Neck', 'Chest'],
    ['Head', 'Neck'],
    ['LeftShoulder', 'Chest'],
    ['LeftForeArm', 'LeftShoulder'],
    ['LeftHand', 'LeftForeArm'],
    ['LeftHandTip', 'LeftHand'],
    ['RightShoulder', 'Chest'],
    ['RightForeArm', 'RightShoulder'],
    ['RightHand', 'RightForeArm'],
    ['RightHandTip', 'RightHand'],
    ['LeftUpLeg', 'Hips'],
    ['LeftLeg', 'LeftUpLeg'],
    ['LeftFoot', 'LeftLeg'],
    ['LeftToeBase', 'LeftFoot'],
    ['RightUpLeg', 'Hips'],
    ['RightLeg', 'RightUpLeg'],
    ['RightFoot', 'RightLeg'],
    ['RightToeBase', 'RightFoot'],
  ];
  for (const [child, parent] of parentPairs) {
    proxyBones[parent].add(proxyBones[child]);
    proxyBones[child].position.copy(proxyJoints[child]).sub(proxyJoints[parent]);
  }
  proxyBones.Hips.position.copy(proxyJoints.Hips);

  const proxyGroup = new THREE.Group();
  proxyGroup.add(proxyBones.Hips);
  proxyGroup.updateMatrixWorld(true);

  const proxySkeleton = new THREE.Skeleton(proxyBoneList);
  const proxyRig = {
    rootBone: proxyBones.Hips,
    bones: proxyBoneList,
    byName: proxyBones,
    skeleton: proxySkeleton,
    joints: proxyJoints,
    restHipsPos: proxyJoints.Hips.clone(),
    isFemale: gender === 'female',
  };

  const choreo = buildWorkoutChoreography(proxyRig, 0, track);
  proxyGroup.add(choreo.propsGroup);
  proxyGroup.visible = true;

  const hipsBone = propRigBones.Hips;
  const hipsRestPos = hipsBone ? hipsBone.position.clone() : new THREE.Vector3(0, 0.95, 0);
  const hipsBindScaleRatio = (() => {
    if (!hipsBone || !hipsBone.parent) return 1.0;
    const parentScale = new THREE.Vector3();
    hipsBone.parent.getWorldScale(parentScale);
    return Math.abs(parentScale.y) > 1e-4 ? 1 / parentScale.y : 1.0;
  })();

  let wasInWorkout = false;

  const restoreRestPose = () => {
    for (const [key, q] of restQuats.entries()) {
      const b = propRigBones[key];
      if (b) b.quaternion.copy(q);
    }
    if (hipsBone) hipsBone.position.copy(hipsRestPos);
    modelRoot.updateMatrixWorld(true);
  };

  const relaxNonClipArmPose = (elapsed: number, phaseOffset: number) => {
    restoreRestPose();
    const breath = Math.sin(elapsed * 1.45 + phaseOffset);

    const dropArm = (
      boneKey: BoneName,
      targetDirX: number,
      targetDirY: number,
      targetDirZ: number,
    ) => {
      const b = propRigBones[boneKey];
      const aim = boneRestAimDir.get(boneKey);
      const restWQ = restWorldQuats.get(boneKey);
      if (!b || !b.parent || !aim || !restWQ) return;

      _vTarget.set(targetDirX, targetDirY, targetDirZ).normalize();
      _qDeltaWorld.setFromUnitVectors(aim, _vTarget);
      _qChildWorld.copy(_qDeltaWorld).multiply(restWQ);

      b.parent.updateMatrixWorld(true);
      b.parent.getWorldQuaternion(_qParentWorld);
      _qParentInv.copy(_qParentWorld).invert();
      b.quaternion.copy(_qParentInv).multiply(_qChildWorld);
    };

    dropArm('LeftShoulder', 0.17, -0.97 + breath * 0.008, 0.08);
    dropArm('RightShoulder', -0.17, -0.97 + breath * 0.008, 0.08);
    dropArm('LeftForeArm', 0.08, -0.94, 0.30);
    dropArm('RightForeArm', -0.08, -0.94, 0.30);

    if (propRigBones.Chest) {
      const restQ = restQuats.get('Chest');
      if (restQ) {
        propRigBones.Chest.quaternion.copy(restQ);
        propRigBones.Chest.rotateX(breath * 0.015);
      }
    }
  };

  const syncProxyToRealRig = (useArmFix: boolean) => {
    restoreRestPose();
    proxyGroup.updateMatrixWorld(true);

    if (hipsBone) {
      if (hipsBone.parent) {
        // Transform target hips position from modelRoot local space directly into hipsBone.parent local space
        // so rotated Biped/Bip01 pelvis roots walk straight along +Z instead of sideways.
        _vTarget.copy(proxyBones.Hips.position);
        modelRoot.localToWorld(_vTarget);
        hipsBone.parent.worldToLocal(_vTarget);
        hipsBone.position.copy(_vTarget);
      } else {
        _vDir.copy(proxyBones.Hips.position).sub(proxyRig.restHipsPos);
        hipsBone.position.copy(hipsRestPos).addScaledVector(_vDir, hipsBindScaleRatio);
      }
    }

    const order: BoneName[] = [
      'Hips',
      'Spine',
      'Chest',
      'Neck',
      'Head',
      'LeftShoulder',
      'LeftForeArm',
      'LeftHand',
      'RightShoulder',
      'RightForeArm',
      'RightHand',
      'LeftUpLeg',
      'LeftLeg',
      'LeftFoot',
      'LeftToeBase',
      'RightUpLeg',
      'RightLeg',
      'RightFoot',
      'RightToeBase',
    ];

    for (const key of order) {
      const realBone = propRigBones[key];
      const proxyBone = proxyBones[key];
      const restWQ = restWorldQuats.get(key);
      if (!realBone || !realBone.parent || !restWQ) continue;

      const fixQ = useArmFix ? armRestFix.get(key) : undefined;
      if (fixQ) {
        _qFixedRest.copy(fixQ).multiply(restWQ);
      } else {
        _qFixedRest.copy(restWQ);
      }

      proxyBone.getWorldQuaternion(_qDeltaWorld);
      _qChildWorld.copy(_qDeltaWorld).multiply(_qFixedRest);

      realBone.parent.updateMatrixWorld(true);
      realBone.parent.getWorldQuaternion(_qParentWorld);
      _qParentInv.copy(_qParentWorld).invert();
      realBone.quaternion.copy(_qParentInv).multiply(_qChildWorld);
    }

    modelRoot.updateMatrixWorld(true);

    if (propRigBones.LeftHandTip && propRigBones.RightHandTip) {
      propRigBones.LeftHandTip.getWorldPosition(_vA);
      propRigBones.RightHandTip.getWorldPosition(_vB);
      proxyGroup.worldToLocal(_vA);
      proxyGroup.worldToLocal(_vB);
      proxyBones.LeftHandTip.position.copy(_vA);
      proxyBones.RightHandTip.position.copy(_vB);
      proxyBones.LeftHandTip.matrixWorld.copy(propRigBones.LeftHandTip.matrixWorld);
      proxyBones.RightHandTip.matrixWorld.copy(propRigBones.RightHandTip.matrixWorld);
    }
  };

  let idleInitialized = false;

  const update = (
    dt: number,
    elapsed: number,
    workoutId: WorkoutId | null,
    playing: boolean,
    version: number,
    phaseOffset: number,
  ) => {
    if (!workoutId) {
      if (wasInWorkout) {
        choreo.update(0, null, false, version);
        restoreRestPose();
        wasInWorkout = false;
      }

      if (
        idleMixer &&
        idleAction &&
        (family === 'rocketbox' || family === 'dolores' || family === 'bip01')
      ) {
        if (!idleInitialized) {
          idleMixer.update(phaseOffset);
          idleInitialized = true;
        }
        idleMixer.update(dt);
      } else {
        relaxNonClipArmPose(elapsed, phaseOffset);
      }

      return {
        status: {
          active: false,
          finished: false,
          time: 0,
          duration: 1,
          repCount: 0,
          phaseKey: 'idle' as const,
        },
        followZ: 0,
      };
    }

    wasInWorkout = true;
    const wState = choreo.update(dt, workoutId, playing, version);
    syncProxyToRealRig(isKataId(workoutId) || isDogDrillId(workoutId));

    if (
      workoutId === 'barbell_curl' &&
      choreo.barbellGroup.visible &&
      wState.time >= 3.3 &&
      wState.time <= 9.75 &&
      propRigBones.LeftHand &&
      propRigBones.RightHand
    ) {
      propRigBones.LeftHand.getWorldPosition(_vA);
      propRigBones.RightHand.getWorldPosition(_vB);
      choreo.propsGroup.worldToLocal(_vA);
      choreo.propsGroup.worldToLocal(_vB);
      choreo.barbellGroup.position.copy(_vA).add(_vB).multiplyScalar(0.5);
      choreo.barbellGroup.position.z += 0.025;
    } else if (workoutId === 'dumbbell_curl' && wState.time >= 3.3 && wState.time <= 9.75) {
      const lHand = propRigBones.LeftHandTip ?? propRigBones.LeftHand;
      const rHand = propRigBones.RightHandTip ?? propRigBones.RightHand;
      if (lHand) {
        lHand.getWorldPosition(_vA);
        choreo.propsGroup.worldToLocal(_vA);
        choreo.leftDumbbell.position.copy(_vA);
      }
      if (rHand) {
        rHand.getWorldPosition(_vB);
        choreo.propsGroup.worldToLocal(_vB);
        choreo.rightDumbbell.position.copy(_vB);
      }
    }

    if (hipsBone) {
      hipsBone.getWorldPosition(_hipsWorld);
      modelRoot.worldToLocal(_hipsWorld);
    }

    return {
      status: {
        active: wState.active,
        finished: wState.finished,
        time: wState.time,
        duration: wState.duration,
        repCount: wState.repCount,
        totalSteps: wState.totalSteps,
        stepLabelAr: wState.stepLabelAr,
        stepLabelEn: wState.stepLabelEn,
        phaseKey: wState.phaseKey,
      },
      followZ: Math.max(-0.5, Math.min(3.2, wState.hipsBodyM.z)),
    };
  };

  return {
    propsGroup: proxyGroup,
    update,
    dispose: () => {
      idleMixer?.stopAllAction();
      choreo.dispose();
    },
  };
}
