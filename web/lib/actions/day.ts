'use server';

import {
  addDays,
  DATE_RE,
  type Day,
  type Macros,
  type Meal,
  sumMacros,
  ZERO,
} from '@/lib/day';
import { createClient } from '@/lib/supabase/server';

// Every query runs as the signed-in user, so RLS limits it to their own rows.

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Targets, totals, meals and the past week for one calendar day. */
export async function getDay(date: string): Promise<Day> {
  if (!DATE_RE.test(date)) {
    throw new Error('Invalid date');
  }
  const supabase = await createClient();
  // First visit: creates the users row and default targets.
  const ensured = await supabase.rpc('ensure_app_user');
  if (ensured.error) {
    throw new Error(ensured.error.message);
  }
  const weekStart = addDays(date, -6);

  const [targets, meals, totals] = await Promise.all([
    supabase.from('targets').select('*').single(),
    supabase
      .from('meals')
      .select(
        'id, meal_type, description, reply, created_at, meal_items(position, name, quantity, calories, protein_g, carbs_g, fat_g)'
      )
      .eq('eaten_on', date)
      .order('created_at'),
    supabase
      .from('daily_totals')
      .select('*')
      .gte('eaten_on', weekStart)
      .lte('eaten_on', date),
  ]);
  for (const result of [targets, meals, totals]) {
    if (result.error) {
      throw new Error(result.error.message);
    }
  }

  const dayMeals: Meal[] = (meals.data ?? []).map((m) => ({
    id: m.id,
    meal_type: m.meal_type,
    description: m.description,
    reply: m.reply,
    created_at: m.created_at,
    items: [...m.meal_items]
      .sort((a, b) => a.position - b.position)
      .map(({ position: _, ...item }) => item),
  }));

  const byDate = new Map(
    (totals.data ?? []).map((t) => [t.eaten_on ?? '', sumMacros([t as Macros])])
  );
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(weekStart, i);
    return { date: d, ...(byDate.get(d) ?? ZERO) };
  });

  const t = targets.data;
  return {
    date,
    targets: {
      calories: t?.calories ?? 2000,
      protein_g: t?.protein_g ?? 0,
      carbs_g: t?.carbs_g ?? 0,
      fat_g: t?.fat_g ?? 0,
    },
    totals: sumMacros(dayMeals.flatMap((m) => m.items)),
    meals: dayMeals,
    week,
  };
}

/** Undo: remove a meal and its items. */
export async function deleteMeal(id: string): Promise<void> {
  if (!UUID_RE.test(id)) {
    throw new Error('Invalid meal id');
  }
  const supabase = await createClient();
  const { error } = await supabase.from('meals').delete().eq('id', id);
  if (error) {
    throw new Error(error.message);
  }
}

/** Save the signed-in user's daily targets. Values are whole numbers within the table's checks. */
export async function saveTargets(targets: Macros): Promise<void> {
  const clean = {
    calories: Math.round(targets.calories),
    protein_g: Math.round(targets.protein_g),
    carbs_g: Math.round(targets.carbs_g),
    fat_g: Math.round(targets.fat_g),
  };
  if (
    !Object.values(clean).every(Number.isFinite) ||
    clean.calories < 500 ||
    clean.calories > 10000 ||
    [clean.protein_g, clean.carbs_g, clean.fat_g].some((g) => g < 0 || g > 1000)
  ) {
    throw new Error('Calories must be 500–10000 and each macro 0–1000 g.');
  }
  const supabase = await createClient();
  const ensured = await supabase.rpc('ensure_app_user');
  if (ensured.error) {
    throw new Error(ensured.error.message);
  }
  const { error } = await supabase
    .from('targets')
    .update({ ...clean, updated_at: new Date().toISOString() })
    .eq('user_id', ensured.data);
  if (error) {
    throw new Error(error.message);
  }
}
