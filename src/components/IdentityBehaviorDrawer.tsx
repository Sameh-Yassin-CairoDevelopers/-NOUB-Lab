import { useState } from 'react';
import { Fingerprint, Sparkles, Activity, CheckCircle2, Camera, Save } from 'lucide-react';
import {
  analyzeBeatPerformance,
  PERFORMANCE_STATES,
  simulateLongEpisodeBehavior,
  type CharacterDnaProfile,
  type LongRunSimulationReport,
  type PerformanceStateId,
} from '../studio/characterDna';
import type { CameraDirectionMode } from '../studio/cameraLibrary';
import type { ProgramIdentityProfile } from '../studio/programIdentity';

interface IdentityBehaviorDrawerProps {
  lang: 'ar' | 'en';
  profiles: ProgramIdentityProfile[];
  activeProfileId: string;
  onApplyProfileToNewEpisode: (profile: ProgramIdentityProfile, episodeTitle: string) => void;
  onSaveCurrentAsProfile: (nameAr: string) => void;
  dnaA: CharacterDnaProfile;
  onChangeDnaA: (next: CharacterDnaProfile) => void;
  directionMode: CameraDirectionMode;
  onChangeDirectionMode: (mode: CameraDirectionMode) => void;
  activePerfState: PerformanceStateId;
  onChangePerfState: (state: PerformanceStateId) => void;
  onAutoTagScript?: () => { taggedCount: number };
}

