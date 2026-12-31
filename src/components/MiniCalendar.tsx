import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Task } from '../types';
import { getCalendarMonthGrid, parseDateKey, todayKey } from '../lib/dates';

interface MiniCalendarProps {
  selectedDate: string;
  tasks: Task[];
  onSelectDate: (dateKey: string) => void;
}

export const MiniCalendar: React.FC<MiniCalendarProps> = ({ selectedDate, tasks, onSelectDate }) => {
  const initial = parseDateKey(selectedDate);
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());

  useEffect(() => {
    const dt = parseDateKey(selectedDate);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  }, [selectedDate]);

  const today = todayKey();
  const cells = getCalendarMonthGrid(viewYear, viewMonth);
  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const dayMeta = React.useMemo(() => {
    const map = new Map<string, { total: number; important: boolean; reminder: boolean }>();
    for (const t of tasks) {
      if (t.isDeleted || t.isCompleted) continue;
      const cur = map.get(t.dueDate) || { total: 0, important: false, reminder: false };
      cur.total += 1;
      if (t.isImportant) cur.important = true;
      if (t.isReminder) cur.reminder = true;
      map.set(t.dueDate, cur);
    }
    return map;
  }, [tasks]);

  const goPrev = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };
  const goNext = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0A0A0A] p-4">
      <div className="flex items-center justify-between mb-3">
        <span className="font-display text-sm font-bold text-zinc-950 dark:text-white">{monthLabel}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={goPrev}
            className="p-1 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goNext}
            className="p-1 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900 hover:text-zinc-950 dark:hover:text-white cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase text-zinc-500 mb-1.5">
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
          <div key={d}>{d}</div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1">
        {cells.map((cell, idx) => {
          if (!cell.key) return <div key={`empty_${idx}`} className="h-8" />;
          const meta = dayMeta.get(cell.key);
          const isSelected = cell.key === selectedDate;
          const isToday = cell.key === today;
          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => onSelectDate(cell.key!)}
              className={[
                'relative flex flex-col items-center justify-center h-8 rounded-lg text-xs font-medium transition cursor-pointer tabular-nums',
                isSelected
                  ? 'bg-[#FF5F00] text-white font-bold'
                  : isToday
                    ? 'bg-zinc-900 dark:bg-white text-white dark:text-black font-bold'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900',
              ].join(' ')}
            >
              <span>{cell.day}</span>
              {meta && (
                <span className="absolute bottom-0.5 flex gap-0.5">
                  <span
                    className={`h-1 w-1 rounded-full ${
                      isSelected ? 'bg-white' : meta.important ? 'bg-[#FF5F00]' : 'bg-[#2563EB]'
                    }`}
                  />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
