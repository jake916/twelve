-- =============================================================================
-- Twelve Admin Dashboard — Database Security, Triggers & Privacy-Safe Functions
-- Enforces:
--   1. Append-only admin_actions (UPDATE & DELETE blocked at DB level)
--   2. Last super_admin cannot be removed or downgraded
--   3. Atomic invite code redemption (no race condition on last slot)
--   4. Privacy-safe SECURITY DEFINER aggregate functions (counts only, no content)
--   5. RLS enabled on all admin tables (normal app users have zero access)
-- =============================================================================

-- 1. Append-only enforcement on admin_actions
CREATE OR REPLACE FUNCTION public.block_admin_actions_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'admin_actions is append-only: % is forbidden', TG_OP;
END;
$$;

DROP TRIGGER IF EXISTS trg_admin_actions_append_only ON public.admin_actions;
CREATE TRIGGER trg_admin_actions_append_only
  BEFORE UPDATE OR DELETE ON public.admin_actions
  FOR EACH ROW
  EXECUTE FUNCTION public.block_admin_actions_mutation();

-- 2. Prevent removing or deactivating the last active super_admin
CREATE OR REPLACE FUNCTION public.prevent_removing_last_super_admin()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_remaining int;
BEGIN
  IF OLD.role = 'super_admin' AND OLD.active = true THEN
    IF TG_OP = 'DELETE' OR NEW.role <> 'super_admin' OR NEW.active = false THEN
      SELECT count(*) INTO v_remaining
      FROM public.admin_roles
      WHERE role = 'super_admin' AND active = true AND user_id <> OLD.user_id;

      IF v_remaining = 0 THEN
        RAISE EXCEPTION 'Cannot remove or deactivate the last active super_admin';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_last_super_admin ON public.admin_roles;
CREATE TRIGGER trg_prevent_last_super_admin
  BEFORE UPDATE OR DELETE ON public.admin_roles
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_removing_last_super_admin();

