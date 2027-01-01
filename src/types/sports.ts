export type AthleteSex = 'female' | 'male';

export type AthleteId = '01' | '02';

export type DogVariantId = 'max' | 'luna';

export type ViewSelection = 'all' | AthleteId;

export type AthleteRigFamily = 'rocketbox' | 'dolores' | 'bip01' | 'rpm';

export type KataId =
  | 'kata_1'
  | 'kata_2'
  | 'kata_3'
  | 'kata_4'
  | 'kata_5'
  | 'kata_6'
  | 'kata_7'
  | 'kata_8'
  | 'kata_9'
  | 'kata_10';

export type DogDrillId =
  | 'dog_heel'
  | 'dog_sit_stay'
  | 'dog_down_crawl'
  | 'dog_agility_jump'
  | 'dog_play_speak'
  | 'dog_recall';

export type WorkoutId =
  | 'dumbbell_curl'
  | 'barbell_curl'
  | 'pushup'
  | KataId
  | DogDrillId;

export type ControlMode = 'rotate' | 'pan';

export type CameraAngleId =
  | 'front'
  | 'three_quarter'
  | 'left'
  | 'back'
  | 'right'
  | 'upper'
  | 'face'
  | 'dog_closeup'
  | 'kennel'
  | 'dojo_wide';

export type WorkoutPhaseKey =
  | 'idle'
  | 'walk_in'
  | 'pickup'
  | 'rep'
  | 'putdown'
  | 'walk_back'
  | 'done';

export interface WorkoutStatus {
  active: boolean;
  finished: boolean;
  time: number;
  duration: number;
  repCount: number;
  totalSteps?: number;
  stepLabelAr?: string;
  stepLabelEn?: string;
  phaseKey: WorkoutPhaseKey;
}

export interface AthleteDesignMeta {
  id: AthleteId;
  index: number;
  sex: AthleteSex;
  family: AthleteRigFamily;
  modelUrl: string;
  nameAr: string;
  nameEn: string;
  sportAr: string;
  sportEn: string;
  archetypeAr: string;
  archetypeEn: string;
  targetHeightM: number;
  yellowHex: string;
  stripeHex: string;
  dogId: DogVariantId;
  dogNameAr: string;
  dogNameEn: string;
  dogCoatType: 'short' | 'long';
  dogCoatAr: string;
  dogCoatEn: string;
  dogAgeMonths: number;
  dogShoulderHeightM: number;
  dogCollarHex: string;
}
