import { DogDrillId, WorkoutId } from '../types/sports';
import { KATA_CATALOG } from './kataCatalog';

export interface DogDrillMeta {
  id: DogDrillId;
  index: number;
  labelAr: string;
  labelEn: string;
  shortAr: string;
  shortEn: string;
  duration: number;
  totalSteps: number;
}

export const DOG_DRILL_CATALOG: DogDrillMeta[] = [
  {
    id: 'dog_heel',
    index: 1,
    labelAr: 'مشية الجانب والطاعة',
    labelEn: 'Heel & Obedience Walk',
    shortAr: 'مشية',
    shortEn: 'Heel',
    duration: 10.6,
    totalSteps: 4,
  },
  {
    id: 'dog_sit_stay',
    index: 2,
    labelAr: 'أمر الجلوس والثبات',
    labelEn: 'Sit, Stay & Praise',
    shortAr: 'جلوس',
    shortEn: 'Sit',
    duration: 9.8,
    totalSteps: 4,
  },
  {
    id: 'dog_down_crawl',
    index: 3,
    labelAr: 'الانبطاح والزحف التكتيكي',
    labelEn: 'Down & Tactical Crawl',
    shortAr: 'زحف',
    shortEn: 'Crawl',
    duration: 10.8,
    totalSteps: 4,
  },
  {
    id: 'dog_agility_jump',
    index: 4,
    labelAr: 'الوثب واجتياز الحاجز',
    labelEn: 'Agility Hurdle Jump',
    shortAr: 'وثب',
    shortEn: 'Jump',
    duration: 10.2,
    totalSteps: 4,
  },
  {
    id: 'dog_play_speak',
    index: 5,
    labelAr: 'اللعب والانحناء والنداء',
    labelEn: 'Play Bow & Speak',
    shortAr: 'لعب',
    shortEn: 'Play',
    duration: 9.6,
    totalSteps: 4,
  },
  {
    id: 'dog_recall',
    index: 6,
    labelAr: 'الاستدعاء السريع',
    labelEn: 'Fast Front-Recall',
    shortAr: 'استدعاء',
    shortEn: 'Recall',
    duration: 10.0,
    totalSteps: 4,
  },
];

export function isDogDrillId(id: WorkoutId | null | undefined): id is DogDrillId {
  return Boolean(id && id.startsWith('dog_'));
}

export function getDogDrillById(id: WorkoutId | null | undefined): DogDrillMeta | undefined {
  if (!id || !isDogDrillId(id)) return undefined;
  return DOG_DRILL_CATALOG.find((d) => d.id === id);
}

const GYM_IDS: WorkoutId[] = ['dumbbell_curl', 'barbell_curl', 'pushup'];

/**
 * Cycles cleanly to the next drill/kata/workout inside the same training category
 * (supports the quick Next / Prev buttons).
 */
export function getAdjacentWorkoutId(
  current: WorkoutId | null,
  direction: 1 | -1,
  allowKatas: boolean,
): WorkoutId {
  const dogIds: WorkoutId[] = DOG_DRILL_CATALOG.map((d) => d.id);
  const kataIds: WorkoutId[] = KATA_CATALOG.map((k) => k.id);

  if (!current) {
    return dogIds[0];
  }

  let pool: WorkoutId[] = dogIds;
  if (isDogDrillId(current)) {
    pool = dogIds;
  } else if (current.startsWith('kata_') && allowKatas) {
    pool = kataIds;
  } else if (GYM_IDS.includes(current)) {
    pool = GYM_IDS;
  }

  const idx = pool.indexOf(current);
  if (idx < 0) return pool[0];
  const nextIdx = (idx + direction + pool.length) % pool.length;
  return pool[nextIdx];
}