-- 3. Atomic invite code redemption (case-insensitive, trimmed, race-safe)
CREATE OR REPLACE FUNCTION public.redeem_invite_code(p_code text, p_user_id text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_clean text := UPPER(TRIM(COALESCE(p_code, '')));
  v_code_id uuid;
BEGIN
  IF v_clean = '' THEN
    RAISE EXCEPTION 'Invite code is required';
  END IF;

  -- Atomic row-level update ensures two concurrent requests cannot claim the last slot
  UPDATE public.invite_codes
  SET
    uses_count = uses_count + 1,
    status = CASE
      WHEN uses_count + 1 >= max_uses THEN 'exhausted'
      ELSE status
    END
  WHERE UPPER(TRIM(code)) = v_clean
    AND status = 'active'
    AND uses_count < max_uses
    AND (expires_at IS NULL OR expires_at > now())
  RETURNING id INTO v_code_id;

  IF v_code_id IS NULL THEN
    RAISE EXCEPTION 'Invite code is invalid, expired, revoked, or already used';
  END IF;

  INSERT INTO public.invite_code_uses (code_id, user_id)
  VALUES (v_code_id, p_user_id);

  UPDATE public.profiles
  SET signup_method = 'invite_code'
  WHERE id = p_user_id;

  RETURN v_code_id;
END;
$$;

-- 4. Privacy-safe aggregate metrics for /admin Overview (NO user content ever returned)
CREATE OR REPLACE FUNCTION public.admin_get_overview_metrics()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH
    user_stats AS (
      SELECT
        count(*)::int AS total_users,
        count(*) FILTER (WHERE user_status = 'active')::int AS active_status_users,
        count(*) FILTER (WHERE user_status = 'suspended')::int AS suspended_users,
        count(*) FILTER (WHERE user_status = 'pending_verification')::int AS pending_users,
        count(*) FILTER (WHERE user_status = 'deleted')::int AS deleted_users,
        count(*) FILTER (WHERE created_at >= date_trunc('day', now()))::int AS new_today,
        count(*) FILTER (WHERE created_at >= now() - interval '7 days')::int AS new_this_week,
        count(*) FILTER (WHERE created_at >= now() - interval '30 days')::int AS new_this_month,
        count(*) FILTER (WHERE COALESCE(last_active_at, created_at) >= now() - interval '1 day')::int AS dau,
        count(*) FILTER (WHERE COALESCE(last_active_at, created_at) >= now() - interval '7 days')::int AS wau,
        count(*) FILTER (WHERE COALESCE(last_active_at, created_at) >= now() - interval '30 days')::int AS mau,
        count(*) FILTER (WHERE signup_method = 'invite_code')::int AS invite_code_signups,
        count(*) FILTER (WHERE signup_method = 'group_invite')::int AS group_invite_signups,
        count(*) FILTER (WHERE signup_method = 'open')::int AS open_signups
      FROM public.profiles p
      WHERE NOT EXISTS (
        SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = p.id
      )
    ),
    group_stats AS (
      SELECT
        count(*) FILTER (WHERE type = 'group')::int AS total_groups,
        count(*) FILTER (WHERE type = 'group' AND created_at >= now() - interval '7 days')::int AS new_groups_this_week,
        COALESCE(
          ROUND(
            (SELECT count(*)::numeric FROM public.space_members sm JOIN public.spaces s2 ON s2.id = sm.space_id WHERE s2.type = 'group')
            / NULLIF(count(*) FILTER (WHERE type = 'group'), 0),
            1
          ),
          0
        ) AS avg_members_per_group
      FROM public.spaces
    ),
    feature_stats AS (
      SELECT
        (SELECT count(*)::int FROM public.goals) AS goals_created,
        (SELECT count(*)::int FROM public.goals WHERE status = 'done') AS goals_completed,
        (SELECT count(*)::int FROM public.money_goals) AS money_goals_created,
        (SELECT count(*)::int FROM public.contributions) AS contributions_logged,
        (SELECT count(*)::int FROM public.checkins) AS checkins_completed
    ),
    waitlist_stats AS (
      SELECT count(*) FILTER (WHERE status = 'waiting')::int AS waiting_count
      FROM public.waitlist
    ),
    invite_stats AS (
      SELECT
        count(*) FILTER (WHERE status = 'active')::int AS active_codes,
        count(*) FILTER (WHERE status = 'exhausted')::int AS exhausted_codes,
        count(*) FILTER (WHERE status = 'revoked')::int AS revoked_codes,
        COALESCE(SUM(uses_count), 0)::int AS total_redemptions
      FROM public.invite_codes
    ),
    alert_stats AS (
      SELECT
        (SELECT count(*)::int FROM public.login_events WHERE result = 'failed' AND time >= now() - interval '24 hours') AS failed_logins_24h,
        (SELECT count(*)::int FROM public.reports WHERE status = 'new') AS open_reports,
        (SELECT count(*)::int FROM public.support_messages WHERE status = 'open') AS open_support_messages
    ),
    weekly_growth AS (
      SELECT jsonb_agg(
        jsonb_build_object(
          'week', to_char(w.week_start, 'Mon DD'),
          'users', COALESCE(u.cnt, 0),
          'groups', COALESCE(g.cnt, 0)
        ) ORDER BY w.week_start
      ) AS series
      FROM generate_series(
        date_trunc('week', now()) - interval '11 weeks',
        date_trunc('week', now()),
        interval '1 week'
      ) AS w(week_start)
      LEFT JOIN (
        SELECT date_trunc('week', p.created_at) AS wk, count(*)::int AS cnt
        FROM public.profiles p
        WHERE NOT EXISTS (
          SELECT 1 FROM public.admin_roles ar WHERE ar.user_id = p.id
        )
        GROUP BY 1
      ) u ON u.wk = w.week_start
      LEFT JOIN (
        SELECT date_trunc('week', created_at) AS wk, count(*)::int AS cnt
        FROM public.spaces
        WHERE type = 'group'
        GROUP BY 1
      ) g ON g.wk = w.week_start
    )
  SELECT jsonb_build_object(
    'users', to_jsonb(user_stats.*),
    'groups', to_jsonb(group_stats.*),
    'features', to_jsonb(feature_stats.*),
    'waitlist', to_jsonb(waitlist_stats.*),
    'invites', to_jsonb(invite_stats.*),
    'alerts', to_jsonb(alert_stats.*),
    'weeklyGrowth', COALESCE((SELECT series FROM weekly_growth), '[]'::jsonb)
  )
  FROM user_stats, group_stats, feature_stats, waitlist_stats, invite_stats, alert_stats;
$$;

-- 5. Privacy-safe per-user counts only (NO goal titles, NO amounts, NO notes)
CREATE OR REPLACE FUNCTION public.admin_get_user_counts(p_user_id text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'goalsCreated', (SELECT count(*)::int FROM public.goals WHERE created_by = p_user_id),
    'goalsCompleted', (SELECT count(*)::int FROM public.goals WHERE created_by = p_user_id AND status = 'done'),
    'moneyGoals', (
      SELECT count(*)::int
      FROM public.money_goals mg
      JOIN public.space_members sm ON sm.space_id = mg.space_id
      WHERE sm.user_id = p_user_id
    ),
    'contributionsLogged', (SELECT count(*)::int FROM public.contributions WHERE user_id = p_user_id),
    'checkinsDone', (SELECT count(*)::int FROM public.checkins WHERE user_id = p_user_id),
    'groupsCount', (
      SELECT count(*)::int
      FROM public.space_members sm
      JOIN public.spaces s ON s.id = sm.space_id
      WHERE sm.user_id = p_user_id AND s.type = 'group'
    )
  );
$$;

-- 6. Enable RLS on all 13 admin tables (default deny for normal authenticated users)
ALTER TABLE public.admin_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invite_code_uses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.data_requests ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users only to check if they themselves have an active admin_role row
DROP POLICY IF EXISTS admin_roles_self_select ON public.admin_roles;
CREATE POLICY admin_roles_self_select ON public.admin_roles
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.user_id()));

-- 7. Seed default app_settings (idempotent)
INSERT INTO public.app_settings (key, value)
VALUES
  ('signup_mode', '"invite_only"'::jsonb),
  ('waitlist_enabled', 'true'::jsonb),
  ('require_email_verification', 'true'::jsonb),
  ('allowed_email_domains', '[]'::jsonb),
  ('blocked_email_domains', '[]'::jsonb),
  ('block_disposable_emails', 'true'::jsonb)
ON CONFLICT (key) DO NOTHING;
