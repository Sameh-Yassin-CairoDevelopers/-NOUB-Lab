import React, { useMemo, useState } from 'react';
import {
  Cloud,
  FolderOpen,
  FolderPlus,
  HardDrive,
  Play,
  Plus,
  Save,
  Trash2,
  Tv,
  Film,
  CheckCircle2,
} from 'lucide-react';
import type {
  ActiveStudioSetId,
  EpisodeRecord,
  ShowProgramRecord,
  StudioProjectRecord,
} from '../types/studio';
import type { LangId } from './ThemeSystem';

export interface ProjectsDrawerProps {
  lang: LangId;
  accentHex: string;
  activeSetId: ActiveStudioSetId;
  isCloudSynced: boolean;
  projects: StudioProjectRecord[];
  programs: ShowProgramRecord[];
  episodes: EpisodeRecord[];
  activeProjectId: string | null;
  activeProgramId: string | null;
  activeEpisodeId: string | null;
  onSelectProject: (id: string | null) => void;
  onSelectProgram: (id: string | null) => void;
  onCreateProject: (input: { name: string; description: string; clientName: string }) => void;
  onDeleteProject: (id: string) => void;
  onCreateProgram: (input: {
    studioProjectId: string;
    title: string;
    formatType: ShowProgramRecord['formatType'];
  }) => void;
  onCreateEpisode: (input: {
    studioProjectId: string;
    programId: string;
    title: string;
    projectType: EpisodeRecord['projectType'];
  }) => void;
  onSaveCurrentToEpisode: (episodeId?: string, titleOverride?: string) => void;
  onLoadEpisode: (episodeId: string) => void;
  onDeleteEpisode: (episodeId: string) => void;
  onUpdateEpisodeStatus: (episodeId: string, status: EpisodeRecord['status']) => void;
}

const FORMAT_LABELS: Record<ShowProgramRecord['formatType'], { ar: string; en: string }> = {
  talk: { ar: 'حواري', en: 'Talk Show' },
  news: { ar: 'إخباري', en: 'News' },
  economy: { ar: 'اقتصاد', en: 'Economy' },
  product_demo: { ar: 'عرض منتج', en: 'Product Demo' },
  commercial: { ar: 'إعلاني', en: 'Commercial' },
  short_clip: { ar: 'مقطع قصير', en: 'Short Clip' },
  documentary: { ar: 'وثائقي', en: 'Documentary' },
  custom: { ar: 'مخصص', en: 'Custom' },
};

const EPISODE_TYPE_LABELS: Record<EpisodeRecord['projectType'], { ar: string; en: string }> = {
  episode: { ar: 'حلقة', en: 'Episode' },
  commercial: { ar: 'إعلان', en: 'Commercial' },
  product_demo: { ar: 'عرض منتج', en: 'Product Demo' },
  short_clip: { ar: 'ريلز / قصير', en: 'Short Clip' },
  bumper: { ar: 'فاصل', en: 'Bumper' },
};

const STATUS_LABELS: Record<EpisodeRecord['status'], { ar: string; en: string; cls: string }> = {
  draft: { ar: 'مسودة', en: 'Draft', cls: 'bg-slate-700/80 text-slate-200' },
  ready: { ar: 'جاهزة', en: 'Ready', cls: 'bg-sky-500/25 text-sky-200 border border-sky-400/40' },
  exported: {
    ar: 'تم التصدير',
    en: 'Exported',
    cls: 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40',
  },
  archived: { ar: 'مؤرشفة', en: 'Archived', cls: 'bg-slate-800 text-slate-400' },
};

