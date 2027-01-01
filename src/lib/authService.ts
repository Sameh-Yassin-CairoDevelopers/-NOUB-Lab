import type { Session, User } from '@supabase/supabase-js';
import type { UserProfileSummary, UserRole, UserAccountStatus } from '../types/studio';
import { isSupabaseConfigured, supabase } from './supabaseClient';

export interface AuthSnapshot {
  configured: boolean;
  user: User | null;
  profile: UserProfileSummary | null;
  session: Session | null;
  loading: boolean;
}

/**
 * Email & Password authentication service backed by Supabase Auth.
 * Roles (`owner` | `admin` | `user`) are loaded from `public.profiles` (protected by RLS + trigger).
 * Works immediately without email confirmation when "Confirm email" is turned OFF in Supabase Auth,
 * and cleanly informs users to confirm their inbox if that setting is turned ON.
 */

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  }
  if (lower.includes('email not confirmed')) {
    return 'الحساب يحتاج تأكيد البريد الإلكتروني أولاً، أو إيقاف خيار Confirm email من إعدادات Supabase.';
  }
  if (lower.includes('user already registered')) {
    return 'هذا البريد الإلكتروني مسجل بالفعل. انتقل إلى تسجيل الدخول.';
  }
  if (lower.includes('password should be at least')) {
    return 'كلمة المرور يجب أن لا تقل عن 6 أحرف.';
  }
  if (lower.includes('rate limit')) {
    return 'تم تجاوز عدد المحاولات المسموح به مؤقتاً. انتظر قليلاً ثم حاول مرة أخرى.';
  }
  return message;
}

async function fetchUserProfile(user: User | null): Promise<UserProfileSummary | null> {
  if (!supabase || !user) return null;
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('id, email, full_name, avatar_url, role, status')
      .eq('id', user.id)
      .maybeSingle();

    if (error || !data) {
      return {
        id: user.id,
        email: user.email ?? null,
        fullName:
          (user.user_metadata?.full_name as string | undefined) ??
          (user.user_metadata?.name as string | undefined) ??
          null,
        avatarUrl: (user.user_metadata?.avatar_url as string | undefined) ?? null,
        role: 'user',
        status: 'active',
      };
    }

    return {
      id: String(data.id),
      email: data.email ? String(data.email) : user.email ?? null,
      fullName: data.full_name ? String(data.full_name) : null,
      avatarUrl: data.avatar_url ? String(data.avatar_url) : null,
      role: (data.role as UserRole) || 'user',
      status: (data.status as UserAccountStatus) || 'active',
    };
  } catch {
    return {
      id: user.id,
      email: user.email ?? null,
      fullName: null,
      avatarUrl: null,
      role: 'user',
      status: 'active',
    };
  }
}

export async function signUpWithEmail(params: {
  email: string;
  password: string;
  fullName?: string;
}): Promise<{ error: string | null; needsEmailConfirm: boolean }> {
  if (!supabase || !isSupabaseConfigured) {
    return {
      error:
        'قاعدة بيانات Supabase غير متصلة بعد. أضف VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY في إعدادات النشر أولاً.',
      needsEmailConfirm: false,
    };
  }

  const email = params.email.trim().toLowerCase();
  const password = params.password;
  const fullName = params.fullName?.trim() || '';

  if (!email || !email.includes('@')) {
    return { error: 'يرجى إدخال بريد إلكتروني صحيح.', needsEmailConfirm: false };
  }
  if (password.length < 6) {
    return { error: 'كلمة المرور يجب أن لا تقل عن 6 أحرف.', needsEmailConfirm: false };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: fullName ? { full_name: fullName } : undefined,
    },
  });

  if (error) {
    return { error: translateAuthError(error.message), needsEmailConfirm: false };
  }

  return {
    error: null,
    needsEmailConfirm: !data.session,
  };
}

export async function signInWithEmail(params: {
  email: string;
  password: string;
}): Promise<{ error: string | null }> {
  if (!supabase || !isSupabaseConfigured) {
    return {
      error:
        'قاعدة بيانات Supabase غير متصلة بعد. أضف VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY في إعدادات النشر أولاً.',
    };
  }

  const email = params.email.trim().toLowerCase();
  const password = params.password;
  if (!email || !email.includes('@')) {
    return { error: 'يرجى إدخال بريد إلكتروني صحيح.' };
  }
  if (!password) {
    return { error: 'يرجى إدخال كلمة المرور.' };
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return { error: error ? translateAuthError(error.message) : null };
}

export async function signOut(): Promise<{ error: string | null }> {
  if (!supabase) return { error: null };
  const { error } = await supabase.auth.signOut();
  return { error: error ? error.message : null };
}

export async function getCurrentUser(): Promise<User | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export function subscribeToAuthState(
  onChange: (snapshot: AuthSnapshot) => void,
): () => void {
  if (!supabase || !isSupabaseConfigured) {
    onChange({ configured: false, user: null, profile: null, session: null, loading: false });
    return () => {};
  }

  let active = true;
  const pushSession = async (session: Session | null) => {
    const user = session?.user ?? null;
    const profile = user ? await fetchUserProfile(user) : null;
    if (!active) return;
    onChange({
      configured: true,
      user,
      profile,
      session,
      loading: false,
    });
  };

  supabase.auth
    .getSession()
    .then(({ data }) => {
      void pushSession(data.session ?? null);
    })
    .catch(() => {
      if (!active) return;
      onChange({ configured: true, user: null, profile: null, session: null, loading: false });
    });

  const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
    void pushSession(session ?? null);
  });

  return () => {
    active = false;
    sub.subscription.unsubscribe();
  };
}
