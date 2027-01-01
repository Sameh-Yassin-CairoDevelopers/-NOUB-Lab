import { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Square,
  Play,
  Trash2,
  Sliders,
  Music,
  Volume2,
  VolumeX,
  Info,
  Save,
  Upload,
} from 'lucide-react';
import {
  audioStudioRuntime,
  DEFAULT_DSP_SETTINGS,
  deleteClipBlobFromDb,
  detectSupportedAudioMime,
  detectSupportedVideoExportMime,
  loadClipBlobFromDb,
  loadSavedAudioClipsMeta,
  ROYALTY_FREE_AUDIO_LIBRARY,
  saveAudioClipsMeta,
  saveClipBlobToDb,
  type AudioDspSettings,
  type AudioTrackRole,
  type DuckingConfig,
  type MultiTrackAudioClip,
} from '../studio/audioStudio';

interface AudioStudioDrawerProps {
  lang: 'ar' | 'en';
  ducking: DuckingConfig;
  onChangeDucking: (next: DuckingConfig) => void;
  bgMusicAssetId: string;
  onSelectBgMusicAsset: (assetId: string) => void;
  bgMusicEnabled?: boolean;
  onToggleBgMusic?: (enabled: boolean) => void;
  onStopAllMusic?: () => void;
  bgMusicVolume?: number;
  onChangeBgMusicVolume?: (vol: number) => void;
  sfxVolume?: number;
  onChangeSfxVolume?: (vol: number) => void;
  customBgMusicClipId?: string | null;
  onSelectCustomBgMusicClip?: (clip: { id: string; name: string } | null) => void;
  onClipsChanged?: (clips: MultiTrackAudioClip[]) => void;
}

const ROLE_LABELS: Record<AudioTrackRole, string> = {
  host_voice: 'صوت المذيع',
  bg_music: 'موسيقى خلفية',
  intro_outro: 'مقدمة / ختام',
  sfx: 'مؤثر صوتي',
  transition_sfx: 'انتقال',
  ad_voiceover: 'تعليق إعلان (قابل لإعادة الاستخدام)',
  scene_recording: 'تسجيل مشهد',
};

