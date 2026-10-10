import { MACROS, type Macros } from '@/lib/day';

// Same identity colors as the week chart; calories stay ink.
const FILL: Record<keyof Macros, string> = {
  calories: 'bg-ink',
  protein_g: 'bg-protein',
  carbs_g: 'bg-carbs',
  fat_g: 'bg-fat',
};

interface MacroMetersProps {
  totals: Macros;
  targets: Macros;
}

/** Eaten vs. target for calories and each macro, as hairline progress bars. */
function MacroMeters({ totals, targets }: MacroMetersProps) {
  return (
    <ul className="grid grid-cols-2">
      {MACROS.map(({ key, label, unit }) => {
        const eaten = Math.round(totals[key]);
        const target = targets[key];
        const share = target > 0 ? eaten / target : 0;
        const left = target - eaten;
        return (
          <li key={key} className="border-hair border-r border-b px-pad py-4">
            <div className="mono-label">{label}</div>
            <div className="mt-2 font-medium text-[22px] tabular-nums leading-none">
              {eaten.toLocaleString('en-US')}
              <span className="ml-1 font-mono text-muted text-xs">
                / {target.toLocaleString('en-US')} {unit}
              </span>
            </div>
            {/* Decorative: the numbers above and below carry the same values. */}
            <div className="meter mt-3" aria-hidden>
              <div
                className={`meter-fill ${FILL[key]}`}
                style={{ width: `${Math.min(share, 1) * 100}%` }}
              />
            </div>
            <div className="mt-2 font-mono text-muted text-xs tabular-nums">
              {left >= 0
                ? `${left.toLocaleString('en-US')} ${unit} left`
                : `${(-left).toLocaleString('en-US')} ${unit} over`}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default MacroMeters;
