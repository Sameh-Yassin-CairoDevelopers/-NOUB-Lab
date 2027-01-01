import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Camera,
  ChevronLeft,
  ChevronRight,
  Dog,
  Dumbbell,
  Footprints,
  Home,
  Megaphone,
  Move,
  Pause,
  PawPrint,
  Play,
  RotateCcw,
  RotateCw,
  Shield,
  Sparkles,
  Square,
  Swords,
  User,
  Users,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AthleteId,
  CameraAngleId,
  ControlMode,
  DogDrillId,
  ViewSelection,
  WorkoutId,
  WorkoutStatus,
} from '../types/sports';
import { ATHLETE_DESIGNS } from '../sports/athleteCatalog';
import { DOG_DRILL_CATALOG, getDogDrillById, isDogDrillId } from '../sports/dogTrainingCatalog';
import { getKataById, isKataId, KATA_CATALOG } from '../sports/kataCatalog';
import {
  CAMERA_ANGLES,
  computeWorkoutPercent,
  getWorkoutPhaseLabel,
  SPEED_OPTIONS,
  WORKOUT_CATALOG,
} from '../sports/workoutRules';

interface CircularIconDockProps {
  lang: 'ar' | 'en';
  viewSelection: ViewSelection;
  onSelectView: (selection: ViewSelection) => void;
  controlMode: ControlMode;
  onChangeControlMode: (mode: ControlMode) => void;
  activeWorkout: WorkoutId | null;
  workoutPlaying: boolean;
  workoutSpeed: number;
  workoutStatus: WorkoutStatus;
  onStartWorkout: (id: WorkoutId) => void;
  onToggleWorkoutPlay: () => void;
  onReplayWorkout: () => void;
  onStopWorkout: () => void;
  onNextWorkout: () => void;
  onPrevWorkout: () => void;
  onChangeSpeed: (speed: number) => void;
  onSelectCameraAngle: (angle: CameraAngleId) => void;
  onZoom: (direction: 'in' | 'out') => void;
  dogsInKennel: boolean;
  onToggleKennels: () => void;
}

type CategoryMenu = 'dogs' | 'gym' | 'katas';

const circleBaseStyle: React.CSSProperties = {
  backgroundColor: 'color-mix(in srgb, var(--topbar-bg) 34%, transparent)',
  borderColor: 'color-mix(in srgb, var(--topbar-text) 24%, transparent)',
  color: 'var(--topbar-text)',
};

const activeCircleStyle: React.CSSProperties = {
  backgroundColor: 'rgba(255, 208, 0, 0.92)',
  borderColor: '#ffe97a',
  color: '#0b1320',
};

const DOG_DRILL_ICONS: Record<DogDrillId, React.ReactNode> = {
  dog_heel: <Footprints className="w-4 h-4" />,
  dog_sit_stay: <Shield className="w-4 h-4" />,
  dog_down_crawl: <ArrowDown className="w-4 h-4" />,
  dog_agility_jump: <Zap className="w-4 h-4" />,
  dog_play_speak: <Sparkles className="w-4 h-4" />,
  dog_recall: <Megaphone className="w-4 h-4" />,
};

const GYM_ICONS: Record<'dumbbell_curl' | 'barbell_curl' | 'pushup', React.ReactNode> = {
  dumbbell_curl: <Dumbbell className="w-4 h-4" />,
  barbell_curl: <Activity className="w-4 h-4" />,
  pushup: <ArrowUp className="w-4 h-4" />,
};

