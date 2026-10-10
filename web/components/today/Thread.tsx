import { Button } from '@/components/ui/button';
import { type Meal, sumMacros } from '@/lib/day';

/** A question answered in this session that logged nothing (not saved). */
export interface Exchange {
  id: string;
  question: string;
  reply: string;
  at: string;
}

interface ThreadProps {
  meals: Meal[];
  exchanges: Exchange[];
  /** The message waiting for Claude's reply, if any. */
  pending: string | null;
  undoing: string | null;
  onUndo: (mealId: string) => void;
}

type Entry =
  | { kind: 'meal'; at: string; meal: Meal }
  | { kind: 'exchange'; at: string; exchange: Exchange };

/** The day's conversation: logged meals and unsaved questions, in time order. */
function Thread({ meals, exchanges, pending, undoing, onUndo }: ThreadProps) {
  const entries: Entry[] = [
    ...meals.map((meal) => ({
      kind: 'meal' as const,
      at: meal.created_at,
      meal,
    })),
    ...exchanges.map((exchange) => ({
      kind: 'exchange' as const,
      at: exchange.at,
      exchange,
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  if (entries.length === 0 && pending === null) {
    return (
      <p className="px-pad py-8 text-muted">
        Nothing logged yet. Tell me what you ate, for example: “two eggs, toast
        with butter and a latte”.
      </p>
    );
  }

  return (
    <ol>
      {entries.map((entry) =>
        entry.kind === 'meal' ? (
          <MealEntry
            key={entry.meal.id}
            meal={entry.meal}
            undoing={undoing === entry.meal.id}
            onUndo={() => onUndo(entry.meal.id)}
          />
        ) : (
          <li key={entry.exchange.id} className="border-hair border-b">
            <Bubble who="You">{entry.exchange.question}</Bubble>
            <Bubble who="Claude">{entry.exchange.reply}</Bubble>
          </li>
        )
      )}
      {pending !== null && (
        <li className="border-hair border-b">
          <Bubble who="You">{pending}</Bubble>
          <Bubble who="Claude">
            <span className="text-muted">Estimating…</span>
          </Bubble>
        </li>
      )}
    </ol>
  );
}

function Bubble({ who, children }: { who: string; children: React.ReactNode }) {
  return (
    <div className="px-pad pt-4 last:pb-4">
      <div className="mono-label mb-1">{who}</div>
      <div className="whitespace-pre-wrap leading-relaxed">{children}</div>
    </div>
  );
}

function MealEntry({
  meal,
  undoing,
  onUndo,
}: {
  meal: Meal;
  undoing: boolean;
  onUndo: () => void;
}) {
  const total = sumMacros(meal.items);
  return (
    <li className="border-hair border-b">
      <Bubble who="You">{meal.description}</Bubble>
      <Bubble who={`Claude · logged ${meal.meal_type}`}>{meal.reply}</Bubble>
      <div className="px-pad pt-3 pb-4">
        <table className="w-full text-sm tabular-nums">
          <thead className="font-mono text-muted text-xs uppercase">
            <tr>
              <th className="py-1 text-left font-normal">Food</th>
              <th className="py-1 text-right font-normal">kcal</th>
              <th className="py-1 text-right font-normal">P</th>
              <th className="py-1 text-right font-normal">C</th>
              <th className="py-1 text-right font-normal">F</th>
            </tr>
          </thead>
          <tbody>
            {meal.items.map((item, i) => (
              // Items have no id of their own; their order is fixed.
              // biome-ignore lint/suspicious/noArrayIndexKey: stable order
              <tr key={i} className="border-hair border-t">
                <td className="py-1.5 pr-3">
                  {item.name}
                  {item.quantity && (
                    <span className="text-muted"> · {item.quantity}</span>
                  )}
                </td>
                <td className="py-1.5 text-right">
                  {Math.round(item.calories)}
                </td>
                <td className="py-1.5 text-right">
                  {Math.round(item.protein_g)}
                </td>
                <td className="py-1.5 text-right">
                  {Math.round(item.carbs_g)}
                </td>
                <td className="py-1.5 text-right">{Math.round(item.fat_g)}</td>
              </tr>
            ))}
            <tr className="border-line border-t font-medium">
              <td className="py-1.5">Total</td>
              <td className="py-1.5 text-right">
                {Math.round(total.calories)}
              </td>
              <td className="py-1.5 text-right">
                {Math.round(total.protein_g)}
              </td>
              <td className="py-1.5 text-right">{Math.round(total.carbs_g)}</td>
              <td className="py-1.5 text-right">{Math.round(total.fat_g)}</td>
            </tr>
          </tbody>
        </table>
        <div className="mt-3 flex justify-end">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onUndo}
            disabled={undoing}
          >
            {undoing ? 'Removing…' : 'Undo'}
          </Button>
        </div>
      </div>
    </li>
  );
}

export default Thread;
