import * as THREE from 'three';
import {
  AnatomicalSkeletonRig,
  BONE_INDEX,
  BoneName,
} from './humanSkeletonRig';
import { DogDrillId, KataId, WorkoutId } from '../types/sports';
import { getKataById, isKataId } from '../sports/kataCatalog';
import { isDogDrillId } from '../sports/dogTrainingCatalog';
import { buildAllKataClips, KataClipMeta } from './karateArenaAndKatas';
import { buildAllDogTrainerClips, DogTrainerClipMeta } from './dogTrainerChoreography';

export interface WorkoutLiveState {
  active: boolean;
  finished: boolean;
  time: number;
  duration: number;
  repCount: number; // 0..3 for gym, 0..totalSteps for katas
  totalSteps: number;
  stepLabelAr: string;
  stepLabelEn: string;
  phaseAr: string;
  phaseKey: 'idle' | 'walk_in' | 'pickup' | 'rep' | 'putdown' | 'walk_back' | 'done';
  // Live physiological EMG / pump intensities (0..1) fed to muscleMat shader
  bicepsPump: number;
  chestTricepsPump: number;
  legCorePump: number;
  // Current hip world-meter offset inside modelGroup (for smooth camera follow)
  hipsBodyM: THREE.Vector3;
}

export interface WorkoutBundle {
  propsGroup: THREE.Group;
  runwayGroup: THREE.Group;
  barbellGroup: THREE.Group;
  barbellCradleGroup: THREE.Group;
  leftDumbbell: THREE.Group;
  rightDumbbell: THREE.Group;
  dumbbellCradleGroup: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Record<WorkoutId, THREE.AnimationAction>;
  clips: Record<WorkoutId, THREE.AnimationClip>;
  materials: THREE.Material[];
  update: (
    dt: number,
    workoutId: WorkoutId | null,
    playing: boolean,
    version: number,
    showOnlyFloor?: boolean,
  ) => WorkoutLiveState;
  setFloorOffsetY: (baseFloorY: number) => void;
  resetPose: () => void;
  dispose: () => void;
}

const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _quat = new THREE.Quaternion();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _xAxis = new THREE.Vector3(1, 0, 0);
const _hipsTmp = new THREE.Vector3();
const _gripAlignY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);

interface PoseSpec {
  hipsOffset?: [number, number, number];
  hipsRot?: [number, number, number];
  bones?: Partial<Record<BoneName, [number, number, number]>>;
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
    const qTrack = new THREE.QuaternionKeyframeTrack(trackName, times, boneQuats[b]);
    tracks.push(qTrack);
  }

  const duration = times[times.length - 1] || 1;
  return new THREE.AnimationClip(name, duration, tracks);
}

/**
 * Shared 2-step walk-in / walk-back segments so feet, knees, hips, and arm swing look natural.
 */
function makeWalkInFrames(startZ = 0, step1Z = 0.44, step2Z = 0.90): Array<{ t: number; pose: PoseSpec }> {
  return [
    { t: 0.0, pose: { hipsOffset: [0, 0, startZ] } },
    {
      t: 0.35,
      pose: {
        hipsOffset: [0.015, 0.012, startZ + 0.14],
        hipsRot: [0.03, 0.04, -0.02],
        bones: {
          Spine: [0.04, -0.04, 0],
          Chest: [0.04, -0.06, 0],
          LeftUpLeg: [-0.46, 0, 0],
          LeftLeg: [0.62, 0, 0],
          LeftFoot: [-0.14, 0, 0],
          RightUpLeg: [0.22, 0, 0],
          RightLeg: [0.14, 0, 0],
          RightFoot: [0.18, 0, 0],
          RightShoulder: [-0.26, 0, 0.08],
          RightForeArm: [-0.25, 0, 0],
          LeftShoulder: [0.20, 0, -0.08],
          LeftForeArm: [-0.15, 0, 0],
        },
      },
    },
    {
      t: 0.78,
      pose: {
        hipsOffset: [-0.01, -0.015, step1Z],
        hipsRot: [0.03, 0.02, 0.01],
        bones: {
          Spine: [0.04, -0.02, 0],
          LeftUpLeg: [-0.24, 0, 0],
          LeftLeg: [0.20, 0, 0],
          LeftFoot: [0.04, 0, 0],
          RightUpLeg: [0.26, 0, 0],
          RightLeg: [0.34, 0, 0],
          RightFoot: [0.22, 0, 0],
          RightToeBase: [-0.22, 0, 0],
          RightShoulder: [-0.18, 0, 0.08],
          RightForeArm: [-0.22, 0, 0],
          LeftShoulder: [0.14, 0, -0.08],
        },
      },
    },
    {
      t: 1.25,
      pose: {
        hipsOffset: [-0.015, 0.012, step1Z + 0.22],
        hipsRot: [0.03, -0.04, 0.02],
        bones: {
          Spine: [0.04, 0.04, 0],
          Chest: [0.04, 0.06, 0],
          RightUpLeg: [-0.46, 0, 0],
          RightLeg: [0.62, 0, 0],
          RightFoot: [-0.14, 0, 0],
          LeftUpLeg: [0.22, 0, 0],
          LeftLeg: [0.14, 0, 0],
          LeftFoot: [0.18, 0, 0],
          LeftShoulder: [-0.26, 0, -0.08],
          LeftForeArm: [-0.25, 0, 0],
          RightShoulder: [0.20, 0, 0.08],
          RightForeArm: [-0.15, 0, 0],
        },
      },
    },
    {
      t: 1.72,
      pose: {
        hipsOffset: [0, -0.015, step2Z - 0.04],
        hipsRot: [0.02, 0, 0],
        bones: {
          Spine: [0.03, 0, 0],
          LeftUpLeg: [-0.12, 0, 0],
          LeftLeg: [0.20, 0, 0],
          RightUpLeg: [-0.14, 0, 0],
          RightLeg: [0.22, 0, 0],
          LeftShoulder: [-0.08, 0, -0.08],
          RightShoulder: [-0.08, 0, 0.08],
        },
      },
    },
    {
      t: 2.05,
      pose: {
        hipsOffset: [0, 0, step2Z],
        bones: {
          LeftShoulder: [0, 0, -0.08],
          RightShoulder: [0, 0, 0.08],
        },
      },
    },
  ];
}

