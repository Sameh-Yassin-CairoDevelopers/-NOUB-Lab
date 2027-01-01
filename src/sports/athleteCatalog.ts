import { AthleteDesignMeta, AthleteId, ViewSelection } from '../types/sports';
import { assetUrl } from '../utils/assetUrl';

export const ATHLETE_DESIGNS: AthleteDesignMeta[] = [
  {
    id: '01',
    index: 0,
    sex: 'male',
    family: 'bip01',
    modelUrl: assetUrl('models/athletes_male/01_kenji.glb'),
    nameAr: 'كينجي',
    nameEn: 'Kenji',
    sportAr: 'مدرب كلاب محترف · لياقة وكونغ فو',
    sportEn: 'Pro K9 Trainer · Fitness & Kung Fu',
    archetypeAr: 'تدريب الجيرمن شيبرد والكاتات العشر المعتمدة',
    archetypeEn: 'K9 German Shepherd Training & 10 Katas',
    targetHeightM: 1.8,
    yellowHex: '#FFD000',
    stripeHex: '#0A0D12',
    dogId: 'max',
    dogNameAr: 'ماكس',
    dogNameEn: 'Max',
    dogCoatType: 'short',
    dogCoatAr: 'شورت هير · ٩ شهور',
    dogCoatEn: 'Short-Haired · 9 Mo',
    dogAgeMonths: 9,
    dogShoulderHeightM: 0.58,
    dogCollarHex: '#b91c1c',
  },
  {
    id: '02',
    index: 1,
    sex: 'female',
    family: 'bip01',
    modelUrl: assetUrl('models/athletes/02_mia.glb'),
    nameAr: 'مايا',
    nameEn: 'Maya',
    sportAr: 'مدربة كلاب محترفة · لياقة ورشاقة',
    sportEn: 'Pro K9 Trainer · Fitness & Agility',
    archetypeAr: 'تدريب الجيرمن شيبرد واللياقة الحركية',
    archetypeEn: 'K9 German Shepherd Training & Agility',
    targetHeightM: 1.7,
    yellowHex: '#FFD000',
    stripeHex: '#0A0D12',
    dogId: 'luna',
    dogNameAr: 'لونا',
    dogNameEn: 'Luna',
    dogCoatType: 'long',
    dogCoatAr: 'لونج هير · ٩ شهور',
    dogCoatEn: 'Long-Haired · 9 Mo',
    dogAgeMonths: 9,
    dogShoulderHeightM: 0.54,
    dogCollarHex: '#0f766e',
  },
];

export function getAthleteById(id: AthleteId): AthleteDesignMeta | undefined {
  return ATHLETE_DESIGNS.find((a) => a.id === id);
}

export interface AthleteSlotTransform {
  x: number;
  z: number;
  yaw: number;
  visible: boolean;
}

export function getAthleteSlotTransform(
  id: AthleteId,
  viewSelection: ViewSelection,
): AthleteSlotTransform {
  const meta = getAthleteById(id);
  if (!meta) {
    return { x: 0, z: 0, yaw: 0, visible: true };
  }

  if (viewSelection === 'all') {
    // Wide 4-character stage: Kenji (-0.86) + Max (-1.54), Maya (+0.86) + Luna (+1.54)
    const sign = meta.index === 0 ? -1 : 1;
    return {
      x: sign * 0.86,
      z: 0,
      yaw: -sign * 0.08,
      visible: true,
    };
  }

  if (viewSelection === id) {
    // Solo view keeps Trainer slightly to one side so Trainer & German Shepherd pair sit centered together
    return {
      x: -0.28,
      z: 0,
      yaw: 0.06,
      visible: true,
    };
  }

  return { x: 0, z: 0, yaw: 0, visible: false };
}

/**
 * Local offset of each trainer's 9-month German Shepherd relative to the trainer's slotGroup.
 */
export function getDogHeelRestOffset(
  id: AthleteId,
  viewSelection: ViewSelection,
): { x: number; z: number; yaw: number } {
  if (viewSelection === 'all') {
    // Stand naturally at each trainer's outer flank so all 4 characters form a balanced quartet
    const side = id === '01' ? -1 : 1;
    return {
      x: side * 0.64,
      z: 0.08,
      yaw: -side * 0.14,
    };
  }

  // Solo view places the German Shepherd clearly beside the trainer toward +X center
  return {
    x: 0.66,
    z: 0.08,
    yaw: -0.1,
  };
}
