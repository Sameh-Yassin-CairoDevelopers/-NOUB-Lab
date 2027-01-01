import {
  CameraAngleId,
  ViewSelection,
  WorkoutId,
  WorkoutPhaseKey,
} from '../types/sports';
import { getAthleteById } from './athleteCatalog';
import { getKataById, isKataId } from './kataCatalog';
import { getDogDrillById, isDogDrillId } from './dogTrainingCatalog';

export const MIN_SPEED = 0.5;
export const MAX_SPEED = 2.0;
export const SPEED_OPTIONS = [0.5, 1.0, 1.5, 2.0] as const;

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
    pos: [0, 1.15, 3.3],
    target: [0, 0.88, 0],
  },
  {
    id: 'three_quarter',
    labelAr: 'مائل',
    labelEn: '3/4',
    pos: [1.75, 1.25, 2.55],
    target: [0, 0.88, 0],
  },
  {
    id: 'left',
    labelAr: 'يسار',
    labelEn: 'Left',
    pos: [-2.9, 1.15, 0.1],
    target: [0, 0.88, 0],
  },
  {
    id: 'back',
    labelAr: 'خلفي',
    labelEn: 'Back',
    pos: [0, 1.15, -3.3],
    target: [0, 0.88, 0],
  },
  {
    id: 'right',
    labelAr: 'يمين',
    labelEn: 'Right',
    pos: [2.9, 1.15, 0.1],
    target: [0, 0.88, 0],
  },
  {
    id: 'upper',
    labelAr: 'علوي',
    labelEn: 'Upper',
    pos: [0.2, 1.45, 1.65],
    target: [0, 1.25, 0],
  },
  {
    id: 'face',
    labelAr: 'وجه',
    labelEn: 'Face',
    pos: [0.1, 1.68, 0.92],
    target: [0, 1.64, 0],
  },
  {
    id: 'dog_closeup',
    labelAr: 'الكلاب',
    labelEn: 'K9',
    pos: [1.18, 0.56, 1.52],
    target: [0.35, 0.34, 0.08],
  },
  {
    id: 'kennel',
    labelAr: 'البيوت',
    labelEn: 'Houses',
    pos: [0, 1.32, 0.55],
    target: [0, 0.44, -2.55],
  },
];