function makeWalkBackFrames(tStart: number, fromZ = 0.90): Array<{ t: number; pose: PoseSpec }> {
  return [
    {
      t: tStart + 0.45,
      pose: {
        hipsOffset: [0, -0.01, fromZ],
        hipsRot: [0, Math.PI * 0.65, 0],
        bones: {
          LeftUpLeg: [-0.18, 0, 0],
          LeftLeg: [0.28, 0, 0],
          RightUpLeg: [-0.08, 0, 0],
          RightLeg: [0.16, 0, 0],
          LeftShoulder: [0, 0, -0.08],
          RightShoulder: [0, 0, 0.08],
        },
      },
    },
    {
      t: tStart + 0.80,
      pose: {
        hipsOffset: [0, 0, fromZ - 0.05],
        hipsRot: [0.02, Math.PI, 0],
        bones: {
          LeftShoulder: [0, 0, -0.08],
          RightShoulder: [0, 0, 0.08],
        },
      },
    },
    {
      t: tStart + 1.25,
      pose: {
        hipsOffset: [0.015, 0.012, fromZ * 0.55],
        hipsRot: [0.03, Math.PI + 0.04, -0.02],
        bones: {
          Chest: [0.04, -0.06, 0],
          LeftUpLeg: [-0.46, 0, 0],
          LeftLeg: [0.60, 0, 0],
          LeftFoot: [-0.14, 0, 0],
          RightUpLeg: [0.20, 0, 0],
          RightLeg: [0.14, 0, 0],
          RightShoulder: [-0.24, 0, 0.08],
          LeftShoulder: [0.18, 0, -0.08],
        },
      },
    },
    {
      t: tStart + 1.78,
      pose: {
        hipsOffset: [-0.015, 0.012, fromZ * 0.16],
        hipsRot: [0.03, Math.PI - 0.04, 0.02],
        bones: {
          Chest: [0.04, 0.06, 0],
          RightUpLeg: [-0.46, 0, 0],
          RightLeg: [0.60, 0, 0],
          RightFoot: [-0.14, 0, 0],
          LeftUpLeg: [0.20, 0, 0],
          LeftLeg: [0.14, 0, 0],
          LeftShoulder: [-0.24, 0, -0.08],
          RightShoulder: [0.18, 0, 0.08],
        },
      },
    },
    {
      t: tStart + 2.18,
      pose: {
        hipsOffset: [0, -0.01, 0.02],
        hipsRot: [0, Math.PI, 0],
        bones: {
          LeftShoulder: [0, 0, -0.08],
          RightShoulder: [0, 0, 0.08],
        },
      },
    },
    {
      t: tStart + 2.58,
      pose: {
        hipsOffset: [0, -0.01, 0.0],
        hipsRot: [0, Math.PI * 0.35, 0],
        bones: {
          RightUpLeg: [-0.14, 0, 0],
          RightLeg: [0.22, 0, 0],
          LeftShoulder: [0, 0, -0.08],
          RightShoulder: [0, 0, 0.08],
        },
      },
    },
    {
      t: tStart + 2.95,
      pose: { hipsOffset: [0, 0, 0] },
    },
  ];
}

