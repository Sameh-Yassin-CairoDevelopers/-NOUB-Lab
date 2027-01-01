import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Coins,
  RefreshCw,
  Shield,
  ShieldAlert,
  Users,
  CheckCircle2,
  Clock,
  Lock,
} from 'lucide-react';
import type {
  AdminUserOverview,
  AuditLogItem,
  CreditReservationItem,
  CreditSummary,
  CreditTransactionItem,
  OperationCostDef,
  UserAccountStatus,
  UserProfileSummary,
  UserRole,
} from '../types/studio';
import type { LangId } from './ThemeSystem';

export interface CreditsDrawerProps {
  lang: LangId;
  accentHex: string;
  summary: CreditSummary;
  isLiveDb: boolean;
  operationCosts: OperationCostDef[];
  transactions: CreditTransactionItem[];
  reservations: CreditReservationItem[];
  onRefresh: () => void;
}

function UsageBar({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number | null;
}) {
  const pct = limit && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[10px]">
        <span className="text-slate-300 font-semibold">{label}</span>
        <span className="text-slate-200 font-bold tabular-nums">
          {used.toLocaleString()} / {limit !== null ? limit.toLocaleString() : '∞'}
        </span>
      </div>
      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            pct >= 90 ? 'bg-red-400' : pct >= 70 ? 'bg-amber-400' : 'bg-emerald-400'
          }`}
          style={{ width: `${limit ? pct : 0}%` }}
        />
      </div>
    </div>
  );
}

export const CreditsDrawer: React.FC<CreditsDrawerProps> = ({
  lang,
  accentHex,
  summary,
  isLiveDb,
  operationCosts,
  transactions,
  reservations,
  onRefresh,
}) => {
  const isAr = lang === 'ar';
  const freeOps = operationCosts.filter((o) => !o.isBillable || o.creditsPerUnit === 0);
  const billableOps = operationCosts.filter((o) => o.isBillable && o.creditsPerUnit > 0);

  return (
    <div className="space-y-3 pb-6">
      {/* Honest Connectivity Status */}
      {!isLiveDb && (
        <div className="p-2.5 rounded-xl bg-amber-950/35 border border-amber-500/40 text-[10px] text-amber-200 leading-relaxed flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            {isAr
              ? 'معاينة سياسة الرصيد فقط — قاعدة بيانات Supabase غير متصلة بعد. الخصم الحقيقي والدفتر المحاسبي يتمان حصراً داخل قاعدة البيانات بعد الربط وتسجيل الدخول بـ Google.'
              : 'Policy preview only — Supabase is not connected yet. Real balance changes execute exclusively inside DB-authoritative RPCs once connected.'}
          </span>
        </div>
      )}

      {/* Low Balance / Frozen Alerts */}
      {summary.isFrozen && (
        <div className="p-2.5 rounded-xl bg-red-950/50 border border-red-500/60 text-[11px] font-bold text-red-200 flex items-center gap-2">
          <Lock className="w-4 h-4 shrink-0" />
          <span>
            {isAr ? 'رصيد هذا الحساب مجمد مؤقتاً من الإدارة.' : 'Account credit balance is temporarily frozen.'}
          </span>
        </div>
      )}
      {summary.isLowBalance && !summary.isFrozen && (
        <div className="p-2.5 rounded-xl bg-amber-950/50 border border-amber-400/60 text-[11px] font-bold text-amber-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>
            {isAr
              ? `تنبيه انخفاض الرصيد: أقل من ${summary.lowBalanceThreshold.toLocaleString()} نقطة.`
              : `Low balance alert: below ${summary.lowBalanceThreshold.toLocaleString()} credits.`}
          </span>
        </div>
      )}

      {/* Balance Card */}
      <div className="p-3.5 rounded-xl bg-[#0b192c] border border-slate-700/80 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
            <Coins className="w-4 h-4" style={{ color: accentHex }} />
            <span>{isAr ? 'رصيد النقاط المتاح' : 'Available Credits'}</span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            aria-label={isAr ? 'تحديث الرصيد' : 'Refresh balance'}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="text-3xl font-black text-white tabular-nums">
          {summary.availableBalance.toLocaleString()}
          <span className="text-xs font-bold text-slate-400 ms-1.5">
            {isAr ? 'نقطة' : 'credits'}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 pt-1 text-center">
          <div className="p-1.5 rounded-lg bg-slate-950/80 border border-slate-800">
            <div className="text-[9px] text-slate-400">{isAr ? 'الإجمالي' : 'Total'}</div>
            <div className="text-[11px] font-extrabold text-slate-100 tabular-nums">
              {summary.balance.toLocaleString()}
            </div>
          </div>
          <div className="p-1.5 rounded-lg bg-slate-950/80 border border-slate-800">
            <div className="text-[9px] text-slate-400">{isAr ? 'محجوز' : 'Reserved'}</div>
            <div className="text-[11px] font-extrabold text-amber-300 tabular-nums">
              {summary.reservedBalance.toLocaleString()}
            </div>
          </div>
          <div className="p-1.5 rounded-lg bg-slate-950/80 border border-slate-800">
            <div className="text-[9px] text-slate-400">{isAr ? 'المستهلك' : 'Used'}</div>
            <div className="text-[11px] font-extrabold text-sky-300 tabular-nums">
              {summary.lifetimeConsumed.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      {/* Usage Limits */}
      <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2.5">
        <div className="text-xs font-extrabold text-slate-100">
          {isAr ? 'حدود الاستهلاك' : 'Consumption Limits'}
        </div>
        <UsageBar label={isAr ? 'اليومي' : 'Daily'} used={summary.usedToday} limit={summary.dailyLimit} />
        <UsageBar label={isAr ? 'الأسبوعي' : 'Weekly'} used={summary.usedThisWeek} limit={summary.weeklyLimit} />
        <UsageBar label={isAr ? 'الشهري' : 'Monthly'} used={summary.usedThisMonth} limit={summary.monthlyLimit} />
      </div>

      {/* Free Local Operations (0 Credits) */}
      <div className="p-3 rounded-xl bg-emerald-950/25 border border-emerald-500/35 space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-200">
          <CheckCircle2 className="w-4 h-4" />
          <span>{isAr ? 'عمليات محلية مجانية (0 نقاط)' : 'Free Local Operations (0 Credits)'}</span>
        </div>
        <div className="space-y-1">
          {freeOps.map((op) => (
            <div
              key={op.operationKey}
              className="flex items-center justify-between gap-2 text-[10px] py-1 border-b border-emerald-900/40 last:border-b-0"
            >
              <span className="text-slate-200 font-semibold">{isAr ? op.labelAr : op.labelEn}</span>
              <span className="text-emerald-300 font-black shrink-0">0</span>
            </div>
          ))}
        </div>
      </div>

      {/* Billable Server Operations */}
      <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 space-y-2">
        <div className="text-xs font-extrabold text-white">
          {isAr ? 'عمليات الخادم (عند التفعيل المستقبلي)' : 'Server Operations (Future Backend)'}
        </div>
        <div className="space-y-1.5">
          {billableOps.map((op) => (
            <div
              key={op.operationKey}
              className="p-2 rounded-lg bg-slate-950/85 border border-slate-800 flex items-center justify-between gap-2 text-[10px]"
            >
              <div className="min-w-0">
                <div className="font-bold text-slate-100 truncate">
                  {isAr ? op.labelAr : op.labelEn}
                </div>
                <div className="text-[9px] text-slate-400">
                  {isAr ? op.descriptionAr : op.descriptionEn}
                </div>
              </div>
              <span className="text-amber-300 font-black shrink-0 tabular-nums">
                {op.creditsPerUnit} / {isAr ? op.unitLabelAr : op.unitLabelEn}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Active Reservations */}
      {reservations.length > 0 && (
        <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
            <Clock className="w-4 h-4 text-amber-300" />
            <span>{isAr ? 'الحجوزات والعمليات المعلقة' : 'Credit Reservations'}</span>
          </div>
          {reservations.slice(0, 10).map((r) => (
            <div
              key={r.id}
              className="flex items-center justify-between gap-2 text-[10px] py-1 border-b border-slate-800 last:border-b-0"
            >
              <span className="text-slate-200 truncate">{r.operationKey}</span>
              <span className="text-amber-300 font-bold shrink-0">{r.status}</span>
              <span className="text-slate-300 tabular-nums shrink-0">{r.reservedAmount}</span>
            </div>
          ))}
        </div>
      )}

      {/* Immutable Ledger History */}
      <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 space-y-1.5">
        <div className="text-xs font-extrabold text-white">
          {isAr ? 'سجل الحركات (غير قابل للتعديل)' : 'Immutable Credit Ledger'}
        </div>
        {transactions.length === 0 ? (
          <div className="text-[10px] text-slate-400">
            {isLiveDb
              ? isAr
                ? 'لا توجد حركات مسجلة بعد.'
                : 'No transactions recorded yet.'
              : isAr
                ? 'يظهر السجل الفعلي فور ربط Supabase وتسجيل الدخول بـ Google.'
                : 'Live ledger entries appear after connecting Supabase & signing in.'}
          </div>
        ) : (
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between gap-2 p-1.5 rounded bg-slate-950 border border-slate-800 text-[10px]"
              >
                <div className="min-w-0">
                  <div className="font-bold text-slate-100 truncate">{tx.reason || tx.txType}</div>
                  <div className="text-[9px] text-slate-400">
                    {new Date(tx.createdAt).toLocaleString()}
                  </div>
                </div>
                <span
                  className={`font-black tabular-nums shrink-0 ${
                    tx.amount >= 0 ? 'text-emerald-300' : 'text-red-300'
                  }`}
                >
                  {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export interface AdminDrawerProps {
  lang: LangId;
  accentHex: string;
  isLiveDb: boolean;
  currentProfile: UserProfileSummary | null;
  operationCosts: OperationCostDef[];
  onLoadUsers: () => Promise<{ users: AdminUserOverview[]; error: string | null }>;
  onLoadAuditLogs: () => Promise<AuditLogItem[]>;
  onAdjustCredits: (params: {
    targetUserId: string;
    delta: number;
    reason: string;
  }) => Promise<{ error: string | null }>;
  onUpdateLimits: (params: {
    targetUserId: string;
    dailyLimit: number | null;
    weeklyLimit: number | null;
    monthlyLimit: number | null;
    lowBalanceThreshold: number;
    isFrozen: boolean;
  }) => Promise<{ error: string | null }>;
  onUpdateRole: (params: {
    targetUserId: string;
    role: UserRole;
    status: UserAccountStatus;
  }) => Promise<{ error: string | null }>;
  onUpsertCost: (params: {
    operationKey: string;
    creditsPerUnit: number;
    isBillable: boolean;
    isActive: boolean;
  }) => Promise<{ error: string | null }>;
  onNotify: (msg: string) => void;
}

export const AdminDrawer: React.FC<AdminDrawerProps> = ({
  lang,
  isLiveDb,
  currentProfile,
  operationCosts,
  onLoadUsers,
  onLoadAuditLogs,
  onAdjustCredits,
  onUpdateLimits,
  onUpdateRole,
  onUpsertCost,
  onNotify,
}) => {
  const isAr = lang === 'ar';
  const [tab, setTab] = useState<'users' | 'costs' | 'audit'>('users');
  const [users, setUsers] = useState<AdminUserOverview[]>([]);
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deltaMap, setDeltaMap] = useState<Record<string, string>>({});
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({});

  const isOwner = currentProfile?.role === 'owner';
  const isPrivileged = isOwner || currentProfile?.role === 'admin';

  const refreshAdminData = async () => {
    if (!isLiveDb || !isPrivileged) return;
    const [uRes, audit] = await Promise.all([onLoadUsers(), onLoadAuditLogs()]);
    setUsers(uRes.users);
    setErrorMsg(uRes.error);
    setLogs(audit);
  };

  useEffect(() => {
    refreshAdminData();
  }, [isLiveDb, isPrivileged]);

  if (!isLiveDb) {
    return (
      <div className="space-y-3 pb-6">
        <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-500/45 space-y-2 text-[11px] text-amber-100 leading-relaxed">
          <div className="flex items-center gap-2 font-extrabold text-amber-200">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{isAr ? 'لوحة الإدارة في وضع المعاينة' : 'Admin Console (Preview Gate)'}</span>
          </div>
          <p>
            {isAr
              ? 'إدارة المستخدمين، تعديل الأرصدة والحدود، تفعيل أو تجميد الحسابات، وتعديل تكلفة العمليات تتطلب ربط مشروع Supabase وتفعيل صلاحية owner أو admin داخل جدول profiles.'
              : 'Managing users, credit balances, limits, freeze toggles, and operation pricing requires a live Supabase database and an owner/admin role in public.profiles.'}
          </p>
          <p className="text-[10px] text-amber-200/85">
            {isAr
              ? 'ملاحظة أمنية: يتم التحقق من الصلاحيات داخل دوال قاعدة البيانات (RPC) وسياسات RLS — ولا تعتمد الحماية على إخفاء الواجهة فقط.'
              : 'Security note: Permissions are enforced inside database RPCs and RLS policies — never by UI hiding alone.'}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-slate-900/75 border border-slate-800 space-y-1.5">
          <div className="text-xs font-extrabold text-white">
            {isAr ? 'كتالوج التكاليف المبدئي (للمراجعة)' : 'Initial Cost Catalog (Read-Only Preview)'}
          </div>
          {operationCosts.map((op) => (
            <div
              key={op.operationKey}
              className="flex items-center justify-between gap-2 text-[10px] py-1 border-b border-slate-800 last:border-b-0"
            >
              <span className="text-slate-200 truncate">{isAr ? op.labelAr : op.labelEn}</span>
              <span className={`font-bold shrink-0 ${op.isBillable ? 'text-amber-300' : 'text-emerald-300'}`}>
                {op.creditsPerUnit} {isAr ? 'نقطة' : 'cr'}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!isPrivileged) {
    return (
      <div className="p-3 rounded-xl bg-red-950/40 border border-red-500/45 text-[11px] text-red-200 flex items-start gap-2">
        <Shield className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          {isAr
            ? 'هذه اللوحة مخصصة للمالك والمديرين فقط (owner / admin).'
            : 'This console is restricted to owner and admin accounts.'}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-3 pb-6">
      <div className="flex items-center justify-between gap-2">
        <div className="grid grid-cols-3 gap-1 flex-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
          {([
            ['users', isAr ? 'المستخدمون' : 'Users'],
            ['costs', isAr ? 'التكاليف' : 'Costs'],
            ['audit', isAr ? 'التدقيق' : 'Audit'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`py-1.5 rounded-lg text-[10px] font-extrabold ${
                tab === id ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={refreshAdminData}
          aria-label={isAr ? 'تحديث' : 'Refresh'}
          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>

      {errorMsg && (
        <div className="p-2 rounded-lg bg-red-950/50 border border-red-500/50 text-[10px] text-red-200">
          {errorMsg}
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-2">
          {users.length === 0 ? (
            <div className="text-[11px] text-slate-400 flex items-center gap-2 py-2">
              <Users className="w-4 h-4" />
              <span>{isAr ? 'لا يوجد مستخدمون مسجلون حالياً.' : 'No registered users found.'}</span>
            </div>
          ) : (
            users.map((u) => {
              const deltaVal = deltaMap[u.userId] ?? '';
              const reasonVal = reasonMap[u.userId] ?? '';
              return (
                <div
                  key={u.userId}
                  className="p-2.5 rounded-xl bg-slate-900/85 border border-slate-800 space-y-2 text-[10px]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-extrabold text-white truncate">
                        {u.fullName || u.email || u.userId}
                      </div>
                      <div className="text-[9px] text-slate-400 truncate">{u.email}</div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-200 font-bold shrink-0">
                      {u.role}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1 text-center">
                    <div className="p-1 rounded bg-slate-950 border border-slate-800">
                      <div className="text-[9px] text-slate-400">{isAr ? 'الرصيد' : 'Balance'}</div>
                      <div className="font-black text-emerald-300 tabular-nums">
                        {u.balance.toLocaleString()}
                      </div>
                    </div>
                    <div className="p-1 rounded bg-slate-950 border border-slate-800">
                      <div className="text-[9px] text-slate-400">{isAr ? 'المشاريع' : 'Projects'}</div>
                      <div className="font-bold text-slate-100">{u.projectsCount}</div>
                    </div>
                    <div className="p-1 rounded bg-slate-950 border border-slate-800">
                      <div className="text-[9px] text-slate-400">{isAr ? 'الحلقات' : 'Episodes'}</div>
                      <div className="font-bold text-slate-100">{u.episodesCount}</div>
                    </div>
                  </div>

                  <div className="flex gap-1">
                    <input
                      type="number"
                      placeholder="+500 / -200"
                      value={deltaVal}
                      onChange={(e) => setDeltaMap((m) => ({ ...m, [u.userId]: e.target.value }))}
                      className="w-24 px-1.5 py-1 rounded bg-slate-950 border border-slate-700 text-white"
                    />
                    <input
                      type="text"
                      placeholder={isAr ? 'السبب (إلزامي)' : 'Reason (required)'}
                      value={reasonVal}
                      onChange={(e) => setReasonMap((m) => ({ ...m, [u.userId]: e.target.value }))}
                      className="flex-1 min-w-0 px-1.5 py-1 rounded bg-slate-950 border border-slate-700 text-white"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const d = Number(deltaVal);
                        if (!d || !reasonVal.trim()) {
                          onNotify(isAr ? 'أدخل القيمة والسبب أولاً' : 'Enter delta and reason');
                          return;
                        }
                        const res = await onAdjustCredits({
                          targetUserId: u.userId,
                          delta: d,
                          reason: reasonVal,
                        });
                        if (res.error) onNotify(res.error);
                        else {
                          onNotify(isAr ? 'تم تحديث الرصيد بنجاح' : 'Credits updated');
                          setDeltaMap((m) => ({ ...m, [u.userId]: '' }));
                          setReasonMap((m) => ({ ...m, [u.userId]: '' }));
                          refreshAdminData();
                        }
                      }}
                      className="px-2 py-1 rounded bg-emerald-400 text-slate-950 font-black shrink-0"
                    >
                      {isAr ? 'تطبيق' : 'Apply'}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await onUpdateLimits({
                          targetUserId: u.userId,
                          dailyLimit: u.dailyLimit,
                          weeklyLimit: u.weeklyLimit,
                          monthlyLimit: u.monthlyLimit,
                          lowBalanceThreshold: u.lowBalanceThreshold,
                          isFrozen: !u.isFrozen,
                        });
                        if (res.error) onNotify(res.error);
                        else refreshAdminData();
                      }}
                      className={`px-2 py-1 rounded font-bold ${
                        u.isFrozen
                          ? 'bg-emerald-500/20 text-emerald-200'
                          : 'bg-red-500/20 text-red-200'
                      }`}
                    >
                      {u.isFrozen ? (isAr ? 'فك التجميد' : 'Unfreeze') : isAr ? 'تجميد الرصيد' : 'Freeze'}
                    </button>

                    {isOwner && (
                      <select
                        value={u.role}
                        onChange={async (e) => {
                          const res = await onUpdateRole({
                            targetUserId: u.userId,
                            role: e.target.value as UserRole,
                            status: u.status,
                          });
                          if (res.error) onNotify(res.error);
                          else refreshAdminData();
                        }}
                        className="px-1.5 py-1 rounded bg-slate-950 border border-slate-700 text-slate-100"
                      >
                        <option value="user">user</option>
                        <option value="admin">admin</option>
                        <option value="owner">owner</option>
                      </select>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'costs' && (
        <div className="space-y-1.5">
          {operationCosts.map((op) => (
            <div
              key={op.operationKey}
              className="p-2.5 rounded-xl bg-slate-900/85 border border-slate-800 space-y-1.5 text-[10px]"
            >
              <div className="font-bold text-white">{isAr ? op.labelAr : op.labelEn}</div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  defaultValue={op.creditsPerUnit}
                  onBlur={async (e) => {
                    const nextVal = Math.max(0, Number(e.target.value) || 0);
                    if (nextVal === op.creditsPerUnit) return;
                    const res = await onUpsertCost({
                      operationKey: op.operationKey,
                      creditsPerUnit: nextVal,
                      isBillable: nextVal > 0,
                      isActive: op.isActive,
                    });
                    if (res.error) onNotify(res.error);
                    else onNotify(isAr ? 'تم تحديث التكلفة' : 'Cost updated');
                  }}
                  className="w-24 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white"
                />
                <span className="text-slate-400">
                  {isAr ? `نقطة / ${op.unitLabelAr}` : `credits / ${op.unitLabelEn}`}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'audit' && (
        <div className="space-y-1 max-h-80 overflow-y-auto">
          {logs.length === 0 ? (
            <div className="text-[10px] text-slate-400 py-2">
              {isAr ? 'لا توجد سجلات تدقيق بعد.' : 'No audit events recorded yet.'}
            </div>
          ) : (
            logs.map((l) => (
              <div
                key={l.id}
                className="p-2 rounded-lg bg-slate-950 border border-slate-800 text-[10px]"
              >
                <div className="font-bold text-sky-300">{l.action}</div>
                <div className="text-[9px] text-slate-400">
                  {l.entityType} · {new Date(l.createdAt).toLocaleString()}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
