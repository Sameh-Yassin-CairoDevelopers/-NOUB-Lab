-- =============================================================================
-- NOUB Studio — Unified Production Database Schema (Phase 4 Final Consolidated)
-- Identity: Human-led. Intelligence-assisted.
-- Auth mode: Google OAuth ONLY via Supabase Auth (auth.users)
--
-- IMPORTANT:
--   - This single file creates the complete NOUB Studio database from scratch.
--   - It is idempotent (safe to re-run without destroying existing user data).
--   - DO NOT run until reviewed and approved.
--   - NEVER expose SUPABASE_SERVICE_ROLE_KEY in the browser or VITE_* variables.
--
-- SETUP CHECKLIST (Supabase Dashboard):
--   1. Create a Supabase project -> SQL Editor -> New query -> paste this file -> Run.
--   2. Authentication -> Providers -> enable Google ONLY (disable Email/Phone signups).
--      Paste your Google Cloud OAuth Client ID and Client Secret.
--      Set Google Authorized Redirect URI to the callback URL shown by Supabase.
--   3. Authentication -> URL Configuration -> add Site URL & Redirect URLs:
--      - http://localhost:3000
--      - Your preview/hosted URL
--      - https://sameh-yassin-cairodevelopers.github.io/-NOUB-Lab/
--   4. Promote the platform owner (once, after first Google login):
--        update public.profiles
--        set role = 'owner'
--        where email = 'YOUR_OWNER_GOOGLE_EMAIL@gmail.com';
--   5. Configure public client env vars (safe for browser):
--        VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
--        VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
--   6. Optional server-side backend env vars (NEVER VITE_*):
--        SUPABASE_URL=https://YOUR_PROJECT.supabase.co
--        SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY
-- =============================================================================

create extension if not exists "pgcrypto";

-- =============================================================================
-- 0. Utility Triggers & System Settings
-- =============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.system_settings (
  id smallint primary key default 1 check (id = 1),
  default_trial_credits bigint not null default 10000 check (default_trial_credits >= 0),
  default_low_balance_threshold bigint not null default 1000 check (default_low_balance_threshold >= 0),
  default_daily_limit bigint check (default_daily_limit is null or default_daily_limit >= 0),
  default_weekly_limit bigint check (default_weekly_limit is null or default_weekly_limit >= 0),
  default_monthly_limit bigint check (default_monthly_limit is null or default_monthly_limit >= 0),
  trial_enabled boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default timezone('utc', now())
);

insert into public.system_settings (
  id, default_trial_credits, default_low_balance_threshold,
  default_daily_limit, default_weekly_limit, default_monthly_limit
)
values (1, 10000, 1000, 2500, 10000, 30000)
on conflict (id) do nothing;

drop trigger if exists trg_system_settings_updated_at on public.system_settings;
create trigger trg_system_settings_updated_at
  before update on public.system_settings
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 1. Profiles & RBAC (Roles: owner | admin | user)
-- =============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  role text not null default 'user' check (role in ('owner', 'admin', 'user')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  preferred_lang text not null default 'ar' check (preferred_lang in ('ar', 'en')),
  preferred_theme text not null default 'crest_dark',
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_profiles_role on public.profiles (role);
create index if not exists idx_profiles_status on public.profiles (status);
create index if not exists idx_profiles_email on public.profiles (email);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Prevent non-admin users from self-promoting role/status/email directly
create or replace function public.guard_profile_sensitive_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller_role text;
begin
  -- Allow privileged server / migration contexts where auth.uid() is null
  if auth.uid() is null then
    return new;
  end if;

  if new.role is distinct from old.role
     or new.status is distinct from old.status
     or new.email is distinct from old.email then
    select role into v_caller_role from public.profiles where id = auth.uid();
    if coalesce(v_caller_role, 'user') not in ('owner', 'admin') then
      raise exception 'Forbidden: cannot modify role, status, or email';
    end if;
    if new.role is distinct from old.role and coalesce(v_caller_role, 'user') <> 'owner' then
      raise exception 'Forbidden: only platform owner can change roles';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_profiles_guard_sensitive on public.profiles;
create trigger trg_profiles_guard_sensitive
  before update on public.profiles
  for each row execute function public.guard_profile_sensitive_columns();

-- Role helper functions (SECURITY DEFINER avoids recursive RLS lookup)
create or replace function public.is_admin(p_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = p_uid and role in ('owner', 'admin') and status = 'active'
  );
$$;

create or replace function public.is_owner(p_uid uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = p_uid and role = 'owner' and status = 'active'
  );
$$;

-- =============================================================================
-- 2. Credits, Cost Catalog, Reservations & Immutable Ledger
-- =============================================================================

create table if not exists public.credit_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  balance bigint not null default 0 check (balance >= 0),
  reserved_balance bigint not null default 0 check (reserved_balance >= 0),
  lifetime_granted bigint not null default 0 check (lifetime_granted >= 0),
  lifetime_consumed bigint not null default 0 check (lifetime_consumed >= 0),
  low_balance_threshold bigint not null default 1000 check (low_balance_threshold >= 0),
  daily_limit bigint check (daily_limit is null or daily_limit >= 0),
  weekly_limit bigint check (weekly_limit is null or weekly_limit >= 0),
  monthly_limit bigint check (monthly_limit is null or monthly_limit >= 0),
  is_frozen boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (reserved_balance <= balance)
);

drop trigger if exists trg_credit_accounts_updated_at on public.credit_accounts;
create trigger trg_credit_accounts_updated_at
  before update on public.credit_accounts
  for each row execute function public.set_updated_at();

create table if not exists public.operation_costs (
  operation_key text primary key,
  category text not null check (category in ('local_free', 'ai_script', 'server_render', 'media_processing', 'storage', 'other')),
  label_ar text not null,
  label_en text not null,
  unit_label_ar text not null default 'عملية',
  unit_label_en text not null default 'run',
  credits_per_unit bigint not null default 0 check (credits_per_unit >= 0),
  is_billable boolean not null default false,
  requires_backend boolean not null default false,
  is_active boolean not null default true,
  description_ar text not null default '',
  description_en text not null default '',
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_operation_costs_updated_at on public.operation_costs;
create trigger trg_operation_costs_updated_at
  before update on public.operation_costs
  for each row execute function public.set_updated_at();

create table if not exists public.credit_reservations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  operation_key text not null references public.operation_costs (operation_key) on delete restrict,
  idempotency_key text not null,
  status text not null default 'reserved' check (status in ('reserved', 'settled', 'refunded', 'expired')),
  units numeric(12, 3) not null default 1 check (units > 0),
  reserved_amount bigint not null check (reserved_amount >= 0),
  settled_amount bigint not null default 0 check (settled_amount >= 0),
  reference_id text,
  reason text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  settled_at timestamptz,
  unique (user_id, idempotency_key)
);

create index if not exists idx_credit_reservations_user on public.credit_reservations (user_id, created_at desc);
create index if not exists idx_credit_reservations_status on public.credit_reservations (status);

-- Append-only immutable ledger (NO client insert/update/delete)
create table if not exists public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  reservation_id uuid references public.credit_reservations (id) on delete set null,
  tx_type text not null check (tx_type in ('trial_grant', 'admin_grant', 'admin_deduct', 'reserve', 'settle', 'refund', 'adjustment')),
  amount bigint not null, -- positive for grant/refund/release, negative for reserve/deduct
  balance_after bigint not null check (balance_after >= 0),
  reserved_after bigint not null check (reserved_after >= 0),
  operation_key text references public.operation_costs (operation_key) on delete set null,
  idempotency_key text,
  reason text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_credit_tx_user_time on public.credit_transactions (user_id, created_at desc);
create index if not exists idx_credit_tx_type on public.credit_transactions (tx_type, created_at desc);
create unique index if not exists idx_credit_tx_idempotency
  on public.credit_transactions (user_id, idempotency_key)
  where idempotency_key is not null;

