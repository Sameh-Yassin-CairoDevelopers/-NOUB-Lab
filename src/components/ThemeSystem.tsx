import React, { useEffect, useState } from 'react';
import { Check, Palette, X } from 'lucide-react';

export type ThemeId =
  | 'light'
  | 'dark'
  | 'pharaonic'
  | 'crest_dark'
  | 'crest_cream'
  | 'nile_emerald';

export type LangId = 'ar' | 'en';

export interface ThemeDefinition {
  id: ThemeId;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  isDark: boolean;
  themeColor: string;
  stageBgHex: string; // High-contrast museum stage backdrop harmonizing with each theme
  palette: [string, string, string, string];
}

export const DESIGN_THEMES: ThemeDefinition[] = [
  {
    id: 'pharaonic',
    nameAr: 'ملكي فرعوني',
    nameEn: 'Pharaonic Royal',
    descAr: 'عاجي · فيروزي · ذهب ملكي · ملاكيت',
    descEn: 'Ivory · Turquoise · Royal Gold · Malachite',
    isDark: false,
    themeColor: '#03263B',
    stageBgHex: '#04283D',
    palette: ['#F7EED7', '#0D9488', '#D9A441', '#08734A'],
  },
  {
    id: 'crest_dark',
    nameAr: 'ملكي أوروبي',
    nameEn: 'European Royal',
    descAr: 'كحلي ليلي · أزرق ملكي · ذهب · عاجي',
    descEn: 'Night Navy · Royal Blue · Gold · Ivory',
    isDark: true,
    themeColor: '#0D1B2A',
    stageBgHex: '#0D1B2A',
    palette: ['#0D1B2A', '#2B4570', '#D4AF37', '#F5F1E6'],
  },
  {
    id: 'crest_cream',
    nameAr: 'عاجي ملكي',
    nameEn: 'Ivory Royal',
    descAr: 'عاجي · كحلي · برونزي ذهبي · فيروزي',
    descEn: 'Ivory · Navy · Bronze Gold · Teal',
    isDark: false,
    themeColor: '#0D1B2A',
    stageBgHex: '#132336',
    palette: ['#F5F1E6', '#0D1B2A', '#B88B20', '#0D7A72'],
  },
  {
    id: 'nile_emerald',
    nameAr: 'زمردي ليلي',
    nameEn: 'Night Emerald',
    descAr: 'أخضر ليلي · زمردي · فيروزي · ذهب',
    descEn: 'Night Green · Emerald · Teal · Gold',
    isDark: true,
    themeColor: '#071916',
    stageBgHex: '#071916',
    palette: ['#071916', '#10B981', '#2DD4BF', '#E5B94C'],
  },
  {
    id: 'light',
    nameAr: 'نهاري 4B',
    nameEn: '4B Light',
    descAr: 'أزرق ثلجي · أزرق · سماوي · برتقالي',
    descEn: 'Ice · Blue · Cyan · Orange',
    isDark: false,
    themeColor: '#1D426E',
    stageBgHex: '#102642',
    palette: ['#F3F7FC', '#2563EB', '#0891B2', '#EA580C'],
  },
  {
    id: 'dark',
    nameAr: 'ليلي 4B',
    nameEn: '4B Dark',
    descAr: 'كحلي عميق · أزرق · سماوي نيون · برتقالي',
    descEn: 'Deep Navy · Blue · Cyan · Orange',
    isDark: true,
    themeColor: '#08121E',
    stageBgHex: '#08121E',
    palette: ['#08121E', '#3B82F6', '#22D3EE', '#F97316'],
  },
];

const THEME_STORAGE_KEY = 'neuroaxis-theme';
const LANG_STORAGE_KEY = 'neuroaxis-lang';

export function getThemeDef(id: ThemeId): ThemeDefinition {
  return DESIGN_THEMES.find((t) => t.id === id) ?? DESIGN_THEMES[0];
}

