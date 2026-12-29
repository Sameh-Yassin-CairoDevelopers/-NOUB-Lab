import {
  CameraAngleId,
  GenderGroup,
  ViewSelection,
  WorkoutId,
  WorkoutPhaseKey,
} from '../types/sports';

export const MIN_SPEED = 0.5;
export const MAX_SPEED = 2.0;
export const SPEED_OPTIONS = [0.5, 1.0, 1.5] as const;

export interface CameraGoalSpec {
  id: CameraAngleId;
  labelAr: string;
  labelEn: string;
  pos: [number, number, number];
  target: [number, number, number];
}

export interface WorkoutMeta {
  id: WorkoutId;
  labelAr: string;
  labelEn: string;
  targetMusclesAr: string;
  targetMusclesEn: string;
  totalReps: number;
}

export const WORKOUT_CATALOG: WorkoutMeta[] = [
  {
    id: 'dumbbell_curl',
    labelAr: 'دمبل',
    labelEn: 'Dumbbell',
    targetMusclesAr: 'الذراعان والبايسبس',
    targetMusclesEn: 'Arms & Biceps',
    totalReps: 3,
  },
  {
    id: 'barbell_curl',
    labelAr: 'بار',
    labelEn: 'Barbell',
    targetMusclesAr: 'الذراعان والساعدان',
    targetMusclesEn: 'Biceps & Forearms',
    totalReps: 3,
  },
  {
    id: 'pushup',
    labelAr: 'ضغط',
    labelEn: 'Push-Up',
    targetMusclesAr: 'الصدر والكتف والجذع',
    targetMusclesEn: 'Chest, Shoulders & Core',
    totalReps: 3,
  },
];

export const CAMERA_ANGLES: CameraGoalSpec[] = [
  {
    id: 'front',
    labelAr: 'أمامي',
    labelEn: 'Front',
    pos: [0, 1.15, 3.4],
    target: [0, 0.88, 0],
  },
  {
    id: 'three_quarter',
    labelAr: 'مائل',
    labelEn: '3/4',
    pos: [1.8, 1.25, 2.6],
    target: [0, 0.88, 0],
  },
  {
    id: 'left',
    labelAr: 'يسار',
    labelEn: 'Left',
    pos: [-3.0, 1.15, 0.1],
    target: [0, 0.88, 0],
  },
  {
    id: 'back',
    labelAr: 'خلفي',
    labelEn: 'Back',
    pos: [0, 1.15, -3.4],
    target: [0, 0.88, 0],
  },
  {
    id: 'right',
    labelAr: 'يمين',
    labelEn: 'Right',
    pos: [3.0, 1.15, 0.1],
    target: [0, 0.88, 0],
  },
  {
    id: 'upper',
    labelAr: 'علوي',
    labelEn: 'Upper',
    pos: [0.2, 1.45, 1.7],
    target: [0, 1.25, 0],
  },
  {
    id: 'face',
    labelAr: 'وجه',
    labelEn: 'Face',
    pos: [0.1, 1.68, 0.95],
    target: [0, 1.64, 0],
  },
];

export function resolveCameraGoal(
  angleId: CameraAngleId,
  viewSelection: ViewSelection,
  lang: 'ar' | 'en' = 'ar',
  gender: GenderGroup = 'female',
): { pos: [number, number, number]; target: [number, number, number] } {
  const base = CAMERA_ANGLES.find((a) => a.id === angleId) ?? CAMERA_ANGLES[0];
  const isAll = viewSelection === 'all';
  const isMale = gender === 'male';

  if (isAll) {
    // Generous wide framing for all 10 athletes spanning the crescent arc,
    // shifted horizontally clear of the transparent side menu in RTL/LTR
    const sideOffset = lang === 'ar' ? 0.38 : -0.38;
    const wideScale = 2.05;
    const allX = angleId === 'front' ? sideOffset : base.pos[0] * wideScale + sideOffset;
    const allY = Math.max(1.35, base.pos[1] * 1.28);
    const allZ = angleId === 'front' ? 6.8 : base.pos[2] * wideScale;
    return {
      pos: [allX, allY, allZ],
      target: [sideOffset, 0.92, 0],
    };
  }

  // Solo athlete framing: target heights calibrated to male (~1.80m) vs female (~1.70m)
  const faceY = isMale ? 1.72 : 1.64;
  const upperY = isMale ? 1.32 : 1.24;
  const bodyY = isMale ? 0.94 : 0.88;

  if (angleId === 'face') {
    return {
      pos: [base.pos[0], faceY + 0.04, base.pos[2]],
      target: [0, faceY, 0],
    };
  }

  if (angleId === 'upper') {
    return {
      pos: [base.pos[0], upperY + 0.20, base.pos[2]],
      target: [0, upperY, 0],
    };
  }

  return {
    pos: [base.pos[0], base.pos[1], base.pos[2]],
    target: [0, bodyY, 0],
  };
}

export function clampSpeed(speed: number): number {
  if (!Number.isFinite(speed)) return 1.0;
  return Math.min(MAX_SPEED, Math.max(MIN_SPEED, Math.round(speed * 100) / 100));
}

export function formatRepProgress(repCount: number, totalReps = 3): string {
  const safeTotal = Math.max(1, Math.floor(totalReps));
  const safeRep = Math.max(0, Math.min(safeTotal, Math.floor(repCount)));
  return `${safeRep}/${safeTotal}`;
}

export function computeWorkoutPercent(time: number, duration: number): number {
  if (!Number.isFinite(time) || !Number.isFinite(duration) || duration <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((time / duration) * 100)));
}

export function getWorkoutPhaseLabel(
  phaseKey: WorkoutPhaseKey,
  workoutId: WorkoutId | null,
  repCount: number,
  lang: 'ar' | 'en',
): string {
  const safeRep = Math.max(1, Math.min(3, Math.floor(repCount) || 1));
  if (lang === 'en') {
    switch (phaseKey) {
      case 'walk_in':
        return 'Stepping forward';
      case 'pickup':
        return workoutId === 'pushup' ? 'Lowering into plank' : 'Gripping weight';
      case 'rep':
        return `Rep ${safeRep} of 3`;
      case 'putdown':
        return workoutId === 'pushup' ? 'Standing back up' : 'Setting weight down';
      case 'walk_back':
        return 'Returning to mark';
      case 'done':
        return 'Set complete (3/3)';
      default:
        return 'Ready';
    }
  }

  switch (phaseKey) {
    case 'walk_in':
      return 'التقدم خطوتين للأمام';
    case 'pickup':
      return workoutId === 'pushup' ? 'النزول لوضع الضغط' : 'التقاط الوزن';
    case 'rep':
      return `العدة ${safeRep} من 3`;
    case 'putdown':
      return workoutId === 'pushup' ? 'الوقوف باستقامة' : 'إعادة الوزن للأرض';
    case 'walk_back':
      return 'العودة لمكان الوقوف';
    case 'done':
      return 'تمت المجموعة (3/3)';
    default:
      return 'جاهز';
  }
}

export function computeFollowTargetOffset(
  hipsZ: number,
  followEnabled: boolean,
  active: boolean,
): number {
  if (!followEnabled || !active || !Number.isFinite(hipsZ)) return 0;
  return Math.max(-0.5, Math.min(1.4, hipsZ));
}