function makeCurlClip(id: 'dumbbell_curl' | 'barbell_curl', restHipsPos: THREE.Vector3): THREE.AnimationClip {
  const isBar = id === 'barbell_curl';
  const adduction = isBar ? 0.14 : 0.08;
  const supinateY = isBar ? 1.28 : 1.38;
  const readySupY = isBar ? 1.15 : 0.48;
  const stepZ = 0.90;

  const standingReady: PoseSpec = {
    hipsOffset: [0, 0, stepZ],
    bones: {
      Chest: [-0.04, 0, 0],
      LeftShoulder: [-0.08, readySupY * 0.35, -adduction],
      RightShoulder: [-0.08, -readySupY * 0.35, adduction],
      LeftForeArm: [-0.26, readySupY, 0],
      RightForeArm: [-0.26, -readySupY, 0],
      LeftHand: [0.12, 0, 0],
      RightHand: [0.12, 0, 0],
    },
  };

  const pickupSquat: PoseSpec = {
    hipsOffset: [0, -0.35, stepZ - 0.03],
    bones: {
      Spine: [0.40, 0, 0],
      Chest: [0.34, 0, 0],
      Neck: [-0.18, 0, 0],
      Head: [-0.28, 0, 0],
      LeftUpLeg: [-1.14, 0, 0.08],
      RightUpLeg: [-1.14, 0, -0.08],
      LeftLeg: [1.44, 0, 0],
      RightLeg: [1.44, 0, 0],
      LeftFoot: [-0.28, 0, 0],
      RightFoot: [-0.28, 0, 0],
      LeftShoulder: [-0.84, 0.35, -adduction * 0.5],
      RightShoulder: [-0.84, -0.35, adduction * 0.5],
      LeftForeArm: [-0.14, 0.72, 0],
      RightForeArm: [-0.14, -0.72, 0],
      LeftHand: [0.22, 0, 0],
      RightHand: [0.22, 0, 0],
    },
  };

  const curlPeak: PoseSpec = {
    hipsOffset: [0, 0, stepZ],
    bones: {
      Spine: [-0.03, 0, 0],
      Chest: [-0.05, 0, 0],
      Head: [0.06, 0, 0],
      LeftShoulder: [-0.16, 0.28, -adduction],
      RightShoulder: [-0.16, -0.28, adduction],
      LeftForeArm: [-2.18, supinateY, 0],
      RightForeArm: [-2.18, -supinateY, 0],
      LeftHand: [-0.15, 0, 0],
      RightHand: [-0.15, 0, 0],
    },
  };

  const frames: Array<{ t: number; pose: PoseSpec }> = [
    ...makeWalkInFrames(0, 0.44, stepZ),
    {
      t: 2.65,
      pose: {
        hipsOffset: [0, -0.20, stepZ - 0.01],
        bones: {
          Spine: [0.26, 0, 0],
          Chest: [0.22, 0, 0],
          Head: [-0.22, 0, 0],
          LeftUpLeg: [-0.72, 0, 0.06],
          RightUpLeg: [-0.72, 0, -0.06],
          LeftLeg: [1.02, 0, 0],
          RightLeg: [1.02, 0, 0],
          LeftFoot: [-0.22, 0, 0],
          RightFoot: [-0.22, 0, 0],
          LeftShoulder: [-0.52, 0, -0.06],
          RightShoulder: [-0.52, 0, 0.06],
        },
      },
    },
    { t: 3.20, pose: pickupSquat },
    { t: 3.48, pose: pickupSquat }, // Hold grip cleanly
    { t: 4.30, pose: standingReady },
    // 3 Strict Biceps Curl Reps (1.50s per rep: eccentric/concentric)
    { t: 5.05, pose: curlPeak },
    { t: 5.20, pose: curlPeak },
    { t: 5.85, pose: standingReady },
    { t: 6.60, pose: curlPeak },
    { t: 6.75, pose: curlPeak },
    { t: 7.40, pose: standingReady },
    { t: 8.15, pose: curlPeak },
    { t: 8.32, pose: curlPeak },
    { t: 8.95, pose: standingReady },
    // Lower weights back cleanly to floor cradles
    { t: 9.75, pose: pickupSquat },
    { t: 10.02, pose: pickupSquat },
    { t: 10.65, pose: { hipsOffset: [0, 0, stepZ], bones: { LeftShoulder: [0, 0, -0.08], RightShoulder: [0, 0, 0.08] } } },
    ...makeWalkBackFrames(10.65, stepZ),
  ];

  return buildClipFromPoses(id, restHipsPos, frames);
}

