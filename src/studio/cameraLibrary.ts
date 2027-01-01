/**
 * Expanded Broadcast Camera Library (28 distinct shots) for NOUB Studio.
 *
 * Covers every required television & commercial framing mode:
 * Establishing, Host framings, Dialogue, Cinematic angles, Product shots,
 * Motion moves (Dolly, Push-in, Pull-back, Pan, Tilt, Tracking, Wide-to-Close),
 * plus Split-Screen & Presenter-with-Graphics framing and Fixed-Camera/Moving-Presenter mode.
 */

import type { ActiveStudioSetId, CameraMotionId, CameraShotId } from '../types/studio';

export type CameraCategoryId =
  | 'establishing'
  | 'host'
  | 'dialogue'
  | 'cinematic'
  | 'product'
  | 'motion';

export type CameraDirectionMode = 'camera_driven' | 'fixed_camera_moving_presenter';

export type ExtendedCameraShotId =
  | 'wide_establishing'
  | 'medium_shot'
  | 'medium_closeup'
  | 'closeup'
  | 'extreme_closeup'
  | 'two_shot'
  | 'ots_left'
  | 'ots_right'
  | 'side_angle_left'
  | 'side_angle_right'
  | 'three_quarter_left'
  | 'three_quarter_right'
  | 'profile_left'
  | 'profile_right'
  | 'front_presenter'
  | 'push_in'
  | 'pull_back'
  | 'slow_dolly'
  | 'pan_left'
  | 'pan_right'
  | 'tilt_up'
  | 'tilt_down'
  | 'tracking_shot'
  | 'static_interview'
  | 'product_focus'
  | 'split_screen'
  | 'presenter_gfx'
  | 'product_reveal'
  | 'wide_to_close'
  | 'reaction_shot';

export interface CameraLibraryShot {
  id: ExtendedCameraShotId;
  category: CameraCategoryId;
  labelAr: string;
  labelEn: string;
  baseShotId: CameraShotId;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  defaultDurationSec: number;
  defaultSpeed: number; // 0.3..1.8
  defaultTransition: CameraMotionId;
  /** Motion drift applied smoothly over progress 0..1 */
  driftEndPosition?: [number, number, number];
  driftEndTarget?: [number, number, number];
  /** Visual framing hint for Split Screen / Presenter with Graphics HUD */
  framingOverlay?: 'none' | 'split_screen' | 'presenter_gfx' | 'product_spotlight';
  isFixedCameraCandidate?: boolean;
}

export const CAMERA_CATEGORIES: { id: CameraCategoryId; labelAr: string; labelEn: string }[] = [
  { id: 'establishing', labelAr: 'تأسيسية وعامة', labelEn: 'Establishing' },
  { id: 'host', labelAr: 'المذيع والتقديم', labelEn: 'Presenter' },
  { id: 'dialogue', labelAr: 'حوار وثنائية', labelEn: 'Dialogue' },
  { id: 'cinematic', labelAr: 'زوايا سينمائية', labelEn: 'Angles' },
  { id: 'product', labelAr: 'المنتج والإعلان', labelEn: 'Product & Ads' },
  { id: 'motion', labelAr: 'حركات كاميرا', labelEn: 'Moves' },
];

