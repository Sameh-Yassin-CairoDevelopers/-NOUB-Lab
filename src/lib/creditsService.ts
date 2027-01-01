import type {
  AdminUserOverview,
  AuditLogItem,
  CreditReservationItem,
  CreditSummary,
  CreditTransactionItem,
  OperationCostDef,
  UserAccountStatus,
  UserRole,
} from '../types/studio';
import {
  DEFAULT_OPERATION_COSTS,
  createPreviewCreditSummary,
} from '../studio/creditsLedger';
import { isSupabaseConfigured, supabase } from './supabaseClient';

/**
 * Credits & Platform Admin Service.
 * - Real mutations ALWAYS execute via DB-authoritative SECURITY DEFINER RPCs on Supabase.
 * - When Supabase is not yet connected, returns honest policy preview data with zero fake billing.
 */

export async function fetchMyCreditSummary(): Promise<{
  summary: CreditSummary;
  isLiveDb: boolean;
}> {
  if (!supabase || !isSupabaseConfigured) {
    return { summary: createPreviewCreditSummary(), isLiveDb: false };
  }
  const { data, error } = await supabase.rpc('get_my_credit_summary');
  if (error || !data) {
    return { summary: createPreviewCreditSummary(), isLiveDb: false };
  }
  return {
    isLiveDb: true,
    summary: {
      balance: Number(data.balance ?? 0),
      reservedBalance: Number(data.reserved_balance ?? 0),
      availableBalance: Number(data.available_balance ?? 0),
      lifetimeGranted: Number(data.lifetime_granted ?? 0),
      lifetimeConsumed: Number(data.lifetime_consumed ?? 0),
      lowBalanceThreshold: Number(data.low_balance_threshold ?? 1000),
      isLowBalance: Boolean(data.is_low_balance),
      isFrozen: Boolean(data.is_frozen),
      dailyLimit: data.daily_limit === null ? null : Number(data.daily_limit),
      weeklyLimit: data.weekly_limit === null ? null : Number(data.weekly_limit),
      monthlyLimit: data.monthly_limit === null ? null : Number(data.monthly_limit),
      usedToday: Number(data.used_today ?? 0),
      usedThisWeek: Number(data.used_this_week ?? 0),
      usedThisMonth: Number(data.used_this_month ?? 0),
    },
  };
}

export async function fetchOperationCosts(): Promise<OperationCostDef[]> {
  if (!supabase || !isSupabaseConfigured) return DEFAULT_OPERATION_COSTS;
  const { data, error } = await supabase
    .from('operation_costs')
    .select('*')
    .order('is_billable', { ascending: true })
    .order('credits_per_unit', { ascending: true });
  if (error || !Array.isArray(data) || data.length === 0) {
    return DEFAULT_OPERATION_COSTS;
  }
  return data.map((row) => ({
    operationKey: String(row.operation_key),
    category: row.category as OperationCostDef['category'],
    labelAr: String(row.label_ar),
    labelEn: String(row.label_en),
    unitLabelAr: String(row.unit_label_ar),
    unitLabelEn: String(row.unit_label_en),
    creditsPerUnit: Number(row.credits_per_unit ?? 0),
    isBillable: Boolean(row.is_billable),
    requiresBackend: Boolean(row.requires_backend),
    isActive: Boolean(row.is_active),
    descriptionAr: String(row.description_ar || ''),
    descriptionEn: String(row.description_en || ''),
  }));
}

