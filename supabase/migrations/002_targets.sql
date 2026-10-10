-- Migration 002: Daily targets (version 1: one shared row, no per-user data)
--
-- Version 1 has no sign-in, so the whole app shares one set of goals. Only
-- server code with the secret key (service_role) may read or write it: RLS is
-- on with no policies, and anon/authenticated get no grants, so the
-- publishable key sees nothing. Version 2 adds per-user ownership with Clerk.

CREATE TABLE targets (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
  calories INTEGER NOT NULL CHECK (calories BETWEEN 500 AND 10000),
  protein_g INTEGER NOT NULL CHECK (protein_g BETWEEN 0 AND 1000),
  carbs_g INTEGER NOT NULL CHECK (carbs_g BETWEEN 0 AND 1000),
  fat_g INTEGER NOT NULL CHECK (fat_g BETWEEN 0 AND 1000),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE targets IS 'Daily calorie and macro goals; a single shared row in version 1.';
COMMENT ON COLUMN targets.id IS 'Always TRUE, which limits the table to one row.';
COMMENT ON COLUMN targets.calories IS 'Daily calorie goal (kcal).';
COMMENT ON COLUMN targets.protein_g IS 'Daily protein goal (grams).';
COMMENT ON COLUMN targets.carbs_g IS 'Daily carbohydrate goal (grams).';
COMMENT ON COLUMN targets.fat_g IS 'Daily fat goal (grams).';
COMMENT ON COLUMN targets.updated_at IS 'When the goals were last saved.';

INSERT INTO targets (calories, protein_g, carbs_g, fat_g) VALUES (2000, 120, 225, 65);

ALTER TABLE targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE targets FORCE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON targets TO service_role;