export const CAMERA_LIBRARY_SHOTS: CameraLibraryShot[] = [
  // 1-3: Establishing
  {
    id: 'wide_establishing',
    category: 'establishing',
    labelAr: 'لقطة عامة تأسيسية',
    labelEn: 'Wide Establishing',
    baseShotId: 'wide',
    position: [0, 1.88, 5.2],
    target: [0, 1.15, -0.35],
    fov: 38,
    defaultDurationSec: 5.5,
    defaultSpeed: 0.7,
    defaultTransition: 'smooth',
    isFixedCameraCandidate: true,
  },
  {
    id: 'static_interview',
    category: 'establishing',
    labelAr: 'لقطة حوار ثابتة',
    labelEn: 'Static Interview',
    baseShotId: 'twoShotTight',
    position: [0, 1.48, 3.65],
    target: [0, 1.24, -0.1],
    fov: 34,
    defaultDurationSec: 6.5,
    defaultSpeed: 0.5,
    defaultTransition: 'cut',
    isFixedCameraCandidate: true,
  },
  {
    id: 'presenter_gfx',
    category: 'establishing',
    labelAr: 'مذيع مع خلفية جرافيك',
    labelEn: 'Presenter w/ Graphics',
    baseShotId: 'hostA',
    position: [-1.18, 1.44, 3.05],
    target: [-0.22, 1.28, -0.25],
    fov: 35,
    defaultDurationSec: 6.0,
    defaultSpeed: 0.65,
    defaultTransition: 'smooth',
    framingOverlay: 'presenter_gfx',
    isFixedCameraCandidate: true,
  },

  // 4-9: Host / Presenter
  {
    id: 'front_presenter',
    category: 'host',
    labelAr: 'مباشر أمامي للمقدم',
    labelEn: 'Front Presenter Shot',
    baseShotId: 'hostA',
    position: [-0.74, 1.42, 2.38],
    target: [-0.74, 1.26, -0.12],
    fov: 32,
    defaultDurationSec: 5.5,
    defaultSpeed: 0.7,
    defaultTransition: 'cut',
    isFixedCameraCandidate: true,
  },
  {
    id: 'medium_shot',
    category: 'host',
    labelAr: 'لقطة متوسطة (MS)',
    labelEn: 'Medium Shot',
    baseShotId: 'hostA',
    position: [-0.82, 1.44, 2.86],
    target: [-0.72, 1.22, -0.1],
    fov: 34,
    defaultDurationSec: 5.0,
    defaultSpeed: 0.75,
    defaultTransition: 'smooth',
    isFixedCameraCandidate: true,
  },
  {
    id: 'medium_closeup',
    category: 'host',
    labelAr: 'لقطة قريبة متوسطة (MCU)',
    labelEn: 'Medium Close-up',
    baseShotId: 'hostA',
    position: [-0.7, 1.4, 2.02],
    target: [-0.74, 1.32, -0.1],
    fov: 30,
    defaultDurationSec: 4.8,
    defaultSpeed: 0.8,
    defaultTransition: 'smooth',
  },
  {
    id: 'closeup',
    category: 'host',
    labelAr: 'لقطة قريبة (CU)',
    labelEn: 'Close-up',
    baseShotId: 'hostA',
    position: [-0.72, 1.39, 1.48],
    target: [-0.74, 1.35, -0.1],
    fov: 28,
    defaultDurationSec: 4.0,
    defaultSpeed: 0.85,
    defaultTransition: 'smooth',
  },
  {
    id: 'extreme_closeup',
    category: 'host',
    labelAr: 'لقطة شديدة القرب (ECU)',
    labelEn: 'Extreme Close-up',
    baseShotId: 'hostA',
    position: [-0.74, 1.39, 1.12],
    target: [-0.74, 1.36, -0.1],
    fov: 24,
    defaultDurationSec: 3.0,
    defaultSpeed: 0.9,
    defaultTransition: 'cut',
  },
  {
    id: 'reaction_shot',
    category: 'host',
    labelAr: 'لقطة رد فعل (Reaction)',
    labelEn: 'Reaction Shot',
    baseShotId: 'hostB',
    position: [0.68, 1.4, 1.92],
    target: [0.74, 1.33, -0.12],
    fov: 29,
    defaultDurationSec: 2.8,
    defaultSpeed: 0.9,
    defaultTransition: 'cut',
  },

  // 10-13: Dialogue
  {
    id: 'two_shot',
    category: 'dialogue',
    labelAr: 'لقطة ثنائية (Two Shot)',
    labelEn: 'Two Shot',
    baseShotId: 'twoShotTight',
    position: [0.0, 1.5, 3.4],
    target: [0, 1.24, -0.12],
    fov: 35,
    defaultDurationSec: 6.0,
    defaultSpeed: 0.7,
    defaultTransition: 'smooth',
    isFixedCameraCandidate: true,
  },
  {
    id: 'ots_left',
    category: 'dialogue',
    labelAr: 'فوق الكتف (يسار)',
    labelEn: 'Over-the-Shoulder L',
    baseShotId: 'otsA',
    position: [1.32, 1.46, 1.65],
    target: [-0.72, 1.31, -0.15],
    fov: 32,
    defaultDurationSec: 4.5,
    defaultSpeed: 0.85,
    defaultTransition: 'smooth',
  },
  {
    id: 'ots_right',
    category: 'dialogue',
    labelAr: 'فوق الكتف (يمين)',
    labelEn: 'Over-the-Shoulder R',
    baseShotId: 'otsB',
    position: [-1.32, 1.46, 1.65],
    target: [0.72, 1.31, -0.15],
    fov: 32,
    defaultDurationSec: 4.5,
    defaultSpeed: 0.85,
    defaultTransition: 'smooth',
  },
  {
    id: 'split_screen',
    category: 'dialogue',
    labelAr: 'شاشة مقسمة (Split)',
    labelEn: 'Split Screen Frame',
    baseShotId: 'twoShotTight',
    position: [0, 1.46, 3.25],
    target: [0, 1.28, -0.12],
    fov: 36,
    defaultDurationSec: 6.0,
    defaultSpeed: 0.75,
    defaultTransition: 'cut',
    framingOverlay: 'split_screen',
  },

  // 14-19: Cinematic Angles
  {
    id: 'three_quarter_left',
    category: 'cinematic',
    labelAr: 'ثلاثة أرباع (يسار)',
    labelEn: 'Three-Quarter Left',
    baseShotId: 'hero',
    position: [-1.92, 1.46, 2.38],
    target: [-0.62, 1.28, -0.12],
    fov: 33,
    defaultDurationSec: 5.0,
    defaultSpeed: 0.75,
    defaultTransition: 'smooth',
  },
  {
    id: 'three_quarter_right',
    category: 'cinematic',
    labelAr: 'ثلاثة أرباع (يمين)',
    labelEn: 'Three-Quarter Right',
    baseShotId: 'hero',
    position: [1.92, 1.46, 2.38],
    target: [0.62, 1.28, -0.12],
    fov: 33,
    defaultDurationSec: 5.0,
    defaultSpeed: 0.75,
    defaultTransition: 'smooth',
  },
  {
    id: 'side_angle_left',
    category: 'cinematic',
    labelAr: 'زاوية جانبية (يسار)',
    labelEn: 'Side Angle Left',
    baseShotId: 'hostA',
    position: [-2.68, 1.45, 1.25],
    target: [-0.45, 1.28, -0.12],
    fov: 34,
    defaultDurationSec: 4.5,
    defaultSpeed: 0.8,
    defaultTransition: 'smooth',
  },
  {
    id: 'side_angle_right',
    category: 'cinematic',
    labelAr: 'زاوية جانبية (يمين)',
    labelEn: 'Side Angle Right',
    baseShotId: 'hostB',
    position: [2.68, 1.45, 1.25],
    target: [0.45, 1.28, -0.12],
    fov: 34,
    defaultDurationSec: 4.5,
    defaultSpeed: 0.8,
    defaultTransition: 'smooth',
  },
  {
    id: 'profile_left',
    category: 'cinematic',
    labelAr: 'بروفايل جانبي (يسار)',
    labelEn: 'Profile Left',
    baseShotId: 'hostA',
    position: [-2.42, 1.42, -0.02],
    target: [-0.74, 1.33, -0.12],
    fov: 30,
    defaultDurationSec: 3.8,
    defaultSpeed: 0.8,
    defaultTransition: 'smooth',
  },
  {
    id: 'profile_right',
    category: 'cinematic',
    labelAr: 'بروفايل جانبي (يمين)',
    labelEn: 'Profile Right',
    baseShotId: 'hostB',
    position: [2.42, 1.42, -0.02],
    target: [0.74, 1.33, -0.12],
    fov: 30,
    defaultDurationSec: 3.8,
    defaultSpeed: 0.8,
    defaultTransition: 'smooth',
  },

  // 20-21: Product & Commercial
  {
    id: 'product_focus',
    category: 'product',
    labelAr: 'تركيز على المنتج',
    labelEn: 'Product Focus',
    baseShotId: 'hero',
    position: [-1.46, 1.32, 1.88],
    target: [-1.46, 1.05, 0.14],
    fov: 30,
    defaultDurationSec: 4.5,
    defaultSpeed: 0.75,
    defaultTransition: 'smooth',
    framingOverlay: 'product_spotlight',
  },
  {
    id: 'product_reveal',
    category: 'product',
    labelAr: 'كشف درامي للمنتج',
    labelEn: 'Product Reveal',
    baseShotId: 'wide',
    position: [-2.35, 1.65, 2.75],
    target: [-1.46, 1.05, 0.14],
    fov: 35,
    defaultDurationSec: 5.0,
    defaultSpeed: 0.9,
    defaultTransition: 'zoomIn',
    driftEndPosition: [-1.38, 1.24, 1.62],
    driftEndTarget: [-1.46, 1.06, 0.14],
    framingOverlay: 'product_spotlight',
  },

  // 22-30: Cinematic Camera Motions
  {
    id: 'push_in',
    category: 'motion',
    labelAr: 'دخول تدريجي (Push-in)',
    labelEn: 'Push-in',
    baseShotId: 'hostA',
    position: [-0.74, 1.44, 3.15],
    target: [-0.74, 1.3, -0.12],
    fov: 34,
    defaultDurationSec: 5.5,
    defaultSpeed: 0.8,
    defaultTransition: 'zoomIn',
    driftEndPosition: [-0.74, 1.39, 1.72],
    driftEndTarget: [-0.74, 1.34, -0.12],
  },
  {
    id: 'pull_back',
    category: 'motion',
    labelAr: 'انسحاب تدريجي (Pull-back)',
    labelEn: 'Pull-back',
    baseShotId: 'wide',
    position: [0, 1.44, 2.35],
    target: [0, 1.28, -0.12],
    fov: 34,
    defaultDurationSec: 5.5,
    defaultSpeed: 0.78,
    defaultTransition: 'zoomOut',
    driftEndPosition: [0, 1.92, 5.25],
    driftEndTarget: [0, 1.15, -0.35],
  },
  {
    id: 'slow_dolly',
    category: 'motion',
    labelAr: 'دولي بطيء (Slow Dolly)',
    labelEn: 'Slow Dolly',
    baseShotId: 'hero',
    position: [-1.9, 1.54, 3.65],
    target: [0, 1.22, -0.2],
    fov: 35,
    defaultDurationSec: 6.5,
    defaultSpeed: 0.65,
    defaultTransition: 'orbitSlow',
    driftEndPosition: [1.65, 1.52, 3.45],
    driftEndTarget: [0, 1.22, -0.2],
  },
  {
    id: 'pan_left',
    category: 'motion',
    labelAr: 'بان يسار (Pan Left)',
    labelEn: 'Pan Left',
    baseShotId: 'wide',
    position: [0.3, 1.52, 3.85],
    target: [1.25, 1.22, -0.2],
    fov: 36,
    defaultDurationSec: 5.0,
    defaultSpeed: 0.7,
    defaultTransition: 'smooth',
    driftEndPosition: [0.3, 1.52, 3.85],
    driftEndTarget: [-1.15, 1.22, -0.2],
  },
  {
    id: 'pan_right',
    category: 'motion',
    labelAr: 'بان يمين (Pan Right)',
    labelEn: 'Pan Right',
    baseShotId: 'wide',
    position: [-0.3, 1.52, 3.85],
    target: [-1.25, 1.22, -0.2],
    fov: 36,
    defaultDurationSec: 5.0,
    defaultSpeed: 0.7,
    defaultTransition: 'smooth',
    driftEndPosition: [-0.3, 1.52, 3.85],
    driftEndTarget: [1.15, 1.22, -0.2],
  },
  {
    id: 'tilt_up',
    category: 'motion',
    labelAr: 'تيلت لأعلى (Tilt Up)',
    labelEn: 'Tilt Up',
    baseShotId: 'hero',
    position: [0, 1.38, 3.6],
    target: [0, 0.72, -0.15],
    fov: 36,
    defaultDurationSec: 4.5,
    defaultSpeed: 0.72,
    defaultTransition: 'smooth',
    driftEndPosition: [0, 1.48, 3.6],
    driftEndTarget: [0, 1.48, -0.15],
  },
  {
    id: 'tilt_down',
    category: 'motion',
    labelAr: 'تيلت لأسفل (Tilt Down)',
    labelEn: 'Tilt Down',
    baseShotId: 'hero',
    position: [0, 1.62, 3.6],
    target: [0, 1.85, -0.25],
    fov: 36,
    defaultDurationSec: 4.5,
    defaultSpeed: 0.72,
    defaultTransition: 'smooth',
    driftEndPosition: [0, 1.44, 3.6],
    driftEndTarget: [0, 1.05, 0.05],
  },
  {
    id: 'tracking_shot',
    category: 'motion',
    labelAr: 'لقطة تتبع (Tracking)',
    labelEn: 'Tracking Shot',
    baseShotId: 'hero',
    position: [-1.6, 1.48, 2.9],
    target: [-0.8, 1.26, -0.1],
    fov: 34,
    defaultDurationSec: 6.0,
    defaultSpeed: 0.85,
    defaultTransition: 'smooth',
    driftEndPosition: [1.6, 1.48, 2.9],
    driftEndTarget: [0.8, 1.26, -0.1],
  },
  {
    id: 'wide_to_close',
    category: 'motion',
    labelAr: 'انتقال عام إلى قريب',
    labelEn: 'Wide-to-Close',
    baseShotId: 'wide',
    position: [0, 1.84, 4.95],
    target: [-0.3, 1.18, -0.2],
    fov: 38,
    defaultDurationSec: 6.0,
    defaultSpeed: 0.9,
    defaultTransition: 'zoomIn',
    driftEndPosition: [-0.72, 1.39, 1.72],
    driftEndTarget: [-0.74, 1.33, -0.12],
  },
];