export async function fetchMyCreditTransactions(userId: string | null): Promise<CreditTransactionItem[]> {
  if (!supabase || !isSupabaseConfigured || !userId) return [];
  const { data, error } = await supabase
    .from('credit_transactions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error || !Array.isArray(data)) return [];
  return data.map((r) => ({
    id: String(r.id),
    userId: String(r.user_id),
    actorId: r.actor_id ? String(r.actor_id) : null,
    reservationId: r.reservation_id ? String(r.reservation_id) : null,
    txType: r.tx_type as CreditTransactionItem['txType'],
    amount: Number(r.amount ?? 0),
    balanceAfter: Number(r.balance_after ?? 0),
    reservedAfter: Number(r.reserved_after ?? 0),
    operationKey: r.operation_key ? String(r.operation_key) : null,
    reason: String(r.reason || ''),
    createdAt: String(r.created_at),
  }));
}

export async function fetchMyCreditReservations(userId: string | null): Promise<CreditReservationItem[]> {
  if (!supabase || !isSupabaseConfigured || !userId) return [];
  const { data, error } = await supabase
    .from('credit_reservations')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(30);
  if (error || !Array.isArray(data)) return [];
  return data.map((r) => ({
    id: String(r.id),
    operationKey: String(r.operation_key),
    idempotencyKey: String(r.idempotency_key),
    status: r.status as CreditReservationItem['status'],
    units: Number(r.units ?? 1),
    reservedAmount: Number(r.reserved_amount ?? 0),
    settledAmount: Number(r.settled_amount ?? 0),
    reason: String(r.reason || ''),
    createdAt: String(r.created_at),
    settledAt: r.settled_at ? String(r.settled_at) : null,
  }));
}

export async function adminListUsersOverview(): Promise<{
  users: AdminUserOverview[];
  error: string | null;
}> {
  if (!supabase || !isSupabaseConfigured) {
    return { users: [], error: 'Supabase غير متصل بعد.' };
  }
  const { data, error } = await supabase.rpc('admin_list_users_overview');
  if (error) return { users: [], error: error.message };
  if (!Array.isArray(data)) return { users: [], error: null };
  return {
    error: null,
    users: data.map((u) => ({
      userId: String(u.user_id),
      email: u.email ? String(u.email) : null,
      fullName: u.full_name ? String(u.full_name) : null,
      role: (u.role as UserRole) || 'user',
      status: (u.status as UserAccountStatus) || 'active',
      balance: Number(u.balance ?? 0),
      reservedBalance: Number(u.reserved_balance ?? 0),
      lifetimeConsumed: Number(u.lifetime_consumed ?? 0),
      dailyLimit: u.daily_limit === null ? null : Number(u.daily_limit),
      weeklyLimit: u.weekly_limit === null ? null : Number(u.weekly_limit),
      monthlyLimit: u.monthly_limit === null ? null : Number(u.monthly_limit),
      lowBalanceThreshold: Number(u.low_balance_threshold ?? 1000),
      isFrozen: Boolean(u.is_frozen),
      projectsCount: Number(u.projects_count ?? 0),
      episodesCount: Number(u.episodes_count ?? 0),
      createdAt: String(u.created_at),
    })),
  };
}

export async function adminAdjustCredits(params: {
  targetUserId: string;
  delta: number;
  reason: string;
}): Promise<{ error: string | null }> {
  if (!supabase || !isSupabaseConfigured) {
    return { error: 'Supabase غير متصل بعد.' };
  }
  const { error } = await supabase.rpc('admin_adjust_credits', {
    p_target_user_id: params.targetUserId,
    p_delta: Math.round(params.delta),
    p_reason: params.reason.trim(),
  });
  return { error: error ? error.message : null };
}

export async function adminUpdateUserLimits(params: {
  targetUserId: string;
  dailyLimit: number | null;
  weeklyLimit: number | null;
  monthlyLimit: number | null;
  lowBalanceThreshold: number;
  isFrozen: boolean;
}): Promise<{ error: string | null }> {
  if (!supabase || !isSupabaseConfigured) {
    return { error: 'Supabase غير متصل بعد.' };
  }
  const { error } = await supabase.rpc('admin_update_user_limits', {
    p_target_user_id: params.targetUserId,
    p_daily_limit: params.dailyLimit,
    p_weekly_limit: params.weeklyLimit,
    p_monthly_limit: params.monthlyLimit,
    p_low_balance_threshold: Math.max(0, Math.round(params.lowBalanceThreshold)),
    p_is_frozen: params.isFrozen,
  });
  return { error: error ? error.message : null };
}

export async function adminUpdateUserRole(params: {
  targetUserId: string;
  role: UserRole;
  status: UserAccountStatus;
}): Promise<{ error: string | null }> {
  if (!supabase || !isSupabaseConfigured) {
    return { error: 'Supabase غير متصل بعد.' };
  }
  const { error } = await supabase.rpc('admin_update_user_role', {
    p_target_user_id: params.targetUserId,
    p_role: params.role,
    p_status: params.status,
  });
  return { error: error ? error.message : null };
}

export async function adminUpsertOperationCost(params: {
  operationKey: string;
  creditsPerUnit: number;
  isBillable: boolean;
  isActive: boolean;
}): Promise<{ error: string | null }> {
  if (!supabase || !isSupabaseConfigured) {
    return { error: 'Supabase غير متصل بعد.' };
  }
  const { error } = await supabase.rpc('admin_upsert_operation_cost', {
    p_operation_key: params.operationKey,
    p_credits_per_unit: Math.max(0, Math.round(params.creditsPerUnit)),
    p_is_billable: params.isBillable,
    p_is_active: params.isActive,
  });
  return { error: error ? error.message : null };
}

export async function fetchAdminAuditLogs(): Promise<AuditLogItem[]> {
  if (!supabase || !isSupabaseConfigured) return [];
  const { data, error } = await supabase
    .from('audit_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(40);
  if (error || !Array.isArray(data)) return [];
  return data.map((r) => ({
    id: String(r.id),
    actorId: r.actor_id ? String(r.actor_id) : null,
    targetUserId: r.target_user_id ? String(r.target_user_id) : null,
    action: String(r.action),
    entityType: String(r.entity_type || ''),
    entityId: String(r.entity_id || ''),
    details: (r.details || {}) as Record<string, unknown>,
    createdAt: String(r.created_at),
  }));
}