export function resolveCameraGoal(
  angleId: CameraAngleId,
  viewSelection: ViewSelection,
  lang: 'ar' | 'en' = 'ar',
): { pos: [number, number, number]; target: [number, number, number] } {
  const base = CAMERA_ANGLES.find((a) => a.id === angleId) ?? CAMERA_ANGLES[0];
  const isAll = viewSelection === 'all';
  const sideOffset = lang === 'ar' ? 0.24 : -0.24;

  if (angleId === 'dog_closeup') {
    if (isAll) {
      return {
        pos: [sideOffset * 0.35, 0.64, 3.15],
        target: [0, 0.34, 0.08],
      };
    }
    return {
      pos: [0.46, 0.52, 1.32],
      target: [0.36, 0.34, 0.08],
    };
  }

  if (angleId === 'kennel') {
    if (isAll) {
      return {
        pos: [sideOffset * 0.35, 3.15, 0.95],
        target: [0, 0.48, -2.62],
      };
    }
    const houseX = viewSelection === '01' ? -1.78 : 1.78;
    return {
      pos: [houseX * 0.78, 1.08, -0.42],
      target: [houseX, 0.42, -2.62],
    };
  }

  // Wide arena / K9 agility runner framing
  if (angleId === 'dojo_wide') {
    const camX = lang === 'ar' ? 3.15 : -3.15;
    const tgtX = lang === 'ar' ? 0.55 : -0.55;
    return {
      pos: [camX, 2.55, 7.15],
      target: [tgtX, 0.76, 1.85],
    };
  }

  if (isAll) {
    // Balanced 4-character quartet + twin rear kennels with full headroom
    const quartetScale = 1.55;
    const allX = angleId === 'front' ? sideOffset : base.pos[0] * quartetScale + sideOffset;
    const allY = Math.max(1.36, base.pos[1] * 1.15);
    const allZ = angleId === 'front' ? 5.45 : base.pos[2] * quartetScale;
    return {
      pos: [allX, allY, allZ],
      target: [sideOffset, 0.88, -0.35],
    };
  }

  // Solo trainer + companion German Shepherd framing (centered as a balanced pair around X = 0)
  const meta = getAthleteById(viewSelection);
  const isMale = meta?.sex === 'male';
  const faceY = isMale ? 1.7 : 1.62;
  const upperY = isMale ? 1.32 : 1.24;
  const bodyY = isMale ? 0.92 : 0.86;
  const trainerFocusX = -0.22;

  if (angleId === 'face') {
    return {
      pos: [trainerFocusX + base.pos[0], faceY + 0.04, base.pos[2]],
      target: [trainerFocusX, faceY, 0],
    };
  }

  if (angleId === 'upper') {
    return {
      pos: [trainerFocusX + base.pos[0], upperY + 0.2, base.pos[2]],
      target: [trainerFocusX, upperY, 0],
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
  if (isDogDrillId(workoutId)) {
    const d = getDogDrillById(workoutId);
    const total = d?.totalSteps ?? 4;
    const safeStep = Math.max(1, Math.min(total, Math.floor(repCount) || 1));
    if (lang === 'en') {
      switch (phaseKey) {
        case 'walk_in':
          return d ? `${d.labelEn} — Cue` : 'K9 Drill Cue';
        case 'rep':
          return `${d?.shortEn ?? 'K9'} · Phase ${safeStep}/${total}`;
        case 'walk_back':
          return 'Returning to mark';
        case 'done':
          return `${d?.labelEn ?? 'Drill'} complete (${total}/${total})`;
        default:
          return 'Ready';
      }
    }
    switch (phaseKey) {
      case 'walk_in':
        return d ? `${d.labelAr} — البداية` : 'إشارة التدريب';
      case 'rep':
        return `${d?.shortAr ?? 'تدريب'} · المرحلة ${safeStep} من ${total}`;
      case 'walk_back':
        return 'العودة لموضع الاستعداد';
      case 'done':
        return `تم ${d?.labelAr ?? 'التدريب'} (${total}/${total})`;
      default:
        return 'جاهز';
    }
  }

  if (isKataId(workoutId)) {
    const k = getKataById(workoutId);
    const total = k?.totalSteps ?? 12;
    const safeStep = Math.max(1, Math.min(total, Math.floor(repCount) || 1));
    if (lang === 'en') {
      switch (phaseKey) {
        case 'walk_in':
          return 'Entering red training square';
        case 'pickup':
          return 'Opening bow (Rei) & Yoi';
        case 'rep':
          return `Move ${safeStep} of ${total}`;
        case 'putdown':
          return 'Returning to Yoi & closing bow';
        case 'walk_back':
          return 'Returning to starting mark';
        case 'done':
          return `${k?.nameEn ?? 'Kata'} complete (${total}/${total})`;
        default:
          return 'Ready';
      }
    }
    switch (phaseKey) {
      case 'walk_in':
        return 'دخول مربع التدريب الأحمر';
      case 'pickup':
        return 'تحية البداية (ري) ووضع يوي';
      case 'rep':
        return `الحركة ${safeStep} من ${total}`;
      case 'putdown':
        return 'الوقوف وتحية الختام';
      case 'walk_back':
        return 'الخروج والعودة لمكانه';
      case 'done':
        return `تمت ${k?.nameAr ?? 'الكاتا'} (${total}/${total})`;
      default:
        return 'جاهز';
    }
  }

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
  return Math.max(-0.5, Math.min(3.2, hipsZ));
}
