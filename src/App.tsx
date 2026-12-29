/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, ErrorInfo, ReactNode, useCallback, useEffect, useState } from 'react';
import {
  CameraRequest,
  SportsViewport,
  ZoomRequest,
} from './components/SportsViewport';
import { SideMenuPanel } from './components/SideMenuPanel';
import {
  LanguageToggle,
  PaletteRibbon,
  ThemeSwitcher,
  useLangPreference,
  useThemePreference,
} from './components/ThemeSystem';
import {
  AthleteId,
  CameraAngleId,
  ControlMode,
  GenderGroup,
  ViewSelection,
  WorkoutId,
  WorkoutStatus,
} from './types/sports';
import { clampSpeed } from './sports/workoutRules';

const IDLE_WORKOUT: WorkoutStatus = {
  active: false,
  finished: false,
  time: 0,
  duration: 1,
  repCount: 0,
  phaseKey: 'idle',
};

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Viewport error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-screen w-screen flex items-center justify-center bg-slate-950 text-slate-100 p-6">
          <div className="max-w-md rounded-2xl border border-rose-500/40 bg-slate-900 p-5 text-center space-y-2">
            <h1 className="text-base font-bold text-rose-200">3D Studio Error</h1>
            <p className="text-xs text-slate-300">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 px-4 py-1.5 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const { theme, setTheme, themeDef } = useThemePreference();
  const { lang, toggleLang } = useLangPreference();
  const isAr = lang === 'ar';

  const [sideMenuOpen, setSideMenuOpen] = useState(true);
  const [gender, setGender] = useState<GenderGroup>('female');
  const [viewSelection, setViewSelection] = useState<ViewSelection>('all');
  const [controlMode, setControlMode] = useState<ControlMode>('rotate');
  const [activeWorkout, setActiveWorkout] = useState<WorkoutId | null>(null);
  const [workoutPlaying, setWorkoutPlaying] = useState(true);
  const [workoutVersion, setWorkoutVersion] = useState(0);
  const [workoutFollowCam, setWorkoutFollowCam] = useState(true);
  const [workoutSpeed, setWorkoutSpeed] = useState(1.0);
  const [workoutStatus, setWorkoutStatus] = useState<WorkoutStatus>(IDLE_WORKOUT);

  const [cameraRequest, setCameraRequest] = useState<CameraRequest | null>(null);
  const [zoomRequest, setZoomRequest] = useState<ZoomRequest | null>(null);

  const handleStartWorkout = useCallback((id: WorkoutId) => {
    setActiveWorkout(id);
    setWorkoutPlaying(true);
    setWorkoutVersion((v) => v + 1);
  }, []);

  const handleReplayWorkout = useCallback(() => {
    if (!activeWorkout) return;
    setWorkoutPlaying(true);
    setWorkoutVersion((v) => v + 1);
  }, [activeWorkout]);

  const handleStopWorkout = useCallback(() => {
    setActiveWorkout(null);
    setWorkoutPlaying(false);
    setWorkoutStatus(IDLE_WORKOUT);
    setCameraRequest((prev) => ({ id: (prev?.id ?? 0) + 1, angle: 'front' }));
  }, []);

  const handleSelectCameraAngle = useCallback((angle: CameraAngleId) => {
    setCameraRequest((prev) => ({ id: (prev?.id ?? 0) + 1, angle }));
  }, []);

  const handleZoom = useCallback((direction: 'in' | 'out') => {
    setZoomRequest((prev) => ({ id: (prev?.id ?? 0) + 1, direction }));
  }, []);

  const handleChangeSpeed = useCallback((speed: number) => {
    setWorkoutSpeed(clampSpeed(speed));
  }, []);

  const handleChangeGender = useCallback((nextGender: GenderGroup) => {
    setGender(nextGender);
    setViewSelection('all');
    setActiveWorkout(null);
    setWorkoutPlaying(false);
    setWorkoutStatus(IDLE_WORKOUT);
    setCameraRequest((prev) => ({ id: (prev?.id ?? 0) + 1, angle: 'front' }));
  }, []);

  const handleSelectAthlete = useCallback((id: AthleteId) => {
    setViewSelection(id);
  }, []);

  const handleWorkoutStatus = useCallback((status: WorkoutStatus) => {
    setWorkoutStatus((prev) => {
      if (
        prev.active === status.active &&
        prev.finished === status.finished &&
        prev.repCount === status.repCount &&
        prev.phaseKey === status.phaseKey &&
        Math.abs(prev.time - status.time) < 0.08
      ) {
        return prev;
      }
      return status;
    });
  }, []);

  // Keyboard shortcut: H toggles side menu, Space toggles workout play/pause
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') {
        setSideMenuOpen((prev) => !prev);
      } else if (e.code === 'Space' && activeWorkout) {
        e.preventDefault();
        setWorkoutPlaying((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeWorkout]);

  return (
    <AppErrorBoundary>
      <div
        className="relative h-screen w-screen overflow-hidden"
        style={{ backgroundColor: themeDef.stageBgHex }}
        dir={isAr ? 'rtl' : 'ltr'}
      >
        {/* Full-bleed unobstructed 3D athletes studio */}
        <SportsViewport
          gender={gender}
          viewSelection={viewSelection}
          controlMode={controlMode}
          activeWorkout={activeWorkout}
          workoutPlaying={workoutPlaying}
          workoutVersion={workoutVersion}
          workoutFollowCam={workoutFollowCam}
          workoutSpeed={workoutSpeed}
          stageBgHex={themeDef.stageBgHex}
          isDarkTheme={themeDef.isDark}
          lang={lang}
          cameraRequest={cameraRequest}
          zoomRequest={zoomRequest}
          onSelectAthlete={handleSelectAthlete}
          onWorkoutStatus={handleWorkoutStatus}
        />

        {/* Floating top bar + Collapsible side menu anchored directly below NOUB LAB */}
        <header className="fixed top-0 inset-x-0 z-30 pointer-events-none">
          <PaletteRibbon />
          <div className="flex items-start justify-between px-3.5 pt-2.5">
            {/* Corner block: NOUB LAB brand mark + seamless dropdown side menu */}
            <div className="flex flex-col gap-1.5 pointer-events-auto">
              <div
                className="rounded-xl border px-3.5 py-2 shadow-lg flex items-center gap-2.5"
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--topbar-bg) 76%, transparent)',
                  borderColor: 'var(--topbar-border)',
                  color: 'var(--topbar-text)',
                }}
              >
                <span
                  className="w-2.5 h-6 rounded-sm shrink-0"
                  style={{ backgroundColor: '#FACC15' }}
                  aria-hidden="true"
                />
                <div className="leading-tight">
                  <h1 className="text-sm font-extrabold tracking-tight whitespace-nowrap">
                    NOUB LAB
                  </h1>
                  <p className="text-[10px] opacity-80 whitespace-nowrap">
                    {isAr
                      ? 'استوديو التمارين · ١٠ سيدات و١٠ رجال'
                      : '3D Athletics Studio · 10 Women & 10 Men'}
                  </p>
                </div>
              </div>

              {/* Transparent collapsible side menu panel directly underneath NOUB LAB */}
              <SideMenuPanel
                open={sideMenuOpen}
                onToggleOpen={() => setSideMenuOpen((v) => !v)}
                lang={lang}
                gender={gender}
                onChangeGender={handleChangeGender}
                viewSelection={viewSelection}
                onSelectView={setViewSelection}
                controlMode={controlMode}
                onChangeControlMode={setControlMode}
                activeWorkout={activeWorkout}
                workoutPlaying={workoutPlaying}
                workoutFollowCam={workoutFollowCam}
                workoutSpeed={workoutSpeed}
                workoutStatus={workoutStatus}
                onStartWorkout={handleStartWorkout}
                onToggleWorkoutPlay={() => setWorkoutPlaying((prev) => !prev)}
                onReplayWorkout={handleReplayWorkout}
                onStopWorkout={handleStopWorkout}
                onToggleFollowCam={() => setWorkoutFollowCam((prev) => !prev)}
                onChangeSpeed={handleChangeSpeed}
                onSelectCameraAngle={handleSelectCameraAngle}
                onZoom={handleZoom}
              />
            </div>

            {/* Opposite corner: Theme switcher & language toggle */}
            <div className="pointer-events-auto flex items-center gap-2">
              <LanguageToggle lang={lang} onToggle={toggleLang} />
              <ThemeSwitcher theme={theme} lang={lang} onSelectTheme={setTheme} />
            </div>
          </div>
        </header>
      </div>
    </AppErrorBoundary>
  );
}

export default App;
