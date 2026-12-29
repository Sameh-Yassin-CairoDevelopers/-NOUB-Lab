import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  Move,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Square,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CameraAngleId,
  ControlMode,
  GenderGroup,
  ViewSelection,
  WorkoutId,
  WorkoutStatus,
} from '../types/sports';
import { getAthletesByGender } from '../sports/athleteCatalog';
import {
  CAMERA_ANGLES,
  formatRepProgress,
  getWorkoutPhaseLabel,
  SPEED_OPTIONS,
  WORKOUT_CATALOG,
} from '../sports/workoutRules';

interface SideMenuPanelProps {
  open: boolean;
  onToggleOpen: () => void;
  lang: 'ar' | 'en';
  gender: GenderGroup;
  onChangeGender: (gender: GenderGroup) => void;
  viewSelection: ViewSelection;
  onSelectView: (selection: ViewSelection) => void;
  controlMode: ControlMode;
  onChangeControlMode: (mode: ControlMode) => void;
  activeWorkout: WorkoutId | null;
  workoutPlaying: boolean;
  workoutFollowCam: boolean;
  workoutSpeed: number;
  workoutStatus: WorkoutStatus;
  onStartWorkout: (id: WorkoutId) => void;
  onToggleWorkoutPlay: () => void;
  onReplayWorkout: () => void;
  onStopWorkout: () => void;
  onToggleFollowCam: () => void;
  onChangeSpeed: (speed: number) => void;
  onSelectCameraAngle: (angle: CameraAngleId) => void;
  onZoom: (direction: 'in' | 'out') => void;
}

const glassSurfaceStyle: React.CSSProperties = {
  backgroundColor: 'color-mix(in srgb, var(--topbar-bg) 56%, transparent)',
  borderColor: 'var(--topbar-border)',
  color: 'var(--topbar-text)',
};