-- =============================================================================
-- 3. Audit Log (Immutable record of critical platform & admin actions)
-- =============================================================================

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  target_user_id uuid references auth.users (id) on delete set null,
  action text not null,
  entity_type text not null default '',
  entity_id text not null default '',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_audit_logs_time on public.audit_logs (created_at desc);
create index if not exists idx_audit_logs_target on public.audit_logs (target_user_id, created_at desc);

-- Auto-create profile + trial credit account (default 10,000 credits) on Google signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cfg public.system_settings%rowtype;
  v_trial bigint := 10000;
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(excluded.full_name, public.profiles.full_name),
        avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
        updated_at = timezone('utc', now());

  select * into v_cfg from public.system_settings where id = 1;
  if found and v_cfg.trial_enabled then
    v_trial := v_cfg.default_trial_credits;
  elsif found and not v_cfg.trial_enabled then
    v_trial := 0;
  end if;

  insert into public.credit_accounts (
    user_id, balance, reserved_balance, lifetime_granted,
    low_balance_threshold, daily_limit, weekly_limit, monthly_limit
  )
  values (
    new.id,
    v_trial,
    0,
    v_trial,
    coalesce(v_cfg.default_low_balance_threshold, 1000),
    v_cfg.default_daily_limit,
    v_cfg.default_weekly_limit,
    v_cfg.default_monthly_limit
  )
  on conflict (user_id) do nothing;

  if v_trial > 0 and not exists (
    select 1 from public.credit_transactions
    where user_id = new.id and tx_type = 'trial_grant'
  ) then
    insert into public.credit_transactions (
      user_id, actor_id, tx_type, amount, balance_after, reserved_after,
      idempotency_key, reason, metadata
    ) values (
      new.id,
      null,
      'trial_grant',
      v_trial,
      v_trial,
      0,
      'trial_grant:' || new.id::text,
      'رصيد تجريبي مبدئي عند إنشاء الحساب عبر Google',
      jsonb_build_object('source', 'signup_trigger')
    );

    insert into public.audit_logs (actor_id, target_user_id, action, entity_type, entity_id, details)
    values (
      null, new.id, 'user_created_with_trial', 'profile', new.id::text,
      jsonb_build_object('trial_credits', v_trial)
    );
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- 4. Studio Templates, Extensible Components & Anchor Personas
-- =============================================================================

