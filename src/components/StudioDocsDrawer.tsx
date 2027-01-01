import React from 'react';
import {
  BookOpen,
  Camera,
  Cloud,
  Coins,
  Film,
  FolderKanban,
  Layers,
  LayoutGrid,
  Package,
  Save,
  Shield,
  Sparkles,
  Users,
  Video,
  Wand2,
} from 'lucide-react';
import type { LangId } from './ThemeSystem';

export interface StudioDocsDrawerProps {
  lang: LangId;
  accentHex: string;
}

interface DocSection {
  id: string;
  icon: React.ReactNode;
  titleAr: string;
  titleEn: string;
  itemsAr: string[];
  itemsEn: string[];
}

const DOC_SECTIONS: DocSection[] = [
  {
    id: 'studios',
    icon: <Layers className="w-4 h-4" />,
    titleAr: 'الاستوديوهات والمساحة الممتدة',
    titleEn: 'Studios & Extended Space Mode',
    itemsAr: [
      'يضم التطبيق 5 استوديوهات جاهزة مرتبطة بالبرامج، بالإضافة إلى التصميم المعماري النهاري (A)، منصة المنتجات (C)، والاستوديو الممتد متعدد المناطق (E).',
      'يتيح مفتاح «نمط المساحة» التبديل بين الوضع القياسي والوضع الممتد لإتاحة مساحة أوسع حول المكتب لاستيعاب الضيوف ووحدات الإضاءة والرفوف دون تكدس.',
    ],
    itemsEn: [
      'Includes 5 built-in show sets plus Daylight Editorial Loft (A), Brand & Demo Stage (C), and Extended Multi-Zone Stage (E).',
      'Switch Space Mode between Standard and Extended to expand the stage floor and open left/right placement bays for larger scenes.',
    ],
  },
  {
    id: 'decor',
    icon: <LayoutGrid className="w-4 h-4" />,
    titleAr: 'تخصيص الديكور وتبديل الخامات',
    titleEn: 'Decor Customization & Materials',
    itemsAr: [
      'من تبويب «العناصر» يمكنك إخفاء أو استعادة أي عنصر أساسي في الاستوديو إلى موضعه الأصلي.',
      'من تبويب «الأثاث واللون» يمكنك تبديل شكل المكتب، طراز الكراسي، خامات السطح والأرضية، درجة الجدار، ومزاج الإضاءة.',
    ],
    itemsEn: [
      'In Elements, hide or restore any built-in studio part back to its exact original anchor.',
      'In Swaps, switch desk shape, chair style, desk/floor finishes, architectural wall tone, and lighting mood.',
    ],
  },
  {
    id: 'library',
    icon: <Package className="w-4 h-4" />,
    titleAr: 'مكتبة العناصر القابلة للتوسيع',
    titleEn: 'Extensible Component Library',
    itemsAr: [
      'مكتبة مبنية على بيانات منظمة في 9 فئات: المكاتب، المقاعد، الشاشات، البانرات، وحدات الإضاءة، النباتات والديكور، منصات عرض المنتجات، الرفوف، والألواح الجدارية.',
      'لكل عنصر مضاف يمكنك تعديل: المكان، الحجم (Scale)، الدوران، اللون، الإظهار أو الإخفاء، أو الحذف. وتُحمَّل العناصر الإضافية تلقائياً من جدول studio_components عند ربط Supabase.',
    ],
    itemsEn: [
      'Data-driven registry across 9 categories: desks, seating, screens, banners, lighting, decor, product displays, storage shelving, and wall panels.',
      'Each placed item supports zone move, scale, rotation offset, color swatch, hide/show toggle, and delete. Extra catalog items load automatically from Supabase studio_components when connected.',
    ],
  },
  {
    id: 'anchors',
    icon: <Users className="w-4 h-4" />,
    titleAr: 'المذيعون ومختبر المقارنة',
    titleEn: 'Anchors & Comparison Stage',
    itemsAr: [
      'اختيار المذيع (أ) والمذيع (ب) من 12 شخصية ثلاثية الأبعاد مع ضبط مستوى الابتسامة وموضع الجلوس تلقائياً حسب الاستوديو.',
      'يتوفر مختبر مقارنة جنباً إلى جنب لمعاينة 3 نماذج تحت إضاءة موحدة وملاحظات التراخيص التجارية.',
    ],
    itemsEn: [
      'Assign Host A and Host B from 12 3D anchor personas with smile adjustment and automatic set-matched seating.',
      'Includes a side-by-side 3-candidate comparison stage with lighting parity and license notes.',
    ],
  },
  {
    id: 'shows',
    icon: <Film className="w-4 h-4" />,
    titleAr: 'البرامج والسيناريو (المانشيتات والحوار)',
    titleEn: 'Shows, Headlines & Dialogue Script',
    itemsAr: [
      '10 قوالب برامج جاهزة تتضمن مانشيتات وفقرات حوارية متعاقبة.',
      'يمكنك إضافة فقرات وجمل جديدة، ترتيبها، تحديد المتحدث، زاوية وحركة الكاميرا لكل جملة، ووقفة أو فاصل إعلاني بعدها.',
    ],
    itemsEn: [
      '10 ready show themes bundled with sample segments and dialogue beats.',
      'Add, reorder, or edit segments and beats with per-beat speaker, camera shot, motion, pause, and optional commercial break.',
    ],
  },
  {
    id: 'cameras',
    icon: <Camera className="w-4 h-4" />,
    titleAr: 'الكاميرات والإخراج',
    titleEn: 'Cameras & Directing',
    itemsAr: [
      '8 زوايا كاميرا جاهزة (عامة، قريبة، مذيع أ/ب، خلف الكتف، سينمائية، علوية) مع 6 أنماط حركة.',
      'يتوفر إطار الأمان العمودي 9:16 لمراجعة لقطات Reels وShorts قبل التسجيل.',
    ],
    itemsEn: [
      '8 camera presets (wide, tight two-shot, Host A/B, OTS left/right, cinema hero, crane overview) with 6 motion styles.',
      'Toggle the non-destructive 9:16 Reels safe guide to verify vertical framing.',
    ],
  },
  {
    id: 'graphics',
    icon: <Sparkles className="w-4 h-4" />,
    titleAr: 'الجرافيكس والشريط الإخباري والعلامات التجريبية',
    titleEn: 'Graphics, Ticker & Sample Sponsors',
    itemsAr: [
      'التحكم في شعار NOUB Studio، شارة مباشر، الشريط السفلي للمانشيت، والشريط الإخباري المتحرك مع جلب عناوين RSS اختيارياً عند تشغيل الخادم.',
      'بيانات 4B ولمبادا المتوفرة داخل الاستوديو هي نماذج تجريبية قابلة للإخفاء أو الاستبدال برفع شعار آخر في أي وقت.',
    ],
    itemsEn: [
      'Toggle the NOUB Studio bug, LIVE badge, lower-third headline, and scrolling ticker (with optional RSS fetch when running with the local server).',
      'Built-in 4B and Lambada graphics are removable demo sponsor samples — hide them or upload your own logo at any time.',
    ],
  },
  {
    id: 'persistence',
    icon: <Save className="w-4 h-4" />,
    titleAr: 'الحفظ والاسترجاع والنسخ المتعددة',
    titleEn: 'Save, Restore & Multiple Presets',
    itemsAr: [
      'يُحفظ آخر تعديل تلقائياً لكل استوديو محلياً في المتصفح مع بقاء التصميم الأصلي محفوظاً للرجوع إليه بضغطة واحدة.',
      'يمكنك حفظ عدة نسخ مسماة لنفس الاستوديو، وتُزامَن مع حسابك السحابي تلقائياً عند تسجيل الدخول.',
    ],
    itemsEn: [
      'Active edits auto-save locally per studio set while keeping the original design untouched for one-click revert.',
      'Save multiple named presets per studio set; presets sync to Supabase when signed in.',
    ],
  },
  {
    id: 'export',
    icon: <Video className="w-4 h-4" />,
    titleAr: 'الصوت المحلي وتصدير الفيديو (WebM)',
    titleEn: 'Local Audio Import & Video Export',
    itemsAr: [
      'يدعم الاستوديو استيراد وتشغيل ملفات الصوت المحلية (WAV / MP3 / M4A / OGG) وتمريرها مباشرة مع الميكروفون إلى تسجيل الفيديو بصيغة WebM بدقة 1280×720.',
      'تمت إزالة جميع خدمات تحويل النص إلى صوت المدفوعة؛ يتاح خيار نطق المتصفح المجاني للمعاينة الصوتية السريعة فقط.',
    ],
    itemsEn: [
      'Import and play local audio files (WAV/MP3/M4A/OGG) routed directly with optional mic input into 1280×720 WebM video exports.',
      'All paid cloud TTS services are removed. Optional free browser speech is kept strictly for quick preview.',
    ],
  },
  {
    id: 'projects_hierarchy',
    icon: <FolderKanban className="w-4 h-4" />,
    titleAr: 'المشاريع والبرامج والحلقات',
    titleEn: 'Projects, Programs & Episodes',
    itemsAr: [
      'ينظم NOUB Studio العمل في هيكل واضح: مشروع ← برنامج ← حلقة/إعلان ← مشاهد.',
      'يمكنك حفظ حالة الاستوديو والديكور والسيناريو والجرافيك والصوت داخل الحلقة واسترجاعها في أي وقت، محلياً أو عبر حساب Supabase المعزول.',
    ],
    itemsEn: [
      'Organize work cleanly across Projects → Programs → Episodes/Spots → Scenes.',
      'Save and restore full studio, decor, script, graphics, and audio state locally or in your isolated Supabase account.',
    ],
  },
  {
    id: 'production_engine',
    icon: <Wand2 className="w-4 h-4" />,
    titleAr: 'محرك الإنتاج: قياسي مقابل إخراج متقدم',
    titleEn: 'Production Engine: Standard vs Advanced',
    itemsAr: [
      'قفل اعتماد السيناريو يمنع استبدال النص المعتمد إلا بعد فك القفل أو تأكيد صريح.',
      'الإنتاج القياسي يوزع زوايا الكاميرا والحركات وإشارات الجرافيك تلقائياً دون تغيير كلمة من النص.',
      'الإخراج المتقدم يضيف التقاط وحفظ زوايا كاميرا مخصصة، تحديد مدة اللقطة، الانتقالات، الإضاءة، نبرة الأداء، وبطاقات جرافيك موقوتة مدمجة في الفيديو (720p أو 1080p).',
    ],
    itemsEn: [
      'Script approval lock prevents overwriting approved text without explicit unlock or confirmation.',
      'Standard Production auto-plans cameras, motions, cadence, and graphic cues without touching script words.',
      'Advanced Direction unlocks custom camera capture/presets, shot duration overrides, transitions, lighting mood, anchor mood, and timed graphics synced inside 720p/1080p WebM exports.',
    ],
  },
  {
    id: 'credits',
    icon: <Coins className="w-4 h-4" />,
    titleAr: 'سياسة النقاط والاستهلاك',
    titleEn: 'Credits & Usage Policy',
    itemsAr: [
      'العمليات المحلية (التصفح، تعديل الديكور، الكاميرا، المعاينة، الصور، استيراد الصوت وتصدير WebM) تكلفتها 0 نقاط دائماً.',
      'رصيد البداية التجريبي الافتراضي 10,000 نقطة (قابل للتعديل من الإدارة) وتتم كل عمليات الخصم والحجز والاسترداد حصراً داخل قاعدة البيانات عند ربط Supabase.',
    ],
    itemsEn: [
      'Local operations (browse, decor edit, camera framing, preview, snapshots, local audio import & WebM export) always cost 0 credits.',
      'Default trial grant is 10,000 credits (admin-configurable); real reserve/settle/refund runs exclusively inside DB-authoritative RPCs on Supabase.',
    ],
  },
  {
    id: 'admin_rbac',
    icon: <Shield className="w-4 h-4" />,
    titleAr: 'الأدوار ولوحة الإدارة',
    titleEn: 'Roles & Admin Console',
    itemsAr: [
      'يدعم النظام أدوار owner و admin و user مع حماية الصلاحيات داخل قاعدة البيانات وسياسات RLS، وتسجيل تدقيق غير قابل للتعديل للعمليات الإدارية.',
    ],
    itemsEn: [
      'Supports owner, admin, and user roles enforced by database RLS & RPCs, backed by an append-only audit log for administrative actions.',
    ],
  },
  {
    id: 'account',
    icon: <Cloud className="w-4 h-4" />,
    titleAr: 'الحساب السحابي (البريد الإلكتروني وكلمة المرور)',
    titleEn: 'Cloud Account (Email & Password)',
    itemsAr: [
      'عند ربط متغيرات البيئة العامة لمشروع Supabase، يمكن لأي مستخدم إنشاء حساب جديد أو تسجيل الدخول بالبريد الإلكتروني وكلمة المرور مباشرة مع عزل كامل لبياناته، ويُمنح رصيد البداية التجريبي تلقائياً.',
    ],
    itemsEn: [
      'Once public Supabase keys are configured, users can sign up or sign in with email and password directly with isolated RLS data and automatic trial credit provisioning.',
    ],
  },
];

