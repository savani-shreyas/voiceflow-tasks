import React from 'react';
import { Bell, BellRing, Check, Clock, Star, VolumeX } from 'lucide-react';
import { RingingAlarm } from '../types';
import { formatReadableDate, formatTime12 } from '../lib/dates';

interface AlarmOverlayProps {
  alarm: RingingAlarm | null;
  onComplete: (taskId: string) => void;
  onSnooze: (taskId: string, minutes: number) => void;
  onDismiss: (taskId: string) => void;
}

export const AlarmOverlay: React.FC<AlarmOverlayProps> = ({
  alarm,
  onComplete,
  onSnooze,
  onDismiss,
}) => {
  if (!alarm) return null;

  const isAdvance = alarm.kind === 'advance';
  const minsBefore = alarm.minutesBefore || 15;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 glass-panel animate-fade-up">
      <div className="relative w-full max-w-md rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0A0A0A] p-7 text-center shadow-2xl shadow-black/50">
        {/* Top Brand Line */}
        <div
          className={`absolute top-0 left-8 right-8 h-1 rounded-b-full ${
            isAdvance ? 'bg-[#0047AB] dark:bg-[#2563EB]' : 'bg-[#FF5F00]'
          }`}
        />

        {/* Icon Badge — clean, zero red glow */}
        <div
          className={`mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl border ${
            isAdvance
              ? 'bg-[#0047AB]/10 dark:bg-[#2563EB]/15 border-[#0047AB]/25 dark:border-[#2563EB]/35 text-[#0047AB] dark:text-[#60A5FA]'
              : 'bg-[#FF5F00]/10 dark:bg-[#FF5F00]/15 border-[#FF5F00]/30 text-[#FF5F00]'
          }`}
        >
          {isAdvance ? (
            <Bell className="w-10 h-10" />
          ) : (
            <BellRing className="w-10 h-10 animate-alarm-shake" />
          )}
        </div>

        {/* Status Pill */}
        <div
          className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-widest mb-3 border ${
            isAdvance
              ? 'bg-[#0047AB]/10 dark:bg-[#2563EB]/15 border-[#0047AB]/25 dark:border-[#2563EB]/30 text-[#0047AB] dark:text-[#93C5FD]'
              : 'bg-[#FF5F00]/12 border-[#FF5F00]/30 text-[#FF5F00]'
          }`}
        >
          <span>{isAdvance ? `Upcoming in ${minsBefore} min` : 'Alarm Now'}</span>
          <span className="opacity-40">·</span>
          <span>#{alarm.taskNumber}</span>
          {alarm.isImportant && <Star className="w-3 h-3 fill-[#FF5F00] text-[#FF5F00]" />}
        </div>

        {/* Title */}
        <h2 className="font-display text-2xl font-bold text-zinc-950 dark:text-white leading-tight mb-2">
          {alarm.title}
        </h2>

        {/* Meta */}
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mb-6 flex flex-wrap items-center justify-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
            {alarm.categoryName}
          </span>
          <span className="tabular-nums font-medium">
            {formatReadableDate(alarm.dueDate)} {alarm.dueTime ? `at ${formatTime12(alarm.dueTime)}` : ''}
          </span>
        </p>

        {/* Primary Actions */}
        {isAdvance ? (
          <div className="space-y-2.5 mb-4">
            <button
              type="button"
              onClick={() => onDismiss(alarm.taskId)}
              className="w-full flex items-center justify-center gap-2 rounded-2xl bg-zinc-950 dark:bg-white py-3.5 text-sm font-bold text-white dark:text-black hover:opacity-90 active:scale-[0.99] transition cursor-pointer"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              Got It (Keep Alarm for {formatTime12(alarm.dueTime)})
            </button>
            <button
              type="button"
              onClick={() => onComplete(alarm.taskId)}
              className="w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 py-3 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:border-emerald-500/50 hover:text-emerald-600 dark:hover:text-emerald-400 transition cursor-pointer"
            >
              Already Done — Mark Task Over
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => onComplete(alarm.taskId)}
            className="w-full mb-4 flex items-center justify-center gap-2 rounded-2xl bg-[#FF5F00] py-3.5 text-sm font-bold text-white hover:bg-[#e85600] active:scale-[0.99] transition cursor-pointer"
          >
            <Check className="w-4 h-4 stroke-[3]" />
            Mark Task Over
          </button>
        )}

        {/* Snooze Row (for main alarm) */}
        {!isAdvance && (
          <div className="mb-4">
            <div className="text-[10px] font-bold uppercase tracking-widest text-zinc-400 mb-2 flex items-center justify-center gap-1">
              <Clock className="w-3 h-3" />
              Snooze
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[5, 10, 30, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSnooze(alarm.taskId, m)}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:border-[#FF5F00] hover:text-[#FF5F00] transition cursor-pointer"
                >
                  {m === 60 ? '1h' : `${m}m`}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Stop / Dismiss */}
        {!isAdvance && (
          <button
            type="button"
            onClick={() => onDismiss(alarm.taskId)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white transition cursor-pointer"
          >
            <VolumeX className="w-3.5 h-3.5" />
            Stop Sound & Keep Pending
          </button>
        )}
      </div>
    </div>
  );
};