create table if not exists public.studio_templates (
  id text primary key,
  name_ar text not null,
  name_en text not null,
  category text not null check (category in ('news', 'talk', 'commercial', 'weather', 'sports', 'tech', 'extended')),
  supports_extended_space boolean not null default true,
  description_ar text not null default '',
  description_en text not null default '',
  thumbnail_path text,
  default_config jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_studio_templates_updated_at on public.studio_templates;
create trigger trg_studio_templates_updated_at
  before update on public.studio_templates
  for each row execute function public.set_updated_at();

create table if not exists public.studio_components (
  id text primary key,
  owner_id uuid references auth.users (id) on delete cascade,
  category text not null check (category in ('desk', 'seating', 'screen', 'banner', 'lighting', 'decor', 'product_display', 'storage', 'surface')),
  name_ar text not null,
  name_en text not null,
  geometry_type text not null,
  model_storage_path text,
  footprint_radius numeric(5, 3) not null default 0.42,
  dimensions_m jsonb not null default '{"w": 0.6, "h": 1.0, "d": 0.6}'::jsonb,
  available_materials jsonb not null default '[]'::jsonb,
  available_colors jsonb not null default '[]'::jsonb,
  allowed_zones jsonb not null default '[]'::jsonb,
  recommended_sets jsonb not null default '[]'::jsonb,
  capabilities jsonb not null default '{"scalable": true, "rotatable": true, "movable": true, "toggleable": true}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_studio_components_category on public.studio_components (category);
create index if not exists idx_studio_components_owner on public.studio_components (owner_id);

drop trigger if exists trg_studio_components_updated_at on public.studio_components;
create trigger trg_studio_components_updated_at
  before update on public.studio_components
  for each row execute function public.set_updated_at();

create table if not exists public.anchor_personas (
  id text primary key,
  owner_id uuid references auth.users (id) on delete cascade,
  name_ar text not null,
  name_en text not null,
  role_ar text not null default '',
  role_en text not null default '',
  gender text not null check (gender in ('male', 'female', 'neutral')),
  model_storage_path text not null,
  license_name text not null default 'MIT',
  commercial_safe boolean not null default true,
  smile_baseline numeric(3, 2) not null default 0.48,
  metadata jsonb not null default '{}'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_anchor_personas_owner on public.anchor_personas (owner_id);

drop trigger if exists trg_anchor_personas_updated_at on public.anchor_personas;
create trigger trg_anchor_personas_updated_at
  before update on public.anchor_personas
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 5. Media Assets Index, Studio Presets & Custom Camera Presets
-- =============================================================================

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  asset_type text not null check (asset_type in ('image', 'logo', 'product', 'video', 'audio', 'model_glb')),
  title text not null,
  storage_bucket text not null default 'noub-user-media',
  storage_path text not null,
  mime_type text not null,
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  duration_sec numeric(10, 2),
  license_note text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (storage_bucket, storage_path)
);

create index if not exists idx_media_assets_owner on public.media_assets (owner_id, asset_type);

drop trigger if exists trg_media_assets_updated_at on public.media_assets;
create trigger trg_media_assets_updated_at
  before update on public.media_assets
  for each row execute function public.set_updated_at();

create table if not exists public.studio_presets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  template_id text not null references public.studio_templates (id) on delete restrict,
  name text not null,
  space_mode text not null default 'standard' check (space_mode in ('standard', 'extended')),
  decor_config jsonb not null default '{}'::jsonb,
  lighting_config jsonb not null default '{}'::jsonb,
  thumbnail_asset_id uuid references public.media_assets (id) on delete set null,
  is_default boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_studio_presets_owner_tpl on public.studio_presets (owner_id, template_id);

drop trigger if exists trg_studio_presets_updated_at on public.studio_presets;
create trigger trg_studio_presets_updated_at
  before update on public.studio_presets
  for each row execute function public.set_updated_at();

create table if not exists public.camera_presets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  template_id text references public.studio_templates (id) on delete set null,
  name text not null,
  shot_id text not null default 'wide',
  motion text not null default 'smooth',
  position jsonb not null default '[0, 1.4, 3.2]'::jsonb,
  target jsonb not null default '[0, 1.0, 0]'::jsonb,
  fov numeric(5, 2) not null default 38 check (fov >= 18 and fov <= 75),
  duration_sec numeric(6, 2) not null default 6 check (duration_sec >= 1 and duration_sec <= 120),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_camera_presets_owner on public.camera_presets (owner_id, template_id);

drop trigger if exists trg_camera_presets_updated_at on public.camera_presets;
create trigger trg_camera_presets_updated_at
  before update on public.camera_presets
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 6. Multi-User Production Hierarchy:
--    studio_projects -> show_programs -> production_projects (episodes) -> production_scenes
-- =============================================================================

create table if not exists public.studio_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  description text not null default '',
  client_name text not null default '',
  status text not null default 'active' check (status in ('active', 'archived')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_studio_projects_owner on public.studio_projects (owner_id, updated_at desc);

drop trigger if exists trg_studio_projects_updated_at on public.studio_projects;
create trigger trg_studio_projects_updated_at
  before update on public.studio_projects
  for each row execute function public.set_updated_at();

create table if not exists public.show_programs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  studio_project_id uuid references public.studio_projects (id) on delete cascade,
  title text not null,
  format_type text not null default 'talk' check (format_type in ('talk', 'news', 'economy', 'product_demo', 'commercial', 'short_clip', 'documentary', 'custom')),
  template_id text references public.studio_templates (id) on delete set null,
  preset_id uuid references public.studio_presets (id) on delete set null,
  branding jsonb not null default '{}'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_show_programs_owner on public.show_programs (owner_id);
create index if not exists idx_show_programs_project on public.show_programs (studio_project_id);

drop trigger if exists trg_show_programs_updated_at on public.show_programs;
create trigger trg_show_programs_updated_at
  before update on public.show_programs
  for each row execute function public.set_updated_at();

create table if not exists public.production_projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  studio_project_id uuid references public.studio_projects (id) on delete set null,
  program_id uuid references public.show_programs (id) on delete set null,
  template_id text references public.studio_templates (id) on delete set null,
  preset_id uuid references public.studio_presets (id) on delete set null,
  title text not null,
  idea_brief text not null default '',
  project_type text not null default 'episode' check (project_type in ('episode', 'commercial', 'product_demo', 'short_clip', 'bumper')),
  direction_mode text not null default 'standard' check (direction_mode in ('standard', 'advanced')),
  export_quality text not null default '720p' check (export_quality in ('720p', '1080p')),
  status text not null default 'draft' check (status in ('draft', 'ready', 'exported', 'archived')),
  script_approved boolean not null default false,
  script_approved_at timestamptz,
  overlay_config jsonb not null default '{}'::jsonb,
  cast_config jsonb not null default '{}'::jsonb,
  sponsor_config jsonb not null default '{}'::jsonb,
  decor_snapshot jsonb not null default '{}'::jsonb,
  direction_config jsonb not null default '{}'::jsonb,
  audio_config jsonb not null default '{}'::jsonb,
  graphics_cues jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_production_projects_owner on public.production_projects (owner_id, updated_at desc);
create index if not exists idx_production_projects_program on public.production_projects (program_id);

drop trigger if exists trg_production_projects_updated_at on public.production_projects;
create trigger trg_production_projects_updated_at
  before update on public.production_projects
  for each row execute function public.set_updated_at();

create table if not exists public.production_scenes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid not null references public.production_projects (id) on delete cascade,
  sort_order integer not null default 0,
  headline text not null default '',
  subhead text not null default '',
  duration_sec numeric(8, 2) not null default 0 check (duration_sec >= 0),
  transition_type text not null default 'smooth' check (transition_type in ('cut', 'smooth', 'zoomIn', 'zoomOut', 'whipPan', 'orbitSlow')),
  script_approved boolean not null default false,
  audio_asset_id uuid references public.media_assets (id) on delete set null,
  beats jsonb not null default '[]'::jsonb,
  camera_config jsonb not null default '{}'::jsonb,
  lighting_config jsonb not null default '{}'::jsonb,
  performance_config jsonb not null default '{}'::jsonb,
  graphics_config jsonb not null default '{}'::jsonb,
  audio_config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_production_scenes_project on public.production_scenes (project_id, sort_order);
create index if not exists idx_production_scenes_owner on public.production_scenes (owner_id);

drop trigger if exists trg_production_scenes_updated_at on public.production_scenes;
create trigger trg_production_scenes_updated_at
  before update on public.production_scenes
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 7. DB-Authoritative Atomic Credit & Admin RPC Functions
--    (Row-locked with FOR UPDATE, idempotent, zero client balance tampering)
-- =============================================================================

create or replace function public.get_my_credit_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_acc public.credit_accounts%rowtype;
  v_used_day bigint := 0;
  v_used_week bigint := 0;
  v_used_month bigint := 0;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_acc from public.credit_accounts where user_id = v_uid;
  if not found then
    return jsonb_build_object(
      'balance', 0, 'reserved_balance', 0, 'available_balance', 0,
      'lifetime_granted', 0, 'lifetime_consumed', 0,
      'low_balance_threshold', 1000, 'is_low_balance', true, 'is_frozen', false,
      'daily_limit', null, 'weekly_limit', null, 'monthly_limit', null,
      'used_today', 0, 'used_this_week', 0, 'used_this_month', 0
    );
  end if;

  select
    coalesce(sum(settled_amount) filter (where created_at >= date_trunc('day', timezone('utc', now()))), 0),
    coalesce(sum(settled_amount) filter (where created_at >= date_trunc('week', timezone('utc', now()))), 0),
    coalesce(sum(settled_amount) filter (where created_at >= date_trunc('month', timezone('utc', now()))), 0)
  into v_used_day, v_used_week, v_used_month
  from public.credit_reservations
  where user_id = v_uid and status = 'settled';

  return jsonb_build_object(
    'balance', v_acc.balance,
    'reserved_balance', v_acc.reserved_balance,
    'available_balance', v_acc.balance - v_acc.reserved_balance,
    'lifetime_granted', v_acc.lifetime_granted,
    'lifetime_consumed', v_acc.lifetime_consumed,
    'low_balance_threshold', v_acc.low_balance_threshold,
    'is_low_balance', (v_acc.balance - v_acc.reserved_balance) <= v_acc.low_balance_threshold,
    'is_frozen', v_acc.is_frozen,
    'daily_limit', v_acc.daily_limit,
    'weekly_limit', v_acc.weekly_limit,
    'monthly_limit', v_acc.monthly_limit,
    'used_today', v_used_day,
    'used_this_week', v_used_week,
    'used_this_month', v_used_month
  );
end;
$$;

create or replace function public.reserve_credits(
  p_operation_key text,
  p_units numeric default 1,
  p_idempotency_key text default null,
  p_reason text default '',
  p_reference_id text default null,
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_op public.operation_costs%rowtype;
  v_acc public.credit_accounts%rowtype;
  v_existing public.credit_reservations%rowtype;
  v_cost bigint;
  v_used_day bigint := 0;
  v_used_week bigint := 0;
  v_used_month bigint := 0;
  v_res_id uuid;
  v_idem text;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;
  if p_units is null or p_units <= 0 then
    raise exception 'Units must be positive';
  end if;
  v_idem := coalesce(nullif(trim(p_idempotency_key), ''), gen_random_uuid()::text);

  -- Lock account row to serialize concurrent reservations & limit checks
  select * into v_acc
  from public.credit_accounts
  where user_id = v_uid
  for update;

  if not found then
    raise exception 'Credit account not found';
  end if;
  if v_acc.is_frozen then
    raise exception 'Account credits are frozen';
  end if;

  -- Idempotency check (after lock to avoid duplicate races)
  select * into v_existing
  from public.credit_reservations
  where user_id = v_uid and idempotency_key = v_idem;
  if found then
    return jsonb_build_object(
      'reservation_id', v_existing.id,
      'status', v_existing.status,
      'reserved_amount', v_existing.reserved_amount,
      'available_balance', v_acc.balance - v_acc.reserved_balance,
      'idempotent_replay', true
    );
  end if;

  select * into v_op
  from public.operation_costs
  where operation_key = p_operation_key and is_active = true;
  if not found then
    raise exception 'Unknown or inactive operation: %', p_operation_key;
  end if;

  -- Free/local operations never deduct credits
  if not v_op.is_billable or v_op.credits_per_unit = 0 then
    insert into public.credit_reservations (
      user_id, operation_key, idempotency_key, status, units,
      reserved_amount, settled_amount, reference_id, reason, metadata, settled_at
    ) values (
      v_uid, p_operation_key, v_idem, 'settled', p_units,
      0, 0, p_reference_id, coalesce(nullif(p_reason, ''), v_op.label_ar), p_metadata, timezone('utc', now())
    )
    returning id into v_res_id;

    return jsonb_build_object(
      'reservation_id', v_res_id,
      'status', 'settled',
      'reserved_amount', 0,
      'available_balance', v_acc.balance - v_acc.reserved_balance,
      'idempotent_replay', false
    );
  end if;

  v_cost := ceil(v_op.credits_per_unit * p_units)::bigint;

  if (v_acc.balance - v_acc.reserved_balance) < v_cost then
    raise exception 'Insufficient credits: need %, available %', v_cost, (v_acc.balance - v_acc.reserved_balance);
  end if;

  -- Check daily / weekly / monthly caps including currently active reservations
  select
    coalesce(sum(case when status = 'settled' then settled_amount when status = 'reserved' then reserved_amount else 0 end)
      filter (where created_at >= date_trunc('day', timezone('utc', now()))), 0),
    coalesce(sum(case when status = 'settled' then settled_amount when status = 'reserved' then reserved_amount else 0 end)
      filter (where created_at >= date_trunc('week', timezone('utc', now()))), 0),
    coalesce(sum(case when status = 'settled' then settled_amount when status = 'reserved' then reserved_amount else 0 end)
      filter (where created_at >= date_trunc('month', timezone('utc', now()))), 0)
  into v_used_day, v_used_week, v_used_month
  from public.credit_reservations
  where user_id = v_uid and status in ('settled', 'reserved');

  if v_acc.daily_limit is not null and (v_used_day + v_cost) > v_acc.daily_limit then
    raise exception 'Daily credit limit exceeded';
  end if;
  if v_acc.weekly_limit is not null and (v_used_week + v_cost) > v_acc.weekly_limit then
    raise exception 'Weekly credit limit exceeded';
  end if;
  if v_acc.monthly_limit is not null and (v_used_month + v_cost) > v_acc.monthly_limit then
    raise exception 'Monthly credit limit exceeded';
  end if;

  update public.credit_accounts
  set reserved_balance = reserved_balance + v_cost
  where user_id = v_uid
  returning * into v_acc;

  insert into public.credit_reservations (
    user_id, operation_key, idempotency_key, status, units,
    reserved_amount, settled_amount, reference_id, reason, metadata
  ) values (
    v_uid, p_operation_key, v_idem, 'reserved', p_units,
    v_cost, 0, p_reference_id, coalesce(nullif(p_reason, ''), v_op.label_ar), p_metadata
  )
  returning id into v_res_id;

  insert into public.credit_transactions (
    user_id, actor_id, reservation_id, tx_type, amount,
    balance_after, reserved_after, operation_key, idempotency_key, reason, metadata
  ) values (
    v_uid, v_uid, v_res_id, 'reserve', 0,
    v_acc.balance, v_acc.reserved_balance, p_operation_key, 'reserve:' || v_idem,
    'حجز نقاط للعملية: ' || coalesce(nullif(p_reason, ''), v_op.label_ar),
    jsonb_build_object('reserved_amount', v_cost, 'units', p_units) || coalesce(p_metadata, '{}'::jsonb)
  );

  return jsonb_build_object(
    'reservation_id', v_res_id,
    'status', 'reserved',
    'reserved_amount', v_cost,
    'available_balance', v_acc.balance - v_acc.reserved_balance,
    'idempotent_replay', false
  );
end;
$$;

create or replace function public.settle_credits(
  p_reservation_id uuid,
  p_actual_amount bigint,
  p_reason text default '',
  p_metadata jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_res public.credit_reservations%rowtype;
  v_acc public.credit_accounts%rowtype;
  v_actual bigint;
begin
  if v_jwt_role <> 'service_role' and not public.is_admin(v_uid) then
    raise exception 'Forbidden: only trusted server or admin can settle credits';
  end if;

  select * into v_res
  from public.credit_reservations
  where id = p_reservation_id
  for update;

  if not found then
    raise exception 'Reservation not found';
  end if;
  if v_res.status <> 'reserved' then
    return jsonb_build_object(
      'reservation_id', v_res.id,
      'status', v_res.status,
      'settled_amount', v_res.settled_amount,
      'already_finalized', true
    );
  end if;

  v_actual := greatest(0, least(coalesce(p_actual_amount, v_res.reserved_amount), v_res.reserved_amount));

  select * into v_acc
  from public.credit_accounts
  where user_id = v_res.user_id
  for update;

  update public.credit_accounts
  set balance = greatest(0, balance - v_actual),
      reserved_balance = greatest(0, reserved_balance - v_res.reserved_amount),
      lifetime_consumed = lifetime_consumed + v_actual
  where user_id = v_res.user_id
  returning * into v_acc;

  update public.credit_reservations
  set status = 'settled',
      settled_amount = v_actual,
      settled_at = timezone('utc', now()),
      metadata = metadata || coalesce(p_metadata, '{}'::jsonb)
  where id = v_res.id;

  insert into public.credit_transactions (
    user_id, actor_id, reservation_id, tx_type, amount,
    balance_after, reserved_after, operation_key, idempotency_key, reason, metadata
  ) values (
    v_res.user_id, v_uid, v_res.id, 'settle', -v_actual,
    v_acc.balance, v_acc.reserved_balance, v_res.operation_key,
    'settle:' || v_res.id::text,
    coalesce(nullif(p_reason, ''), 'تسوية استهلاك فعلي للعملية'),
    jsonb_build_object(
      'reserved_amount', v_res.reserved_amount,
      'actual_amount', v_actual,
      'released_difference', v_res.reserved_amount - v_actual
    ) || coalesce(p_metadata, '{}'::jsonb)
  );

  return jsonb_build_object(
    'reservation_id', v_res.id,
    'status', 'settled',
    'settled_amount', v_actual,
    'refunded_difference', v_res.reserved_amount - v_actual,
    'balance', v_acc.balance,
    'available_balance', v_acc.balance - v_acc.reserved_balance
  );
end;
$$;

create or replace function public.refund_credits(
  p_reservation_id uuid,
  p_reason text default 'فشل العملية — إعادة النقاط المحجوزة'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  v_res public.credit_reservations%rowtype;
  v_acc public.credit_accounts%rowtype;
begin
  if v_jwt_role <> 'service_role' and not public.is_admin(v_uid) then
    raise exception 'Forbidden: only trusted server or admin can refund reservations';
  end if;

  select * into v_res
  from public.credit_reservations
  where id = p_reservation_id
  for update;

  if not found then
    raise exception 'Reservation not found';
  end if;
  if v_res.status <> 'reserved' then
    return jsonb_build_object(
      'reservation_id', v_res.id,
      'status', v_res.status,
      'already_finalized', true
    );
  end if;

  select * into v_acc
  from public.credit_accounts
  where user_id = v_res.user_id
  for update;

  update public.credit_accounts
  set reserved_balance = greatest(0, reserved_balance - v_res.reserved_amount)
  where user_id = v_res.user_id
  returning * into v_acc;

  update public.credit_reservations
  set status = 'refunded',
      settled_amount = 0,
      settled_at = timezone('utc', now()),
      reason = coalesce(nullif(p_reason, ''), reason)
  where id = v_res.id;

  insert into public.credit_transactions (
    user_id, actor_id, reservation_id, tx_type, amount,
    balance_after, reserved_after, operation_key, idempotency_key, reason, metadata
  ) values (
    v_res.user_id, v_uid, v_res.id, 'refund', 0,
    v_acc.balance, v_acc.reserved_balance, v_res.operation_key,
    'refund:' || v_res.id::text,
    coalesce(nullif(p_reason, ''), 'إعادة النقاط المحجوزة'),
    jsonb_build_object('released_amount', v_res.reserved_amount)
  );

  return jsonb_build_object(
    'reservation_id', v_res.id,
    'status', 'refunded',
    'released_amount', v_res.reserved_amount,
    'balance', v_acc.balance,
    'available_balance', v_acc.balance - v_acc.reserved_balance
  );
end;
$$;

-- Admin-only RPCs
create or replace function public.admin_adjust_credits(
  p_target_user_id uuid,
  p_delta bigint,
  p_reason text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_acc public.credit_accounts%rowtype;
  v_new_bal bigint;
begin
  if not public.is_admin(v_uid) then
    raise exception 'Forbidden: admin access required';
  end if;
  if p_delta = 0 or nullif(trim(p_reason), '') is null then
    raise exception 'Delta must be non-zero and reason is required';
  end if;

  select * into v_acc
  from public.credit_accounts
  where user_id = p_target_user_id
  for update;

  if not found then
    raise exception 'Target credit account not found';
  end if;

  v_new_bal := v_acc.balance + p_delta;
  if v_new_bal < v_acc.reserved_balance then
    raise exception 'Cannot reduce balance below currently reserved credits';
  end if;

  update public.credit_accounts
  set balance = v_new_bal,
      lifetime_granted = case when p_delta > 0 then lifetime_granted + p_delta else lifetime_granted end
  where user_id = p_target_user_id
  returning * into v_acc;

  insert into public.credit_transactions (
    user_id, actor_id, tx_type, amount, balance_after, reserved_after, reason
  ) values (
    p_target_user_id, v_uid,
    case when p_delta > 0 then 'admin_grant' else 'admin_deduct' end,
    p_delta, v_acc.balance, v_acc.reserved_balance, trim(p_reason)
  );

  insert into public.audit_logs (actor_id, target_user_id, action, entity_type, entity_id, details)
  values (
    v_uid, p_target_user_id, 'admin_adjust_credits', 'credit_account', p_target_user_id::text,
    jsonb_build_object('delta', p_delta, 'balance_after', v_acc.balance, 'reason', trim(p_reason))
  );

  return jsonb_build_object(
    'user_id', p_target_user_id,
    'balance', v_acc.balance,
    'reserved_balance', v_acc.reserved_balance,
    'available_balance', v_acc.balance - v_acc.reserved_balance
  );
end;
$$;

create or replace function public.admin_update_user_limits(
  p_target_user_id uuid,
  p_daily_limit bigint,
  p_weekly_limit bigint,
  p_monthly_limit bigint,
  p_low_balance_threshold bigint,
  p_is_frozen boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if not public.is_admin(v_uid) then
    raise exception 'Forbidden: admin access required';
  end if;

  update public.credit_accounts
  set daily_limit = p_daily_limit,
      weekly_limit = p_weekly_limit,
      monthly_limit = p_monthly_limit,
      low_balance_threshold = greatest(0, coalesce(p_low_balance_threshold, 1000)),
      is_frozen = coalesce(p_is_frozen, false)
  where user_id = p_target_user_id;

  insert into public.audit_logs (actor_id, target_user_id, action, entity_type, entity_id, details)
  values (
    v_uid, p_target_user_id, 'admin_update_limits', 'credit_account', p_target_user_id::text,
    jsonb_build_object(
      'daily_limit', p_daily_limit,
      'weekly_limit', p_weekly_limit,
      'monthly_limit', p_monthly_limit,
      'low_balance_threshold', p_low_balance_threshold,
      'is_frozen', p_is_frozen
    )
  );

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_update_user_role(
  p_target_user_id uuid,
  p_role text,
  p_status text default 'active'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if not public.is_owner(v_uid) then
    raise exception 'Forbidden: owner access required';
  end if;
  if p_role not in ('owner', 'admin', 'user') or p_status not in ('active', 'suspended') then
    raise exception 'Invalid role or status';
  end if;
  if p_target_user_id = v_uid and (p_role <> 'owner' or p_status <> 'active') then
    raise exception 'Cannot demote or suspend yourself';
  end if;

  update public.profiles
  set role = p_role, status = p_status
  where id = p_target_user_id;

  insert into public.audit_logs (actor_id, target_user_id, action, entity_type, entity_id, details)
  values (
    v_uid, p_target_user_id, 'owner_update_role', 'profile', p_target_user_id::text,
    jsonb_build_object('role', p_role, 'status', p_status)
  );

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_upsert_operation_cost(
  p_operation_key text,
  p_credits_per_unit bigint,
  p_is_billable boolean,
  p_is_active boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if not public.is_admin(v_uid) then
    raise exception 'Forbidden: admin access required';
  end if;
  if p_credits_per_unit < 0 then
    raise exception 'Cost cannot be negative';
  end if;

  update public.operation_costs
  set credits_per_unit = p_credits_per_unit,
      is_billable = p_is_billable,
      is_active = p_is_active
  where operation_key = p_operation_key;

  insert into public.audit_logs (actor_id, target_user_id, action, entity_type, entity_id, details)
  values (
    v_uid, null, 'admin_update_operation_cost', 'operation_cost', p_operation_key,
    jsonb_build_object('credits_per_unit', p_credits_per_unit, 'is_billable', p_is_billable, 'is_active', p_is_active)
  );

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.admin_list_users_overview()
returns table (
  user_id uuid,
  email text,
  full_name text,
  role text,
  status text,
  balance bigint,
  reserved_balance bigint,
  lifetime_consumed bigint,
  daily_limit bigint,
  weekly_limit bigint,
  monthly_limit bigint,
  low_balance_threshold bigint,
  is_frozen boolean,
  projects_count bigint,
  episodes_count bigint,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Forbidden: admin access required';
  end if;

  return query
  select
    p.id,
    p.email,
    p.full_name,
    p.role,
    p.status,
    coalesce(ca.balance, 0),
    coalesce(ca.reserved_balance, 0),
    coalesce(ca.lifetime_consumed, 0),
    ca.daily_limit,
    ca.weekly_limit,
    ca.monthly_limit,
    coalesce(ca.low_balance_threshold, 1000),
    coalesce(ca.is_frozen, false),
    (select count(*) from public.studio_projects sp where sp.owner_id = p.id),
    (select count(*) from public.production_projects pp where pp.owner_id = p.id),
    p.created_at
  from public.profiles p
  left join public.credit_accounts ca on ca.user_id = p.id
  order by p.created_at desc;
end;
$$;

-- =============================================================================
-- 8. Strict Row Level Security (RLS)
-- =============================================================================

alter table public.system_settings enable row level security;
alter table public.profiles enable row level security;
alter table public.credit_accounts enable row level security;
alter table public.operation_costs enable row level security;
alter table public.credit_reservations enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.audit_logs enable row level security;
alter table public.studio_templates enable row level security;
alter table public.studio_components enable row level security;
alter table public.anchor_personas enable row level security;
alter table public.media_assets enable row level security;
alter table public.studio_presets enable row level security;
alter table public.camera_presets enable row level security;
alter table public.studio_projects enable row level security;
alter table public.show_programs enable row level security;
alter table public.production_projects enable row level security;
alter table public.production_scenes enable row level security;

-- System Settings: admins read/update only
drop policy if exists "system_settings_admin_all" on public.system_settings;
create policy "system_settings_admin_all" on public.system_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- Profiles: user reads/updates own safe fields; admins can read all
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Credits: READ-ONLY for owners (mutations ONLY through SECURITY DEFINER RPCs)
drop policy if exists "credit_accounts_select" on public.credit_accounts;
create policy "credit_accounts_select" on public.credit_accounts
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "operation_costs_read_all" on public.operation_costs;
create policy "operation_costs_read_all" on public.operation_costs
  for select using (is_active = true or public.is_admin());

drop policy if exists "credit_reservations_select" on public.credit_reservations;
create policy "credit_reservations_select" on public.credit_reservations
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "credit_transactions_select" on public.credit_transactions;
create policy "credit_transactions_select" on public.credit_transactions
  for select using (auth.uid() = user_id or public.is_admin());

-- Audit logs: admin read-only
drop policy if exists "audit_logs_admin_select" on public.audit_logs;
create policy "audit_logs_admin_select" on public.audit_logs
  for select using (public.is_admin());

-- Public catalogs
drop policy if exists "studio_templates_read_all" on public.studio_templates;
create policy "studio_templates_read_all" on public.studio_templates
  for select using (is_active = true);

drop policy if exists "studio_components_select" on public.studio_components;
create policy "studio_components_select" on public.studio_components
  for select using (is_active = true and (owner_id is null or auth.uid() = owner_id));
drop policy if exists "studio_components_insert_own" on public.studio_components;
create policy "studio_components_insert_own" on public.studio_components
  for insert with check (auth.uid() = owner_id);
drop policy if exists "studio_components_update_own" on public.studio_components;
create policy "studio_components_update_own" on public.studio_components
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "studio_components_delete_own" on public.studio_components;
create policy "studio_components_delete_own" on public.studio_components
  for delete using (auth.uid() = owner_id);

drop policy if exists "anchor_personas_select" on public.anchor_personas;
create policy "anchor_personas_select" on public.anchor_personas
  for select using (is_active = true and (owner_id is null or auth.uid() = owner_id));
drop policy if exists "anchor_personas_insert_own" on public.anchor_personas;
create policy "anchor_personas_insert_own" on public.anchor_personas
  for insert with check (auth.uid() = owner_id);
drop policy if exists "anchor_personas_update_own" on public.anchor_personas;
create policy "anchor_personas_update_own" on public.anchor_personas
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
drop policy if exists "anchor_personas_delete_own" on public.anchor_personas;
create policy "anchor_personas_delete_own" on public.anchor_personas
  for delete using (auth.uid() = owner_id);

-- Private user-owned production data: strict isolation by owner_id
drop policy if exists "media_assets_own" on public.media_assets;
create policy "media_assets_own" on public.media_assets
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "studio_presets_own" on public.studio_presets;
create policy "studio_presets_own" on public.studio_presets
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "camera_presets_own" on public.camera_presets;
create policy "camera_presets_own" on public.camera_presets
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "studio_projects_own" on public.studio_projects;
create policy "studio_projects_own" on public.studio_projects
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "show_programs_own" on public.show_programs;
create policy "show_programs_own" on public.show_programs
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "production_projects_own" on public.production_projects;
create policy "production_projects_own" on public.production_projects
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "production_scenes_own" on public.production_scenes;
create policy "production_scenes_own" on public.production_scenes
  for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- =============================================================================
-- 9. Explicit Grants (Least Privilege)
-- =============================================================================

revoke all on public.credit_accounts, public.credit_reservations, public.credit_transactions, public.audit_logs, public.system_settings from anon, authenticated;

grant usage on schema public to anon, authenticated;
grant select on public.studio_templates, public.studio_components, public.anchor_personas, public.operation_costs to anon, authenticated;
grant select, update (full_name, avatar_url, preferred_lang, preferred_theme, settings) on public.profiles to authenticated;
grant select on public.credit_accounts, public.credit_reservations, public.credit_transactions, public.audit_logs, public.system_settings to authenticated;
grant insert, update, delete on public.studio_components, public.anchor_personas to authenticated;
grant select, insert, update, delete on
  public.media_assets,
  public.studio_presets,
  public.camera_presets,
  public.studio_projects,
  public.show_programs,
  public.production_projects,
  public.production_scenes
to authenticated;

grant execute on function public.get_my_credit_summary() to authenticated;
grant execute on function public.reserve_credits(text, numeric, text, text, text, jsonb) to authenticated;
grant execute on function public.settle_credits(uuid, bigint, text, jsonb) to authenticated;
grant execute on function public.refund_credits(uuid, text) to authenticated;
grant execute on function public.admin_adjust_credits(uuid, bigint, text) to authenticated;
grant execute on function public.admin_update_user_limits(uuid, bigint, bigint, bigint, bigint, boolean) to authenticated;
grant execute on function public.admin_update_user_role(uuid, text, text) to authenticated;
grant execute on function public.admin_upsert_operation_cost(text, bigint, boolean, boolean) to authenticated;
grant execute on function public.admin_list_users_overview() to authenticated;

-- =============================================================================
-- 10. Supabase Storage Buckets & Folder-Isolated Policies
-- =============================================================================

insert into storage.buckets (id, name, public)
values ('noub-public-assets', 'noub-public-assets', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('noub-user-media', 'noub-user-media', false)
on conflict (id) do nothing;

drop policy if exists "noub_public_read" on storage.objects;
create policy "noub_public_read" on storage.objects
  for select using (bucket_id = 'noub-public-assets');

drop policy if exists "noub_user_media_read_own" on storage.objects;
create policy "noub_user_media_read_own" on storage.objects
  for select using (
    bucket_id = 'noub-user-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "noub_user_media_insert_own" on storage.objects;
create policy "noub_user_media_insert_own" on storage.objects
  for insert with check (
    bucket_id = 'noub-user-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "noub_user_media_update_own" on storage.objects;
create policy "noub_user_media_update_own" on storage.objects
  for update using (
    bucket_id = 'noub-user-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

drop policy if exists "noub_user_media_delete_own" on storage.objects;
create policy "noub_user_media_delete_own" on storage.objects
  for delete using (
    bucket_id = 'noub-user-media'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- =============================================================================
-- 11. Seed Data: Operation Cost Catalog (0 credits for all local actions!)
-- =============================================================================

insert into public.operation_costs (
  operation_key, category, label_ar, label_en, unit_label_ar, unit_label_en,
  credits_per_unit, is_billable, requires_backend, description_ar, description_en
)
values
  ('studio_browse', 'local_free', 'تصفح الاستوديوهات محلياً', 'Browse Studios Locally', 'مرة', 'action', 0, false, false, 'مجاني تماماً ولا يستهلك أي موارد خادم.', 'Completely free with zero server usage.'),
  ('decor_edit_local', 'local_free', 'تحريك وتخصيص الأثاث والعناصر', 'Local Decor & Furniture Editing', 'مرة', 'action', 0, false, false, 'يتم محلياً داخل المتصفح دون خصم نقاط.', 'Executed locally in browser with zero credit cost.'),
  ('camera_edit_local', 'local_free', 'ضبط الكاميرات واللقطات محلياً', 'Local Camera & Shot Framing', 'مرة', 'action', 0, false, false, 'حفظ وضبط زوايا الكاميرا محلياً مجاناً.', 'Framing and local camera preset tuning are free.'),
  ('local_preview', 'local_free', 'المعاينة المحلية والتصوير الثابت', 'Local Preview & 1280x720 Snapshot', 'مرة', 'action', 0, false, false, 'المعاينة الفورية والتقاط الصور محلياً مجاناً.', 'Live preview and local snapshot capture cost 0 credits.'),
  ('local_audio_import', 'local_free', 'استيراد الصوت المحلي ودمج WebM', 'Local Audio Import & WebM Export', 'ملف', 'file', 0, false, false, 'المعالجة والتصدير داخل المتصفح مجاناً دون تكلفة خادم.', 'Browser-side audio mixing and WebM recording cost 0 credits.'),
  ('server_ai_script', 'ai_script', 'توليد سيناريو متقدم عبر الخادم', 'Server AI Script Generation', 'طلب', 'request', 50, true, true, 'يتطلب ربط خدمة توليد على الخادم وموافقة المستخدم (غير مفعل حالياً).', 'Requires hosted server AI endpoint & approval (currently inactive).'),
  ('server_render_hd', 'server_render', 'تصيير فيديو عالي الجودة على الخادم (MP4)', 'Server HD Video Render (MP4)', 'دقيقة', 'minute', 150, true, true, 'معالجة فيديو على خادم سحابي (FFmpeg / GPU) عند تفعيل Backend.', 'Cloud FFmpeg/GPU rendering when hosted backend is enabled.'),
  ('server_media_transcode', 'media_processing', 'تحويل وضغط وسائط على الخادم', 'Server Media Transcoding', 'دقيقة', 'minute', 40, true, true, 'معالجة ملفات الفيديو والصوت الثقيلة على الخادم.', 'Heavy audio/video transcoding executed on server.')
on conflict (operation_key) do update
  set category = excluded.category,
      label_ar = excluded.label_ar,
      label_en = excluded.label_en,
      requires_backend = excluded.requires_backend,
      description_ar = excluded.description_ar,
      description_en = excluded.description_en;

-- =============================================================================
-- 12. Seed Data: Studio Templates (all 8 layouts including Extended Studio)
-- =============================================================================

insert into public.studio_templates (id, name_ar, name_en, category, supports_extended_space, description_ar, description_en, sort_order)
values
  ('curved_news', 'استوديو أخبار منحني', 'Curved Newsroom', 'news', true, 'شاشة بانورامية منحنية مع مكتب تحرير رئيسي.', 'Curved panoramic backdrop with news anchor desk.', 1),
  ('weather_glass', 'استوديو بانورامي زجاجي', 'Skyline Glass Atrium', 'weather', true, 'إطلالة زجاجية مرتفعة للنشرات والتغطيات الحية.', 'Elevated glass atrium for weather and live updates.', 2),
  ('sports_arena', 'استوديو تحليلي رياضي', 'Sports Arena Set', 'sports', true, 'أقواس إضاءة علوية ومكتب تحليلي بزوايا حادة.', 'Parabolic arena ribs with angled analyst desk.', 3),
  ('talk_lounge', 'صالون حواري دائري', 'Luxury Talk Lounge', 'talk', true, 'تكوين حواري دائري مريح للقاءات والمقابلات.', 'Circular lounge framing for interviews and talks.', 4),
  ('tech_lab', 'منصة التقنية والمستقبل', 'Modern Tech Stage', 'tech', true, 'مساحة تقنية حديثة مع حلقة إضاءة علوية.', 'Clean tech stage with floating overhead halo.', 5),
  ('daylight_loft', 'استوديو التحرير النهاري (A)', 'Daylight Editorial Loft (A)', 'talk', true, 'نوافذ طبيعية وتكوين غير متماثل للبرامج والحوارات.', 'Asymmetric daylight loft for editorial talk shows.', 6),
  ('brand_demo_stage', 'منصة المنتجات والإعلانات (C)', 'Bright Brand & Demo Stage (C)', 'commercial', true, 'منصة عرض منتجات 3D أمام جدار لؤلؤي متباين.', 'Commercial product stage with contrasting pearl cyclorama.', 7),
  ('extended_stage', 'الاستوديو الممتد متعدد المناطق (E)', 'Extended Multi-Zone Studio (E)', 'extended', true, 'مساحة واسعة تستوعب ضيوفاً إضافيين ومنصات عرض وشاشات.', 'Expansive multi-zone floor for guests, displays, and custom decor.', 8)
on conflict (id) do update
  set name_ar = excluded.name_ar,
      name_en = excluded.name_en,
      description_ar = excluded.description_ar,
      description_en = excluded.description_en,
      sort_order = excluded.sort_order;

-- =============================================================================
-- 13. Seed Data: Extensible Studio Component Library (9 categories)
-- =============================================================================

insert into public.studio_components (
  id, owner_id, category, name_ar, name_en, geometry_type, footprint_radius,
  dimensions_m, available_materials, available_colors, allowed_zones, recommended_sets
)
values
  ('desk_editorial_l', null, 'desk', 'طاولة تحرير L-Shape', 'Editorial L-Desk', 'desk_l', 0.90, '{"w":2.38,"h":0.80,"d":0.72}', '["walnut","warm_oak","marble_white"]', '["#3b2416","#9c734b","#f1f5f9"]', '["center_front"]', '["daylight_loft","curved_news","extended_stage"]'),
  ('chair_velvet_armchair', null, 'seating', 'كرسي فوتيه إضافي', 'Plush Armchair', 'armchair', 0.50, '{"w":0.78,"h":0.84,"d":0.78}', '["velvet","linen","leather"]', '["#14532d","#3b2a4a","#92542b","#1e293b"]', '["beside_desk_left","beside_desk_right","left_front","right_front","extended_left","extended_right"]', '["daylight_loft","talk_lounge","extended_stage"]'),
  ('chair_guest_exec', null, 'seating', 'كرسي ضيف رسمي', 'Guest Executive Chair', 'guest_chair', 0.44, '{"w":0.66,"h":1.10,"d":0.62}', '["leather","fabric"]', '["#8b5a36","#181c24","#1e3a5f"]', '["beside_desk_left","beside_desk_right","left_front","right_front","extended_left","extended_right"]', '["curved_news","sports_arena","tech_lab","extended_stage"]'),
  ('screen_vertical_monitor', null, 'screen', 'شاشة عرض جانبية', 'Vertical Studio Monitor', 'extra_screen', 0.48, '{"w":0.92,"h":1.70,"d":0.22}', '["metal","matte"]', '["#0f172a","#1e293b"]', '["left_back","right_back","behind_hosts","beside_desk_left","beside_desk_right","extended_left","extended_right"]', '["brand_demo_stage","tech_lab","extended_stage"]'),
  ('banner_standee', null, 'banner', 'استاند / بانر إعلاني', 'Ad Standee Banner', 'ad_banner', 0.42, '{"w":0.62,"h":1.72,"d":0.28}', '["brushed_metal","brass"]', '["#1e293b","#c2954e","#0284c7"]', '["left_front","right_front","left_back","right_back","beside_desk_left","beside_desk_right","extended_left","extended_right"]', '["brand_demo_stage","daylight_loft","extended_stage"]'),
  ('light_softbox_stand', null, 'lighting', 'وحدة إضاءة استوديو', 'Studio Softbox Stand', 'lighting_unit', 0.36, '{"w":0.56,"h":1.92,"d":0.56}', '["matte_black","metal"]', '["#0f172a","#fef3c7","#e0f2fe"]', '["left_back","right_back","extended_left","extended_right","left_front","right_front"]', '["extended_stage","brand_demo_stage","daylight_loft","tech_lab"]'),
  ('decor_studio_plant', null, 'decor', 'نبتة استوديو داخلية', 'Architectural Planter', 'plant', 0.36, '{"w":0.54,"h":1.38,"d":0.54}', '["ceramic","terracotta"]', '["#e5e7eb","#7c2d12","#1f2937"]', '["left_back","right_back","left_front","right_front","behind_hosts","extended_left","extended_right"]', '["daylight_loft","weather_glass","talk_lounge","extended_stage"]'),
  ('decor_side_table', null, 'decor', 'طاولة جانبية ديكورية', 'Accent Side Table', 'side_table', 0.40, '{"w":0.64,"h":0.56,"d":0.64}', '["marble_white","walnut"]', '["#f4efe6","#3b2416","#0f172a"]', '["beside_desk_left","beside_desk_right","center_front","left_front","right_front","extended_left","extended_right"]', '["talk_lounge","daylight_loft","extended_stage"]'),
  ('display_product_pedestal', null, 'product_display', 'منصة عرض منتج 3D', 'Product Hero Pedestal', 'product_display', 0.44, '{"w":0.66,"h":1.10,"d":0.66}', '["painted_matte","brass","glass"]', '["#0f2544","#1e293b","#f8fafc","#14532d"]', '["beside_desk_left","beside_desk_right","left_front","right_front","center_front","extended_left","extended_right"]', '["brand_demo_stage","tech_lab","extended_stage"]'),
  ('storage_shelf_unit', null, 'storage', 'وحدة رفوف ومكتبة', 'Studio Shelving Unit', 'shelving_unit', 0.56, '{"w":1.20,"h":1.95,"d":0.36}', '["walnut","warm_oak","matte_black"]', '["#3b2416","#9c734b","#1e293b"]', '["left_back","right_back","behind_hosts","extended_left","extended_right"]', '["daylight_loft","talk_lounge","extended_stage"]'),
  ('surface_accent_panel', null, 'surface', 'لوح جداري معماري', 'Acoustic Accent Wall Panel', 'wall_panel', 0.42, '{"w":1.15,"h":2.40,"d":0.10}', '["acoustic_slats","painted_matte","travertine"]', '["#1a363c","#102542","#b8a68e","#e8eef5"]', '["left_back","right_back","behind_hosts","extended_left","extended_right"]', '["daylight_loft","brand_demo_stage","extended_stage"]')
on conflict (id) do update
  set name_ar = excluded.name_ar,
      name_en = excluded.name_en,
      category = excluded.category,
      dimensions_m = excluded.dimensions_m,
      available_materials = excluded.available_materials,
      available_colors = excluded.available_colors,
      allowed_zones = excluded.allowed_zones,
      recommended_sets = excluded.recommended_sets;

-- =============================================================================
-- 14. Phase 5: Program Identity DNA, Character DNA, Advertiser Brand Kits,
--     Audio Assets Library & Episode Templates (Idempotent — Review Only)
-- =============================================================================

create table if not exists public.character_dna_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  anchor_id text not null,
  label_ar text not null,
  label_en text not null default '',
  activity_level numeric(4, 2) not null default 0.90 check (activity_level between 0.20 and 1.60),
  blink_rate_per_min integer not null default 15 check (blink_rate_per_min between 8 and 30),
  head_motion_rate numeric(4, 2) not null default 0.95,
  gesture_density numeric(4, 2) not null default 0.95,
  facial_expressiveness numeric(4, 2) not null default 1.00,
  involuntary_motion_rate numeric(4, 2) not null default 0.60,
  calm_to_energy numeric(4, 2) not null default 0.50 check (calm_to_energy between 0.0 and 1.0),
  gesture_cooldown_sec integer not null default 26 check (gesture_cooldown_sec between 8 and 90),
  max_per_episode_cap integer not null default 12 check (max_per_episode_cap between 2 and 40),
  category_weights jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_character_dna_owner on public.character_dna_profiles (owner_id, anchor_id);

drop trigger if exists trg_character_dna_updated_at on public.character_dna_profiles;
create trigger trg_character_dna_updated_at
  before update on public.character_dna_profiles
  for each row execute function public.set_updated_at();

alter table public.character_dna_profiles enable row level security;
drop policy if exists "character_dna_owner_all" on public.character_dna_profiles;
create policy "character_dna_owner_all"
  on public.character_dna_profiles for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create table if not exists public.program_identity_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name_ar text not null,
  name_en text not null default '',
  description_ar text not null default '',
  show_id text not null default 'culture',
  studio_preview text not null default 'daylight_loft',
  active_set_id text not null default 'daylight_loft',
  direction_mode text not null default 'fixed_camera_moving_presenter'
    check (direction_mode in ('camera_driven', 'fixed_camera_moving_presenter')),
  default_camera_shot text not null default 'presenter_gfx',
  slot_a jsonb not null default '{}'::jsonb,
  slot_b jsonb not null default '{}'::jsonb,
  character_dna_a jsonb not null default '{}'::jsonb,
  character_dna_b jsonb not null default '{}'::jsonb,
  decor_snapshot jsonb not null default '{}'::jsonb,
  audio_identity jsonb not null default '{}'::jsonb,
  ducking_config jsonb not null default '{}'::jsonb,
  default_brand_kit_ids jsonb not null default '[]'::jsonb,
  pacing_sec_per_beat numeric(5, 2) not null default 5.5,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_program_identity_owner on public.program_identity_profiles (owner_id, updated_at desc);

drop trigger if exists trg_program_identity_updated_at on public.program_identity_profiles;
create trigger trg_program_identity_updated_at
  before update on public.program_identity_profiles
  for each row execute function public.set_updated_at();

alter table public.program_identity_profiles enable row level security;
drop policy if exists "program_identity_owner_all" on public.program_identity_profiles;
create policy "program_identity_owner_all"
  on public.program_identity_profiles for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create table if not exists public.advertiser_brand_kits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  is_demo_seed boolean not null default false,
  name_ar text not null,
  name_en text not null default '',
  product_name_ar text not null default '',
  product_desc_ar text not null default '',
  tagline_ar text not null default '',
  tagline_en text not null default '',
  primary_color text not null default '#0F172A',
  secondary_color text not null default '#F59E0B',
  accent_color text not null default '#38BDF8',
  surface_mode text not null default 'dark' check (surface_mode in ('dark', 'light', 'brand_gradient')),
  logo_storage_path text,
  product_image_storage_path text,
  voiceover_asset_id uuid references public.media_assets (id) on delete set null,
  music_asset_key text,
  sfx_asset_key text,
  default_template text not null default 'side_screen_ad'
    check (default_template in ('motion_graphics', 'animated_logo', 'product_reveal', 'lower_third', 'full_screen_ad', 'side_screen_ad', 'sponsor_banner')),
  default_animation text not null default 'slide_fade',
  default_duration_sec numeric(5, 2) not null default 5.5,
  repeat_count integer not null default 1 check (repeat_count between 1 and 8),
  placement_times_sec jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_brand_kits_owner on public.advertiser_brand_kits (owner_id, updated_at desc);

drop trigger if exists trg_brand_kits_updated_at on public.advertiser_brand_kits;
create trigger trg_brand_kits_updated_at
  before update on public.advertiser_brand_kits
  for each row execute function public.set_updated_at();

alter table public.advertiser_brand_kits enable row level security;
drop policy if exists "brand_kits_owner_all" on public.advertiser_brand_kits;
create policy "brand_kits_owner_all"
  on public.advertiser_brand_kits for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create table if not exists public.audio_assets_library (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users (id) on delete cascade,
  title_ar text not null,
  title_en text not null default '',
  role text not null default 'ad_voiceover'
    check (role in ('host_voice', 'bg_music', 'intro_outro', 'sfx', 'transition_sfx', 'ad_voiceover', 'scene_recording')),
  source_type text not null default 'mic_recording'
    check (source_type in ('mic_recording', 'uploaded_file', 'procedural_library')),
  storage_path text,
  mime_type text not null default 'audio/webm',
  duration_sec numeric(8, 2) not null default 0 check (duration_sec >= 0),
  license_label text not null default 'User Owned / Original',
  dsp_settings jsonb not null default '{}'::jsonb,
  reusable_tag text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_audio_assets_owner on public.audio_assets_library (owner_id, role);

drop trigger if exists trg_audio_assets_updated_at on public.audio_assets_library;
create trigger trg_audio_assets_updated_at
  before update on public.audio_assets_library
  for each row execute function public.set_updated_at();

alter table public.audio_assets_library enable row level security;
drop policy if exists "audio_assets_owner_or_public_read" on public.audio_assets_library;
create policy "audio_assets_owner_or_public_read"
  on public.audio_assets_library for select
  using (owner_id is null or auth.uid() = owner_id);
drop policy if exists "audio_assets_owner_write" on public.audio_assets_library;
create policy "audio_assets_owner_write"
  on public.audio_assets_library for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

create table if not exists public.episode_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  program_identity_id uuid references public.program_identity_profiles (id) on delete set null,
  title text not null,
  direction_mode text not null default 'fixed_camera_moving_presenter',
  segments_snapshot jsonb not null default '[]'::jsonb,
  brand_kit_ids jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_episode_templates_owner on public.episode_templates (owner_id, created_at desc);

alter table public.episode_templates enable row level security;
drop policy if exists "episode_templates_owner_all" on public.episode_templates;
create policy "episode_templates_owner_all"
  on public.episode_templates for all
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- Documentation note: spatial editing fields (customPosition, elevation, facingMode, opacity, layerOrder)
-- are persisted seamlessly inside decor_snapshot jsonb on studio_presets and production_projects,
-- keeping database reads lightweight while supporting arbitrary 3D stage layouts.