export const StudioDocsDrawer: React.FC<StudioDocsDrawerProps> = ({ lang, accentHex }) => {
  const isAr = lang === 'ar';
  return (
    <div className="space-y-3">
      <div className="p-3 rounded-xl bg-[#0b192c] border border-slate-700/80 space-y-1">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 shrink-0" style={{ color: accentHex }} />
          <div className="text-sm font-extrabold text-white">NOUB Studio</div>
        </div>
        <div className="text-[11px] font-semibold text-amber-300">
          Human-led. Intelligence-assisted.
        </div>
        <p className="text-[11px] text-slate-300 leading-relaxed pt-0.5">
          {isAr
            ? 'دليل مختصر يوضح الوظائف المنفذة فعلياً داخل الاستوديو حالياً.'
            : 'Concise reference covering only features currently implemented in NOUB Studio.'}
        </p>
      </div>

      <div className="space-y-2">
        {DOC_SECTIONS.map((sec) => (
          <div
            key={sec.id}
            className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 space-y-1.5"
          >
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-100">
              <span style={{ color: accentHex }}>{sec.icon}</span>
              <span>{isAr ? sec.titleAr : sec.titleEn}</span>
            </div>
            <ul className="space-y-1 text-[11px] text-slate-300 leading-relaxed list-disc ps-4">
              {(isAr ? sec.itemsAr : sec.itemsEn).map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
};