export const SideMenuPanel: React.FC<SideMenuPanelProps> = ({
  open,
  onToggleOpen,
  lang,
  gender,
  onChangeGender,
  viewSelection,
  onSelectView,
  controlMode,
  onChangeControlMode,
  activeWorkout,
  workoutPlaying,
  workoutFollowCam,
  workoutSpeed,
  workoutStatus,
  onStartWorkout,
  onToggleWorkoutPlay,
  onReplayWorkout,
  onStopWorkout,
  onToggleFollowCam,
  onChangeSpeed,
  onSelectCameraAngle,
  onZoom,
}) => {
  const isAr = lang === 'ar';
  const [secDesigns, setSecDesigns] = useState(true);
  const [secWorkouts, setSecWorkouts] = useState(false);
  const [secCamera, setSecCamera] = useState(false);

  const designs = getAthletesByGender(gender);
  const selectedMeta =
    viewSelection === 'all' ? null : designs.find((a) => a.id === viewSelection) ?? null;

  const groupLabel = isAr
    ? gender === 'female'
      ? '١٠ تصاميم نسائية'
      : '١٠ تصاميم رجالية'
    : gender === 'female'
      ? '10 Female Designs'
      : '10 Male Designs';

  return (
    <aside
      className="pointer-events-auto w-[252px] sm:w-[270px] flex flex-col gap-1.5"
      aria-label={isAr ? 'القائمة الجانبية' : 'Side controls menu'}
    >
      {/* Master Collapse / Expand Header Button directly beneath NOUB LAB */}
      <button
        type="button"
        onClick={onToggleOpen}
        style={glassSurfaceStyle}
        className="w-full h-9 rounded-xl border px-3 flex items-center justify-between text-xs font-extrabold transition-opacity hover:opacity-95 shadow-lg"
      >
        <span className="flex items-center gap-2 whitespace-nowrap truncate">
          <Users className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>
            {selectedMeta
              ? isAr
                ? `التصميم #${selectedMeta.id} · ${selectedMeta.nameAr}`
                : `Design #${selectedMeta.id} · ${selectedMeta.nameEn}`
              : groupLabel}
          </span>
        </span>
        {open ? (
          <ChevronUp className="w-4 h-4 opacity-80 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 opacity-80 shrink-0" />
        )}
      </button>

      {/* Transparent Collapsible Panel Body */}
      {open && (
        <div
          style={glassSurfaceStyle}
          className="rounded-xl border shadow-xl overflow-y-auto max-h-[calc(100vh-134px)] neuro-scroll divide-y divide-white/10"
        >
          {/* Section 1: Women (10) / Men (10) + Design Selector */}
          <div>
            <button
              type="button"
              onClick={() => setSecDesigns((v) => !v)}
              className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-bold hover:bg-white/5 transition-colors"
            >
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <Users className="w-3.5 h-3.5 text-amber-300" />
                {isAr ? 'اختر التصميم (1 إلى 10)' : 'Select Design (1–10)'}
              </span>
              {secDesigns ? (
                <ChevronUp className="w-3.5 h-3.5 opacity-75" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 opacity-75" />
              )}
            </button>

            {secDesigns && (
              <div className="px-2.5 pb-2.5 space-y-1.5">
                {/* Female (10) / Male (10) Segmented Toggle */}
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-black/25 border border-white/10">
                  <button
                    type="button"
                    onClick={() => onChangeGender('female')}
                    className={`py-1 rounded-md text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                      gender === 'female'
                        ? 'bg-amber-400 text-slate-950 shadow-sm'
                        : 'hover:bg-white/10 opacity-85'
                    }`}
                  >
                    {isAr ? 'السيدات (10)' : 'Women (10)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeGender('male')}
                    className={`py-1 rounded-md text-[11px] font-extrabold transition-colors whitespace-nowrap ${
                      gender === 'male'
                        ? 'bg-amber-400 text-slate-950 shadow-sm'
                        : 'hover:bg-white/10 opacity-85'
                    }`}
                  >
                    {isAr ? 'الرجال (10)' : 'Men (10)'}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectView('all')}
                  className={`w-full py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold border transition-colors whitespace-nowrap ${
                    viewSelection === 'all'
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-white/5 hover:bg-white/15 border-white/15'
                  }`}
                >
                  {isAr ? 'عرض الـ 10 تصاميم جنباً إلى جنب' : 'View All 10 Side-by-Side'}
                </button>

                <div className="grid grid-cols-2 gap-1">
                  {designs.map((a) => {
                    const active = viewSelection === a.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => onSelectView(active ? 'all' : a.id)}
                        className={`text-start px-2 py-1.5 rounded-lg border transition-colors ${
                          active
                            ? 'bg-amber-400 text-slate-950 border-amber-300'
                            : 'bg-white/5 hover:bg-white/15 border-white/10'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 text-[11px] font-extrabold leading-tight">
                          <span className="truncate">{isAr ? a.nameAr : a.nameEn}</span>
                          <span className="font-mono tabular-nums text-[10px] opacity-80">
                            #{a.id}
                          </span>
                        </div>
                        <div
                          className={`text-[9.5px] truncate mt-0.5 ${
                            active ? 'text-slate-900/80 font-semibold' : 'opacity-70'
                          }`}
                        >
                          {isAr ? a.sportAr : a.sportEn}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Workouts & Speed */}
          <div>
            <button
              type="button"
              onClick={() => setSecWorkouts((v) => !v)}
              className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-bold hover:bg-white/5 transition-colors"
            >
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <Dumbbell className="w-3.5 h-3.5 text-amber-300" />
                {isAr ? 'التمارين والحركة' : 'Workouts & Motion'}
              </span>
              {secWorkouts ? (
                <ChevronUp className="w-3.5 h-3.5 opacity-75" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 opacity-75" />
              )}
            </button>

            {secWorkouts && (
              <div className="px-2.5 pb-2.5 space-y-2">
                <div className="grid grid-cols-3 gap-1">
                  {WORKOUT_CATALOG.map((w) => {
                    const active = activeWorkout === w.id;
                    return (
                      <button
                        key={w.id}
                        type="button"
                        onClick={() => onStartWorkout(w.id)}
                        className={`py-1.5 px-1.5 rounded-lg text-[10.5px] font-bold border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-amber-400 text-slate-950 border-amber-300'
                            : 'bg-white/5 hover:bg-white/15 border-white/15'
                        }`}
                      >
                        {isAr ? w.labelAr : w.labelEn}
                      </button>
                    );
                  })}
                </div>

                {activeWorkout && (
                  <div className="rounded-lg bg-black/25 border border-white/10 p-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="truncate opacity-85">
                        {getWorkoutPhaseLabel(
                          workoutStatus.phaseKey,
                          activeWorkout,
                          workoutStatus.repCount,
                          lang,
                        )}
                      </span>
                      <span className="font-mono tabular-nums font-bold text-amber-300 shrink-0 ms-2">
                        {formatRepProgress(workoutStatus.repCount, 3)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={onToggleWorkoutPlay}
                        className="flex-1 h-7 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center gap-1 text-[10px] font-bold"
                      >
                        {workoutPlaying ? (
                          <Pause className="w-3 h-3" />
                        ) : (
                          <Play className="w-3 h-3" />
                        )}
                        <span>
                          {workoutPlaying
                            ? isAr
                              ? 'إيقاف'
                              : 'Pause'
                            : isAr
                              ? 'تشغيل'
                              : 'Play'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={onReplayWorkout}
                        title={isAr ? 'إعادة' : 'Replay'}
                        aria-label={isAr ? 'إعادة' : 'Replay'}
                        className="w-7 h-7 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={onStopWorkout}
                        title={isAr ? 'إنهاء' : 'Stop'}
                        aria-label={isAr ? 'إنهاء' : 'Stop'}
                        className="w-7 h-7 rounded-md bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 flex items-center justify-center"
                      >
                        <Square className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-1 pt-0.5">
                      <button
                        type="button"
                        onClick={onToggleFollowCam}
                        className={`px-2 py-0.5 rounded text-[9.5px] font-bold border ${
                          workoutFollowCam
                            ? 'bg-amber-400/20 border-amber-300/60 text-amber-200'
                            : 'bg-white/5 border-white/15 opacity-75'
                        }`}
                      >
                        {isAr ? 'تتبع الكاميرا' : 'Follow Cam'}
                      </button>

                      <div className="flex items-center gap-0.5">
                        {SPEED_OPTIONS.map((sp) => (
                          <button
                            key={sp}
                            type="button"
                            onClick={() => onChangeSpeed(sp)}
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold ${
                              Math.abs(workoutSpeed - sp) < 0.05
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-white/10 hover:bg-white/20'
                            }`}
                          >
                            {sp}x
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section 3: Camera & Orbit Controls */}
          <div>
            <button
              type="button"
              onClick={() => setSecCamera((v) => !v)}
              className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-bold hover:bg-white/5 transition-colors"
            >
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <Camera className="w-3.5 h-3.5 text-amber-300" />
                {isAr ? 'زوايا الكاميرا والتقريب' : 'Camera & Zoom'}
              </span>
              {secCamera ? (
                <ChevronUp className="w-3.5 h-3.5 opacity-75" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 opacity-75" />
              )}
            </button>

            {secCamera && (
              <div className="px-2.5 pb-2.5 space-y-1.5">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onChangeControlMode('rotate')}
                    className={`flex-1 py-1 rounded-lg text-[10px] font-bold border flex items-center justify-center gap-1 ${
                      controlMode === 'rotate'
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-white/5 hover:bg-white/15 border-white/15'
                    }`}
                  >
                    <RotateCw className="w-3 h-3" />
                    <span>{isAr ? 'تدوير' : 'Rotate'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeControlMode('pan')}
                    className={`flex-1 py-1 rounded-lg text-[10px] font-bold border flex items-center justify-center gap-1 ${
                      controlMode === 'pan'
                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                        : 'bg-white/5 hover:bg-white/15 border-white/15'
                    }`}
                  >
                    <Move className="w-3 h-3" />
                    <span>{isAr ? 'تحريك' : 'Pan'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onZoom('in')}
                    title={isAr ? 'تقريب' : 'Zoom in'}
                    aria-label={isAr ? 'تقريب' : 'Zoom in'}
                    className="w-7 h-7 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 flex items-center justify-center"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onZoom('out')}
                    title={isAr ? 'إبعاد' : 'Zoom out'}
                    aria-label={isAr ? 'إبعاد' : 'Zoom out'}
                    className="w-7 h-7 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 flex items-center justify-center"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1">
                  {CAMERA_ANGLES.map((ang) => (
                    <button
                      key={ang.id}
                      type="button"
                      onClick={() => onSelectCameraAngle(ang.id)}
                      className="py-1 px-1 rounded-md border border-white/15 bg-white/5 hover:bg-white/15 text-[10px] font-semibold whitespace-nowrap truncate"
                    >
                      {isAr ? ang.labelAr : ang.labelEn}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
};
