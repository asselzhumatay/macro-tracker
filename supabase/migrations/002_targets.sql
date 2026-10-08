-- Migration 002: ensure_app_user() and daily targets
--
-- ensure_app_user() creates the caller's users row on first visit, so the app
-- works before (or without) the Clerk webhook. It only ever inserts the row for
-- the verified Clerk user id in the caller's own token.
--
-- targets holds one row of daily goals per user; the app falls back to
-- defaults until the user saves their own.

CREATE FUNCTION ensure_app_user()
RETURNS UUID
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
  INSERT INTO public.users (clerk_user_id)
  SELECT auth.jwt()->>'sub'
  WHERE auth.jwt()->>'sub' IS NOT NULL
  ON CONFLICT (clerk_user_id) DO NOTHING;
  SELECT id FROM public.users WHERE clerk_user_id = (SELECT auth.jwt()->>'sub');
$$;

COMMENT ON FUNCTION ensure_app_user() IS
  'Creates the calling Clerk user''s users row if missing and returns users.id.';

REVOKE EXECUTE ON FUNCTION ensure_app_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION ensure_app_user() TO authenticated;

CREATE TABLE targets (
  user_id UUID PRIMARY KEY DEFAULT current_app_user_id()
    REFERENCES users (id) ON DELETE CASCADE,
  calories INTEGER NOT NULL CHECK (calories BETWEEN 500 AND 10000),
  protein_g INTEGER NOT NULL CHECK (protein_g BETWEEN 0 AND 1000),
  carbs_g INTEGER NOT NULL CHECK (carbs_g BETWEEN 0 AND 1000),
  fat_g INTEGER NOT NULL CHECK (fat_g BETWEEN 0 AND 1000),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE targets IS 'Daily calorie and macro goals, one row per user.';
COMMENT ON COLUMN targets.user_id IS 'Owner; defaults to the calling user.';
COMMENT ON COLUMN targets.calories IS 'Daily calorie goal (kcal).';
COMMENT ON COLUMN targets.protein_g IS 'Daily protein goal (grams).';
COMMENT ON COLUMN targets.carbs_g IS 'Daily carbohydrate goal (grams).';
COMMENT ON COLUMN targets.fat_g IS 'Daily fat goal (grams).';
COMMENT ON COLUMN targets.updated_at IS 'When the goals were last saved.';

ALTER TABLE targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE targets FORCE ROW LEVEL SECURITY;

CREATE POLICY "owners read targets"
  ON targets FOR SELECT TO authenticated
  USING ((SELECT current_app_user_id()) = user_id);

CREATE POLICY "owners insert targets"
  ON targets FOR INSERT TO authenticated
  WITH CHECK ((SELECT current_app_user_id()) = user_id);

CREATE POLICY "owners update targets"
  ON targets FOR UPDATE TO authenticated
  USING ((SELECT current_app_user_id()) = user_id)
  WITH CHECK ((SELECT current_app_user_id()) = user_id);

GRANT SELECT, INSERT, UPDATE ON targets TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON targets TO service_role;
