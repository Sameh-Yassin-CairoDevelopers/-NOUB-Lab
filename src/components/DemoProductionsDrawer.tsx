import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clapperboard,
  Download,
  Film,
  Loader2,
  Play,
  Square,
  Trash2,
  Video,
} from 'lucide-react';
import {
  DEMO_PRODUCTIONS,
  computeDemoDurationBreakdown,
  estimateDemoStorageQuota,
  loadDemoVideoFromVault,
  type DemoProductionSpec,
  type StoredDemoVideoMeta,
} from '../studio/demoProductions';
import { getAnchorPersona } from '../studio/anchorCatalog';

export interface DemoRenderQueueState {
  active: boolean;
  currentDemoId: string | null;
  completedIds: string[];
  totalCount: number;
  elapsedSec: number;
}

export interface DemoProductionsDrawerProps {
  lang: 'ar' | 'en';
  accentHex: string;
  activeDemoId: string | null;
  isPlaying: boolean;
  isRecording: boolean;
  recordingSec: number;
  vaultMeta: Record<string, StoredDemoVideoMeta>;
  renderQueue: DemoRenderQueueState;
  onWatchLive: (demo: DemoProductionSpec) => void;
  onRenderAndSaveWebm: (demo: DemoProductionSpec) => void;
  onRenderAllSequentially: () => void;
  onCancelQueue: () => void;
  onDeleteSavedVideo: (demoId: string) => void;
}

