import {
  type DayTotal,
  formatDay,
  formatWeekday,
  type Macros,
} from '@/lib/day';

interface WeekChartProps {
  week: DayTotal[];
  targets: Macros;
  selected: string;
  onSelect: (date: string) => void;
}

// Calories per gram. Each bar's height is the day's logged calories, split by
// the share of those calories that came from protein, carbs and fat.
const PARTS = [
  { key: 'protein_g', label: 'Protein', kcalPerGram: 4, fill: 'bg-protein' },
  { key: 'carbs_g', label: 'Carbs', kcalPerGram: 4, fill: 'bg-carbs' },
  { key: 'fat_g', label: 'Fat', kcalPerGram: 9, fill: 'bg-fat' },
] as const;

function split(day: Macros) {
  const kcal = PARTS.map((p) => day[p.key] * p.kcalPerGram);
  const sum = kcal.reduce((a, b) => a + b, 0);
  return PARTS.map((part, i) => ({
    ...part,
    grams: Math.round(day[part.key]),
    kcal: Math.round(kcal[i]),
    share: sum > 0 ? kcal[i] / sum : 0,
  }));
}

/**
 * Calories for the past week, one bar per day, each split into protein,
 * carbs and fat. The dashed rule marks the calorie target; clicking a day
 * opens it.
 */
function WeekChart({ week, targets, selected, onSelect }: WeekChartProps) {
  const target = targets.calories;
  const top = Math.max(target * 1.25, ...week.map((d) => d.calories), 1);
  const current =
    week.find((d) => d.date === selected) ?? week[week.length - 1];
  const legend = split(current);

  return (
    <div className="px-pad py-4">
      <div className="mb-2 flex items-baseline justify-between">
        <span className="mono-label">Calories</span>
        <span className="font-mono text-muted text-xs tabular-nums">
          {Math.round(current.calories).toLocaleString('en-US')} / target{' '}
          {target.toLocaleString('en-US')} kcal
        </span>
      </div>
      <div className="relative flex h-36 items-end gap-1.5">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 z-[1] border-muted border-t border-dashed"
          style={{ bottom: `${(target / top) * 100}%` }}
        />
        {week.map((day) => {
          const parts = split(day);
          const kcal = Math.round(day.calories);
          const text = `${formatDay(day.date)}: ${kcal.toLocaleString('en-US')} kcal (${parts
            .map((p) => `${p.label.toLowerCase()} ${p.grams} g`)
            .join(', ')})`;
          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelect(day.date)}
              title={text}
              aria-label={text}
              aria-pressed={day.date === selected}
              className="week-bar flex h-full flex-1 flex-col justify-end"
            >
              {kcal === 0 ? (
                <span className="week-bar-empty" />
              ) : (
                <span
                  className="flex w-full flex-col-reverse gap-[2px]"
                  style={{ height: `${(kcal / top) * 100}%` }}
                >
                  {parts.map(
                    (p) =>
                      p.share > 0 && (
                        <span
                          key={p.key}
                          className={`week-bar-part ${p.fill}`}
                          style={{ flexGrow: p.share }}
                        />
                      )
                  )}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1.5 font-mono text-muted text-xs">
        {week.map((day) => (
          <span
            key={day.date}
            className={`flex-1 text-center ${day.date === selected ? 'text-ink underline underline-offset-4' : ''}`}
          >
            {formatWeekday(day.date)}
          </span>
        ))}
      </div>
      <ul className="mt-4 grid gap-1.5 font-mono text-xs tabular-nums">
        {legend.map((p) => (
          <li key={p.key} className="flex items-center gap-2">
            <span aria-hidden className={`size-2.5 ${p.fill}`} />
            <span className="flex-1">{p.label}</span>
            <span className="text-muted">
              {p.grams} g · {p.kcal.toLocaleString('en-US')} kcal
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 font-mono text-muted text-xs">
        - - - calorie target · tap a day to open it
      </p>
    </div>
  );
}

export default WeekChart;