function makePushupClip(restHipsPos: THREE.Vector3): THREE.AnimationClip {
  const stepZ = 0.84;

  const plankTop: PoseSpec = {
    hipsOffset: [0, -0.56, 0.56],
    hipsRot: [1.26, 0, 0],
    bones: {
      Spine: [0.05, 0, 0],
      Chest: [0.04, 0, 0],
      Neck: [-0.35, 0, 0],
      Head: [-0.45, 0, 0],
      LeftUpLeg: [-0.04, 0, 0.03],
      RightUpLeg: [-0.04, 0, -0.03],
      LeftLeg: [0.06, 0, 0],
      RightLeg: [0.06, 0, 0],
      LeftFoot: [1.18, 0, 0],
      RightFoot: [1.18, 0, 0],
      LeftToeBase: [-1.05, 0, 0],
      RightToeBase: [-1.05, 0, 0],
      LeftShoulder: [-1.28, 0.14, 0.22],
      RightShoulder: [-1.28, -0.14, -0.22],
      LeftForeArm: [-0.08, 0, 0],
      RightForeArm: [-0.08, 0, 0],
      LeftHand: [-1.15, 0, 0],
      RightHand: [-1.15, 0, 0],
    },
  };

  const plankBottom: PoseSpec = {
    hipsOffset: [0, -0.76, 0.59],
    hipsRot: [1.46, 0, 0],
    bones: {
      Spine: [0.04, 0, 0],
      Chest: [0.03, 0, 0],
      Neck: [-0.40, 0, 0],
      Head: [-0.50, 0, 0],
      LeftUpLeg: [-0.02, 0, 0.03],
      RightUpLeg: [-0.02, 0, -0.03],
      LeftLeg: [0.05, 0, 0],
      RightLeg: [0.05, 0, 0],
      LeftFoot: [1.28, 0, 0],
      RightFoot: [1.28, 0, 0],
      LeftToeBase: [-1.15, 0, 0],
      RightToeBase: [-1.15, 0, 0],
      LeftShoulder: [-0.48, 0.22, 0.68],
      RightShoulder: [-0.48, -0.22, -0.68],
      LeftForeArm: [-1.72, 0, 0],
      RightForeArm: [-1.72, 0, 0],
      LeftHand: [-0.62, 0, 0],
      RightHand: [-0.62, 0, 0],
    },
  };

  const squatTrans: PoseSpec = {
    hipsOffset: [0, -0.44, stepZ - 0.04],
    hipsRot: [0.22, 0, 0],
    bones: {
      Spine: [0.46, 0, 0],
      Chest: [0.36, 0, 0],
      Head: [-0.45, 0, 0],
      LeftUpLeg: [-1.38, 0, 0.08],
      RightUpLeg: [-1.38, 0, -0.08],
      LeftLeg: [1.72, 0, 0],
      RightLeg: [1.72, 0, 0],
      LeftFoot: [-0.28, 0, 0],
      RightFoot: [-0.28, 0, 0],
      LeftShoulder: [-1.22, 0, 0.14],
      RightShoulder: [-1.22, 0, -0.14],
      LeftHand: [-0.75, 0, 0],
      RightHand: [-0.75, 0, 0],
    },
  };

  const frames: Array<{ t: number; pose: PoseSpec }> = [
    ...makeWalkInFrames(0, 0.42, stepZ),
    { t: 2.65, pose: squatTrans },
    { t: 3.45, pose: plankTop },
    { t: 3.75, pose: plankTop },
    // 3 Clean Push-Up Reps
    { t: 4.55, pose: plankBottom },
    { t: 5.35, pose: plankTop },
    { t: 6.15, pose: plankBottom },
    { t: 6.95, pose: plankTop },
    { t: 7.75, pose: plankBottom },
    { t: 8.55, pose: plankTop },
    // Return upright onto feet
    { t: 9.35, pose: squatTrans },
    { t: 10.10, pose: { hipsOffset: [0, 0, stepZ], bones: { LeftShoulder: [0, 0, -0.08], RightShoulder: [0, 0, 0.08] } } },
    ...makeWalkBackFrames(10.10, stepZ),
  ];

  return buildClipFromPoses('pushup', restHipsPos, frames);
}

/**
 * Composite 5-part Dumbbell (knurled chrome handle + collars + twin beveled hex cast-iron heads).
 */
function buildDumbbellGroup(
  materials: THREE.Material[],
  track: <T extends { dispose: () => void }>(r: T) => T,
): THREE.Group {
  const grp = new THREE.Group();

  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.92,
      roughness: 0.22,
    }),
  );
  const ironMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x1a202c,
      metalness: 0.35,
      roughness: 0.68,
    }),
  );
  const accentMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      metalness: 0.65,
      roughness: 0.3,
    }),
  );
  materials.push(chromeMat, ironMat, accentMat);

  // Knurled handle oriented along bone-local X
  const bar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 14)), chromeMat);
  bar.rotation.z = Math.PI / 2;
  bar.castShadow = true;
  grp.add(bar);

  for (const side of [-1, 1]) {
    const collar = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 16)),
      chromeMat,
    );
    collar.rotation.z = Math.PI / 2;
    collar.position.x = side * 0.068;
    grp.add(collar);

    const head = new THREE.Mesh(track(new THREE.CylinderGeometry(0.062, 0.056, 0.048, 6)), ironMat);
    head.rotation.z = Math.PI / 2;
    head.position.x = side * 0.098;
    head.castShadow = true;
    grp.add(head);

    const cap = new THREE.Mesh(track(new THREE.CylinderGeometry(0.032, 0.032, 0.006, 16)), accentMat);
    cap.rotation.z = Math.PI / 2;
    cap.position.x = side * 0.123;
    grp.add(cap);
  }

  return grp;
}

/**
 * Composite Olympic Barbell (chrome shaft + rotating bronze collars + twin pairs of 10kg rubberized plates).
 */
