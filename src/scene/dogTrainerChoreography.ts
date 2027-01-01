import * as THREE from 'three';
import { DogDrillId } from '../types/sports';
import { BONE_INDEX, BoneName } from './humanSkeletonRig';

export interface DogTrainerPoseSpec {
  hipsOffset?: [number, number, number];
  hipsRot?: [number, number, number];
  bones?: Partial<Record<BoneName, [number, number, number]>>;
}

export interface DogDrillStepMeta {
  start: number;
  end: number;
  index: number;
  labelAr: string;
  labelEn: string;
}

export interface DogTrainerClipMeta {
  id: DogDrillId;
  clip: THREE.AnimationClip;
  duration: number;
  steps: DogDrillStepMeta[];
}

const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _quat = new THREE.Quaternion();

function buildTrainerClip(
  name: DogDrillId,
  restHipsPos: THREE.Vector3,
  keyframes: Array<{ t: number; pose: DogTrainerPoseSpec }>,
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

/**
 * Generates all 6 coordinated Dog Trainer animation clips matching the 9-month German Shepherds
 * (shared identically between Kenji+Max and Maya+Luna!).
 */
export function buildAllDogTrainerClips(
  restHipsPos: THREE.Vector3,
): Record<DogDrillId, DogTrainerClipMeta> {
  // 1. Heel & Obedience Walk (10.6s)
  const heelClip = buildTrainerClip('dog_heel', restHipsPos, [
    { t: 0.0, pose: { hipsOffset: [0, 0, 0] } },
    {
      t: 0.42,
      pose: {
        hipsOffset: [0, 0, 0],
        bones: {
          RightShoulder: [-0.45, 0, 0.08],
          RightForeArm: [-0.42, 0, 0],
          Head: [0.12, -0.35, 0],
        },
      },
    },
    {
      t: 1.25,
      pose: {
        hipsOffset: [0.01, 0.01, 0.55],
        bones: {
          LeftUpLeg: [-0.42, 0, 0],
          LeftLeg: [0.55, 0, 0],
          RightUpLeg: [0.22, 0, 0],
          RightShoulder: [-0.42, 0, 0.08],
          RightForeArm: [-0.52, 0, 0],
          LeftShoulder: [0.16, 0, -0.06],
          Head: [0.10, -0.25, 0],
        },
      },
    },
    {
      t: 2.35,
      pose: {
        hipsOffset: [-0.01, 0.01, 1.20],
        bones: {
          RightUpLeg: [-0.42, 0, 0],
          RightLeg: [0.55, 0, 0],
          LeftUpLeg: [0.22, 0, 0],
          RightShoulder: [-0.42, 0, 0.08],
          RightForeArm: [-0.52, 0, 0],
          LeftShoulder: [-0.18, 0, -0.06],
          Head: [0.10, -0.25, 0],
        },
      },
    },
    {
      t: 3.55,
      pose: {
        hipsOffset: [0, 0, 1.85],
        bones: {
          RightShoulder: [-0.72, 0, 0.10],
          RightForeArm: [-0.65, 0, 0],
          Head: [0.16, -0.36, 0],
        },
      },
    },
    {
      t: 5.2,
      pose: {
        hipsOffset: [0, -0.18, 1.85],
        hipsRot: [0, -0.35, 0],
        bones: {
          Spine: [0.28, 0, 0],
          Chest: [0.24, 0, 0],
          LeftUpLeg: [-0.64, 0, 0.06],
          RightUpLeg: [-0.64, 0, -0.06],
          LeftLeg: [0.92, 0, 0],
          RightLeg: [0.92, 0, 0],
          RightShoulder: [-0.88, 0, 0.18],
          RightForeArm: [-0.45, 0, 0],
        },
      },
    },
    { t: 6.45, pose: { hipsOffset: [0, 0, 1.85], hipsRot: [0, Math.PI, 0] } },
    {
      t: 7.9,
      pose: {
        hipsOffset: [0.01, 0.01, 1.15],
        hipsRot: [0, Math.PI, 0],
        bones: {
          LeftUpLeg: [-0.42, 0, 0],
          LeftLeg: [0.55, 0, 0],
          RightUpLeg: [0.22, 0, 0],
          RightShoulder: [-0.22, 0, 0.06],
          LeftShoulder: [0.18, 0, -0.06],
        },
      },
    },
    {
      t: 9.15,
      pose: {
        hipsOffset: [-0.01, 0.01, 0.45],
        hipsRot: [0, Math.PI, 0],
        bones: {
          RightUpLeg: [-0.42, 0, 0],
          RightLeg: [0.55, 0, 0],
          LeftUpLeg: [0.22, 0, 0],
          LeftShoulder: [-0.20, 0, -0.06],
          RightShoulder: [0.18, 0, 0.06],
        },
      },
    },
    { t: 10.0, pose: { hipsOffset: [0, 0, 0.03], hipsRot: [0, Math.PI, 0] } },
    { t: 10.6, pose: { hipsOffset: [0, 0, 0], hipsRot: [0, 0, 0] } },
  ]);

  // 2. Sit, Stay & Praise (9.8s)
  const sitStayClip = buildTrainerClip('dog_sit_stay', restHipsPos, [
    { t: 0.0, pose: { hipsOffset: [0, 0, 0] } },
    {
      t: 0.75,
      pose: {
        hipsOffset: [0, 0, 0],
        hipsRot: [0, -0.45, 0],
        bones: {
          RightShoulder: [-1.18, 0, 0.12],
          RightForeArm: [-0.35, 0, 0],
          Head: [0.12, -0.15, 0],
        },
      },
    },
    {
      t: 2.35,
      pose: {
        hipsOffset: [0, 0, 1.25],
        hipsRot: [0, Math.PI * 0.9, 0],
        bones: {
          RightShoulder: [-1.32, 0, 0.12],
          RightForeArm: [-0.12, 0, 0],
          RightHand: [-0.65, 0, 0],
        },
      },
    },
    {
      t: 4.5,
      pose: {
        hipsOffset: [0, 0, 1.25],
        hipsRot: [0, Math.PI * 0.9, 0],
        bones: {
          RightShoulder: [-1.35, 0, 0.12],
          RightForeArm: [-0.12, 0, 0],
          RightHand: [-0.65, 0, 0],
        },
      },
    },
    {
      t: 6.1,
      pose: {
        hipsOffset: [0, 0, 0.15],
        hipsRot: [0, -0.35, 0],
        bones: {
          RightShoulder: [-0.35, 0, 0.08],
        },
      },
    },
    {
      t: 7.4,
      pose: {
        hipsOffset: [0, -0.26, 0.15],
        hipsRot: [0, -0.52, 0],
        bones: {
          Spine: [0.32, 0, 0],
          Chest: [0.28, 0, 0],
          LeftUpLeg: [-0.88, 0, 0.06],
          RightUpLeg: [-0.88, 0, -0.06],
          LeftLeg: [1.18, 0, 0],
          RightLeg: [1.18, 0, 0],
          RightShoulder: [-0.95, 0.18, 0.12],
          RightForeArm: [-0.45, 0, 0],
          LeftShoulder: [-0.65, 0, -0.08],
          LeftForeArm: [-0.55, 0, 0],
        },
      },
    },
    { t: 9.8, pose: { hipsOffset: [0, 0, 0], hipsRot: [0, 0, 0] } },
  ]);

  // 3. Down & Tactical Crawl (10.8s)
  const crawlClip = buildTrainerClip('dog_down_crawl', restHipsPos, [
    { t: 0.0, pose: { hipsOffset: [0, 0, 0] } },
    {
      t: 0.9,
      pose: {
        hipsOffset: [0, -0.08, 0],
        hipsRot: [0, -0.32, 0],
        bones: {
          Spine: [0.18, 0, 0],
          RightShoulder: [-0.48, 0, 0.12],
          RightForeArm: [-0.24, 0, 0],
        },
      },
    },
    {
      t: 2.8,
      pose: {
        hipsOffset: [0, -0.20, 0.72],
        hipsRot: [0, -0.15, 0],
        bones: {
          Spine: [0.24, 0, 0],
          Chest: [0.20, 0, 0],
          LeftUpLeg: [-0.72, 0, 0.06],
          RightUpLeg: [-0.44, 0, -0.06],
          LeftLeg: [0.95, 0, 0],
          RightLeg: [0.68, 0, 0],
          RightShoulder: [-0.72, 0, 0.12],
          RightForeArm: [-0.36, 0, 0],
          Head: [0.10, -0.22, 0],
        },
      },
    },
    {
      t: 5.8,
      pose: {
        hipsOffset: [0, -0.20, 1.85],
        hipsRot: [0, -0.2, 0],
        bones: {
          Spine: [0.24, 0, 0],
          Chest: [0.20, 0, 0],
          LeftUpLeg: [-0.52, 0, 0.06],
          RightUpLeg: [-0.74, 0, -0.06],
          LeftLeg: [0.76, 0, 0],
          RightLeg: [0.95, 0, 0],
          RightShoulder: [-0.75, 0, 0.12],
          Head: [0.12, -0.25, 0],
        },
      },
    },
    {
      t: 7.3,
      pose: {
        hipsOffset: [0, 0, 1.85],
        hipsRot: [0, -0.35, 0],
        bones: {
          RightShoulder: [-1.1, 0, 0.18],
          RightForeArm: [-0.35, 0, 0],
        },
      },
    },
    { t: 8.2, pose: { hipsOffset: [0, 0, 1.85], hipsRot: [0, Math.PI, 0] } },
    {
      t: 9.1,
      pose: {
        hipsOffset: [0, 0.01, 1.15],
        hipsRot: [0, Math.PI, 0],
        bones: {
          LeftUpLeg: [-0.42, 0, 0],
          LeftLeg: [0.54, 0, 0],
          RightUpLeg: [0.22, 0, 0],
          RightShoulder: [-0.20, 0, 0.06],
          LeftShoulder: [0.18, 0, -0.06],
        },
      },
    },
    {
      t: 10.0,
      pose: {
        hipsOffset: [0, 0.01, 0.42],
        hipsRot: [0, Math.PI, 0],
        bones: {
          RightUpLeg: [-0.42, 0, 0],
          RightLeg: [0.54, 0, 0],
          LeftUpLeg: [0.22, 0, 0],
          LeftShoulder: [-0.20, 0, -0.06],
          RightShoulder: [0.18, 0, 0.06],
        },
      },
    },
    { t: 10.8, pose: { hipsOffset: [0, 0, 0], hipsRot: [0, 0, 0] } },
  ]);

  // 4. Agility Hurdle Jump (10.2s)
  const agilityClip = buildTrainerClip('dog_agility_jump', restHipsPos, [
    { t: 0.0, pose: { hipsOffset: [0, 0, 0] } },
    {
      t: 1.0,
      pose: {
        hipsOffset: [0, 0, 0],
        hipsRot: [0, -0.22, 0],
        bones: {
          RightShoulder: [-1.45, 0.25, 0.18],
          RightForeArm: [-0.18, 0, 0],
          Head: [0.04, -0.15, 0],
        },
      },
    },
    {
      t: 2.9,
      pose: {
        hipsOffset: [0, 0.01, 1.15],
        hipsRot: [0, -0.15, 0],
        bones: {
          LeftUpLeg: [-0.44, 0, 0],
          LeftLeg: [0.56, 0, 0],
          RightUpLeg: [0.24, 0, 0],
          RightShoulder: [-0.88, 0.15, 0.14],
          RightForeArm: [-0.25, 0, 0],
          LeftShoulder: [0.16, 0, -0.06],
        },
      },
    },
    {
      t: 5.1,
      pose: {
        hipsOffset: [0, 0, 2.05],
        hipsRot: [0, -0.32, 0],
        bones: {
          LeftShoulder: [-1.05, 0.45, -0.2],
          RightShoulder: [-1.05, -0.45, 0.2],
          LeftForeArm: [-1.15, 0, 0],
          RightForeArm: [-1.15, 0, 0],
        },
      },
    },
    { t: 6.5, pose: { hipsOffset: [0, 0, 2.05], hipsRot: [0, Math.PI, 0] } },
    {
      t: 7.75,
      pose: {
        hipsOffset: [0, 0.01, 1.25],
        hipsRot: [0, Math.PI, 0],
        bones: {
          RightUpLeg: [-0.42, 0, 0],
          RightLeg: [0.54, 0, 0],
          LeftUpLeg: [0.22, 0, 0],
          LeftShoulder: [-0.22, 0, -0.06],
          RightShoulder: [0.18, 0, 0.06],
        },
      },
    },
    {
      t: 9.0,
      pose: {
        hipsOffset: [0, 0.01, 0.45],
        hipsRot: [0, Math.PI, 0],
        bones: {
          LeftUpLeg: [-0.42, 0, 0],
          LeftLeg: [0.54, 0, 0],
          RightUpLeg: [0.22, 0, 0],
          RightShoulder: [-0.22, 0, 0.06],
          LeftShoulder: [0.18, 0, -0.06],
        },
      },
    },
    { t: 10.2, pose: { hipsOffset: [0, 0, 0], hipsRot: [0, 0, 0] } },
  ]);

  // 5. Play Bow & Speak (9.6s)
  const playSpeakClip = buildTrainerClip('dog_play_speak', restHipsPos, [
    { t: 0.0, pose: { hipsOffset: [0, 0, 0] } },
    {
      t: 1.1,
      pose: {
        hipsOffset: [0, -0.18, 0.05],
        hipsRot: [0, -0.42, 0],
        bones: {
          Spine: [0.28, 0, 0],
          LeftUpLeg: [-0.62, 0, 0.08],
          RightUpLeg: [-0.62, 0, -0.08],
          LeftLeg: [0.88, 0, 0],
          RightLeg: [0.88, 0, 0],
          LeftShoulder: [-0.88, 0.35, -0.16],
          RightShoulder: [-0.88, -0.35, 0.16],
          LeftForeArm: [-0.92, 0, 0],
          RightForeArm: [-0.92, 0, 0],
        },
      },
    },
    {
      t: 3.4,
      pose: {
        hipsOffset: [0, -0.02, 0.05],
        hipsRot: [0, -0.42, 0],
        bones: {
          RightShoulder: [-1.18, 0, 0.14],
          RightForeArm: [-0.62, 0, 0],
          LeftShoulder: [-0.25, 0, -0.08],
        },
      },
    },
    {
      t: 4.8,
      pose: {
        hipsOffset: [0, 0, 0.05],
        hipsRot: [0, -0.38, 0],
        bones: {
          LeftShoulder: [-0.85, 0.42, -0.18],
          RightShoulder: [-0.85, -0.42, 0.18],
          LeftForeArm: [-1.05, 0, 0],
          RightForeArm: [-1.05, 0, 0],
        },
      },
    },
    {
      t: 7.4,
      pose: {
        hipsOffset: [0, 0, 0.05],
        hipsRot: [0, -0.32, 0],
        bones: {
          LeftShoulder: [-0.72, 0.38, -0.16],
          RightShoulder: [-0.72, -0.38, 0.16],
          LeftForeArm: [-0.85, 0, 0],
          RightForeArm: [-0.85, 0, 0],
        },
      },
    },
    { t: 9.6, pose: { hipsOffset: [0, 0, 0], hipsRot: [0, 0, 0] } },
  ]);

  // 6. Fast Front-Recall (10.0s)
  const recallClip = buildTrainerClip('dog_recall', restHipsPos, [
    { t: 0.0, pose: { hipsOffset: [0, 0, 0] } },
    {
      t: 0.65,
      pose: {
        hipsOffset: [0, 0, 0],
        bones: {
          RightShoulder: [-1.15, 0, 0.1],
          RightForeArm: [-0.15, 0, 0],
        },
      },
    },
    {
      t: 2.35,
      pose: {
        hipsOffset: [0, 0.01, 1.95],
        hipsRot: [0, 0, 0],
        bones: {
          LeftUpLeg: [-0.42, 0, 0],
          LeftLeg: [0.55, 0, 0],
          RightUpLeg: [0.22, 0, 0],
        },
      },
    },
    {
      t: 3.6,
      pose: {
        hipsOffset: [0, -0.16, 2.05],
        hipsRot: [0, Math.PI * 0.92, 0],
        bones: {
          Spine: [0.22, 0, 0],
          LeftUpLeg: [-0.55, 0, 0.06],
          RightUpLeg: [-0.55, 0, -0.06],
          LeftLeg: [0.82, 0, 0],
          RightLeg: [0.82, 0, 0],
          LeftShoulder: [-1.05, -0.35, -0.25],
          RightShoulder: [-1.05, 0.35, 0.25],
          LeftForeArm: [-0.42, 0, 0],
          RightForeArm: [-0.42, 0, 0],
        },
      },
    },
    {
      t: 6.2,
      pose: {
        hipsOffset: [0, -0.24, 2.05],
        hipsRot: [0, Math.PI * 0.92, 0],
        bones: {
          Spine: [0.30, 0, 0],
          Chest: [0.22, 0, 0],
          LeftUpLeg: [-0.82, 0, 0.06],
          RightUpLeg: [-0.82, 0, -0.06],
          LeftLeg: [1.1, 0, 0],
          RightLeg: [1.1, 0, 0],
          RightShoulder: [-0.95, 0.22, 0.14],
          RightForeArm: [-0.45, 0, 0],
          LeftShoulder: [-0.82, -0.18, -0.12],
          LeftForeArm: [-0.52, 0, 0],
        },
      },
    },
    {
      t: 7.75,
      pose: {
        hipsOffset: [0, 0.01, 1.32],
        hipsRot: [0, Math.PI, 0],
        bones: {
          RightUpLeg: [-0.42, 0, 0],
          RightLeg: [0.54, 0, 0],
          LeftUpLeg: [0.22, 0, 0],
          LeftShoulder: [-0.22, 0, -0.06],
          RightShoulder: [0.18, 0, 0.06],
        },
      },
    },
    {
      t: 8.9,
      pose: {
        hipsOffset: [0, 0.01, 0.48],
        hipsRot: [0, Math.PI, 0],
        bones: {
          LeftUpLeg: [-0.42, 0, 0],
          LeftLeg: [0.54, 0, 0],
          RightUpLeg: [0.22, 0, 0],
          RightShoulder: [-0.22, 0, 0.06],
          LeftShoulder: [0.18, 0, -0.06],
        },
      },
    },
    { t: 10.0, pose: { hipsOffset: [0, 0, 0], hipsRot: [0, 0, 0] } },
  ]);

  return {
    dog_heel: {
      id: 'dog_heel',
      clip: heelClip,
      duration: heelClip.duration,
      steps: [
        { start: 0, end: 3.6, index: 1, labelAr: 'مشية الجانب المتناسقة', labelEn: 'Synchronized Heel Walk' },
        { start: 3.6, end: 5.0, index: 2, labelAr: 'توقف وجلوس تلقائي', labelEn: 'Auto-Sit on Halt' },
        { start: 5.0, end: 6.5, index: 3, labelAr: 'مكافأة وثناء المدرب', labelEn: 'Trainer Praise & Pat' },
        { start: 6.5, end: 10.6, index: 4, labelAr: 'الالتفاف والعودة بانتباه', labelEn: 'Turn & Heel Return' },
      ],
    },
    dog_sit_stay: {
      id: 'dog_sit_stay',
      clip: sitStayClip,
      duration: sitStayClip.duration,
      steps: [
        { start: 0, end: 1.5, index: 1, labelAr: 'إشارة الجلوس (Sit)', labelEn: 'Hand Cue: Sit!' },
        { start: 1.5, end: 5.0, index: 2, labelAr: 'الثبات والانضباط (Stay)', labelEn: 'Hold Solid Stay' },
        { start: 5.0, end: 8.2, index: 3, labelAr: 'الاقتراب وملاطفة الكلب', labelEn: 'Approach & Praise Pet' },
        { start: 8.2, end: 9.8, index: 4, labelAr: 'تحرير واستعداد', labelEn: 'Release to Ready' },
      ],
    },
    dog_down_crawl: {
      id: 'dog_down_crawl',
      clip: crawlClip,
      duration: crawlClip.duration,
      steps: [
        { start: 0, end: 1.6, index: 1, labelAr: 'أمر الانبطاح (Down)', labelEn: 'Down Sphinx Cue' },
        { start: 1.6, end: 6.4, index: 2, labelAr: 'الزحف التكتيكي المتزامن', labelEn: 'Tactical Low Crawl' },
        { start: 6.4, end: 7.6, index: 3, labelAr: 'النهوض بالثبات', labelEn: 'Alert Stand Cue' },
        { start: 7.6, end: 10.8, index: 4, labelAr: 'العودة لموضع التدريب', labelEn: 'Return to Starting Mark' },
      ],
    },
    dog_agility_jump: {
      id: 'dog_agility_jump',
      clip: agilityClip,
      duration: agilityClip.duration,
      steps: [
        { start: 0, end: 1.2, index: 1, labelAr: 'انطلاق نحو الحاجز', labelEn: 'Agility Lane Launch' },
        { start: 1.2, end: 5.0, index: 2, labelAr: 'عدو سريع ووثبة الحاجز', labelEn: 'Sprint & Hurdle Clear' },
        { start: 5.0, end: 6.5, index: 3, labelAr: 'هبوط وجلوس تشجيعي', labelEn: 'Clean Land & Cheer' },
        { start: 6.5, end: 10.2, index: 4, labelAr: 'عودة رشيقة فوق الحاجز', labelEn: 'Return Over Hurdle' },
      ],
    },
    dog_play_speak: {
      id: 'dog_play_speak',
      clip: playSpeakClip,
      duration: playSpeakClip.duration,
      steps: [
        { start: 0, end: 3.4, index: 1, labelAr: 'انحناءة اللعب التفاعلية', labelEn: 'Joyful Play Bow' },
        { start: 3.4, end: 6.4, index: 2, labelAr: 'أمر النباح التفاعلي (Speak)', labelEn: 'Speak / Bark Cue' },
        { start: 6.4, end: 8.6, index: 3, labelAr: 'دوران مرح مع المدرب', labelEn: 'Playful 360° Spin' },
        { start: 8.6, end: 9.6, index: 4, labelAr: 'وقوف سعيد متأهب', labelEn: 'Happy Attentive Finish' },
      ],
    },
    dog_recall: {
      id: 'dog_recall',
      clip: recallClip,
      duration: recallClip.duration,
      steps: [
        { start: 0, end: 3.8, index: 1, labelAr: 'ثبات وابتعاد المدرب', labelEn: 'Stay While Trainer Walks Out' },
        { start: 3.8, end: 5.7, index: 2, labelAr: 'نداء الاستدعاء وانطلاق سريع', labelEn: 'Recall Sprint to Trainer' },
        { start: 5.7, end: 7.5, index: 3, labelAr: 'جلوس أمامي وتقدير', labelEn: 'Crisp Front-Sit & Reward' },
        { start: 7.5, end: 10.0, index: 4, labelAr: 'عودة مشتركة للنقطة', labelEn: 'Side-by-Side Return' },
      ],
    },
  };
}
