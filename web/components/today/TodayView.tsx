'use client';

import { useAuth } from '@clerk/nextjs';
import { useCallback, useEffect, useState } from 'react';

import LabelBar from '@/components/primitives/LabelBar';
import Composer from '@/components/today/Composer';
import MacroMeters from '@/components/today/MacroMeters';
import TargetsDialog from '@/components/today/TargetsDialog';
import Thread, { type Exchange } from '@/components/today/Thread';
import WeekChart from '@/components/today/WeekChart';
import { deleteMeal, getDay } from '@/lib/actions/day';
import { sendMessage } from '@/lib/api';
import { addDays, type Day, formatDay, localDate, localTime } from '@/lib/day';

/** The whole app: chat to log meals, with the day's totals beside it. */
function TodayView() {
  const { getToken } = useAuth();
  // The date comes from the browser so "today" matches the user's time zone.
  const [today, setToday] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [day, setDay] = useState<Day | null>(null);
  const [exchanges, setExchanges] = useState<Record<string, Exchange[]>>({});
  const [pending, setPending] = useState<string | null>(null);
  const [undoing, setUndoing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const now = localDate();
    setToday(now);
    setDate(now);
  }, []);

  const load = useCallback(async (d: string) => {
    try {
      setDay(await getDay(d));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  useEffect(() => {
    if (date) {
      setError(null);
      load(date);
    }
  }, [date, load]);

  async function send(message: string) {
    if (!date) {
      return;
    }
    setError(null);
    setPending(message);
    try {
      const result = await sendMessage(
        { message, eaten_on: date, local_time: localTime() },
        await getToken()
      );
      if (result.targets && !result.meal) {
        // A targets change logs no meal, so keep the exchange in the thread.
        await load(date);
      }
      if (result.meal) {
        await load(date);
      } else {
        const exchange = {
          id: crypto.randomUUID(),
          question: message,
          reply: result.reply,
          at: new Date().toISOString(),
        };
        setExchanges((prev) => ({
          ...prev,
          [date]: [...(prev[date] ?? []), exchange],
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPending(null);
    }
  }

  async function undo(mealId: string) {
    if (!date) {
      return;
    }
    setUndoing(mealId);
    try {
      await deleteMeal(mealId);
      await load(date);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setUndoing(null);
    }
  }

  if (!date || !today) {
    return null;
  }

  const isToday = date === today;
  const dateNav = (
    <span className="flex items-baseline gap-4 normal-case tracking-normal">
      <button type="button" onClick={() => setDate(addDays(date, -1))}>
        ← Prev
      </button>
      {!isToday && (
        <button type="button" onClick={() => setDate(today)}>
          Today
        </button>
      )}
      <button
        type="button"
        disabled={isToday}
        onClick={() => setDate(addDays(date, 1))}
        className="disabled:opacity-30"
      >
        Next →
      </button>
    </span>
  );

  return (
    <>
      <LabelBar aside={dateNav}>
        {isToday ? 'Today' : 'Day'} · {formatDay(date)}
      </LabelBar>
      <div className="grid min-[900px]:grid-cols-[1fr_380px]">
        <section
          aria-label="Chat"
          className="order-2 flex min-h-[60vh] flex-col min-[900px]:order-1 min-[900px]:border-hair min-[900px]:border-r"
        >
          <div className="flex-1">
            {day && day.date === date ? (
              <Thread
                meals={day.meals}
                exchanges={exchanges[date] ?? []}
                pending={pending}
                undoing={undoing}
                onUndo={undo}
              />
            ) : (
              <p className="px-pad py-8 text-muted">Loading…</p>
            )}
          </div>
          {error && (
            <p
              role="alert"
              className="mx-pad mb-4 border border-line p-3 font-mono text-xs"
            >
              Error: {error}
            </p>
          )}
          <Composer disabled={pending !== null || !day} onSend={send} />
        </section>
        <aside aria-label="Totals" className="order-1 min-[900px]:order-2">
          {day && (
            <>
              <MacroMeters totals={day.totals} targets={day.targets} />
              <div className="flex items-center justify-between border-hair border-b px-pad py-3">
                <span className="mono-label">Targets</span>
                <TargetsDialog
                  targets={day.targets}
                  onSaved={() => load(date)}
                />
              </div>
              <div className="mono-label border-hair border-b px-pad py-3">
                Last 7 days
              </div>
              <WeekChart
                week={day.week}
                targets={day.targets}
                selected={date}
                onSelect={setDate}
              />
            </>
          )}
        </aside>
      </div>
    </>
  );
}

export default TodayView;