function buildBarbellGroup(
  materials: THREE.Material[],
  track: <T extends { dispose: () => void }>(r: T) => T,
): THREE.Group {
  const grp = new THREE.Group();

  const barMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xdbe4ee,
      metalness: 0.94,
      roughness: 0.2,
    }),
  );
  const plateMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x171c26,
      metalness: 0.28,
      roughness: 0.66,
    }),
  );
  const collarMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.85,
      roughness: 0.28,
    }),
  );
  materials.push(barMat, plateMat, collarMat);

  const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.013, 0.013, 0.86, 16)), barMat);
  shaft.rotation.z = Math.PI / 2;
  shaft.castShadow = true;
  grp.add(shaft);

  for (const side of [-1, 1]) {
    const sleeve = new THREE.Mesh(track(new THREE.CylinderGeometry(0.021, 0.021, 0.13, 16)), barMat);
    sleeve.rotation.z = Math.PI / 2;
    sleeve.position.x = side * 0.36;
    grp.add(sleeve);

    const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.028, 0.018, 16)), collarMat);
    collar.rotation.z = Math.PI / 2;
    collar.position.x = side * 0.295;
    grp.add(collar);

    const bigPlate = new THREE.Mesh(track(new THREE.CylinderGeometry(0.115, 0.115, 0.028, 28)), plateMat);
    bigPlate.rotation.z = Math.PI / 2;
    bigPlate.position.x = side * 0.335;
    bigPlate.castShadow = true;
    grp.add(bigPlate);

    const rim = new THREE.Mesh(track(new THREE.TorusGeometry(0.095, 0.005, 8, 28)), collarMat);
    rim.rotation.y = Math.PI / 2;
    rim.position.x = side * 0.35;
    grp.add(rim);

    const smallPlate = new THREE.Mesh(track(new THREE.CylinderGeometry(0.086, 0.086, 0.022, 24)), plateMat);
    smallPlate.rotation.z = Math.PI / 2;
    smallPlate.position.x = side * 0.368;
    smallPlate.castShadow = true;
    grp.add(smallPlate);
  }

  return grp;
}