function formatBytesMb(bytes: number): string {
  if (bytes <= 0) return '0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatSecLabel(sec: number, isAr: boolean): string {
  const s = Math.round(sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (mins > 0) {
    return isAr ? `${mins} د ${rem} ث` : `${mins}m ${rem}s`;
  }
  return isAr ? `${rem} ث` : `${rem}s`;
}

export const DemoProductionsDrawer: React.FC<DemoProductionsDrawerProps> = ({
  lang,
  accentHex,
  activeDemoId,
  isPlaying,
  isRecording,
  recordingSec,
  vaultMeta,
  renderQueue,
  onWatchLive,
  onRenderAndSaveWebm,
  onRenderAllSequentially,
  onCancelQueue,
  onDeleteSavedVideo,
}) => {
  const isAr = lang === 'ar';
  const [expandedScenesId, setExpandedScenesId] = useState<string | null>(null);
  const [previewVideoUrls, setPreviewVideoUrls] = useState<Record<string, string>>({});
  const [quota, setQuota] = useState<{ supported: boolean; usedMb: number; quotaMb: number }>({
    supported: false,
    usedMb: 0,
    quotaMb: 0,
  });

  useEffect(() => {
    let alive = true;
    estimateDemoStorageQuota().then((q) => {
      if (alive) setQuota(q);
    });
    return () => {
      alive = false;
    };
  }, [vaultMeta]);

  // Lazily create object URLs for any stored WebM videos in IndexedDB so they play immediately on reload
  useEffect(() => {
    let alive = true;
    const keys = Object.keys(vaultMeta);
    keys.forEach((demoId) => {
      if (previewVideoUrls[demoId]) return;
      void loadDemoVideoFromVault(demoId).then((rec) => {
        if (!alive || !rec) return;
        const url = URL.createObjectURL(rec.blob);
        setPreviewVideoUrls((prev) => {
          if (prev[demoId]) {
            URL.revokeObjectURL(url);
            return prev;
          }
          return { ...prev, [demoId]: url };
        });
      });
    });

    // Clean up deleted keys
    setPreviewVideoUrls((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const id of Object.keys(next)) {
        if (!vaultMeta[id]) {
          URL.revokeObjectURL(next[id]);
          delete next[id];
          changed = true;
        }
      }
      return changed ? next : prev;
    });

    return () => {
      alive = false;
    };
  }, [vaultMeta]);

  // Revoke all URLs on unmount
  useEffect(() => {
    return () => {
      Object.values(previewVideoUrls).forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const handleDownloadSaved = async (demo: DemoProductionSpec) => {
    const rec = await loadDemoVideoFromVault(demo.id);
    if (!rec) return;
    const url = URL.createObjectURL(rec.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NOUB-Studio-${demo.id}.webm`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const savedCount = DEMO_PRODUCTIONS.filter((d) => Boolean(vaultMeta[d.id])).length;

  return (
    <div className="space-y-3">
      {/* Section Overview + Batch Export */}
      <div className="rounded-xl bg-[#0a172b] border border-slate-700/80 p-3 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-xs font-extrabold text-white">
              {isAr ? 'الأعمال التجريبية الجاهزة (3 حلقات)' : 'Demo Productions (3 Ready Episodes)'}
            </h3>
            <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
              {isAr
                ? 'ثلاثة أعمال متكاملة باستوديوهات ومقدمين مختلفين (90–120 ثانية لكل عمل) مع رسوم بيانية وإعلانات وخاتمة، متاحة للبث الحي أو التحميل بصيغة WebM.'
                : 'Three distinct 90–120s shows with unique sets, hosts, charts, commercials & outros ready to watch or export as WebM.'}
            </p>
          </div>
          <span className="text-[11px] font-bold text-slate-300 whitespace-nowrap shrink-0">
            {savedCount}/3 {isAr ? 'ملف محفوظ' : 'saved'}
          </span>
        </div>

        <div className="text-[10px] text-slate-400 leading-relaxed bg-[#060f1d] border border-slate-800 rounded-lg p-2">
          {isAr ? (
            <>
              الموسيقى التصويرية والمؤثرات الصوتية وفواصل الإعلانات تُسجَّل فعلياً داخل ملف <span className="text-sky-300 font-bold">WebM</span>، بينما يظهر صوت نطق المتصفح أثناء العرض الحي وترتبط ترجمة الحوار المتزامنة على الشاشة. التخزين المحلي: {quota.supported ? `${quota.usedMb} / ${quota.quotaMb} MB` : 'متاح في IndexedDB'}.
            </>
          ) : (
            <>
              Studio music beds, auto-ducking & stings mix directly into downloadable <span className="text-sky-300 font-bold">WebM</span> exports; synced captions remain visible across both live playback and exports. Storage: {quota.supported ? `${quota.usedMb} / ${quota.quotaMb} MB` : 'IndexedDB ready'}.
            </>
          )}
        </div>

        {renderQueue.active ? (
          <div className="rounded-lg bg-amber-950/35 border border-amber-500/45 p-2.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-amber-200">
              <span className="flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>
                  {isAr
                    ? `جارٍ تسجيل وحفظ العمل ${renderQueue.completedIds.length + 1} من ${renderQueue.totalCount}...`
                    : `Rendering demo ${renderQueue.completedIds.length + 1} of ${renderQueue.totalCount}...`}
                </span>
              </span>
              <span className="tabular-nums text-[11px]">{formatSecLabel(recordingSec, isAr)}</span>
            </div>
            <button
              type="button"
              onClick={onCancelQueue}
              className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-100 whitespace-nowrap"
            >
              {isAr ? 'إلغاء التسجيل المتتابع' : 'Cancel Batch Render'}
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={isRecording}
            onClick={onRenderAllSequentially}
            className="w-full py-2 px-3 rounded-xl text-xs font-extrabold text-slate-950 flex items-center justify-center gap-2 shadow disabled:opacity-50 whitespace-nowrap"
            style={{ backgroundColor: accentHex }}
          >
            <Clapperboard className="w-4 h-4 shrink-0" />
            <span>
              {isAr
                ? 'توليد وحفظ الفيديوهات الثلاثة تباعاً (.webm)'
                : 'Render & Save All 3 WebM Videos'}
            </span>
          </button>
        )}
      </div>

      {/* The 3 Ready Productions */}
      {DEMO_PRODUCTIONS.map((demo) => {
        const timing = computeDemoDurationBreakdown(demo, 1.0);
        const savedMeta = vaultMeta[demo.id];
        const previewUrl = previewVideoUrls[demo.id];
        const isCurrentActive = activeDemoId === demo.id;
        const isThisLive = isCurrentActive && isPlaying;
        const isThisRecording = isCurrentActive && isRecording;
        const isExpanded = expandedScenesId === demo.id;

        const castNames = [
          getAnchorPersona(demo.slotA.personaId),
          getAnchorPersona(demo.slotB.personaId),
          ...(demo.slotC ? [getAnchorPersona(demo.slotC.personaId)] : []),
        ].map((p) => (isAr ? p.nameAr : p.nameEn));

        return (
          <article
            key={demo.id}
            className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
              isCurrentActive
                ? 'bg-[#0e1e36] border-slate-500'
                : 'bg-[#091526]/90 border-slate-700/80'
            }`}
          >
            {/* Header & Plaintext Metadata */}
            <div className="space-y-1">
              <div className="flex items-start justify-between gap-2">
                <div className="text-xs font-extrabold text-white leading-snug">
                  <span style={{ color: demo.accentHex }} className="me-1.5">
                    0{demo.order}.
                  </span>
                  {isAr ? demo.titleAr : demo.titleEn}
                </div>
                <span className="text-[11px] font-bold text-slate-300 tabular-nums whitespace-nowrap shrink-0">
                  {formatSecLabel(timing.totalSec, isAr)}
                </span>
              </div>

              <div className="text-[11px] text-slate-300 leading-relaxed">
                {isAr ? demo.summaryAr : demo.summaryEn}
              </div>

              <div className="text-[10px] text-slate-400 pt-1 space-y-0.5 leading-relaxed border-t border-slate-800/80">
                <div>
                  <span className="text-slate-300 font-bold">{isAr ? 'الاستوديو:' : 'Set:'}</span>{' '}
                  {isAr ? demo.studioLabelAr : demo.studioLabelEn}
                </div>
                <div>
                  <span className="text-slate-300 font-bold">{isAr ? 'المقدمون:' : 'Cast:'}</span>{' '}
                  {castNames.join(' · ')} ·{' '}
                  {isAr ? 'أيدي طبيعية بدون ورق أو أقلام' : 'Zero held props'}
                </div>
                <div>
                  <span className="text-slate-300 font-bold">{isAr ? 'الهيكل:' : 'Structure:'}</span>{' '}
                  {timing.sceneCount} {isAr ? 'مشاهد' : 'scenes'} ·{' '}
                  {demo.graphicsCues.length} {isAr ? 'رسوم بيانية' : 'graphics'} ·{' '}
                  {isAr ? 'إعلان 4B + إعلان لمبادا + خاتمة' : '4B & Lambada ads + Outro'}
                </div>
              </div>
            </div>

            {/* Primary Live & Capture Actions */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={isRecording}
                onClick={() => onWatchLive(demo)}
                className={`py-2 px-2.5 rounded-lg text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50 ${
                  isThisLive && !isThisRecording
                    ? 'bg-emerald-500 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-600/80'
                }`}
              >
                {isThisLive && !isThisRecording ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                    <span>{isAr ? 'بث حي قيد التشغيل' : 'Live Playing'}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 shrink-0" />
                    <span>{isAr ? 'مشاهدة بالاستوديو' : 'Watch Live 3D'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isRecording}
                onClick={() => onRenderAndSaveWebm(demo)}
                className="py-2 px-2.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Video className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isThisRecording
                    ? `${isAr ? 'جارٍ التوليد' : 'Rendering'} (${formatSecLabel(recordingSec, isAr)})`
                    : savedMeta
                      ? isAr
                        ? 'إعادة توليد WebM'
                        : 'Re-Render WebM'
                      : isAr
                        ? 'توليد وحفظ WebM'
                        : 'Render & Save'}
                </span>
              </button>
            </div>

            {/* Saved WebM Video Playback + Direct Download */}
            {savedMeta && (
              <div className="rounded-lg bg-[#050d18] border border-emerald-500/45 p-2 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5 shrink-0" />
                    <span>{isAr ? 'ملف الفيديو النهائي جاهز للمشاهدة والتحميل' : 'Saved WebM Ready'}</span>
                  </span>
                  <span className="text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                    {formatBytesMb(savedMeta.sizeBytes)} · {formatSecLabel(savedMeta.durationSec, isAr)}
                  </span>
                </div>

                {previewUrl && (
                  <video
                    src={previewUrl}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full rounded-lg bg-black aspect-video border border-slate-800"
                  />
                )}

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleDownloadSaved(demo)}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" />
                    <span>{isAr ? 'تحميل ملف الفيديو (.webm)' : 'Download Video (.webm)'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSavedVideo(demo.id)}
                    title={isAr ? 'حذف النسخة المحفوظة' : 'Delete saved WebM'}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-900/60 text-slate-300 hover:text-red-300 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* Collapsible Scene Breakdown */}
            <div>
              <button
                type="button"
                onClick={() => setExpandedScenesId(isExpanded ? null : demo.id)}
                className="w-full flex items-center justify-between text-[11px] font-bold text-slate-300 hover:text-white py-1"
              >
                <span>{isAr ? `عرض تفاصيل المشاهد (${demo.segments.length})` : `Inspect ${demo.segments.length} Scenes`}</span>
                {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              {isExpanded && (
                <div className="mt-1.5 space-y-1.5 max-h-56 overflow-y-auto pe-1">
                  {demo.segments.map((seg, idx) => {
                    const b = seg.beats[0];
                    const speakerLabel =
                      b?.guestSlot === 'C' && demo.slotC
                        ? getAnchorPersona(demo.slotC.personaId).nameAr
                        : b?.speaker === 'B'
                          ? getAnchorPersona(demo.slotB.personaId).nameAr
                          : getAnchorPersona(demo.slotA.personaId).nameAr;
                    const cue = demo.graphicsCues.find((c) => c.sceneId === seg.id);
                    return (
                      <div
                        key={seg.id}
                        className="rounded-lg bg-[#050d18] border border-slate-800 p-2 text-[10px] space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2 font-bold text-slate-100">
                          <span className="truncate">
                            {idx + 1}. {seg.headline}
                          </span>
                          <span className="text-slate-400 shrink-0">
                            {speakerLabel}
                          </span>
                        </div>
                        {b && (
                          <div className="text-slate-400 leading-relaxed line-clamp-2">
                            {b.text}
                          </div>
                        )}
                        {(cue || (b?.breakAfter && b.breakAfter !== 'none')) && (
                          <div className="text-sky-300 font-bold pt-0.5">
                            {cue && <span>{isAr ? `جرافيك: ${cue.title}` : `Graphic: ${cue.title}`}</span>}
                            {cue && b?.breakAfter && b.breakAfter !== 'none' && ' · '}
                            {b?.breakAfter === 'ad_4b' && (isAr ? 'فاصل إعلاني: فور بي 4B (12ث)' : 'Break: 4B Ad')}
                            {b?.breakAfter === 'ad_lambada' && (isAr ? 'فاصل إعلاني: لمبادا أوشن فودز (12ث)' : 'Break: Lambada Ad')}
                            {b?.breakAfter === 'show_outro' && (isAr ? 'خاتمة البرنامج' : 'Show Outro')}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
};
