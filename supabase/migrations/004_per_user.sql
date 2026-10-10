-- Migration 004: Per-user data with Clerk sign-in (version 2)
--
-- Every meal, meal item and target row gets an owner (users.id), and RLS
-- policies let signed-in users (role authenticated, via Clerk session tokens)
-- read and write only their own rows. The browser-facing code now acts as the
-- user instead of with the secret key.
--
-- Rows logged in version 1 keep user_id NULL, which no policy matches, until
-- they are assigned to an account (see claim_unowned_rows below).
--
-- ensure_app_user() creates the caller's users row and default targets on
-- first visit, so sign-up works without the Clerk webhook.

-- Owners -------------------------------------------------------------------

ALTER TABLE meals
  ADD COLUMN user_id UUID DEFAULT current_app_user_id()
    REFERENCES users (id) ON DELETE CASCADE;
ALTER TABLE meal_items
  ADD COLUMN user_id UUID DEFAULT current_app_user_id()
    REFERENCES users (id) ON DELETE CASCADE;

COMMENT ON COLUMN meals.user_id IS 'Owner; defaults to the calling user. NULL for unclaimed version 1 rows.';
COMMENT ON COLUMN meal_items.user_id IS 'Owner; defaults to the calling user. NULL for unclaimed version 1 rows.';

DROP INDEX meals_eaten_on_idx;
CREATE INDEX meals_user_id_eaten_on_idx ON meals (user_id, eaten_on DESC, created_at);
CREATE INDEX meal_items_user_id_idx ON meal_items (user_id);

-- targets: from one shared row to one row per user.
ALTER TABLE targets DROP CONSTRAINT targets_pkey;
ALTER TABLE targets DROP COLUMN id;
ALTER TABLE targets
  ADD COLUMN user_id UUID UNIQUE DEFAULT current_app_user_id()
    REFERENCES users (id) ON DELETE CASCADE;
ALTER TABLE targets ADD COLUMN id UUID PRIMARY KEY DEFAULT gen_random_uuid();

COMMENT ON TABLE targets IS 'Daily calorie and macro goals, one row per user.';
COMMENT ON COLUMN targets.id IS 'Row id.';
COMMENT ON COLUMN targets.user_id IS 'Owner (one row per user). NULL for the unclaimed version 1 row.';

-- First visit ----------------------------------------------------------------

CREATE FUNCTION ensure_app_user()
RETURNS UUID
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  sub TEXT := (SELECT auth.jwt()->>'sub');
  uid UUID;
BEGIN
  IF sub IS NULL THEN
    RAISE EXCEPTION 'Not signed in';
  END IF;
  INSERT INTO public.users (clerk_user_id) VALUES (sub)
  ON CONFLICT (clerk_user_id) DO NOTHING;
  SELECT id INTO uid FROM public.users WHERE clerk_user_id = sub;
  INSERT INTO public.targets (user_id, calories, protein_g, carbs_g, fat_g)
  VALUES (uid, 2000, 120, 225, 65)
  ON CONFLICT (user_id) DO NOTHING;
  RETURN uid;
END;
$$;

COMMENT ON FUNCTION ensure_app_user() IS
  'Creates the signed-in user''s users row and default targets if missing; returns users.id.';

REVOKE EXECUTE ON FUNCTION ensure_app_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION ensure_app_user() TO authenticated;

-- Hand the version 1 rows to one account. Run once, as the secret key, with
-- that account's Clerk user id: SELECT claim_unowned_rows('user_...');
CREATE FUNCTION claim_unowned_rows(clerk_id TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  uid UUID := (SELECT id FROM public.users WHERE clerk_user_id = clerk_id);
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'No users row for %; sign in once first', clerk_id;
  END IF;
  UPDATE public.meals SET user_id = uid WHERE user_id IS NULL;
  UPDATE public.meal_items SET user_id = uid WHERE user_id IS NULL;
  -- The account's own default targets give way to the version 1 targets.
  IF EXISTS (SELECT 1 FROM public.targets WHERE user_id IS NULL) THEN
    DELETE FROM public.targets WHERE user_id = uid;
    UPDATE public.targets SET user_id = uid WHERE user_id IS NULL;
  END IF;
END;
$$;

COMMENT ON FUNCTION claim_unowned_rows IS 'One-off: assigns version 1 (ownerless) rows to an account.';

REVOKE EXECUTE ON FUNCTION claim_unowned_rows FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION claim_unowned_rows TO service_role;
GRANT UPDATE ON meals, meal_items TO service_role;
GRANT DELETE ON targets TO service_role;

-- Row-level security ---------------------------------------------------------

CREATE POLICY "owners read targets"
  ON targets FOR SELECT TO authenticated
  USING ((SELECT current_app_user_id()) = user_id);

CREATE POLICY "owners update targets"
  ON targets FOR UPDATE TO authenticated
  USING ((SELECT current_app_user_id()) = user_id)
  WITH CHECK ((SELECT current_app_user_id()) = user_id);

CREATE POLICY "owners read meals"
  ON meals FOR SELECT TO authenticated
  USING ((SELECT current_app_user_id()) = user_id);

CREATE POLICY "owners insert meals"
  ON meals FOR INSERT TO authenticated
  WITH CHECK ((SELECT current_app_user_id()) = user_id);

CREATE POLICY "owners delete meals"
  ON meals FOR DELETE TO authenticated
  USING ((SELECT current_app_user_id()) = user_id);

CREATE POLICY "owners read meal items"
  ON meal_items FOR SELECT TO authenticated
  USING ((SELECT current_app_user_id()) = user_id);

-- The parent meal must be visible to the caller, so nobody can add items to
-- someone else's meal under their own user_id.
CREATE POLICY "owners insert meal items"
  ON meal_items FOR INSERT TO authenticated
  WITH CHECK (
    (SELECT current_app_user_id()) = user_id
    AND meal_id IN (SELECT id FROM meals)
  );

GRANT SELECT, UPDATE ON targets TO authenticated;
GRANT SELECT, INSERT, DELETE ON meals, meal_items TO authenticated;
GRANT EXECUTE ON FUNCTION log_meal TO authenticated;

-- Per-day totals now carry the owner; RLS on the base tables (security_invoker)
-- limits each caller to their own days.
DROP VIEW daily_totals;
CREATE VIEW daily_totals WITH (security_invoker = true) AS
SELECT m.user_id,
       m.eaten_on,
       count(DISTINCT m.id)::INTEGER AS meals,
       COALESCE(sum(i.calories), 0) AS calories,
       COALESCE(sum(i.protein_g), 0) AS protein_g,
       COALESCE(sum(i.carbs_g), 0) AS carbs_g,
       COALESCE(sum(i.fat_g), 0) AS fat_g
FROM public.meals m
LEFT JOIN public.meal_items i ON i.meal_id = m.id
GROUP BY m.user_id, m.eaten_on;

COMMENT ON VIEW daily_totals IS 'Calories and macros per user per day (the caller''s RLS applies).';

GRANT SELECT ON daily_totals TO authenticated, service_role;
