export type GenderGroup = 'female' | 'male';

export type AthleteId = '01' | '02' | '03' | '04' | '05' | '06' | '07' | '08' | '09' | '10';

export type ViewSelection = 'all' | AthleteId;

export type AthleteRigFamily = 'rocketbox' | 'dolores' | 'bip01' | 'rpm';

export type WorkoutId = 'dumbbell_curl' | 'barbell_curl' | 'pushup';

export type ControlMode = 'rotate' | 'pan';

export type CameraAngleId =
  | 'front'
  | 'three_quarter'
  | 'left'
  | 'back'
  | 'right'
  | 'upper'
  | 'face';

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
  phaseKey: WorkoutPhaseKey;
}

export interface AthleteDesignMeta {
  id: AthleteId;
  index: number;
  gender: GenderGroup;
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
}