export function IdentityBehaviorDrawer({
  lang,
  profiles,
  activeProfileId,
  onApplyProfileToNewEpisode,
  onSaveCurrentAsProfile,
  dnaA,
  onChangeDnaA,
  directionMode,
  onChangeDirectionMode,
  activePerfState,
  onChangePerfState,
  onAutoTagScript,
}: IdentityBehaviorDrawerProps) {
  const isAr = lang === 'ar';
  const [subTab, setSubTab] = useState<'program' | 'dna' | 'sim'>('program');
  const [newEpTitle, setNewEpTitle] = useState('');
  const [newProfileName, setNewProfileName] = useState('');
  const [simReport10, setSimReport10] = useState<LongRunSimulationReport | null>(null);
  const [simReport30, setSimReport30] = useState<LongRunSimulationReport | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const runSimulations = () => {
    setSimReport10(simulateLongEpisodeBehavior(dnaA, 10, 2027));
    setSimReport30(simulateLongEpisodeBehavior(dnaA, 30, 4099));
  };

  const sampleTest = analyzeBeatPerformance('هل تعرف أن 70% من المشاهدين يقررون البقاء في أول 10 ثوانٍ؟', 1);

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3.5 text-slate-100">
      <div>
        <h3 className="text-sm font-bold text-white">
          {isAr ? 'هوية البرنامج و DNA الشخصية' : 'Program Identity & Character DNA'}
        </h3>
        <p className="text-[11px] text-slate-400">
          {isAr
            ? 'إنتاج حلقات متكررة بنفس الهوية (مذيع + استوديو + كاميرا + صوت) مع سلوك بشري مستقل غير متكرر.'
            : 'Repeatable show DNA with independent anti-repetition human behavior.'}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-900/90 p-1">
        {[
          { id: 'program' as const, label: isAr ? 'هوية البرنامج' : 'Program DNA', icon: Sparkles },
          { id: 'dna' as const, label: isAr ? 'DNA والأداء' : 'DNA & Mood', icon: Fingerprint },
          { id: 'sim' as const, label: isAr ? 'اختبار 10/30د' : '10/30m Audit', icon: Activity },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-semibold ${
                active ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-2 text-[11px] text-emerald-200">
          {feedback}
        </div>
      )}

      {subTab === 'program' && (
        <div className="space-y-3 text-[11px]">
          {/* Direction philosophy mode */}
          <div className="rounded-xl border border-white/10 bg-slate-900/75 p-3 space-y-2">
            <div className="flex items-center gap-1.5 font-bold text-white">
              <Camera className="h-3.5 w-3.5 text-amber-400" />
              <span>{isAr ? 'أسلوب الإخراج (Camera vs Presenter)' : 'Direction Philosophy'}</span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              <button
                type="button"
                onClick={() => onChangeDirectionMode('fixed_camera_moving_presenter')}
                className={`rounded-lg border px-2.5 py-2 text-start ${
                  directionMode === 'fixed_camera_moving_presenter'
                    ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                    : 'border-white/10 bg-slate-950 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <div className="font-bold">{isAr ? 'كاميرا ثابتة – مذيع متحرك (Fixed Cam)' : 'Fixed Camera – Moving Presenter'}</div>
                <div className="text-[10px] text-slate-400">
                  {isAr ? 'الكاميرا ثابتة والمذيع يتحرك طبيعياً للأمام/الجانب حسب حالة الأداء.' : 'Locked camera with natural presenter weight shifts.'}
                </div>
              </button>
              <button
                type="button"
                onClick={() => onChangeDirectionMode('camera_driven')}
                className={`rounded-lg border px-2.5 py-2 text-start ${
                  directionMode === 'camera_driven'
                    ? 'border-amber-400 bg-amber-500/15 text-amber-100'
                    : 'border-white/10 bg-slate-950 text-slate-300 hover:bg-slate-800'
                }`}
              >
                <div className="font-bold">{isAr ? 'إخراج متعدد الكاميرات (Camera-driven)' : 'Camera-driven Multi-Cam'}</div>
                <div className="text-[10px] text-slate-400">
                  {isAr ? 'تبديل بين 30 لقطة كاميرا وحركات سينمائية متصلة بالسيناريو.' : 'Dynamic switching across 30 camera shots.'}
                </div>
              </button>
            </div>
          </div>

          {/* Create New Episode from Program DNA */}
          <div className="space-y-2">
            <input
              value={newEpTitle}
              onChange={(e) => setNewEpTitle(e.target.value)}
              placeholder={isAr ? 'عنوان الحلقة الجديدة...' : 'New episode title...'}
              className="w-full rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-amber-400"
            />
            {profiles.map((p) => {
              const isAct = p.id === activeProfileId;
              return (
                <div
                  key={p.id}
                  className={`rounded-xl border p-2.5 ${
                    isAct ? 'border-amber-400/70 bg-amber-500/10' : 'border-white/10 bg-slate-900/70'
                  }`}
                >
                  <div className="font-bold text-white">{isAr ? p.nameAr : p.nameEn}</div>
                  <p className="mt-0.5 text-[10px] text-slate-400">{p.descriptionAr}</p>
                  <button
                    type="button"
                    onClick={() => {
                      onApplyProfileToNewEpisode(p, newEpTitle);
                      setFeedback(isAr ? `تم تحميل هوية «${p.nameAr}» لبدء حلقة جديدة بدون المساس بالسابق.` : `Loaded ${p.nameEn}.`);
                      setNewEpTitle('');
                    }}
                    className="mt-2 w-full rounded-lg bg-amber-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                  >
                    {isAr ? 'إنشاء حلقة جديدة بهذه الهوية' : 'New Episode from DNA'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Save current setup as new Program Identity */}
          <div className="flex gap-1.5 pt-1">
            <input
              value={newProfileName}
              onChange={(e) => setNewProfileName(e.target.value)}
              placeholder={isAr ? 'حفظ الوضع الحالي كهوية برنامج...' : 'Save as Program DNA...'}
              className="flex-1 rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1.5 text-[11px] text-white outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (!newProfileName.trim()) return;
                onSaveCurrentAsProfile(newProfileName.trim());
                setFeedback(isAr ? `تم حفظ هوية البرنامج «${newProfileName.trim()}».` : 'Saved Program DNA.');
                setNewProfileName('');
              }}
              className="flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
            >
              <Save className="h-3.5 w-3.5" />
              {isAr ? 'حفظ' : 'Save'}
            </button>
          </div>
        </div>
      )}

      {subTab === 'dna' && (
        <div className="space-y-3 text-[11px]">
          {/* Active Performance State */}
          <div className="rounded-xl border border-white/10 bg-slate-900/75 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white">{isAr ? 'حالة الأداء الحالية (10 حالات)' : 'Performance State (10)'}</span>
              {onAutoTagScript && (
                <button
                  type="button"
                  onClick={() => {
                    const res = onAutoTagScript();
                    setFeedback(isAr ? `تم تحليل وتوسيم ${res.taggedCount} جملة بدون تعديل النص المعتمد.` : `Tagged ${res.taggedCount} beats.`);
                  }}
                  className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300 hover:bg-amber-500/30"
                >
                  {isAr ? 'تحليل السيناريو تلقائياً' : 'Auto-tag Script'}
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-1">
              {PERFORMANCE_STATES.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => onChangePerfState(st.id)}
                  className={`rounded-md border px-2 py-1 text-[10px] font-semibold ${
                    activePerfState === st.id
                      ? 'border-amber-400 bg-amber-500 text-slate-950'
                      : 'border-white/10 bg-slate-950 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {isAr ? st.labelAr : st.labelEn}
                </button>
              ))}
            </div>
            <div className="text-[10px] text-slate-400">
              {isAr ? `مثال محلل الأداء: «${sampleTest.state}» (${sampleTest.reasonAr})` : `Analyzer sample: ${sampleTest.state}`}
            </div>
          </div>

          {/* Character DNA Sliders */}
          <div className="rounded-xl border border-white/10 bg-slate-900/75 p-3 space-y-2">
            <div className="font-bold text-white">{isAr ? `بصمة سلوك المذيع: ${dnaA.labelAr}` : `DNA: ${dnaA.labelEn}`}</div>
            {[
              { key: 'activityLevel' as const, label: isAr ? 'مستوى النشاط العام' : 'Activity', min: 0.3, max: 1.5, step: 0.05 },
              { key: 'blinkRatePerMin' as const, label: isAr ? 'معدل الرمش / دقيقة' : 'Blink/min', min: 8, max: 26, step: 1 },
              { key: 'headMotionRate' as const, label: isAr ? 'حركة الرأس الطبيعية' : 'Head Motion', min: 0.2, max: 1.5, step: 0.05 },
              { key: 'gestureDensity' as const, label: isAr ? 'كثافة الإيماءات' : 'Gesture Density', min: 0.3, max: 1.5, step: 0.05 },
              { key: 'facialExpressiveness' as const, label: isAr ? 'تعبيرات الوجه' : 'Expressiveness', min: 0.3, max: 1.5, step: 0.05 },
              { key: 'involuntaryMotionRate' as const, label: isAr ? 'الحركة اللاإرادية الدقيقة' : 'Involuntary Micro', min: 0.1, max: 1.4, step: 0.05 },
              { key: 'calmToEnergy' as const, label: isAr ? 'الطاقة (هادئ ↔ حيوي)' : 'Calm ↔ Energy', min: 0.0, max: 1.0, step: 0.05 },
              { key: 'gestureCooldownSec' as const, label: isAr ? 'الفاصل الأدنى قبل التكرار (ث)' : 'Cooldown (s)', min: 10, max: 45, step: 1 },
            ].map((s) => (
              <label key={s.key} className="block text-slate-300">
                <div className="flex justify-between text-[10px]">
                  <span>{s.label}</span>
                  <span className="font-mono text-amber-300">{dnaA[s.key]}</span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  step={s.step}
                  value={dnaA[s.key]}
                  onChange={(e) => onChangeDnaA({ ...dnaA, [s.key]: Number(e.target.value) })}
                  className="mt-0.5 w-full accent-amber-500"
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {subTab === 'sim' && (
        <div className="space-y-3 text-[11px]">
          <button
            type="button"
            onClick={runSimulations}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400"
          >
            <Activity className="h-4 w-4" />
            {isAr ? 'تشغيل محاكاة 10 دقائق و 30 دقيقة الآن' : 'Run 10m & 30m Simulation'}
          </button>

          {[simReport10, simReport30].filter(Boolean).map((rep) => (
            <div key={rep!.durationMinutes} className="rounded-xl border border-white/10 bg-slate-900/80 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">
                  {isAr ? `محاكاة ${rep!.durationMinutes} دقيقة` : `${rep!.durationMinutes}-min Simulation`}
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  {rep!.stabilityScore}/100
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[10px] text-slate-300">
                <div>{isAr ? 'إجمالي الحركات' : 'Events'}: <b className="text-white">{rep!.totalEvents}</b></div>
                <div>{isAr ? 'حركات فريدة' : 'Unique'}: <b className="text-amber-300">{rep!.uniqueGesturesUsed}/{rep!.totalCatalogGestures}</b></div>
                <div>{isAr ? 'تكرار متتالٍ' : 'Immediate Repeat'}: <b className={rep!.immediateRepeatCount === 0 ? 'text-emerald-300' : 'text-rose-400'}>{rep!.immediateRepeatCount}</b></div>
                <div>{isAr ? 'تعارض إكسسوارات' : 'Prop Conflicts'}: <b className={rep!.propConflicts === 0 ? 'text-emerald-300' : 'text-rose-400'}>{rep!.propConflicts}</b></div>
                <div>{isAr ? 'تجاوز الحد' : 'Cap Violations'}: <b className={rep!.capViolations === 0 ? 'text-emerald-300' : 'text-amber-300'}>{rep!.capViolations}</b></div>
                <div>{isAr ? 'سلامة الفم بالصمت' : 'Silence Safe'}: <b className="text-emerald-300">{rep!.silenceMouthSafetyOk ? 'OK' : 'FAIL'}</b></div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