export function buildWorkoutChoreography(
  rig: AnatomicalSkeletonRig,
  floorOffsetY: number,
  track: <T extends { dispose: () => void }>(r: T) => T,
): WorkoutBundle {
  const materials: THREE.Material[] = [];
  const propsGroup = new THREE.Group();
  let baseFloorY = -floorOffsetY;

  // Grounded Obsidian + Titanium Gym Runway Mat extending straight forward from pedestal
  const runwayGroup = new THREE.Group();
  runwayGroup.visible = false;
  runwayGroup.position.y = baseFloorY;

  const matSurface = track(
    new THREE.MeshStandardMaterial({
      color: 0x0d131e,
      roughness: 0.78,
      metalness: 0.18,
    }),
  );
  const railMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.82,
      roughness: 0.28,
    }),
  );
  const stripMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.65,
      roughness: 0.35,
    }),
  );
  materials.push(matSurface, railMat, stripMat);

  const runwayBase = new THREE.Mesh(track(new THREE.BoxGeometry(0.76, 0.012, 1.46)), matSurface);
  runwayBase.position.set(0, -0.005, 0.68);
  runwayBase.receiveShadow = true;
  runwayGroup.add(runwayBase);

  for (const s of [-1, 1]) {
    const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.014, 1.46)), railMat);
    rail.position.set(s * 0.388, -0.004, 0.68);
    runwayGroup.add(rail);
  }

  // Step 1, Step 2, and Exercise Station floor marker strips
  for (const zMark of [0.44, 0.88, 1.24]) {
    const strip = new THREE.Mesh(track(new THREE.BoxGeometry(0.62, 0.002, 0.012)), stripMat);
    strip.position.set(0, 0.001, zMark);
    runwayGroup.add(strip);
  }
  propsGroup.add(runwayGroup);

  // Rubber Weight Cradles (Barbell & Dumbbell rests on floor at z = 1.07m)
  const cradleMat = track(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88, metalness: 0.1 }));
  materials.push(cradleMat);

  const barbellCradleGroup = new THREE.Group();
  barbellCradleGroup.position.y = baseFloorY;
  for (const s of [-1, 1]) {
    const block = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.024, 0.12)), cradleMat);
    block.position.set(s * 0.25, 0.012, 1.07);
    barbellCradleGroup.add(block);
  }
  barbellCradleGroup.visible = false;
  propsGroup.add(barbellCradleGroup);

  const dumbbellCradleGroup = new THREE.Group();
  dumbbellCradleGroup.position.y = baseFloorY;
  for (const s of [-1, 1]) {
    const block = new THREE.Mesh(track(new THREE.BoxGeometry(0.24, 0.018, 0.09)), cradleMat);
    block.position.set(s * 0.25, 0.009, 1.06);
    dumbbellCradleGroup.add(block);
  }
  dumbbellCradleGroup.visible = false;
  propsGroup.add(dumbbellCradleGroup);

  const barbellGroup = buildBarbellGroup(materials, track);
  barbellGroup.visible = false;
  propsGroup.add(barbellGroup);

  const leftDumbbell = buildDumbbellGroup(materials, track);
  const rightDumbbell = buildDumbbellGroup(materials, track);
  leftDumbbell.visible = false;
  rightDumbbell.visible = false;
  propsGroup.add(leftDumbbell, rightDumbbell);

  // AnimationMixer & Real Keyframe AnimationClips (3 gym + 10 Shotokan katas + 6 dog training drills)
  const mixer = new THREE.AnimationMixer(rig.rootBone);
  const kataClipMetas: Record<KataId, KataClipMeta> = buildAllKataClips(rig.restHipsPos);
  const dogClipMetas: Record<DogDrillId, DogTrainerClipMeta> = buildAllDogTrainerClips(rig.restHipsPos);

  const clips: Record<WorkoutId, THREE.AnimationClip> = {
    dumbbell_curl: makeCurlClip('dumbbell_curl', rig.restHipsPos),
    barbell_curl: makeCurlClip('barbell_curl', rig.restHipsPos),
    pushup: makePushupClip(rig.restHipsPos),
    kata_1: kataClipMetas.kata_1.clip,
    kata_2: kataClipMetas.kata_2.clip,
    kata_3: kataClipMetas.kata_3.clip,
    kata_4: kataClipMetas.kata_4.clip,
    kata_5: kataClipMetas.kata_5.clip,
    kata_6: kataClipMetas.kata_6.clip,
    kata_7: kataClipMetas.kata_7.clip,
    kata_8: kataClipMetas.kata_8.clip,
    kata_9: kataClipMetas.kata_9.clip,
    kata_10: kataClipMetas.kata_10.clip,
    dog_heel: dogClipMetas.dog_heel.clip,
    dog_sit_stay: dogClipMetas.dog_sit_stay.clip,
    dog_down_crawl: dogClipMetas.dog_down_crawl.clip,
    dog_agility_jump: dogClipMetas.dog_agility_jump.clip,
    dog_play_speak: dogClipMetas.dog_play_speak.clip,
    dog_recall: dogClipMetas.dog_recall.clip,
  };

  const actions = {} as Record<WorkoutId, THREE.AnimationAction>;
  for (const id of Object.keys(clips) as WorkoutId[]) {
    const act = mixer.clipAction(clips[id]);
    act.loop = THREE.LoopOnce;
    act.clampWhenFinished = true;
    actions[id] = act;
  }

  let currentWorkout: WorkoutId | null = null;
  let lastVersion = -1;

  const resetPose = () => {
    for (const id of Object.keys(actions) as WorkoutId[]) {
      actions[id].stop();
    }
    rig.skeleton.pose();
    rig.rootBone.position.copy(rig.restHipsPos);
    rig.rootBone.updateMatrixWorld(true);
    runwayGroup.visible = false;
    barbellGroup.visible = false;
    barbellCradleGroup.visible = false;
    leftDumbbell.visible = false;
    rightDumbbell.visible = false;
    dumbbellCradleGroup.visible = false;
  };

  const invModel = new THREE.Matrix4();
  const footWorld = new THREE.Vector3();
  const handLWorld = new THREE.Vector3();
  const handRWorld = new THREE.Vector3();
  const gripQ = new THREE.Quaternion();
  const gripMat = new THREE.Matrix4();

  const update = (
    dt: number,
    workoutId: WorkoutId | null,
    playing: boolean,
    version: number,
  ): WorkoutLiveState => {
    if (!workoutId) {
      if (currentWorkout !== null) {
        currentWorkout = null;
        resetPose();
      }
      return {
        active: false,
        finished: false,
        time: 0,
        duration: 1,
        repCount: 0,
        totalSteps: 3,
        stepLabelAr: '',
        stepLabelEn: '',
        phaseAr: 'وضع الاستعداد التشريحي',
        phaseKey: 'idle',
        bicepsPump: 0,
        chestTricepsPump: 0,
        legCorePump: 0,
        hipsBodyM: rig.restHipsPos.clone(),
      };
    }

    if (currentWorkout !== workoutId || version !== lastVersion) {
      for (const id of Object.keys(actions) as WorkoutId[]) {
        actions[id].stop();
      }
      currentWorkout = workoutId;
      lastVersion = version;
      const act = actions[workoutId];
      act.reset();
      act.play();
    }

    const activeAct = actions[workoutId];
    activeAct.paused = !playing;
    mixer.update(playing ? dt : 0);

    const t = activeAct.time;
    const dur = clips[workoutId].duration;
    const finished = t >= dur - 0.01;

    const isKata = isKataId(workoutId);
    const isDogDrill = isDogDrillId(workoutId);
    const kMeta = isKata ? kataClipMetas[workoutId] : undefined;
    const dMeta = isDogDrill ? dogClipMetas[workoutId] : undefined;
    const activeMoveWin =
      kMeta?.moveWindows.find((m) => t >= m.start && t <= m.end) ?? undefined;
    const isAirborne = Boolean(activeMoveWin?.airborne);

    // Ground Contact Solver: prevent feet (or hands+toes in pushups) from floating or sinking!
    // Skips vertical clamping briefly during airborne karate leaps (Heian Godan / Kanku Dai / Empi).
    const parentObj = rig.rootBone.parent;
    if (parentObj && !isAirborne) {
      parentObj.updateMatrixWorld(true);
      invModel.copy(parentObj.matrixWorld).invert();

      const getBodyPos = (bone: THREE.Bone, out: THREE.Vector3) => {
        out.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(invModel);
      };

      getBodyPos(rig.byName.LeftToeBase, _vA);
      getBodyPos(rig.byName.RightToeBase, _vB);
      let lowestSurfaceY = Math.min(_vA.y - 0.014, _vB.y - 0.014);

      getBodyPos(rig.byName.LeftFoot, footWorld);
      lowestSurfaceY = Math.min(lowestSurfaceY, footWorld.y - 0.068);
      getBodyPos(rig.byName.RightFoot, footWorld);
      lowestSurfaceY = Math.min(lowestSurfaceY, footWorld.y - 0.068);

      if (workoutId === 'pushup' && t > 2.8 && t < 9.2) {
        getBodyPos(rig.byName.LeftHandTip, handLWorld);
        getBodyPos(rig.byName.RightHandTip, handRWorld);
        lowestSurfaceY = Math.min(lowestSurfaceY, handLWorld.y - 0.018, handRWorld.y - 0.018);
      }

      const deltaGround = baseFloorY - lowestSurfaceY;
      rig.rootBone.position.y += deltaGround;
      parentObj.updateMatrixWorld(true);
    }

    // Show gym runway & weight props ONLY for gym workouts (hide during katas and K9 drills!)
    runwayGroup.visible = !isKata && !isDogDrill;
    const isCurl = workoutId === 'dumbbell_curl' || workoutId === 'barbell_curl';
    barbellGroup.visible = workoutId === 'barbell_curl';
    barbellCradleGroup.visible = workoutId === 'barbell_curl';
    leftDumbbell.visible = workoutId === 'dumbbell_curl';
    rightDumbbell.visible = workoutId === 'dumbbell_curl';
    dumbbellCradleGroup.visible = workoutId === 'dumbbell_curl';

    if (parentObj) {
      invModel.copy(parentObj.matrixWorld).invert();
      handLWorld.setFromMatrixPosition(rig.byName.LeftHandTip.matrixWorld).applyMatrix4(invModel);
      handRWorld.setFromMatrixPosition(rig.byName.RightHandTip.matrixWorld).applyMatrix4(invModel);
    }

    const weightsHeld = isCurl && t >= 3.30 && t <= 9.75;
    if (workoutId === 'barbell_curl') {
      if (weightsHeld) {
        _vMid.copy(handLWorld).add(handRWorld).multiplyScalar(0.5);
        _vMid.z += 0.016;
        barbellGroup.position.copy(_vMid);
        _dir.copy(handLWorld).sub(handRWorld).normalize();
        gripQ.setFromUnitVectors(_xAxis, _dir);
        barbellGroup.quaternion.copy(gripQ);
      } else {
        barbellGroup.position.set(0, baseFloorY + 0.115, 1.07);
        barbellGroup.quaternion.identity();
      }
    } else if (workoutId === 'dumbbell_curl') {
      if (weightsHeld && parentObj) {
        // Align each dumbbell straight along the athlete's palm thumb-to-pinky grip axis
        gripMat.copy(invModel).multiply(rig.byName.LeftHandTip.matrixWorld);
        leftDumbbell.position.setFromMatrixPosition(gripMat);
        leftDumbbell.quaternion.setFromRotationMatrix(gripMat).multiply(_gripAlignY);

        gripMat.copy(invModel).multiply(rig.byName.RightHandTip.matrixWorld);
        rightDumbbell.position.setFromMatrixPosition(gripMat);
        rightDumbbell.quaternion.setFromRotationMatrix(gripMat).multiply(_gripAlignY);
      } else {
        leftDumbbell.position.set(0.25, baseFloorY + 0.062, 1.06);
        leftDumbbell.quaternion.identity();
        rightDumbbell.position.set(-0.25, baseFloorY + 0.062, 1.06);
        rightDumbbell.quaternion.identity();
      }
    }

    // Compute exact phase, step counter, technique labels, and live muscular contraction pumps
    let phaseKey: WorkoutLiveState['phaseKey'] = 'idle';
    let phaseAr = 'وضع الاستعداد';
    let repCount = 0;
    let totalSteps = 3;
    let stepLabelAr = '';
    let stepLabelEn = '';
    let bicepsPump = 0;
    let chestTricepsPump = 0;
    let legCorePump = 0;

    if (dMeta) {
      totalSteps = dMeta.steps.length;
      if (finished) {
        phaseKey = 'done';
        repCount = dMeta.steps.length;
        stepLabelAr = 'تم إتمام التمرين مع الكلب بنجاح ✓';
        stepLabelEn = 'K9 training drill complete ✓';
        phaseAr = stepLabelAr;
      } else {
        const curStep = dMeta.steps.find((s) => t >= s.start && t < s.end) ?? dMeta.steps[dMeta.steps.length - 1];
        phaseKey = curStep.index === 1 ? 'walk_in' : curStep.index === dMeta.steps.length ? 'walk_back' : 'rep';
        repCount = curStep.index;
        stepLabelAr = curStep.labelAr;
        stepLabelEn = curStep.labelEn;
        phaseAr = stepLabelAr;
        legCorePump = 0.45;
      }
    } else if (kMeta) {
      const kCat = getKataById(kMeta.id);
      totalSteps = kMeta.totalSteps;
      if (finished) {
        phaseKey = 'done';
        repCount = kMeta.totalSteps;
        stepLabelAr = kCat ? `تم إتمام ${kCat.nameAr} بنجاح` : 'تمت الكاتا';
        stepLabelEn = kCat ? `${kCat.nameEn} complete` : 'Kata complete';
        phaseAr = stepLabelAr;
      } else if (t < kMeta.walkInEnd) {
        phaseKey = 'walk_in';
        stepLabelAr = 'الدخول إلى ساحة التدريب الحمراء';
        stepLabelEn = 'Entering red training square';
        phaseAr = stepLabelAr;
        legCorePump = 0.55;
      } else if (t < kMeta.bowInEnd) {
        phaseKey = 'pickup';
        stepLabelAr = 'تحية البداية (ري) ووضع الاستعداد';
        stepLabelEn = 'Opening bow (Rei) & Yoi stance';
        phaseAr = stepLabelAr;
      } else if (t < kMeta.repEnd) {
        phaseKey = 'rep';
        const mw = activeMoveWin ?? kMeta.moveWindows[kMeta.moveWindows.length - 1];
        repCount = mw?.index ?? 1;
        stepLabelAr = mw?.labelAr ?? '';
        stepLabelEn = mw?.labelEn ?? '';
        phaseAr = stepLabelAr;
        bicepsPump = 0.7;
        chestTricepsPump = 0.75;
        legCorePump = 0.85;
      } else if (t < kMeta.bowOutEnd) {
        phaseKey = 'putdown';
        repCount = kMeta.totalSteps;
        stepLabelAr = 'العودة لوضع يوي وتحية الختام';
        stepLabelEn = 'Returning to Yoi & closing bow';
        phaseAr = stepLabelAr;
      } else {
        phaseKey = 'walk_back';
        repCount = kMeta.totalSteps;
        stepLabelAr = 'الخروج والعودة لمكان الوقوف';
        stepLabelEn = 'Returning to starting mark';
        phaseAr = stepLabelAr;
        legCorePump = 0.55;
      }
    } else if (finished) {
      phaseKey = 'done';
      phaseAr = 'تم إتمام 3 عدات والعودة بثبات ✓';
      repCount = 3;
    } else if (t < 2.05) {
      phaseKey = 'walk_in';
      phaseAr = 'المشي خطوتين للأمام';
      legCorePump = 0.55 + 0.35 * Math.abs(Math.sin(t * 4.5));
    } else if (isCurl) {
      if (t < 4.30) {
        phaseKey = 'pickup';
        phaseAr = t < 3.45 ? 'النزول لالتقاط الوزن من الأرض' : 'الوقوف مع إحكام القبضة';
        legCorePump = 0.85;
        bicepsPump = 0.35;
      } else if (t < 8.95) {
        phaseKey = 'rep';
        const repElapsed = t - 4.30;
        const repIdx = Math.min(3, Math.floor(repElapsed / 1.55) + 1);
        repCount = repIdx;
        const localPhase = (repElapsed % 1.55) / 1.55;
        const peak = Math.sin(Math.min(1, localPhase) * Math.PI);
        bicepsPump = 0.3 + 0.7 * peak;
        phaseAr = `العدة ${repIdx} / 3 — انقباض ذات الرأسين والساعد`;
      } else if (t < 10.65) {
        phaseKey = 'putdown';
        phaseAr = 'إعادة الوزن بهدوء على الأرض';
        legCorePump = 0.75;
      } else {
        phaseKey = 'walk_back';
        phaseAr = 'الالتفاف والعودة خطوتين للمكان الأصلي';
        legCorePump = 0.55 + 0.35 * Math.abs(Math.sin(t * 4.5));
      }
    } else {
      // Push-up choreography phases
      if (t < 3.65) {
        phaseKey = 'pickup';
        phaseAr = 'النزول لوضعية البلانك للضغط';
        chestTricepsPump = 0.45;
        legCorePump = 0.7;
      } else if (t < 8.65) {
        phaseKey = 'rep';
        const repElapsed = t - 3.65;
        const repIdx = Math.min(3, Math.floor(repElapsed / 1.65) + 1);
        repCount = repIdx;
        const localPhase = (repElapsed % 1.65) / 1.65;
        const depth = Math.sin(Math.min(1, localPhase) * Math.PI);
        chestTricepsPump = 0.35 + 0.65 * depth;
        legCorePump = 0.65;
        phaseAr = `عدة ضغط ${repIdx} / 3 — الصدرية والترايسبس والبطن`;
      } else if (t < 10.10) {
        phaseKey = 'putdown';
        phaseAr = 'النهوض والوقوف باستقامة';
        legCorePump = 0.75;
      } else {
        phaseKey = 'walk_back';
        phaseAr = 'الالتفاف والعودة خطوتين للمكان الأصلي';
        legCorePump = 0.55 + 0.35 * Math.abs(Math.sin(t * 4.5));
      }
    }

    _hipsTmp.copy(rig.rootBone.position);
    return {
      active: true,
      finished,
      time: t,
      duration: dur,
      repCount,
      totalSteps,
      stepLabelAr,
      stepLabelEn,
      phaseAr,
      phaseKey,
      bicepsPump,
      chestTricepsPump,
      legCorePump,
      hipsBodyM: _hipsTmp.clone(),
    };
  };

  const setFloorOffsetY = (newBaseY: number) => {
    baseFloorY = newBaseY;
    runwayGroup.position.y = baseFloorY;
    barbellCradleGroup.position.y = baseFloorY;
    dumbbellCradleGroup.position.y = baseFloorY;
  };

  return {
    propsGroup,
    runwayGroup,
    barbellGroup,
    barbellCradleGroup,
    leftDumbbell,
    rightDumbbell,
    dumbbellCradleGroup,
    mixer,
    actions,
    clips,
    materials,
    update,
    setFloorOffsetY,
    resetPose,
    dispose: () => {
      mixer.stopAllAction();
      for (const m of materials) m.dispose();
    },
  };
}
