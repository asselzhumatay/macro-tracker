/** Shared types and date helpers for the daily view (client and server). */

export interface Macros {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface MealItem extends Macros {
  name: string;
  quantity: string;
}

export interface Meal {
  id: string;
  meal_type: string;
  description: string;
  reply: string;
  created_at: string;
  items: MealItem[];
}

export interface DayTotal extends Macros {
  date: string;
}

export interface Day {
  date: string;
  targets: Macros;
  totals: Macros;
  meals: Meal[];
  /** The seven days ending on `date`, oldest first. */
  week: DayTotal[];
}

export const MACROS: { key: keyof Macros; label: string; unit: string }[] = [
  { key: 'calories', label: 'Calories', unit: 'kcal' },
  { key: 'protein_g', label: 'Protein', unit: 'g' },
  { key: 'carbs_g', label: 'Carbs', unit: 'g' },
  { key: 'fat_g', label: 'Fat', unit: 'g' },
];

export const ZERO: Macros = { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0 };

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const pad = (n: number) => String(n).padStart(2, '0');

/** YYYY-MM-DD in the browser's own time zone. */
export function localDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** HH:MM in the browser's own time zone. */
export function localTime(d: Date = new Date()): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Shift a YYYY-MM-DD date by `n` days (calendar arithmetic, no time zones). */
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const shifted = new Date(Date.UTC(y, m - 1, d + n));
  return shifted.toISOString().slice(0, 10);
}

/** Sum of every item's macros. */
export function sumMacros(items: Macros[]): Macros {
  return items.reduce(
    (acc, item) => ({
      calories: acc.calories + Number(item.calories),
      protein_g: acc.protein_g + Number(item.protein_g),
      carbs_g: acc.carbs_g + Number(item.carbs_g),
      fat_g: acc.fat_g + Number(item.fat_g),
    }),
    ZERO
  );
}

const longDate = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const weekday = new Intl.DateTimeFormat('en-US', {
  weekday: 'narrow',
  timeZone: 'UTC',
});

export function formatDay(date: string): string {
  return longDate.format(new Date(`${date}T00:00:00Z`));
}

export function formatWeekday(date: string): string {
  return weekday.format(new Date(`${date}T00:00:00Z`));
}