export function useThemePreference() {
  const [theme, setTheme] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemeId | null;
      if (saved && DESIGN_THEMES.some((t) => t.id === saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return 'pharaonic';
  });

  useEffect(() => {
    const def = getThemeDef(theme);
    const root = document.documentElement;
    root.setAttribute('data-theme', def.id);
    if (def.isDark) root.classList.add('dark');
    else root.classList.remove('dark');

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', def.themeColor);

    try {
      localStorage.setItem(THEME_STORAGE_KEY, def.id);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  return {
    theme,
    setTheme,
    themeDef: getThemeDef(theme),
  };
}

export function useLangPreference() {
  const [lang, setLang] = useState<LangId>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'ar') return saved;
    } catch {
      // ignore storage errors
    }
    return 'ar';
  });

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('lang', lang);
    root.setAttribute('dir', lang === 'en' ? 'ltr' : 'rtl');
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  const toggleLang = () => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'));

  return { lang, setLang, toggleLang };
}

/**
 * 2.5px Signature 4-Color Ribbon (exact equal 25% hard stops)
 */
export const PaletteRibbon: React.FC = () => (
  <div className="app-palette-ribbon" aria-hidden="true" />
);

interface LanguageToggleProps {
  lang: LangId;
  onToggle: () => void;
  className?: string;
}

/**
 * Strict Spec Rule: Text ONLY ("EN" / "AR"), NO globe/translation icon!
 */
export const LanguageToggle: React.FC<LanguageToggleProps> = ({
  lang,
  onToggle,
  className = '',
}) => (
  <button
    type="button"
    onClick={onToggle}
    title={lang === 'ar' ? 'Switch to English' : 'التبديل للعربية'}
    aria-label={lang === 'ar' ? 'Switch to English' : 'التبديل للعربية'}
    style={{
      backgroundColor: 'rgba(255,255,255,0.10)',
      borderColor: 'var(--topbar-border)',
      color: 'var(--topbar-text)',
    }}
    className={`h-10 w-10 rounded-xl border text-xs font-extrabold tracking-wide flex items-center justify-center transition-transform active:scale-[0.97] hover:opacity-90 shrink-0 ${className}`}
  >
    {lang === 'ar' ? 'EN' : 'AR'}
  </button>
);

interface ThemeSwitcherProps {
  theme: ThemeId;
  lang: LangId;
  onSelectTheme: (id: ThemeId) => void;
  className?: string;
}

/**
 * Strict Spec Rule: Icon ONLY in header/sidebar (NO theme name next to palette icon).
 * Opens BottomSheet on mobile / centered modal on sm+.
 */