export const CircularIconDock: React.FC<CircularIconDockProps> = ({
  lang,
  viewSelection,
  onSelectView,
  controlMode,
  onChangeControlMode,
  activeWorkout,
  workoutPlaying,
  workoutSpeed,
  workoutStatus,
  onStartWorkout,
  onToggleWorkoutPlay,
  onReplayWorkout,
  onStopWorkout,
  onNextWorkout,
  onPrevWorkout,
  onChangeSpeed,
  onSelectCameraAngle,
  onZoom,
  dogsInKennel,
  onToggleKennels,
}) => {
  const isAr = lang === 'ar';
  const [openTrainer, setOpenTrainer] = useState<AthleteId | null>(null);
  const [openCategory, setOpenCategory] = useState<CategoryMenu | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  const dockRef = useRef<HTMLDivElement>(null);

  // Collapse cascading circular drawers cleanly when clicking outside on the canvas
  useEffect(() => {
    const onOutside = (e: PointerEvent) => {
      if (!dockRef.current) return;
      if (!dockRef.current.contains(e.target as Node)) {
        setOpenTrainer(null);
        setOpenCategory(null);
        setCameraOpen(false);
      }
    };
    window.addEventListener('pointerdown', onOutside);
    return () => window.removeEventListener('pointerdown', onOutside);
  }, []);

  const collapseAllMenus = () => {
    setOpenTrainer(null);
    setOpenCategory(null);
    setCameraOpen(false);
  };

  const handleClickAll = () => {
    onSelectView('all');
    collapseAllMenus();
  };

  const handleClickTrainer = (id: AthleteId) => {
    onSelectView(id);
    setCameraOpen(false);
    if (openTrainer === id) {
      setOpenTrainer(null);
      setOpenCategory(null);
    } else {
      setOpenTrainer(id);
      setOpenCategory(null);
    }
  };

  const handleClickCategory = (cat: CategoryMenu) => {
    setOpenCategory((prev) => (prev === cat ? null : cat));
  };

  const handlePickWorkout = (id: WorkoutId) => {
    onStartWorkout(id);
    // Auto-collapse cascading circular bars once a drill/exercise is picked
    collapseAllMenus();
  };

  const handlePickCamera = (angle: CameraAngleId) => {
    onSelectCameraAngle(angle);
    setCameraOpen(false);
  };

  const cycleSpeed = () => {
    const idx = SPEED_OPTIONS.findIndex((s) => Math.abs(s - workoutSpeed) < 0.05);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    onChangeSpeed(next);
  };

  const kenjiMeta = ATHLETE_DESIGNS[0];
  const mayaMeta = ATHLETE_DESIGNS[1];

  const activeDogMeta = getDogDrillById(activeWorkout);
  const activeKataMeta = getKataById(activeWorkout);
  const activeGymMeta = WORKOUT_CATALOG.find((w) => w.id === activeWorkout);

  const activeTitle = activeDogMeta
    ? isAr
      ? activeDogMeta.labelAr
      : activeDogMeta.labelEn
    : activeKataMeta
      ? isAr
        ? `${activeKataMeta.shortAr} · ${activeKataMeta.nameAr}`
        : `${activeKataMeta.shortEn} · ${activeKataMeta.nameEn}`
      : activeGymMeta
        ? isAr
          ? activeGymMeta.labelAr
          : activeGymMeta.labelEn
        : '';

  const activePhaseText =
    activeWorkout &&
    ((isKataId(activeWorkout) || isDogDrillId(activeWorkout)) &&
    (isAr ? workoutStatus.stepLabelAr : workoutStatus.stepLabelEn)
      ? isAr
        ? workoutStatus.stepLabelAr
        : workoutStatus.stepLabelEn
      : getWorkoutPhaseLabel(
          workoutStatus.phaseKey,
          activeWorkout,
          workoutStatus.repCount,
          lang,
        ));

  const pct = computeWorkoutPercent(workoutStatus.time, workoutStatus.duration);

  return (
    <>
      {/* Cascading Transparent Circular Icon Bar anchored directly below NOUB LAB */}
      <div
        ref={dockRef}
        className="pointer-events-auto flex items-start gap-2.5 select-none"
        style={{ color: 'var(--topbar-text)' }}
        aria-label={isAr ? 'شريط الأيقونات الدائري' : 'Circular icon toolbar'}
      >
        {/* Level 1: Primary Circular Strip (All 4, Kenji+Max, Maya+Luna, Camera) */}
        <div className="flex flex-col items-center gap-2">
          {/* All 4 Figures */}
          <div className="flex flex-col items-center gap-0.5">
            <button
              type="button"
              onClick={handleClickAll}
              title={isAr ? 'عرض الكل (كينجي ومايا وماكس ولونا)' : 'View All 4 (Kenji, Maya, Max & Luna)'}
              aria-label={isAr ? 'عرض الكل' : 'View All 4'}
              style={viewSelection === 'all' ? activeCircleStyle : circleBaseStyle}
              className="w-11 h-11 rounded-full border shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
            >
              <Users className="w-4.5 h-4.5" />
            </button>
            <span className="text-[10px] font-extrabold opacity-95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
              {isAr ? 'الكل' : 'All'}
            </span>
          </div>

          {/* Kenji + Max (#01) */}
          <div className="flex flex-col items-center gap-0.5">
            <button
              type="button"
              onClick={() => handleClickTrainer('01')}
              title={
                isAr
                  ? `${kenjiMeta.nameAr} و${kenjiMeta.dogNameAr} (${kenjiMeta.dogCoatAr})`
                  : `${kenjiMeta.nameEn} & ${kenjiMeta.dogNameEn} (${kenjiMeta.dogCoatEn})`
              }
              aria-label={isAr ? 'كينجي وماكس' : 'Kenji and Max'}
              style={
                viewSelection === '01' || openTrainer === '01'
                  ? activeCircleStyle
                  : {
                      ...circleBaseStyle,
                      borderColor: 'rgba(248, 113, 113, 0.55)',
                    }
              }
              className="relative w-11 h-11 rounded-full border shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
            >
              <User className="w-4.5 h-4.5" />
              <span
                className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full text-[8.5px] font-black flex items-center justify-center border border-white/40"
                style={{ backgroundColor: '#b91c1c', color: '#fff' }}
              >
                K
              </span>
            </button>
            <span className="text-[10px] font-extrabold opacity-95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] whitespace-nowrap">
              {isAr ? 'كينجي' : 'Kenji'}
            </span>
          </div>

          {/* Maya + Luna (#02) */}
          <div className="flex flex-col items-center gap-0.5">
            <button
              type="button"
              onClick={() => handleClickTrainer('02')}
              title={
                isAr
                  ? `${mayaMeta.nameAr} و${mayaMeta.dogNameAr} (${mayaMeta.dogCoatAr})`
                  : `${mayaMeta.nameEn} & ${mayaMeta.dogNameEn} (${mayaMeta.dogCoatEn})`
              }
              aria-label={isAr ? 'مايا ولونا' : 'Maya and Luna'}
              style={
                viewSelection === '02' || openTrainer === '02'
                  ? activeCircleStyle
                  : {
                      ...circleBaseStyle,
                      borderColor: 'rgba(45, 212, 191, 0.55)',
                    }
              }
              className="relative w-11 h-11 rounded-full border shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
            >
              <User className="w-4.5 h-4.5" />
              <span
                className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full text-[8.5px] font-black flex items-center justify-center border border-white/40"
                style={{ backgroundColor: '#0f766e', color: '#fff' }}
              >
                M
              </span>
            </button>
            <span className="text-[10px] font-extrabold opacity-95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] whitespace-nowrap">
              {isAr ? 'مايا' : 'Maya'}
            </span>
          </div>

          {/* Camera Circular Trigger */}
          <div className="flex flex-col items-center gap-0.5">
            <button
              type="button"
              onClick={() => {
                setOpenTrainer(null);
                setOpenCategory(null);
                setCameraOpen((v) => !v);
              }}
              title={isAr ? 'زوايا الكاميرا والتقريب' : 'Camera Angles & Zoom'}
              aria-label={isAr ? 'الكاميرا' : 'Camera'}
              style={cameraOpen ? activeCircleStyle : circleBaseStyle}
              className="w-11 h-11 rounded-full border shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
            >
              <Camera className="w-4.5 h-4.5" />
            </button>
            <span className="text-[10px] font-extrabold opacity-95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">
              {isAr ? 'كاميرا' : 'Cam'}
            </span>
          </div>

          {/* Dismiss Dogs to Kennels / Recall Dogs Circular Trigger */}
          <div className="flex flex-col items-center gap-0.5">
            <button
              type="button"
              onClick={() => {
                collapseAllMenus();
                onToggleKennels();
              }}
              title={
                dogsInKennel
                  ? isAr
                    ? 'استدعاء الكلاب من البيوت'
                    : 'Recall Dogs from Kennels'
                  : isAr
                    ? 'انصراف الكلاب للبيوت'
                    : 'Send Dogs to Kennels'
              }
              aria-label={
                dogsInKennel
                  ? isAr
                    ? 'استدعاء الكلاب'
                    : 'Recall dogs'
                  : isAr
                    ? 'انصراف للبيوت'
                    : 'Send dogs to houses'
              }
              style={dogsInKennel ? activeCircleStyle : circleBaseStyle}
              className="w-11 h-11 rounded-full border shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
            >
              <Home className="w-4.5 h-4.5" />
            </button>
            <span className="text-[10px] font-extrabold opacity-95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] whitespace-nowrap">
              {dogsInKennel ? (isAr ? 'استدعاء' : 'Recall') : isAr ? 'للبيت' : 'Kennel'}
            </span>
          </div>
        </div>

        {/* Level 2 (Trainer Categories): Pops out adjacent to Level 1 */}
        {openTrainer && (
          <div className="flex flex-col items-center gap-2 pt-9 animate-fadeIn">
            {/* Dog Training Category */}
            <div className="flex flex-col items-center gap-0.5">
              <button
                type="button"
                onClick={() => handleClickCategory('dogs')}
                title={
                  isAr
                    ? `تدريب الجيرمن (${openTrainer === '01' ? 'ماكس' : 'لونا'})`
                    : `German Shepherd Drills (${openTrainer === '01' ? 'Max' : 'Luna'})`
                }
                aria-label={isAr ? 'تدريب الكلب' : 'Dog Training'}
                style={openCategory === 'dogs' ? activeCircleStyle : circleBaseStyle}
                className="w-11 h-11 rounded-full border shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
              >
                <PawPrint className="w-4.5 h-4.5" />
              </button>
              <span className="text-[10px] font-extrabold opacity-95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] whitespace-nowrap">
                {isAr ? 'الكلاب' : 'K9'}
              </span>
            </div>

            {/* Fitness / Gym Workouts Category */}
            <div className="flex flex-col items-center gap-0.5">
              <button
                type="button"
                onClick={() => handleClickCategory('gym')}
                title={isAr ? 'تمارين اللياقة' : 'Fitness Workouts'}
                aria-label={isAr ? 'اللياقة' : 'Fitness'}
                style={openCategory === 'gym' ? activeCircleStyle : circleBaseStyle}
                className="w-11 h-11 rounded-full border shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
              >
                <Dumbbell className="w-4.5 h-4.5" />
              </button>
              <span className="text-[10px] font-extrabold opacity-95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] whitespace-nowrap">
                {isAr ? 'لياقة' : 'Gym'}
              </span>
            </div>

            {/* Kenji's 10 Katas Category */}
            {openTrainer === '01' && (
              <div className="flex flex-col items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => handleClickCategory('katas')}
                  title={isAr ? 'الكاتات العشر (كينجي)' : '10 Shotokan Katas (Kenji)'}
                  aria-label={isAr ? 'الكاتات' : 'Katas'}
                  style={openCategory === 'katas' ? activeCircleStyle : circleBaseStyle}
                  className="w-11 h-11 rounded-full border shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
                >
                  <Swords className="w-4.5 h-4.5" />
                </button>
                <span className="text-[10px] font-extrabold opacity-95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] whitespace-nowrap">
                  {isAr ? 'كاتات' : 'Katas'}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Level 3: Adjacent Circular Drill / Exercise Icons (auto-collapses upon pick) */}
        {openTrainer && openCategory === 'dogs' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-9">
            {DOG_DRILL_CATALOG.map((drill) => {
              const active = activeWorkout === drill.id;
              return (
                <div key={drill.id} className="flex flex-col items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => handlePickWorkout(drill.id)}
                    title={isAr ? drill.labelAr : drill.labelEn}
                    aria-label={isAr ? drill.labelAr : drill.labelEn}
                    style={active ? activeCircleStyle : circleBaseStyle}
                    className="w-11 h-11 rounded-full border shadow-lg flex items-center justify-center transition-transform hover:scale-110 active:scale-95"
                  >
                    {DOG_DRILL_ICONS[drill.id]}
                  </button>
                  <span className="text-[9.5px] font-extrabold opacity-95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] whitespace-nowrap">
                    {isAr ? drill.shortAr : drill.shortEn}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {openTrainer && openCategory === 'gym' && (
          <div className="flex flex-wrap items-center gap-2 pt-9">
            {WORKOUT_CATALOG.map((w) => {
              const active = activeWorkout === w.id;
              return (
                <div key={w.id} className="flex flex-col items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => handlePickWorkout(w.id)}
                    title={isAr ? w.labelAr : w.labelEn}
                    aria-label={isAr ? w.labelAr : w.labelEn}
                    style={active ? activeCircleStyle : circleBaseStyle}
                    className="w-11 h-11 rounded-full border shadow-lg flex items-center justify-center transition-transform hover:scale-110 active:scale-95"
                  >
                    {GYM_ICONS[w.id as 'dumbbell_curl' | 'barbell_curl' | 'pushup']}
                  </button>
                  <span className="text-[9.5px] font-extrabold opacity-95 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] whitespace-nowrap">
                    {isAr ? w.labelAr : w.labelEn}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {openTrainer === '01' && openCategory === 'katas' && (
          <div className="grid grid-cols-5 gap-1.5 pt-9">
            {KATA_CATALOG.map((k) => {
              const active = activeWorkout === k.id;
              return (
                <div key={k.id} className="flex flex-col items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => handlePickWorkout(k.id)}
                    title={isAr ? `${k.shortAr} — ${k.nameAr}` : `${k.shortEn} — ${k.nameEn}`}
                    aria-label={isAr ? k.nameAr : k.nameEn}
                    style={
                      active
                        ? {
                            backgroundColor: 'rgba(225, 29, 72, 0.92)',
                            borderColor: '#fda4af',
                            color: '#fff',
                          }
                        : circleBaseStyle
                    }
                    className="w-10 h-10 rounded-full border shadow-lg flex items-center justify-center font-mono text-xs font-extrabold transition-transform hover:scale-110 active:scale-95"
                  >
                    {k.number}
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {/* Camera Circular Flyout (adjacent to Camera circular trigger) */}
        {cameraOpen && (
          <div className="flex flex-col gap-2 pt-28">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeControlMode('rotate')}
                title={isAr ? 'تدوير حر' : 'Rotate Mode'}
                aria-label={isAr ? 'تدوير' : 'Rotate'}
                style={controlMode === 'rotate' ? activeCircleStyle : circleBaseStyle}
                className="w-9 h-9 rounded-full border shadow-md flex items-center justify-center"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onChangeControlMode('pan')}
                title={isAr ? 'تحريك حر' : 'Pan Mode'}
                aria-label={isAr ? 'تحريك' : 'Pan'}
                style={controlMode === 'pan' ? activeCircleStyle : circleBaseStyle}
                className="w-9 h-9 rounded-full border shadow-md flex items-center justify-center"
              >
                <Move className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onZoom('in')}
                title={isAr ? 'تقريب' : 'Zoom In'}
                aria-label={isAr ? 'تقريب' : 'Zoom In'}
                style={circleBaseStyle}
                className="w-9 h-9 rounded-full border shadow-md flex items-center justify-center hover:scale-105"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onZoom('out')}
                title={isAr ? 'إبعاد' : 'Zoom Out'}
                aria-label={isAr ? 'إبعاد' : 'Zoom Out'}
                style={circleBaseStyle}
                className="w-9 h-9 rounded-full border shadow-md flex items-center justify-center hover:scale-105"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {CAMERA_ANGLES.map((ang) => (
                <button
                  key={ang.id}
                  type="button"
                  onClick={() => handlePickCamera(ang.id)}
                  title={isAr ? ang.labelAr : ang.labelEn}
                  aria-label={isAr ? ang.labelAr : ang.labelEn}
                  style={circleBaseStyle}
                  className="w-10 h-10 rounded-full border shadow-md flex items-center justify-center text-[9.5px] font-bold hover:scale-105 transition-transform"
                >
                  {ang.id === 'dog_closeup' ? (
                    <Dog className="w-3.5 h-3.5" />
                  ) : ang.id === 'kennel' ? (
                    <Home className="w-3.5 h-3.5" />
                  ) : (
                    <span>{isAr ? ang.labelAr : ang.labelEn}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom-Center Simple Transparent Next / Prev Circular Stepper */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 pointer-events-auto flex flex-col items-center gap-1.5">
        {activeWorkout && activePhaseText && (
          <div className="flex flex-col items-center gap-1">
            <div
              style={{
                backgroundColor: 'color-mix(in srgb, var(--topbar-bg) 36%, transparent)',
                borderColor: 'color-mix(in srgb, var(--topbar-text) 20%, transparent)',
                color: 'var(--topbar-text)',
              }}
              className="px-3 py-1 rounded-full border text-[11px] font-bold flex items-center gap-2 whitespace-nowrap shadow"
            >
              <span className="text-amber-300">{activeTitle}</span>
              <span className="opacity-50">·</span>
              <span className="opacity-90">{activePhaseText}</span>
            </div>
            <div className="w-36 h-1 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-amber-400 transition-all duration-150"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-2" dir="ltr">
          {/* Previous Drill Button */}
          <button
            type="button"
            onClick={onPrevWorkout}
            title={isAr ? 'التمرين السابق' : 'Previous Drill'}
            aria-label={isAr ? 'السابق' : 'Previous'}
            style={circleBaseStyle}
            className="w-10 h-10 rounded-full border shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
          >
            <ChevronLeft className="w-4.5 h-4.5" />
          </button>

          {/* Play / Pause (or launch first shared K9 drill immediately!) */}
          <button
            type="button"
            onClick={() => {
              if (!activeWorkout) {
                onStartWorkout('dog_heel');
              } else {
                onToggleWorkoutPlay();
              }
            }}
            title={
              activeWorkout
                ? workoutPlaying
                  ? isAr
                    ? 'إيقاف مؤقت'
                    : 'Pause'
                  : isAr
                    ? 'استئناف'
                    : 'Play'
                : isAr
                  ? 'ابدأ تدريب الكلاب'
                  : 'Start K9 Training'
            }
            aria-label={isAr ? 'تشغيل أو إيقاف' : 'Play or pause'}
            style={activeWorkout && workoutPlaying ? activeCircleStyle : circleBaseStyle}
            className="w-11 h-11 rounded-full border shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
          >
            {activeWorkout && workoutPlaying ? (
              <Pause className="w-4.5 h-4.5" />
            ) : (
              <Play className="w-4.5 h-4.5 translate-x-[1px]" />
            )}
          </button>

          {/* Next Drill Button (نيكست) */}
          <button
            type="button"
            onClick={onNextWorkout}
            title={isAr ? 'التمرين التالي' : 'Next Drill'}
            aria-label={isAr ? 'التالي' : 'Next'}
            style={circleBaseStyle}
            className="w-10 h-10 rounded-full border shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
          >
            <ChevronRight className="w-4.5 h-4.5" />
          </button>

          {/* Secondary circular actions shown only during an active drill */}
          {activeWorkout && (
            <>
              <button
                type="button"
                onClick={cycleSpeed}
                title={isAr ? 'سرعة التنفيذ' : 'Playback Speed'}
                aria-label={isAr ? 'السرعة' : 'Speed'}
                style={circleBaseStyle}
                className="w-9 h-9 rounded-full border shadow-lg flex items-center justify-center font-mono text-[10px] font-extrabold hover:scale-105"
              >
                {workoutSpeed}x
              </button>
              <button
                type="button"
                onClick={onReplayWorkout}
                title={isAr ? 'إعادة التمرين' : 'Replay'}
                aria-label={isAr ? 'إعادة' : 'Replay'}
                style={circleBaseStyle}
                className="w-9 h-9 rounded-full border shadow-lg flex items-center justify-center hover:scale-105"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onStopWorkout}
                title={isAr ? 'إنهاء التمرين' : 'Stop'}
                aria-label={isAr ? 'إنهاء' : 'Stop'}
                style={{
                  ...circleBaseStyle,
                  borderColor: 'rgba(244, 63, 94, 0.5)',
                }}
                className="w-9 h-9 rounded-full border shadow-lg flex items-center justify-center text-rose-300 hover:scale-105"
              >
                <Square className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
};
