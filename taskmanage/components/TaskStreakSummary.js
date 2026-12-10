"use client";

import { useEffect, useMemo, useState } from "react";
import { calculateTaskStreaks } from "@/lib/task-streaks";

function getDayLabel(count) {
  return count === 1 ? "day" : "days";
}

export default function TaskStreakSummary({ tasks, timeZone, currentStreak: storedCurrent, longestStreak: storedLongest }) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const calculatedStreaks = useMemo(
    () => calculateTaskStreaks(tasks, now, timeZone),
    [tasks, now, timeZone],
  );
  const currentStreak = storedCurrent ?? calculatedStreaks.currentStreak;
  const bestStreak = storedLongest ?? calculatedStreaks.bestStreak;

  return (
    <section
      aria-label="Daily task streaks"
      className="mt-6 rounded-xl border border-slate-200 bg-card p-5 shadow-sm"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-semibold text-slate-900">Daily streaks</h2>
          <p className="mt-1 text-sm text-slate-600">
            Complete at least one task each day, measured in {timeZone}.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:min-w-64">
          <div className="rounded-lg bg-orange-50 px-3 py-2">
            <p className="text-xs font-medium text-slate-600">Current streak</p>
            <p className="mt-1 text-lg font-semibold text-orange-800">
              <span aria-hidden="true">🔥 </span>
              {currentStreak} {getDayLabel(currentStreak)}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 px-3 py-2">
            <p className="text-xs font-medium text-slate-600">Best streak</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">
              {bestStreak} {getDayLabel(bestStreak)}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