export interface SavedCameraBookmark {
  id: string;
  name: string;
  setId: ActiveStudioSetId;
  shotId: ExtendedCameraShotId;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  durationSec: number;
  speed: number;
  transition: CameraMotionId;
  createdAt: string;
}

const BOOKMARKS_KEY = 'noub_studio_camera_bookmarks_v1';

export function getCameraLibraryShot(id: ExtendedCameraShotId): CameraLibraryShot {
  return CAMERA_LIBRARY_SHOTS.find((s) => s.id === id) ?? CAMERA_LIBRARY_SHOTS[0];
}

export function getCameraLibraryByCategory(category: CameraCategoryId | 'all'): CameraLibraryShot[] {
  if (category === 'all') return CAMERA_LIBRARY_SHOTS;
  return CAMERA_LIBRARY_SHOTS.filter((s) => s.category === category);
}

/**
 * Evaluates the smooth interpolated camera pose along a shot's optional drift curve.
 */
export function evaluateCameraShotPose(
  shot: CameraLibraryShot,
  progress01: number,
): { position: [number, number, number]; target: [number, number, number]; fov: number } {
  const p = Math.max(0, Math.min(1, progress01));
  const ease = p * p * (3 - 2 * p);
  if (!shot.driftEndPosition || !shot.driftEndTarget) {
    return {
      position: [...shot.position] as [number, number, number],
      target: [...shot.target] as [number, number, number],
      fov: shot.fov,
    };
  }
  return {
    position: [
      shot.position[0] + (shot.driftEndPosition[0] - shot.position[0]) * ease,
      shot.position[1] + (shot.driftEndPosition[1] - shot.position[1]) * ease,
      shot.position[2] + (shot.driftEndPosition[2] - shot.position[2]) * ease,
    ],
    target: [
      shot.target[0] + (shot.driftEndTarget[0] - shot.target[0]) * ease,
      shot.target[1] + (shot.driftEndTarget[1] - shot.target[1]) * ease,
      shot.target[2] + (shot.driftEndTarget[2] - shot.target[2]) * ease,
    ],
    fov: shot.fov,
  };
}

export function loadSavedCameraBookmarks(): SavedCameraBookmark[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCameraBookmark(bookmark: Omit<SavedCameraBookmark, 'id' | 'createdAt'>): SavedCameraBookmark {
  const next: SavedCameraBookmark = {
    ...bookmark,
    id: `cam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
  };
  const all = [next, ...loadSavedCameraBookmarks()].slice(0, 40);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(all));
  }
  return next;
}

export function deleteCameraBookmark(id: string): SavedCameraBookmark[] {
  const next = loadSavedCameraBookmarks().filter((b) => b.id !== id);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
  }
  return next;
}
