import {
  type DayTotal,
  formatDay,
  formatWeekday,
  MACROS,
  type Macros,
} from '@/lib/day';

interface WeekChartProps {
  week: DayTotal[];
  targets: Macros;
  selected: string;
  onSelect: (date: string) => void;
}

/**
 * The past week as small multiples: calories, protein, carbs and fat, one
 * chart each on its own scale, sharing the day axis. Each dashed rule marks
 * that measure's daily target; clicking a day opens it.
 */
function WeekChart({ week, targets, selected, onSelect }: WeekChartProps) {
  return (
    <div className="px-pad py-4">
      {MACROS.map(({ key, label, unit }) => {
        const target = targets[key];
        const top = Math.max(target * 1.25, ...week.map((d) => d[key]), 1);
        const current = week.find((d) => d.date === selected)?.[key] ?? 0;
        return (
          <figure key={key} className="mb-4">
            <figcaption className="mb-1.5 flex items-baseline justify-between">
              <span className="mono-label">
                {label} · {unit}
              </span>
              <span className="font-mono text-muted text-xs tabular-nums">
                {Math.round(current).toLocaleString('en-US')} / target{' '}
                {target.toLocaleString('en-US')}
              </span>
            </figcaption>
            <div className="relative flex h-14 items-end gap-1.5">
              {target > 0 && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 z-[1] border-muted border-t border-dashed"
                  style={{ bottom: `${(target / top) * 100}%` }}
                />
              )}
              {week.map((day) => {
                const value = Math.round(day[key]);
                const text = `${formatDay(day.date)}: ${value.toLocaleString('en-US')} ${unit} ${label.toLowerCase()} (target ${target.toLocaleString('en-US')})`;
                return (
                  <button
                    key={day.date}
                    type="button"
                    onClick={() => onSelect(day.date)}
                    title={text}
                    aria-label={text}
                    aria-pressed={day.date === selected}
                    className="week-bar flex h-full flex-1 items-end"
                  >
                    <span
                      className="week-bar-fill w-full"
                      style={{ height: `${(value / top) * 100}%` }}
                    />
                  </button>
                );
              })}
            </div>
          </figure>
        );
      })}
      <div className="flex gap-1.5 font-mono text-muted text-xs">
        {week.map((day) => (
          <span
            key={day.date}
            className={`flex-1 text-center ${day.date === selected ? 'text-ink underline underline-offset-4' : ''}`}
          >
            {formatWeekday(day.date)}
          </span>
        ))}
      </div>
      <p className="mt-3 font-mono text-muted text-xs">
        - - - daily target · tap a day to open it
      </p>
    </div>
  );
}

export default WeekChart;