export function AudioStudioDrawer({
  lang,
  ducking,
  onChangeDucking,
  bgMusicAssetId,
  onSelectBgMusicAsset,
  bgMusicEnabled = true,
  onToggleBgMusic,
  onStopAllMusic,
  bgMusicVolume = 0.24,
  onChangeBgMusicVolume,
  sfxVolume = 0.3,
  onChangeSfxVolume,
  customBgMusicClipId = null,
  onSelectCustomBgMusicClip,
  onClipsChanged,
}: AudioStudioDrawerProps) {
  const isAr = lang === 'ar';
  const [subTab, setSubTab] = useState<'mic' | 'library' | 'mixer'>('mic');
  const [clips, setClips] = useState<MultiTrackAudioClip[]>(() => loadSavedAudioClipsMeta());
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [recName, setRecName] = useState('تعليق صوتي جديد');
  const [recRole, setRecRole] = useState<AudioTrackRole>('ad_voiceover');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [pendingBlob, setPendingBlob] = useState<{ blob: Blob; durationSec: number; mimeType: string } | null>(null);
  const [dspDraft, setDspDraft] = useState<AudioDspSettings>({ ...DEFAULT_DSP_SETTINGS });
  const [playingAssetId, setPlayingAssetId] = useState<string | null>(null);
  const activeStopRef = useRef<(() => void) | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setRecSec((s) => Number((s + 0.1).toFixed(1))), 100);
    return () => clearInterval(t);
  }, [recording]);

  useEffect(() => {
    return () => {
      activeStopRef.current?.();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const audioMime = detectSupportedAudioMime();
  const videoExport = detectSupportedVideoExportMime();

  const handleStartRec = async () => {
    try {
      setStatusMsg(null);
      setRecSec(0);
      await audioStudioRuntime.startMicRecording();
      setRecording(true);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'تعذر الوصول إلى المايكروفون.');
    }
  };

  const handleStopRec = async () => {
    try {
      const res = await audioStudioRuntime.stopMicRecording();
      setRecording(false);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      const url = URL.createObjectURL(res.blob);
      setPreviewUrl(url);
      setPendingBlob(res);
      setDspDraft({ ...DEFAULT_DSP_SETTINGS, trimStartSec: 0, trimEndSec: res.durationSec });
      setStatusMsg(isAr ? `تم التقاط تسجيل مدته ${res.durationSec} ثانية — يمكنك قصّه وحفظه.` : `Recorded ${res.durationSec}s clip.`);
    } catch (err) {
      setRecording(false);
      setStatusMsg(err instanceof Error ? err.message : 'تعذر إيقاف التسجيل.');
    }
  };

  const handleSavePending = async () => {
    if (!pendingBlob) return;
    const id = `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    await saveClipBlobToDb(id, pendingBlob.blob);
    const nextClip: MultiTrackAudioClip = {
      id,
      name: recName.trim() || 'تسجيل صوتي',
      role: recRole,
      sourceType: 'mic_recording',
      mimeType: pendingBlob.mimeType,
      durationSec: pendingBlob.durationSec,
      dsp: { ...dspDraft },
      createdAt: new Date().toISOString(),
    };
    const nextList = [nextClip, ...clips];
    setClips(nextList);
    saveAudioClipsMeta(nextList);
    onClipsChanged?.(nextList);
    setSelectedClipId(id);
    setPendingBlob(null);
    setStatusMsg(isAr ? 'تم حفظ المقطع محلياً وإتاحته لإعادة الاستخدام في الحلقات والإعلانات.' : 'Clip saved locally.');
  };

  const handleImportAudio = async (file: File) => {
    const id = `clip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    let durationSec = 4.0;
    try {
      const ctx = audioStudioRuntime.getContext();
      const decoded = await ctx.decodeAudioData((await file.arrayBuffer()).slice(0));
      durationSec = Number(decoded.duration.toFixed(2));
    } catch {
      // keep safe estimate
    }
    await saveClipBlobToDb(id, file);
    const nextClip: MultiTrackAudioClip = {
      id,
      name: file.name.replace(/\.[^.]+$/, ''),
      role: recRole,
      sourceType: 'uploaded_file',
      mimeType: file.type || 'audio/mpeg',
      durationSec,
      dsp: { ...DEFAULT_DSP_SETTINGS, trimEndSec: durationSec },
      createdAt: new Date().toISOString(),
    };
    const nextList = [nextClip, ...clips];
    setClips(nextList);
    saveAudioClipsMeta(nextList);
    onClipsChanged?.(nextList);
    setSelectedClipId(id);
    setStatusMsg(isAr ? `تم استيراد «${nextClip.name}» (${durationSec} ث).` : `Imported ${nextClip.name}.`);
  };

  const handlePlayClip = async (clip: MultiTrackAudioClip) => {
    activeStopRef.current?.();
    const blob = await loadClipBlobFromDb(clip.id);
    if (!blob) {
      setStatusMsg(isAr ? 'لم يتم العثور على بيانات المقطع في التخزين المحلي.' : 'Audio blob not found.');
      return;
    }
    try {
      const res = await audioStudioRuntime.playBlobWithDsp(blob, clip.dsp, clip.role);
      activeStopRef.current = res.stop;
      setStatusMsg(isAr ? `جارٍ تشغيل «${clip.name}» عبر معالج الصوت المحلي...` : `Playing ${clip.name}...`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'تعذر تشغيل المقطع.');
    }
  };

  const handleDeleteClip = async (id: string) => {
    activeStopRef.current?.();
    await deleteClipBlobFromDb(id);
    const next = clips.filter((c) => c.id !== id);
    setClips(next);
    saveAudioClipsMeta(next);
    onClipsChanged?.(next);
    if (selectedClipId === id) setSelectedClipId(null);
  };

  const handlePlayAsset = (assetId: string, loop = false) => {
    activeStopRef.current?.();
    if (playingAssetId === assetId) {
      setPlayingAssetId(null);
      return;
    }
    const ctrl = audioStudioRuntime.playProceduralAsset(assetId, 0.72, loop, loop ? 'bg_music' : 'sfx');
    activeStopRef.current = ctrl.stop;
    setPlayingAssetId(assetId);
    if (!loop) {
      const found = ROYALTY_FREE_AUDIO_LIBRARY.find((a) => a.id === assetId);
      setTimeout(() => setPlayingAssetId((cur) => (cur === assetId ? null : cur)), ((found?.durationSec ?? 2) + 0.3) * 1000);
    }
  };

  const selectedClip = clips.find((c) => c.id === selectedClipId) ?? null;

  const updateSelectedDsp = (patch: Partial<AudioDspSettings>) => {
    if (!selectedClip) return;
    const next = clips.map((c) =>
      c.id === selectedClip.id ? { ...c, dsp: { ...c.dsp, ...patch } } : c,
    );
    setClips(next);
    saveAudioClipsMeta(next);
    onClipsChanged?.(next);
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3.5 text-slate-100">
      <div>
        <h3 className="text-sm font-bold text-white">
          {isAr ? 'استوديو الصوت المحلي (مجاني بالكامل)' : 'Local Audio Studio'}
        </h3>
        <p className="text-[11px] text-slate-400">
          {isAr
            ? 'تحكم كامل بالموسيقى الهادئة أو إيقافها، معالجة Web Audio DSP، واستيراد مقطوعات MP3 خاصة.'
            : 'Full music on/off & volume control, Web Audio DSP, and custom MP3 import.'}
        </p>
      </div>

      {/* Master Music & SFX Controls Bar */}
      <div className="rounded-xl border border-white/10 bg-slate-900/80 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onToggleBgMusic?.(!bgMusicEnabled)}
            className={`flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 border ${
              bgMusicEnabled
                ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-200'
                : 'bg-slate-950 border-slate-700 text-slate-400'
            }`}
          >
            {bgMusicEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span>
              {bgMusicEnabled
                ? isAr
                  ? 'الموسيقى الخلفية: مفعّلة'
                  : 'BG Music: ON'
                : isAr
                  ? 'الموسيقى الخلفية: موقوفة'
                  : 'BG Music: OFF'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              activeStopRef.current?.();
              setPlayingAssetId(null);
              onStopAllMusic?.();
            }}
            className="rounded-lg border border-rose-500/40 bg-rose-950/60 px-2.5 py-1.5 text-[11px] font-bold text-rose-200 hover:bg-rose-900/70"
          >
            {isAr ? 'إيقاف كل الصوت' : 'Stop All'}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 text-[10px]">
          <label className="text-slate-300">
            <div className="flex justify-between mb-0.5">
              <span>{isAr ? 'صوت الموسيقى' : 'Music Vol'}</span>
              <span className="tabular-nums text-sky-300 font-bold">
                {bgMusicEnabled ? `${Math.round(bgMusicVolume * 100)}%` : '0%'}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              disabled={!bgMusicEnabled}
              value={bgMusicVolume}
              onChange={(e) => onChangeBgMusicVolume?.(Number(e.target.value))}
              className="w-full accent-sky-400 disabled:opacity-40"
            />
          </label>
          <label className="text-slate-300">
            <div className="flex justify-between mb-0.5">
              <span>{isAr ? 'صوت المؤثرات' : 'SFX Vol'}</span>
              <span className="tabular-nums text-amber-300 font-bold">{Math.round(sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={sfxVolume}
              onChange={(e) => onChangeSfxVolume?.(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </label>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-900/90 p-1">
        {[
          { id: 'mic' as const, label: isAr ? 'التسجيل والمقاطع' : 'Mic & Clips', icon: Mic },
          { id: 'library' as const, label: isAr ? 'مكتبة الموسيقى' : 'Music & SFX', icon: Music },
          { id: 'mixer' as const, label: isAr ? 'المعالج والخلط' : 'DSP & Duck', icon: Sliders },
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

      {statusMsg && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-200">
          {statusMsg}
        </div>
      )}

      {subTab === 'mic' && (
        <div className="flex flex-col gap-3">
          <div className="rounded-xl border border-white/10 bg-slate-900/75 p-3">
            <div className="mb-2 grid grid-cols-2 gap-2">
              <input
                value={recName}
                onChange={(e) => setRecName(e.target.value)}
                placeholder={isAr ? 'اسم المقطع (مثل: صوت 4B)' : 'Clip name'}
                className="rounded-md border border-white/10 bg-slate-950 px-2 py-1.5 text-[11px] text-white outline-none focus:border-amber-400"
              />
              <select
                value={recRole}
                onChange={(e) => setRecRole(e.target.value as AudioTrackRole)}
                className="rounded-md border border-white/10 bg-slate-950 px-2 py-1.5 text-[11px] text-white outline-none focus:border-amber-400"
              >
                {Object.entries(ROLE_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!recording ? (
                <button
                  type="button"
                  onClick={handleStartRec}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-500"
                >
                  <Mic className="h-3.5 w-3.5" />
                  {isAr ? 'بدء التسجيل' : 'Start Record'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopRec}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
                >
                  <Square className="h-3.5 w-3.5" />
                  {isAr ? `إيقاف (${recSec.toFixed(1)} ث)` : `Stop (${recSec.toFixed(1)}s)`}
                </button>
              )}

              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-slate-800 px-3 py-2 text-[11px] font-semibold text-slate-100 hover:bg-slate-700"
              >
                <Upload className="h-3.5 w-3.5" />
                {isAr ? 'استيراد ملف' : 'Import'}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleImportAudio(f);
                  e.target.value = '';
                }}
              />
            </div>

            {pendingBlob && previewUrl && (
              <div className="mt-3 space-y-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2.5">
                <audio controls src={previewUrl} className="h-8 w-full" />
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <label className="text-slate-300">
                    {isAr ? 'بداية القص (ث)' : 'Trim Start'}
                    <input
                      type="number"
                      min={0}
                      max={Math.max(0, pendingBlob.durationSec - 0.1)}
                      step={0.1}
                      value={dspDraft.trimStartSec}
                      onChange={(e) => setDspDraft((d) => ({ ...d, trimStartSec: Number(e.target.value) }))}
                      className="mt-0.5 w-full rounded bg-slate-950 px-2 py-1 text-white"
                    />
                  </label>
                  <label className="text-slate-300">
                    {isAr ? 'نهاية القص (ث)' : 'Trim End'}
                    <input
                      type="number"
                      min={0.1}
                      max={pendingBlob.durationSec}
                      step={0.1}
                      value={dspDraft.trimEndSec}
                      onChange={(e) => setDspDraft((d) => ({ ...d, trimEndSec: Number(e.target.value) }))}
                      className="mt-0.5 w-full rounded bg-slate-950 px-2 py-1 text-white"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSavePending()}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                >
                  <Save className="h-3.5 w-3.5" />
                  {isAr ? 'حفظ المقطع للاستخدام في الحلقات والإعلانات' : 'Save Reusable Clip'}
                </button>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-slate-300">
              {isAr ? `المقاطع المحفوظة محلياً (${clips.length})` : `Saved Clips (${clips.length})`}
            </div>
            {clips.length === 0 ? (
              <div className="rounded-lg border border-dashed border-white/10 p-4 text-center text-[11px] text-slate-400">
                {isAr ? 'سجّل أول مقطع صوتي أو استورد ملفاً صوتياً لحفظه وإعادة استخدامه.' : 'No clips yet.'}
              </div>
            ) : (
              clips.map((c) => (
                <div
                  key={c.id}
                  onClick={() => setSelectedClipId(c.id)}
                  className={`flex cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-[11px] ${
                    selectedClipId === c.id
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-white/10 bg-slate-900/60 hover:bg-slate-800/70'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-white">{c.name}</div>
                    <div className="text-[10px] text-slate-400">
                      {ROLE_LABELS[c.role]} • {c.durationSec}s
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {onSelectCustomBgMusicClip && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (customBgMusicClipId === c.id) {
                            onSelectCustomBgMusicClip(null);
                          } else {
                            onSelectCustomBgMusicClip({ id: c.id, name: c.name });
                          }
                        }}
                        className={`rounded px-2 py-1 text-[10px] font-bold ${
                          customBgMusicClipId === c.id
                            ? 'bg-amber-500 text-slate-950'
                            : 'bg-slate-800 text-sky-300 hover:bg-slate-700'
                        }`}
                        title={isAr ? 'استخدام كخلفية موسيقية للحلقة' : 'Use as episode background music'}
                      >
                        {customBgMusicClipId === c.id
                          ? isAr
                            ? 'خلفية نشطة'
                            : 'Active BG'
                          : isAr
                            ? 'كخلفية'
                            : 'Use BG'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); void handlePlayClip(c); }}
                      className="rounded bg-slate-800 p-1.5 text-emerald-300 hover:bg-slate-700"
                      title={isAr ? 'تشغيل' : 'Play'}
                    >
                      <Play className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); void handleDeleteClip(c.id); }}
                      className="rounded bg-slate-800 p-1.5 text-rose-300 hover:bg-slate-700"
                      title={isAr ? 'حذف' : 'Delete'}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {subTab === 'library' && (
        <div className="space-y-2">
          <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 p-2 text-[10px] text-emerald-200">
            {isAr
              ? 'جميع المقطوعات والمؤثرات مولّدة برمجياً بالكامل داخل NOUB Studio (آمنة تجارياً وبدون حقوق نشر خارجية).'
              : 'All tracks & SFX are original procedural Web Audio assets — commercial-safe.'}
          </div>
          {ROYALTY_FREE_AUDIO_LIBRARY.map((asset) => {
            const isSelectedBg = bgMusicAssetId === asset.id;
            const isPlaying = playingAssetId === asset.id;
            return (
              <div
                key={asset.id}
                className={`rounded-lg border p-2.5 text-[11px] ${
                  isSelectedBg ? 'border-amber-400 bg-amber-500/10' : 'border-white/10 bg-slate-900/70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-white">{isAr ? asset.titleAr : asset.titleEn}</div>
                    <div className="text-[10px] text-slate-400">
                      {asset.moodAr} • {asset.durationSec}s {asset.bpm ? `• ${asset.bpm} BPM` : ''}
                    </div>
                    <div className="mt-0.5 text-[9px] text-emerald-300/90">{asset.licenseLabel}</div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handlePlayAsset(asset.id, asset.category === 'music_bed')}
                      className={`rounded px-2 py-1 text-[10px] font-bold ${
                        isPlaying ? 'bg-rose-500 text-white' : 'bg-slate-800 text-emerald-300 hover:bg-slate-700'
                      }`}
                    >
                      {isPlaying ? (isAr ? 'إيقاف' : 'Stop') : (isAr ? 'استماع' : 'Play')}
                    </button>
                    {asset.category === 'music_bed' && (
                      <button
                        type="button"
                        onClick={() => onSelectBgMusicAsset(asset.id)}
                        className={`rounded px-2 py-1 text-[10px] font-bold ${
                          isSelectedBg ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                        }`}
                      >
                        {isSelectedBg ? (isAr ? 'مفعّل' : 'Active') : (isAr ? 'كخلفية' : 'Use Bed')}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {subTab === 'mixer' && (
        <div className="space-y-3 text-[11px]">
          {/* Auto-Ducking */}
          <div className="rounded-xl border border-white/10 bg-slate-900/75 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-bold text-white">
                <Volume2 className="h-3.5 w-3.5 text-amber-400" />
                <span>{isAr ? 'خفض الموسيقى التلقائي (Auto-Ducking)' : 'Auto-Ducking'}</span>
              </div>
              <input
                type="checkbox"
                checked={ducking.enabled}
                onChange={(e) => onChangeDucking({ ...ducking, enabled: e.target.checked })}
                className="accent-amber-500"
              />
            </div>
            <label className="block text-slate-300">
              {isAr ? `مستوى الموسيقى أثناء الكلام: ${Math.round(ducking.duckLevel * 100)}%` : `Duck Level: ${Math.round(ducking.duckLevel * 100)}%`}
              <input
                type="range"
                min={0.05}
                max={0.6}
                step={0.01}
                value={ducking.duckLevel}
                onChange={(e) => onChangeDucking({ ...ducking, duckLevel: Number(e.target.value) })}
                className="mt-1 w-full accent-amber-500"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-slate-400">
                Attack ({ducking.attackMs}ms)
                <input
                  type="range"
                  min={40}
                  max={400}
                  value={ducking.attackMs}
                  onChange={(e) => onChangeDucking({ ...ducking, attackMs: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </label>
              <label className="text-slate-400">
                Release ({ducking.releaseMs}ms)
                <input
                  type="range"
                  min={150}
                  max={1000}
                  value={ducking.releaseMs}
                  onChange={(e) => onChangeDucking({ ...ducking, releaseMs: Number(e.target.value) })}
                  className="w-full accent-amber-500"
                />
              </label>
            </div>
          </div>

          {/* DSP Controls for selected clip */}
          {selectedClip ? (
            <div className="rounded-xl border border-white/10 bg-slate-900/75 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">{selectedClip.name}</span>
                <button
                  type="button"
                  onClick={() => updateSelectedDsp({ ...DEFAULT_DSP_SETTINGS, trimEndSec: selectedClip.durationSec })}
                  className="text-[10px] text-amber-300 hover:underline"
                >
                  {isAr ? 'إعادة ضبط' : 'Reset'}
                </button>
              </div>
              <label className="block text-slate-300">
                {isAr ? `السرعة: ${selectedClip.dsp.speed.toFixed(2)}×` : `Speed: ${selectedClip.dsp.speed.toFixed(2)}x`}
                <input type="range" min={0.6} max={1.5} step={0.05} value={selectedClip.dsp.speed} onChange={(e) => updateSelectedDsp({ speed: Number(e.target.value) })} className="w-full accent-amber-500" />
              </label>
              <label className="block text-slate-300">
                {isAr ? `الطبقة الصوتية (Pitch Shift): ${selectedClip.dsp.pitchSemitones}` : `Pitch Shift: ${selectedClip.dsp.pitchSemitones} st`}
                <input type="range" min={-8} max={8} step={1} value={selectedClip.dsp.pitchSemitones} onChange={(e) => updateSelectedDsp({ pitchSemitones: Number(e.target.value) })} className="w-full accent-amber-500" />
              </label>
              <label className="block text-slate-300">
                {isAr ? `مستوى الصوت (Gain): ${Math.round(selectedClip.dsp.gain * 100)}%` : `Gain: ${Math.round(selectedClip.dsp.gain * 100)}%`}
                <input type="range" min={0.1} max={1.8} step={0.05} value={selectedClip.dsp.gain} onChange={(e) => updateSelectedDsp({ gain: Number(e.target.value) })} className="w-full accent-amber-500" />
              </label>
              <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                <label className="text-slate-400">
                  Bass {selectedClip.dsp.eqLowDb}dB
                  <input type="range" min={-10} max={10} value={selectedClip.dsp.eqLowDb} onChange={(e) => updateSelectedDsp({ eqLowDb: Number(e.target.value) })} className="w-full accent-amber-500" />
                </label>
                <label className="text-slate-400">
                  Mid {selectedClip.dsp.eqMidDb}dB
                  <input type="range" min={-10} max={10} value={selectedClip.dsp.eqMidDb} onChange={(e) => updateSelectedDsp({ eqMidDb: Number(e.target.value) })} className="w-full accent-amber-500" />
                </label>
                <label className="text-slate-400">
                  Treble {selectedClip.dsp.eqHighDb}dB
                  <input type="range" min={-10} max={10} value={selectedClip.dsp.eqHighDb} onChange={(e) => updateSelectedDsp({ eqHighDb: Number(e.target.value) })} className="w-full accent-amber-500" />
                </label>
              </div>
              <div className="flex flex-wrap gap-3 pt-1 text-[10px]">
                <label className="flex items-center gap-1">
                  <input type="checkbox" checked={selectedClip.dsp.noiseFilterEnabled} onChange={(e) => updateSelectedDsp({ noiseFilterEnabled: e.target.checked })} />
                  <span>{isAr ? 'عزل ضجيج محلي' : 'Noise Filter'}</span>
                </label>
                <label className="flex items-center gap-1">
                  <input type="checkbox" checked={selectedClip.dsp.compressorEnabled} onChange={(e) => updateSelectedDsp({ compressorEnabled: e.target.checked })} />
                  <span>Compressor</span>
                </label>
                <label className="flex items-center gap-1">
                  <input type="checkbox" checked={selectedClip.dsp.normalizeEnabled} onChange={(e) => updateSelectedDsp({ normalizeEnabled: e.target.checked })} />
                  <span>Normalize</span>
                </label>
              </div>
              <button
                type="button"
                onClick={() => void handlePlayClip(selectedClip)}
                className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
              >
                <Play className="h-3.5 w-3.5" />
                {isAr ? 'سماع المقطع بعد المعالجة' : 'Audition Processed'}
              </button>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-white/10 p-3 text-center text-slate-400">
              {isAr ? 'اختر مقطعاً من تبويب «التسجيل والمقاطع» لضبط معالجة الصوت.' : 'Select a clip to edit DSP.'}
            </div>
          )}

          {/* Honest Local Voice Conversion & Browser Codec Note */}
          <div className="rounded-lg border border-sky-500/25 bg-sky-500/10 p-2.5 text-[10px] leading-relaxed text-sky-100">
            <div className="mb-1 flex items-center gap-1 font-bold text-sky-300">
              <Info className="h-3.5 w-3.5" />
              <span>{isAr ? 'ملاحظة فنية حول تحويل الصوت وتوافق المتصفح' : 'Voice Conversion & Codec Note'}</span>
            </div>
            <p>
              {isAr
                ? 'التعديل أعلاه (Pitch Shift) يغيّر طبقة الصوت فقط ولا يُعدّ استنساخاً/تحويلاً عصبياً لهوية صوتية (RVC/So-VITS). التحويل الحقيقي يتطلب نماذج ثقيلة (150MB–1.2GB) وGPU خارجي ولا يعمل بثبات داخل المتصفح فقط.'
                : 'Pitch Shift changes tone only — NOT true neural voice conversion (which needs heavy models/GPU).'}
            </p>
            <p className="mt-1 text-sky-200/90">
              {isAr
                ? `تسجيل المايك: ${audioMime || 'افتراضي'} • تصدير الفيديو: ${videoExport.browserNoteAr}`
                : `Mic MIME: ${audioMime || 'default'} • Video: ${videoExport.mimeType}`}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