export const ProjectsDrawer: React.FC<ProjectsDrawerProps> = ({
  lang,
  accentHex,
  activeSetId,
  isCloudSynced,
  projects,
  programs,
  episodes,
  activeProjectId,
  activeProgramId,
  activeEpisodeId,
  onSelectProject,
  onSelectProgram,
  onCreateProject,
  onDeleteProject,
  onCreateProgram,
  onCreateEpisode,
  onSaveCurrentToEpisode,
  onLoadEpisode,
  onDeleteEpisode,
  onUpdateEpisodeStatus,
}) => {
  const isAr = lang === 'ar';

  const [projectName, setProjectName] = useState('');
  const [clientName, setClientName] = useState('');
  const [programTitle, setProgramTitle] = useState('');
  const [programFormat, setProgramFormat] = useState<ShowProgramRecord['formatType']>('talk');
  const [episodeTitle, setEpisodeTitle] = useState('');
  const [episodeType, setEpisodeType] = useState<EpisodeRecord['projectType']>('episode');

  const filteredPrograms = useMemo(
    () => (activeProjectId ? programs.filter((p) => p.studioProjectId === activeProjectId) : programs),
    [programs, activeProjectId],
  );

  const filteredEpisodes = useMemo(() => {
    if (activeProgramId) return episodes.filter((e) => e.programId === activeProgramId);
    if (activeProjectId) return episodes.filter((e) => e.studioProjectId === activeProjectId);
    return episodes;
  }, [episodes, activeProjectId, activeProgramId]);

  const activeEpisode = episodes.find((e) => e.id === activeEpisodeId) ?? null;

  const handleAddProject = () => {
    const clean = projectName.trim();
    if (!clean) return;
    onCreateProject({ name: clean, description: '', clientName: clientName.trim() });
    setProjectName('');
    setClientName('');
  };

  const handleAddProgram = () => {
    const targetProjectId = activeProjectId || projects[0]?.id;
    const clean = programTitle.trim();
    if (!targetProjectId || !clean) return;
    onCreateProgram({
      studioProjectId: targetProjectId,
      title: clean,
      formatType: programFormat,
    });
    setProgramTitle('');
  };

  const handleAddEpisode = () => {
    const targetProjectId = activeProjectId || projects[0]?.id || '';
    const targetProgramId = activeProgramId || filteredPrograms[0]?.id || '';
    const clean = episodeTitle.trim() || (isAr ? 'حلقة جديدة' : 'New Episode');
    onCreateEpisode({
      studioProjectId: targetProjectId,
      programId: targetProgramId,
      title: clean,
      projectType: episodeType,
    });
    setEpisodeTitle('');
  };

  return (
    <div className="space-y-3 pb-6">
      {/* Storage Sync Status */}
      <div
        className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-[11px] font-semibold ${
          isCloudSynced
            ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200'
            : 'bg-amber-950/30 border-amber-500/35 text-amber-200'
        }`}
      >
        {isCloudSynced ? (
          <Cloud className="w-4 h-4 shrink-0" />
        ) : (
          <HardDrive className="w-4 h-4 shrink-0" />
        )}
        <span className="leading-snug">
          {isCloudSynced
            ? isAr
              ? 'مزامنة سحابية مفعلة عبر حسابك في Supabase (بيانات معزولة).'
              : 'Synced to your isolated Supabase account.'
            : isAr
              ? 'حفظ محلي معزول داخل المتصفح لحين ربط Supabase بحساب Google.'
              : 'Saved locally in browser until Supabase Google sign-in is configured.'}
        </span>
      </div>

      {/* Quick Save Active Workspace */}
      <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-700/80 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-extrabold text-white truncate">
              {activeEpisode
                ? isAr
                  ? `الحلقة النشطة: ${activeEpisode.title}`
                  : `Active Episode: ${activeEpisode.title}`
                : isAr
                  ? 'حفظ الجلسة الحالية كحلقة'
                  : 'Save Current Session as Episode'}
            </div>
            <div className="text-[10px] text-slate-400">
              {isAr
                ? `الاستوديو الحالي: ${activeSetId}`
                : `Current studio set: ${activeSetId}`}
            </div>
          </div>
          {activeEpisode?.scriptApproved && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 text-[10px] font-bold shrink-0">
              <CheckCircle2 className="w-3 h-3" />
              {isAr ? 'معتمد' : 'Approved'}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => onSaveCurrentToEpisode(activeEpisode?.id)}
          className="w-full py-2 px-3 rounded-lg text-xs font-extrabold text-slate-950 flex items-center justify-center gap-1.5 shadow"
          style={{ backgroundColor: accentHex }}
        >
          <Save className="w-3.5 h-3.5" />
          <span>
            {activeEpisode
              ? isAr
                ? 'حفظ آخر التعديلات في الحلقة'
                : 'Save Changes to Active Episode'
              : isAr
                ? 'إنشاء وحفظ الحلقة الآن'
                : 'Save Session as New Episode'}
          </span>
        </button>
      </div>

      {/* 1. Studio Projects */}
      <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-100">
          <FolderOpen className="w-4 h-4 text-amber-300" />
          <span>{isAr ? '1) المشاريع' : '1) Projects'}</span>
          <span className="text-[10px] text-slate-400 font-semibold ms-auto">
            {projects.length}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-1.5">
          <input
            type="text"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            placeholder={isAr ? 'اسم المشروع (مثال: حملة إطلاق صيف 2027)' : 'Project name'}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#050d18] border border-slate-700 text-[11px] text-white"
          />
          <div className="flex gap-1.5">
            <input
              type="text"
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder={isAr ? 'العميل / الجهة (اختياري)' : 'Client (optional)'}
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#050d18] border border-slate-800 text-[11px] text-slate-200"
            />
            <button
              type="button"
              onClick={handleAddProject}
              disabled={!projectName.trim()}
              className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-[11px] font-black flex items-center gap-1 shrink-0"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>{isAr ? 'إضافة' : 'Add'}</span>
            </button>
          </div>
        </div>

        {projects.length === 0 ? (
          <div className="text-[10px] text-slate-400 py-1">
            {isAr
              ? 'لا توجد مشاريع بعد. أنشئ أول مشروع لتنظيم برامجك وحلقاتك.'
              : 'No projects yet. Create one to organize your programs and episodes.'}
          </div>
        ) : (
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {projects.map((proj) => {
              const selected = activeProjectId === proj.id;
              return (
                <div
                  key={proj.id}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] ${
                    selected
                      ? 'bg-amber-500/15 border-amber-400 text-white'
                      : 'bg-slate-950/80 border-slate-800 text-slate-300'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectProject(selected ? null : proj.id)}
                    className="flex-1 min-w-0 text-start"
                  >
                    <div className="font-bold truncate">{proj.name}</div>
                    {proj.clientName && (
                      <div className="text-[10px] text-slate-400 truncate">{proj.clientName}</div>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteProject(proj.id)}
                    aria-label={isAr ? 'حذف المشروع' : 'Delete project'}
                    className="p-1 text-slate-500 hover:text-red-400 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 2. Show Programs */}
      <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-100">
          <Tv className="w-4 h-4 text-sky-300" />
          <span>{isAr ? '2) البرامج والسلاسل' : '2) Programs & Series'}</span>
          <span className="text-[10px] text-slate-400 font-semibold ms-auto">
            {filteredPrograms.length}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-1.5">
          <input
            type="text"
            value={programTitle}
            onChange={(e) => setProgramTitle(e.target.value)}
            placeholder={
              projects.length === 0
                ? isAr
                  ? 'أنشئ مشروعاً أولاً لإضافة برنامج'
                  : 'Create a project first'
                : isAr
                  ? 'اسم البرنامج (مثال: نشرة الأعمال)'
                  : 'Program title'
            }
            disabled={projects.length === 0}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#050d18] border border-slate-700 text-[11px] text-white disabled:opacity-45"
          />
          <div className="flex gap-1.5">
            <select
              value={programFormat}
              onChange={(e) => setProgramFormat(e.target.value as ShowProgramRecord['formatType'])}
              disabled={projects.length === 0}
              className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-[#050d18] border border-slate-700 text-[11px] text-slate-100 disabled:opacity-45"
            >
              {(Object.keys(FORMAT_LABELS) as ShowProgramRecord['formatType'][]).map((fmt) => (
                <option key={fmt} value={fmt}>
                  {isAr ? FORMAT_LABELS[fmt].ar : FORMAT_LABELS[fmt].en}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddProgram}
              disabled={projects.length === 0 || !programTitle.trim()}
              className="px-2.5 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 disabled:opacity-40 text-slate-950 text-[11px] font-black flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'برنامج' : 'Add'}</span>
            </button>
          </div>
        </div>

        {filteredPrograms.length > 0 && (
          <div className="space-y-1 max-h-28 overflow-y-auto">
            {filteredPrograms.map((prog) => {
              const selected = activeProgramId === prog.id;
              return (
                <button
                  key={prog.id}
                  type="button"
                  onClick={() => onSelectProgram(selected ? null : prog.id)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-start text-[11px] ${
                    selected
                      ? 'bg-sky-500/20 border-sky-400 text-white'
                      : 'bg-slate-950/80 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span className="font-bold truncate">{prog.title}</span>
                  <span className="text-[10px] text-slate-400 shrink-0">
                    {isAr ? FORMAT_LABELS[prog.formatType].ar : FORMAT_LABELS[prog.formatType].en}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. Episodes & Productions */}
      <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-100">
          <Film className="w-4 h-4 text-emerald-300" />
          <span>{isAr ? '3) الحلقات والإعلانات' : '3) Episodes & Spots'}</span>
          <span className="text-[10px] text-slate-400 font-semibold ms-auto">
            {filteredEpisodes.length}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-1.5">
          <input
            type="text"
            value={episodeTitle}
            onChange={(e) => setEpisodeTitle(e.target.value)}
            placeholder={isAr ? 'عنوان الحلقة / الإعلان الجديد' : 'New episode / ad title'}
            className="w-full px-2.5 py-1.5 rounded-lg bg-[#050d18] border border-slate-700 text-[11px] text-white"
          />
          <div className="flex gap-1.5">
            <select
              value={episodeType}
              onChange={(e) => setEpisodeType(e.target.value as EpisodeRecord['projectType'])}
              className="flex-1 min-w-0 px-2 py-1.5 rounded-lg bg-[#050d18] border border-slate-700 text-[11px] text-slate-100"
            >
              {(Object.keys(EPISODE_TYPE_LABELS) as EpisodeRecord['projectType'][]).map((t) => (
                <option key={t} value={t}>
                  {isAr ? EPISODE_TYPE_LABELS[t].ar : EPISODE_TYPE_LABELS[t].en}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleAddEpisode}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-[11px] font-black flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isAr ? 'حفظ كحلقة' : 'Save'}</span>
            </button>
          </div>
        </div>

        {filteredEpisodes.length === 0 ? (
          <div className="text-[10px] text-slate-400 py-1">
            {isAr
              ? 'لا توجد حلقات محفوظة ضمن هذا الاختيار بعد.'
              : 'No saved episodes under this selection yet.'}
          </div>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {filteredEpisodes.map((ep) => {
              const isCurrent = activeEpisodeId === ep.id;
              const st = STATUS_LABELS[ep.status];
              return (
                <div
                  key={ep.id}
                  className={`p-2.5 rounded-lg border space-y-1.5 ${
                    isCurrent
                      ? 'bg-emerald-950/30 border-emerald-400'
                      : 'bg-slate-950/85 border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-extrabold text-white truncate">
                        {ep.title}
                      </div>
                      <div className="text-[10px] text-slate-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span>
                          {isAr
                            ? EPISODE_TYPE_LABELS[ep.projectType].ar
                            : EPISODE_TYPE_LABELS[ep.projectType].en}
                        </span>
                        <span>·</span>
                        <span>{ep.directionMode === 'advanced' ? (isAr ? 'إخراج متقدم' : 'Advanced') : isAr ? 'إنتاج قياسي' : 'Standard'}</span>
                        <span>·</span>
                        <span>{ep.exportQuality}</span>
                      </div>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${st.cls}`}>
                      {isAr ? st.ar : st.en}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onLoadEpisode(ep.id)}
                      className="flex-1 py-1 px-2 rounded bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 text-[10px] font-bold flex items-center justify-center gap-1"
                    >
                      <Play className="w-3 h-3" />
                      <span>{isAr ? 'فتح' : 'Load'}</span>
                    </button>
                    <select
                      value={ep.status}
                      onChange={(e) =>
                        onUpdateEpisodeStatus(ep.id, e.target.value as EpisodeRecord['status'])
                      }
                      aria-label={isAr ? 'حالة الحلقة' : 'Episode status'}
                      className="px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-200"
                    >
                      {(Object.keys(STATUS_LABELS) as EpisodeRecord['status'][]).map((k) => (
                        <option key={k} value={k}>
                          {isAr ? STATUS_LABELS[k].ar : STATUS_LABELS[k].en}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => onDeleteEpisode(ep.id)}
                      aria-label={isAr ? 'حذف الحلقة' : 'Delete episode'}
                      className="p-1 text-slate-500 hover:text-red-400 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
