import { type DayTotal, formatDay, formatWeekday } from '@/lib/day';

interface WeekChartProps {
  week: DayTotal[];
  target: number;
  selected: string;
  onSelect: (date: string) => void;
}

/** Calories per day for the past week; the dashed rule marks the target. */
function WeekChart({ week, target, selected, onSelect }: WeekChartProps) {
  const top = Math.max(target * 1.25, ...week.map((d) => d.calories), 1);
  const targetPct = (target / top) * 100;
  return (
    <div className="px-pad py-5">
      <div className="relative flex h-32 items-end gap-2">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 border-muted border-t border-dashed"
          style={{ bottom: `${targetPct}%` }}
        />
        {week.map((day) => {
          const kcal = Math.round(day.calories);
          const label = `${formatDay(day.date)}: ${kcal.toLocaleString('en-US')} kcal`;
          return (
            <button
              key={day.date}
              type="button"
              onClick={() => onSelect(day.date)}
              title={label}
              aria-label={label}
              aria-pressed={day.date === selected}
              className="week-bar group flex h-full flex-1 items-end"
            >
              <span
                className="week-bar-fill w-full"
                style={{ height: `${(kcal / top) * 100}%` }}
              />
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2 font-mono text-muted text-xs">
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
        - - - target {target.toLocaleString('en-US')} kcal
      </p>
    </div>
  );
}

export default WeekChart;