export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  theme,
  lang,
  onSelectTheme,
  className = '',
}) => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={lang === 'ar' ? 'اختيار الثيم' : 'Choose theme'}
        aria-label={lang === 'ar' ? 'اختيار الثيم' : 'Choose theme'}
        style={{
          backgroundColor: 'var(--topbar-btn-bg)',
          color: 'var(--topbar-btn-text)',
        }}
        className={`h-10 w-10 rounded-xl flex items-center justify-center transition-transform active:scale-[0.97] hover:opacity-95 shrink-0 ${className}`}
      >
        <Palette className="w-[18px] h-[18px]" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center fade-enter"
          style={{
            backgroundColor: 'var(--sheet-backdrop)',
          }}
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'ar' ? 'اختيار الثيم' : 'Choose theme'}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            dir={lang === 'en' ? 'ltr' : 'rtl'}
            style={{
              backgroundColor: 'var(--sheet-bg)',
              borderColor: 'var(--sheet-border)',
              color: 'var(--app-text)',
            }}
            className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border overflow-hidden shadow-2xl max-h-[85dvh] sm:max-h-[86vh] flex flex-col sheet-enter"
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden flex justify-center pt-2.5 pb-1" style={{ backgroundColor: 'var(--sheet-header-bg)' }}>
              <div className="w-10 h-1 rounded-full" style={{ backgroundColor: 'var(--app-border-strong)' }} />
            </div>

            {/* Header */}
            <div
              className="flex items-center justify-between px-4 py-3 border-b shrink-0"
              style={{
                backgroundColor: 'var(--sheet-header-bg)',
                borderColor: 'var(--sheet-border)',
              }}
            >
              <div>
                <h2 className="text-sm font-extrabold" style={{ color: 'var(--app-heading)' }}>
                  {lang === 'ar' ? 'اختيار نظام الألوان (6 ثيمات)' : 'Color Theme (6 Presets)'}
                </h2>
                <p className="text-[11px]" style={{ color: 'var(--app-muted)' }}>
                  {lang === 'ar'
                    ? 'يُطبّق فوراً على الواجهة وخلفية المختبر ثلاثي الأبعاد'
                    : 'Updates the UI and 3D lab backdrop immediately'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                style={{
                  backgroundColor: 'var(--app-surface)',
                  borderColor: 'var(--app-border)',
                  color: 'var(--app-heading)',
                }}
                className="w-9 h-9 rounded-xl border flex items-center justify-center hover:opacity-80"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 2-Column Theme Grid */}
            <div className="p-4 overflow-y-auto grid grid-cols-2 gap-2.5">
              {DESIGN_THEMES.map((t) => {
                const active = t.id === theme;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      onSelectTheme(t.id);
                      setOpen(false);
                    }}
                    style={{
                      backgroundColor: active ? 'var(--app-primary-soft)' : 'var(--app-surface)',
                      borderColor: active ? 'var(--app-gold)' : 'var(--app-border)',
                      boxShadow: active ? 'var(--primary-glow)' : 'var(--app-card-shadow)',
                    }}
                    className="relative text-start rounded-2xl border-[1.5px] overflow-hidden flex flex-col justify-between transition-transform active:scale-[0.97]"
                  >
                    <div className="p-3 pb-2.5 space-y-2 w-full">
                      <div className="flex items-center justify-between gap-2">
                        {/* 4 Overlapping Color Circles */}
                        <div className="flex items-center">
                          {t.palette.map((hex, i) => (
                            <span
                              key={hex}
                              style={{
                                backgroundColor: hex,
                                borderColor: 'var(--app-surface)',
                                marginInlineStart: i === 0 ? 0 : -6,
                              }}
                              className="w-[18px] h-[18px] rounded-full border-2 shrink-0"
                            />
                          ))}
                        </div>
                        {active && (
                          <span
                            style={{
                              backgroundColor: 'var(--app-gold)',
                              color: '#03263B',
                            }}
                            className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        )}
                      </div>

                      <div>
                        <div className="text-xs font-extrabold truncate" style={{ color: 'var(--app-heading)' }}>
                          {lang === 'ar' ? t.nameAr : t.nameEn}
                        </div>
                        <div className="text-[10px] leading-snug mt-0.5 line-clamp-1" style={{ color: 'var(--app-muted)' }}>
                          {lang === 'ar' ? t.descAr : t.descEn}
                        </div>
                      </div>
                    </div>

                    {/* 4px Bottom Signature Ribbon */}
                    <div
                      className="h-1 w-full shrink-0"
                      style={{
                        backgroundImage: `linear-gradient(90deg, ${t.palette[0]} 0%, ${t.palette[0]} 25%, ${t.palette[1]} 25%, ${t.palette[1]} 50%, ${t.palette[2]} 50%, ${t.palette[2]} 75%, ${t.palette[3]} 75%, ${t.palette[3]} 100%)`,
                      }}
                    />
                  </button>
                );
              })}
            </div>

            {/* Footer */}
            <div
              className="px-4 py-2.5 border-t flex items-center justify-between text-[11px] shrink-0"
              style={{
                backgroundColor: 'var(--sheet-footer-bg)',
                borderColor: 'var(--sheet-border)',
                color: 'var(--app-muted)',
              }}
            >
              <span>
                {lang === 'ar' ? 'اضغط Esc للإغلاق' : 'Press Esc to close'}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                style={{
                  backgroundColor: 'var(--app-primary)',
                  color: 'var(--app-text-on-accent)',
                }}
                className="px-3.5 py-1.5 rounded-xl font-bold text-xs"
              >
                {lang === 'ar' ? 'تم' : 'Done'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
