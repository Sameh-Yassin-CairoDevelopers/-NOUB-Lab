import { X } from 'lucide-react';
import type { AdTemplateId, AdvertiserBrandKit } from '../studio/advertiserBrandKits';

interface BrandAdOverlayProps {
  kit: AdvertiserBrandKit;
  templateId: AdTemplateId;
  lang: 'ar' | 'en';
  onClose?: () => void;
}

export function BrandAdOverlay({ kit, templateId, lang, onClose }: BrandAdOverlayProps) {
  const isAr = lang === 'ar';
  const isLight = kit.surfaceMode === 'light';
  const isGrad = kit.surfaceMode === 'brand_gradient';

  const bgStyle: React.CSSProperties = isGrad
    ? { background: `linear-gradient(135deg, ${kit.primaryColor}, ${kit.secondaryColor})` }
    : isLight
      ? { backgroundColor: '#ffffff', color: '#0f172a' }
      : { backgroundColor: kit.primaryColor || '#0f172a', color: '#f8fafc' };

  const textMain = isLight ? 'text-slate-900' : 'text-white';
  const textSub = isLight ? 'text-slate-600' : 'text-slate-200/90';
  const borderCol = isLight ? 'border-slate-200' : 'border-white/20';

  const logoBadge = kit.logoDataUrl ? (
    <img
      src={kit.logoDataUrl}
      alt={kit.nameAr}
      className="h-14 w-auto max-w-[140px] object-contain rounded-lg bg-white/95 p-1.5 shadow"
    />
  ) : (
    <div
      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-lg font-black shadow-lg"
      style={{ backgroundColor: kit.secondaryColor, color: '#0f172a' }}
    >
      {kit.nameEn.slice(0, 2).toUpperCase()}
    </div>
  );

  if (templateId === 'full_screen_ad') {
    return (
      <div
        className="pointer-events-auto absolute inset-0 z-40 flex flex-col items-center justify-center p-8 text-center animate-fade-in"
        style={bgStyle}
      >
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute left-4 top-4 rounded-full bg-black/40 p-2 text-white hover:bg-black/65"
            aria-label="إغلاق الإعلان"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <div
          className="mb-4 h-1.5 w-24 rounded-full"
          style={{ backgroundColor: kit.secondaryColor }}
        />
        <div className="mb-5 scale-125">{logoBadge}</div>
        <h2 className={`text-3xl font-black tracking-tight sm:text-4xl ${textMain}`}>
          {isAr ? kit.nameAr : kit.nameEn}
        </h2>
        <p className={`mt-2 max-w-xl text-lg font-semibold ${textSub}`}>
          {kit.productNameAr}
        </p>
        <p className={`mt-2 max-w-lg text-sm ${textSub}`}>
          {kit.productDescAr}
        </p>
        <div
          className="mt-6 rounded-lg px-5 py-2 text-sm font-bold shadow"
          style={{ backgroundColor: kit.secondaryColor, color: '#0f172a' }}
        >
          {isAr ? kit.taglineAr : kit.taglineEn}
        </div>
      </div>
    );
  }

  if (templateId === 'side_screen_ad') {
    return (
      <div
        className={`pointer-events-auto absolute bottom-16 start-4 top-16 z-30 flex w-64 flex-col justify-between rounded-2xl border p-5 shadow-2xl ${borderCol}`}
        style={bgStyle}
      >
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="self-end rounded-full bg-black/30 p-1 text-white hover:bg-black/50"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
        <div className="flex flex-col items-center gap-3 text-center">
          {logoBadge}
          <h3 className={`text-lg font-black ${textMain}`}>{isAr ? kit.nameAr : kit.nameEn}</h3>
          <p className={`text-xs font-semibold ${textSub}`}>{kit.productNameAr}</p>
          <p className={`text-[11px] leading-relaxed ${textSub}`}>{kit.productDescAr}</p>
        </div>
        <div
          className="rounded-lg px-3 py-2 text-center text-xs font-bold"
          style={{ backgroundColor: kit.secondaryColor, color: '#0f172a' }}
        >
          {isAr ? kit.taglineAr : kit.taglineEn}
        </div>
      </div>
    );
  }

  if (templateId === 'animated_logo') {
    return (
      <div className="pointer-events-auto absolute inset-x-0 top-16 z-30 flex justify-center">
        <div
          className={`flex items-center gap-4 rounded-2xl border px-6 py-4 shadow-2xl ${borderCol}`}
          style={bgStyle}
        >
          {logoBadge}
          <div>
            <div className={`text-lg font-black ${textMain}`}>{isAr ? kit.nameAr : kit.nameEn}</div>
            <div className={`text-xs font-semibold ${textSub}`}>{isAr ? kit.taglineAr : kit.taglineEn}</div>
          </div>
          {onClose && (
            <button type="button" onClick={onClose} className="ms-2 rounded-full bg-black/25 p-1 text-white">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  if (templateId === 'sponsor_banner') {
    return (
      <div className="pointer-events-auto absolute start-4 top-4 z-30">
        <div
          className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2 shadow-xl ${borderCol}`}
          style={bgStyle}
        >
          <div
            className="flex h-8 w-8 items-center justify-center rounded-md text-xs font-black"
            style={{ backgroundColor: kit.secondaryColor, color: '#0f172a' }}
          >
            {kit.nameEn.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <div className={`text-[10px] font-bold uppercase tracking-wider ${textSub}`}>
              {isAr ? 'برعاية' : 'Sponsored by'}
            </div>
            <div className={`text-xs font-black ${textMain}`}>{isAr ? kit.nameAr : kit.nameEn}</div>
          </div>
          {onClose && (
            <button type="button" onClick={onClose} className="ms-1 rounded-full bg-black/20 p-1 text-white">
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>
    );
  }

  // product_reveal, motion_graphics, lower_third
  return (
    <div className="pointer-events-auto absolute bottom-14 start-4 z-30 max-w-md">
      <div
        className={`flex items-center gap-3.5 rounded-2xl border px-4 py-3 shadow-2xl ${borderCol}`}
        style={bgStyle}
      >
        {logoBadge}
        <div className="min-w-0 flex-1">
          <div
            className="mb-1 inline-block rounded px-1.5 py-0.5 text-[9px] font-bold"
            style={{ backgroundColor: kit.secondaryColor, color: '#0f172a' }}
          >
            {templateId === 'product_reveal'
              ? isAr ? 'عرض منتج' : 'Product Reveal'
              : templateId === 'motion_graphics'
                ? isAr ? 'فاصل موشن' : 'Motion Ad'
                : isAr ? 'راعي الحلقة' : 'Sponsor'}
          </div>
          <div className={`truncate text-sm font-black ${textMain}`}>{kit.productNameAr}</div>
          <div className={`line-clamp-2 text-[11px] ${textSub}`}>
            {isAr ? kit.taglineAr : kit.taglineEn} — {kit.productDescAr}
          </div>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} className="self-start rounded-full bg-black/25 p-1 text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
