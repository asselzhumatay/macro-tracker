-- Migration 003: Meals, meal items, log_meal() and daily_totals
--
-- A meal is what the user typed ("2 eggs and toast") plus the items they
-- saved after reviewing Claude's estimate. ai_estimate keeps Claude's original
-- output so edits can be measured against it (the edit-rate eval).
--
-- log_meal() writes a meal and its items in one transaction. It runs as the
-- caller (SECURITY INVOKER), so every insert is still subject to RLS.

CREATE TABLE meals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT current_app_user_id()
    REFERENCES users (id) ON DELETE CASCADE,
  eaten_on DATE NOT NULL,
  meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')),
  description TEXT NOT NULL CHECK (length(description) BETWEEN 1 AND 2000),
  ai_estimate JSONB,
  model TEXT,
  input_tokens INTEGER,
  output_tokens INTEGER,
  duration_ms INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE meals IS 'A logged meal: the user''s description and its saved items.';
COMMENT ON COLUMN meals.id IS 'Meal id.';
COMMENT ON COLUMN meals.user_id IS 'Owner; defaults to the calling user.';
COMMENT ON COLUMN meals.eaten_on IS 'The user''s local calendar date of the meal.';
COMMENT ON COLUMN meals.meal_type IS 'breakfast, lunch, dinner or snack.';
COMMENT ON COLUMN meals.description IS 'What the user typed.';
COMMENT ON COLUMN meals.ai_estimate IS 'Claude''s original estimate, before the user''s edits.';
COMMENT ON COLUMN meals.model IS 'Claude model id that produced the estimate.';
COMMENT ON COLUMN meals.input_tokens IS 'Input tokens billed for the estimate.';
COMMENT ON COLUMN meals.output_tokens IS 'Output tokens billed for the estimate.';
COMMENT ON COLUMN meals.duration_ms IS 'Wall-clock time of the Claude call.';
COMMENT ON COLUMN meals.created_at IS 'When the meal was saved.';

CREATE INDEX meals_user_id_eaten_on_idx ON meals (user_id, eaten_on DESC);

CREATE TABLE meal_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT current_app_user_id()
    REFERENCES users (id) ON DELETE CASCADE,
  meal_id UUID NOT NULL REFERENCES meals (id) ON DELETE CASCADE,
  position SMALLINT NOT NULL,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 200),
  quantity TEXT NOT NULL DEFAULT '',
  calories NUMERIC(7, 1) NOT NULL CHECK (calories >= 0),
  protein_g NUMERIC(6, 1) NOT NULL CHECK (protein_g >= 0),
  carbs_g NUMERIC(6, 1) NOT NULL CHECK (carbs_g >= 0),
  fat_g NUMERIC(6, 1) NOT NULL CHECK (fat_g >= 0)
);

COMMENT ON TABLE meal_items IS 'One food in a meal, as saved by the user.';
COMMENT ON COLUMN meal_items.id IS 'Item id.';
COMMENT ON COLUMN meal_items.user_id IS 'Owner; defaults to the calling user.';
COMMENT ON COLUMN meal_items.meal_id IS 'Parent meal.';
COMMENT ON COLUMN meal_items.position IS 'Order within the meal.';
COMMENT ON COLUMN meal_items.name IS 'Food name, e.g. "scrambled eggs".';
COMMENT ON COLUMN meal_items.quantity IS 'Portion as text, e.g. "2 large".';
COMMENT ON COLUMN meal_items.calories IS 'Energy (kcal).';
COMMENT ON COLUMN meal_items.protein_g IS 'Protein (grams).';
COMMENT ON COLUMN meal_items.carbs_g IS 'Carbohydrate (grams).';
COMMENT ON COLUMN meal_items.fat_g IS 'Fat (grams).';

CREATE INDEX meal_items_meal_id_idx ON meal_items (meal_id, position);
CREATE INDEX meal_items_user_id_idx ON meal_items (user_id);

ALTER TABLE meals ENABLE ROW LEVEL SECURITY;
ALTER TABLE meals FORCE ROW LEVEL SECURITY;
ALTER TABLE meal_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE meal_items FORCE ROW LEVEL SECURITY;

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

GRANT SELECT, INSERT, DELETE ON meals, meal_items TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON meals, meal_items TO service_role;

-- items: [{"name", "quantity", "calories", "protein_g", "carbs_g", "fat_g"}, ...]
CREATE FUNCTION log_meal(
  p_eaten_on DATE,
  p_meal_type TEXT,
  p_description TEXT,
  p_items JSONB,
  p_ai_estimate JSONB DEFAULT NULL,
  p_model TEXT DEFAULT NULL,
  p_input_tokens INTEGER DEFAULT NULL,
  p_output_tokens INTEGER DEFAULT NULL,
  p_duration_ms INTEGER DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
  new_id UUID;
BEGIN
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'A meal needs at least one item';
  END IF;

  INSERT INTO public.meals (
    eaten_on, meal_type, description, ai_estimate, model,
    input_tokens, output_tokens, duration_ms
  )
  VALUES (
    p_eaten_on, p_meal_type, p_description, p_ai_estimate, p_model,
    p_input_tokens, p_output_tokens, p_duration_ms
  )
  RETURNING id INTO new_id;

  INSERT INTO public.meal_items (
    meal_id, position, name, quantity, calories, protein_g, carbs_g, fat_g
  )
  SELECT new_id, (item.ord - 1)::SMALLINT,
         item.value->>'name', COALESCE(item.value->>'quantity', ''),
         (item.value->>'calories')::NUMERIC, (item.value->>'protein_g')::NUMERIC,
         (item.value->>'carbs_g')::NUMERIC, (item.value->>'fat_g')::NUMERIC
  FROM jsonb_array_elements(p_items) WITH ORDINALITY AS item(value, ord);

  RETURN new_id;
END;
$$;

COMMENT ON FUNCTION log_meal IS 'Saves a meal and its items atomically, as the caller (RLS applies).';

REVOKE EXECUTE ON FUNCTION log_meal FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION log_meal TO authenticated;

-- Per-day totals for the dashboard and history. security_invoker makes the
-- view apply the caller's RLS on meals and meal_items.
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

COMMENT ON VIEW daily_totals IS 'Calories and macros per user per day (RLS of the caller applies).';

GRANT SELECT ON daily_totals TO authenticated, service_role;
