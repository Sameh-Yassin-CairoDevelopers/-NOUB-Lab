import { useRef, useState } from 'react';
import { Plus, Trash2, Play, Sparkles, Image as ImageIcon, Mic } from 'lucide-react';
import {
  AD_TEMPLATES,
  buildScheduledAdsFromKit,
  createBrandKitRecord,
  type AdAnimationStyle,
  type AdSurfaceMode,
  type AdTemplateId,
  type AdvertiserBrandKit,
  type ScheduledAdAppearance,
} from '../studio/advertiserBrandKits';
import { loadSavedAudioClipsMeta, ROYALTY_FREE_AUDIO_LIBRARY } from '../studio/audioStudio';

interface BrandKitsDrawerProps {
  lang: 'ar' | 'en';
  kits: AdvertiserBrandKit[];
  onChangeKits: (next: AdvertiserBrandKit[]) => void;
  onPreviewAd: (kit: AdvertiserBrandKit, templateId: AdTemplateId) => void;
  onScheduleAds: (ads: ScheduledAdAppearance[]) => void;
  episodeDurationSec: number;
}

export function BrandKitsDrawer({
  lang,
  kits,
  onChangeKits,
  onPreviewAd,
  onScheduleAds,
  episodeDurationSec,
}: BrandKitsDrawerProps) {
  const isAr = lang === 'ar';
  const [selectedId, setSelectedId] = useState<string>(kits[0]?.id ?? '');
  const [newName, setNewName] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const savedClips = loadSavedAudioClipsMeta();
  const activeKit = kits.find((k) => k.id === selectedId) ?? kits[0] ?? null;

  const updateKit = (patch: Partial<AdvertiserBrandKit>) => {
    if (!activeKit) return;
    const next = kits.map((k) =>
      k.id === activeKit.id ? { ...k, ...patch, updatedAt: new Date().toISOString() } : k,
    );
    onChangeKits(next);
  };

  const handleAddKit = () => {
    if (!newName.trim()) return;
    const created = createBrandKitRecord({ nameAr: newName.trim() });
    const next = [created, ...kits];
    onChangeKits(next);
    setSelectedId(created.id);
    setNewName('');
    setFeedback(isAr ? `تم إنشاء ملف معلن جديد: ${created.nameAr}` : `Created ${created.nameEn}`);
  };

  const handleDeleteKit = (id: string) => {
    const next = kits.filter((k) => k.id !== id);
    onChangeKits(next);
    if (selectedId === id) setSelectedId(next[0]?.id ?? '');
  };

  const handleUploadLogo = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateKit({ logoDataUrl: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleScheduleAll = () => {
    const allAds = kits.flatMap((k) => buildScheduledAdsFromKit(k, Math.max(60, episodeDurationSec)));
    onScheduleAds(allAds);
    setFeedback(
      isAr
        ? `تمت جدولة ${allAds.length} ظهور إعلاني متحرك على خط زمن الحلقة (${Math.round(episodeDurationSec)} ث).`
        : `Scheduled ${allAds.length} ad appearances.`,
    );
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto p-3.5 text-slate-100">
      <div>
        <h3 className="text-sm font-bold text-white">
          {isAr ? 'ملفات المعلنين (Brand Kits)' : 'Advertiser Brand Kits'}
        </h3>
        <p className="text-[11px] text-slate-400">
          {isAr
            ? 'نظام عام لعدد غير محدود من المعلنين. 4B ولمبادا مجرد مثالين قابلين للتعديل أو الحذف.'
            : 'Unlimited advertiser profiles with reusable voiceovers & 7 animated ad templates.'}
        </p>
      </div>

      {/* Add advertiser */}
      <div className="flex gap-1.5">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder={isAr ? 'اسم معلن جديد...' : 'New advertiser...'}
          className="flex-1 rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-amber-400"
        />
        <button
          type="button"
          onClick={handleAddKit}
          className="flex items-center gap-1 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
        >
          <Plus className="h-3.5 w-3.5" />
          {isAr ? 'إضافة' : 'Add'}
        </button>
      </div>

      {feedback && (
        <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200">
          {feedback}
        </div>
      )}

      {/* Kit selector list */}
      <div className="flex flex-wrap gap-1.5">
        {kits.map((k) => {
          const isActive = activeKit?.id === k.id;
          return (
            <button
              key={k.id}
              type="button"
              onClick={() => setSelectedId(k.id)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                isActive
                  ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                  : 'border-white/10 bg-slate-900/70 text-slate-300 hover:bg-slate-800'
              }`}
            >
              {k.nameAr} {k.isDemoSeed ? (isAr ? '(تجريبي)' : '(Demo)') : ''}
            </button>
          );
        })}
      </div>

      {activeKit && (
        <div className="space-y-2.5 rounded-xl border border-white/10 bg-slate-900/75 p-3 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white">{activeKit.nameAr}</span>
            <button
              type="button"
              onClick={() => handleDeleteKit(activeKit.id)}
              className="flex items-center gap-1 rounded px-2 py-1 text-[10px] text-rose-300 hover:bg-rose-500/15"
            >
              <Trash2 className="h-3 w-3" />
              {isAr ? 'حذف' : 'Delete'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="text-slate-400">
              {isAr ? 'اسم العلامة' : 'Brand Name'}
              <input
                value={activeKit.nameAr}
                onChange={(e) => updateKit({ nameAr: e.target.value })}
                className="mt-0.5 w-full rounded bg-slate-950 px-2 py-1 text-white"
              />
            </label>
            <label className="text-slate-400">
              {isAr ? 'اسم المنتج' : 'Product'}
              <input
                value={activeKit.productNameAr}
                onChange={(e) => updateKit({ productNameAr: e.target.value })}
                className="mt-0.5 w-full rounded bg-slate-950 px-2 py-1 text-white"
              />
            </label>
          </div>

          <label className="block text-slate-400">
            {isAr ? 'الشعار اللفظي (Tagline)' : 'Tagline'}
            <input
              value={activeKit.taglineAr}
              onChange={(e) => updateKit({ taglineAr: e.target.value })}
              className="mt-0.5 w-full rounded bg-slate-950 px-2 py-1 text-white"
            />
          </label>

          {/* Logo + Colors + Surface */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-md border border-white/15 bg-slate-800 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-slate-700"
            >
              <ImageIcon className="h-3.5 w-3.5 text-amber-300" />
              {activeKit.logoDataUrl ? (isAr ? 'تغيير الشعار' : 'Change Logo') : (isAr ? 'رفع شعار PNG/SVG' : 'Upload Logo')}
            </button>
            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadLogo(f);
                e.target.value = '';
              }}
            />
            <input
              type="color"
              value={activeKit.secondaryColor}
              onChange={(e) => updateKit({ secondaryColor: e.target.value })}
              title={isAr ? 'اللون الرئيسي' : 'Primary'}
              className="h-7 w-9 cursor-pointer rounded border border-white/15 bg-transparent"
            />
            <select
              value={activeKit.surfaceMode}
              onChange={(e) => updateKit({ surfaceMode: e.target.value as AdSurfaceMode })}
              className="flex-1 rounded bg-slate-950 px-2 py-1 text-[10px] text-white"
            >
              <option value="dark">{isAr ? 'خلفية داكنة متباينة' : 'Dark Contrast'}</option>
              <option value="light">{isAr ? 'خلفية فاتحة ناصعة' : 'Light Surface'}</option>
              <option value="brand_gradient">{isAr ? 'تدرج ألوان العلامة' : 'Brand Gradient'}</option>
            </select>
          </div>

          {/* Template & Animation */}
          <div className="grid grid-cols-2 gap-2">
            <label className="text-slate-400">
              {isAr ? 'قالب الإعلان (7 قوالب)' : 'Ad Template'}
              <select
                value={activeKit.defaultTemplate}
                onChange={(e) => updateKit({ defaultTemplate: e.target.value as AdTemplateId })}
                className="mt-0.5 w-full rounded bg-slate-950 px-2 py-1 text-white"
              >
                {AD_TEMPLATES.map((t) => (
                  <option key={t.id} value={t.id}>{isAr ? t.labelAr : t.labelEn}</option>
                ))}
              </select>
            </label>
            <label className="text-slate-400">
              {isAr ? 'حركة الدخول/الخروج' : 'Animation'}
              <select
                value={activeKit.defaultAnimation}
                onChange={(e) => updateKit({ defaultAnimation: e.target.value as AdAnimationStyle })}
                className="mt-0.5 w-full rounded bg-slate-950 px-2 py-1 text-white"
              >
                <option value="slide_fade">{isAr ? 'انزلاق وتلاشي' : 'Slide & Fade'}</option>
                <option value="zoom_reveal">{isAr ? 'تكبير وكشف' : 'Zoom Reveal'}</option>
                <option value="wipe_clean">{isAr ? 'مسح نظيف' : 'Clean Wipe'}</option>
                <option value="pulse_glow">{isAr ? 'نبض وإضاءة' : 'Pulse Glow'}</option>
              </select>
            </label>
          </div>

          {/* Reusable Voiceover Clip & SFX */}
          <div className="grid grid-cols-2 gap-2">
            <label className="text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Mic className="h-3 w-3 text-rose-400" />
                {isAr ? 'صوت محفوظ للإعلان' : 'Saved Voiceover'}
              </span>
              <select
                value={activeKit.voiceoverClipId ?? ''}
                onChange={(e) => {
                  const found = savedClips.find((c) => c.id === e.target.value);
                  updateKit({
                    voiceoverClipId: found?.id ?? null,
                    voiceoverClipName: found?.name ?? null,
                  });
                }}
                className="mt-0.5 w-full rounded bg-slate-950 px-2 py-1 text-white"
              >
                <option value="">{isAr ? 'بدون تعليق محفوظ' : 'None'}</option>
                {savedClips.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.durationSec}s)</option>
                ))}
              </select>
            </label>
            <label className="text-slate-400">
              {isAr ? 'مؤثر صوتي' : 'Ad Sting / SFX'}
              <select
                value={activeKit.musicAssetId ?? ''}
                onChange={(e) => updateKit({ musicAssetId: e.target.value || null })}
                className="mt-0.5 w-full rounded bg-slate-950 px-2 py-1 text-white"
              >
                <option value="">{isAr ? 'بدون' : 'None'}</option>
                {ROYALTY_FREE_AUDIO_LIBRARY.filter((a) => a.category !== 'music_bed').map((a) => (
                  <option key={a.id} value={a.id}>{isAr ? a.titleAr : a.titleEn}</option>
                ))}
              </select>
            </label>
          </div>

          {/* Timing & Frequency */}
          <div className="grid grid-cols-2 gap-2">
            <label className="text-slate-400">
              {isAr ? `المدة (${activeKit.defaultDurationSec} ث)` : `Duration (${activeKit.defaultDurationSec}s)`}
              <input
                type="range"
                min={2.5}
                max={14}
                step={0.5}
                value={activeKit.defaultDurationSec}
                onChange={(e) => updateKit({ defaultDurationSec: Number(e.target.value) })}
                className="mt-1 w-full accent-amber-500"
              />
            </label>
            <label className="text-slate-400">
              {isAr ? `تكرار بالحلقة (${activeKit.repeatCount}×)` : `Repeats (${activeKit.repeatCount}x)`}
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                value={activeKit.repeatCount}
                onChange={(e) => updateKit({ repeatCount: Number(e.target.value), placementTimesSec: [] })}
                className="mt-1 w-full accent-amber-500"
              />
            </label>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => onPreviewAd(activeKit, activeKit.defaultTemplate)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
            >
              <Play className="h-3.5 w-3.5" />
              {isAr ? 'معاينة حية للإعلان' : 'Live Ad Preview'}
            </button>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={handleScheduleAll}
        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-600/20 px-3 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-600/30"
      >
        <Sparkles className="h-3.5 w-3.5" />
        {isAr ? 'جدولة جميع الإعلانات تلقائياً على الحلقة' : 'Auto-Schedule All Ads on Timeline'}
      </button>
    </div>
  );
}
