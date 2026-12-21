-- =============================================================================
-- Year Planner — Row Level Security (RLS) Setup for Neon Postgres
-- Run this AFTER pushing/migrating the Drizzle schema (using owner connection).
-- =============================================================================

-- 1. Ensure auth.user_id() exists (Neon Auth provides this; fallback if not yet enabled)
CREATE SCHEMA IF NOT EXISTS auth;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'auth' AND p.proname = 'user_id'
  ) THEN
    EXECUTE $fn$
      CREATE FUNCTION auth.user_id() RETURNS text
      LANGUAGE sql STABLE
      AS $body$
        SELECT COALESCE(
          NULLIF(current_setting('request.jwt.claim.sub', true), ''),
          NULLIF((NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'), '')
        );
      $body$;
    $fn$;
  END IF;
END
$$;

-- 2. Ensure authenticated role exists and has schema/table permissions
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    CREATE ROLE authenticated NOLOGIN;
  END IF;
END
$$;

GRANT authenticated TO CURRENT_USER;

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA auth TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;

-- 3. SECURITY DEFINER membership helpers (prevents recursive RLS on space_members)
CREATE OR REPLACE FUNCTION public.is_space_member(p_space_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.space_members sm
    WHERE sm.space_id = p_space_id
      AND sm.user_id = (SELECT auth.user_id())
  );
$$;

CREATE OR REPLACE FUNCTION public.is_space_admin(p_space_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.space_members sm
    WHERE sm.space_id = p_space_id
      AND sm.user_id = (SELECT auth.user_id())
      AND sm.role IN ('owner', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.shares_space_with(p_other_user_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.space_members sm1
    JOIN public.space_members sm2 ON sm1.space_id = sm2.space_id
    WHERE sm1.user_id = (SELECT auth.user_id())
      AND sm2.user_id = p_other_user_id
  );
$$;

CREATE OR REPLACE FUNCTION public.is_group_space(p_space_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.spaces s
    WHERE s.id = p_space_id
      AND s.type = 'group'
  );
$$;

-- Safe invite acceptance for users who are not yet members of the target space
CREATE OR REPLACE FUNCTION public.accept_space_invite(p_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_user_id text := (SELECT auth.user_id());
  v_invite record;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT i.*
  INTO v_invite
  FROM public.invites i
  JOIN public.spaces s ON s.id = i.space_id
  WHERE i.token = p_token
    AND i.status = 'pending'
    AND i.expires_at > now()
    AND s.type = 'group'
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invite is invalid or expired';
  END IF;

  -- If this is an email-specific invite, verify the accepting user's email matches
  IF v_invite.email IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = v_user_id
        AND lower(trim(p.email)) = lower(trim(v_invite.email))
    ) THEN
      RAISE EXCEPTION 'This invite was sent to a different email address';
    END IF;
  END IF;

  INSERT INTO public.space_members (space_id, user_id, role)
  VALUES (v_invite.space_id, v_user_id, v_invite.role)
  ON CONFLICT (space_id, user_id) DO NOTHING;

  -- Mark single-email invites as accepted; keep open shareable links reusable until revoked/expired
  IF v_invite.email IS NOT NULL THEN
    UPDATE public.invites
    SET status = 'accepted'
    WHERE id = v_invite.id;
  END IF;

  RETURN v_invite.space_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.is_space_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_space_admin(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.shares_space_with(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_group_space(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_space_invite(text) TO authenticated;

-- 4. Enable RLS on all 12 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.spaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.space_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goal_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plan_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.money_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.finance_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_memories ENABLE ROW LEVEL SECURITY;

-- 5. Policies: profiles
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = (SELECT auth.user_id())
    OR public.shares_space_with(id)
  );

DROP POLICY IF EXISTS profiles_insert ON public.profiles;
CREATE POLICY profiles_insert ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = (SELECT auth.user_id()));

DROP POLICY IF EXISTS profiles_update ON public.profiles;
CREATE POLICY profiles_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = (SELECT auth.user_id()))
  WITH CHECK (id = (SELECT auth.user_id()));

-- 6. Policies: spaces
DROP POLICY IF EXISTS spaces_select ON public.spaces;
CREATE POLICY spaces_select ON public.spaces
  FOR SELECT TO authenticated
  USING (
    public.is_space_member(id)
    OR owner_id = (SELECT auth.user_id())
  );

DROP POLICY IF EXISTS spaces_insert ON public.spaces;
CREATE POLICY spaces_insert ON public.spaces
  FOR INSERT TO authenticated
  WITH CHECK (owner_id = (SELECT auth.user_id()));

DROP POLICY IF EXISTS spaces_update ON public.spaces;
CREATE POLICY spaces_update ON public.spaces
  FOR UPDATE TO authenticated
  USING (public.is_space_admin(id))
  WITH CHECK (public.is_space_admin(id));

DROP POLICY IF EXISTS spaces_delete ON public.spaces;
CREATE POLICY spaces_delete ON public.spaces
  FOR DELETE TO authenticated
  USING (public.is_space_admin(id) AND type = 'group');

-- 7. Policies: space_members
DROP POLICY IF EXISTS space_members_select ON public.space_members;
CREATE POLICY space_members_select ON public.space_members
  FOR SELECT TO authenticated
  USING (public.is_space_member(space_id));

DROP POLICY IF EXISTS space_members_insert ON public.space_members;
CREATE POLICY space_members_insert ON public.space_members
  FOR INSERT TO authenticated
  WITH CHECK (
    -- Owner inserting themselves when creating a space
    (
      user_id = (SELECT auth.user_id())
      AND role = 'owner'
      AND EXISTS (
        SELECT 1 FROM public.spaces s
        WHERE s.id = space_id AND s.owner_id = (SELECT auth.user_id())
      )
    )
    OR
    -- Admin/owner adding a member to a group space only
    (
      public.is_space_admin(space_id)
      AND public.is_group_space(space_id)
      AND role IN ('admin', 'member')
    )
  );

DROP POLICY IF EXISTS space_members_update ON public.space_members;
CREATE POLICY space_members_update ON public.space_members
  FOR UPDATE TO authenticated
  USING (public.is_space_admin(space_id) AND public.is_group_space(space_id))
  WITH CHECK (public.is_space_admin(space_id) AND public.is_group_space(space_id));

DROP POLICY IF EXISTS space_members_delete ON public.space_members;
CREATE POLICY space_members_delete ON public.space_members
  FOR DELETE TO authenticated
  USING (
    role <> 'owner'
    AND public.is_group_space(space_id)
    AND (
      public.is_space_admin(space_id)
      OR user_id = (SELECT auth.user_id())
    )
  );

-- 8. Policies: invites (group spaces only, owner/admin only)
DROP POLICY IF EXISTS invites_admin_all ON public.invites;
CREATE POLICY invites_admin_all ON public.invites
  FOR ALL TO authenticated
  USING (
    public.is_space_admin(space_id)
    AND public.is_group_space(space_id)
  )
  WITH CHECK (
    public.is_space_admin(space_id)
    AND public.is_group_space(space_id)
  );

-- 9. Policies: goals (space member + optional private-to-owner visibility)
DROP POLICY IF EXISTS goals_member_all ON public.goals;
CREATE POLICY goals_member_all ON public.goals
  FOR ALL TO authenticated
  USING (
    public.is_space_member(space_id)
    AND (
      visibility = 'shared'
      OR owner_user_id = (SELECT auth.user_id())
      OR created_by = (SELECT auth.user_id())
    )
  )
  WITH CHECK (public.is_space_member(space_id));

-- 10. Policies: remaining space-scoped tables
DROP POLICY IF EXISTS goal_steps_member_all ON public.goal_steps;
CREATE POLICY goal_steps_member_all ON public.goal_steps
  FOR ALL TO authenticated
  USING (public.is_space_member(space_id))
  WITH CHECK (public.is_space_member(space_id));

DROP POLICY IF EXISTS plan_items_member_all ON public.plan_items;
CREATE POLICY plan_items_member_all ON public.plan_items
  FOR ALL TO authenticated
  USING (public.is_space_member(space_id))
  WITH CHECK (public.is_space_member(space_id));

DROP POLICY IF EXISTS money_goals_member_all ON public.money_goals;
CREATE POLICY money_goals_member_all ON public.money_goals
  FOR ALL TO authenticated
  USING (public.is_space_member(space_id))
  WITH CHECK (public.is_space_member(space_id));

DROP POLICY IF EXISTS contributions_member_all ON public.contributions;
CREATE POLICY contributions_member_all ON public.contributions
  FOR ALL TO authenticated
  USING (public.is_space_member(space_id))
  WITH CHECK (public.is_space_member(space_id));

DROP POLICY IF EXISTS finance_profile_member_all ON public.finance_profile;
CREATE POLICY finance_profile_member_all ON public.finance_profile
  FOR ALL TO authenticated
  USING (public.is_space_member(space_id))
  WITH CHECK (public.is_space_member(space_id));

DROP POLICY IF EXISTS tasks_member_all ON public.tasks;
CREATE POLICY tasks_member_all ON public.tasks
  FOR ALL TO authenticated
  USING (public.is_space_member(space_id))
  WITH CHECK (public.is_space_member(space_id));

DROP POLICY IF EXISTS notifications_own_all ON public.notifications;
CREATE POLICY notifications_own_all ON public.notifications
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.user_id()))
  WITH CHECK (user_id = (SELECT auth.user_id()));

DROP POLICY IF EXISTS ai_conversations_own_all ON public.ai_conversations;
CREATE POLICY ai_conversations_own_all ON public.ai_conversations
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.user_id()) AND public.is_space_member(space_id))
  WITH CHECK (user_id = (SELECT auth.user_id()) AND public.is_space_member(space_id));

DROP POLICY IF EXISTS ai_messages_own_all ON public.ai_messages;
CREATE POLICY ai_messages_own_all ON public.ai_messages
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.user_id()) AND public.is_space_member(space_id))
  WITH CHECK (user_id = (SELECT auth.user_id()) AND public.is_space_member(space_id));

DROP POLICY IF EXISTS ai_memories_own_all ON public.ai_memories;
CREATE POLICY ai_memories_own_all ON public.ai_memories
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.user_id()) AND public.is_space_member(space_id))
  WITH CHECK (user_id = (SELECT auth.user_id()) AND public.is_space_member(space_id));

DROP POLICY IF EXISTS checkins_member_all ON public.checkins;
CREATE POLICY checkins_member_all ON public.checkins
  FOR ALL TO authenticated
  USING (public.is_space_member(space_id))
  WITH CHECK (public.is_space_member(space_id));

DROP POLICY IF EXISTS activity_log_member_all ON public.activity_log;
CREATE POLICY activity_log_member_all ON public.activity_log
  FOR ALL TO authenticated
  USING (public.is_space_member(space_id))
  WITH CHECK (public.is_space_member(space_id));
