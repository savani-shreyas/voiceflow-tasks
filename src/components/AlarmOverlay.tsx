import React from 'react';
import { BellRing, CheckCircle2, Clock, Star, VolumeX } from 'lucide-react';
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

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/90 glass-panel animate-fade-up">
      <div className="relative w-full max-w-md rounded-3xl border border-rose-500/40 bg-gradient-to-b from-slate-900 via-slate-900 to-rose-950/50 p-7 text-center animate-alarm-glow">
        <div className="mx-auto mb-5 flex h-24 w-24 items-center justify-center rounded-full bg-rose-500/20 border-2 border-rose-400/50 text-rose-400">
          <BellRing className="w-12 h-12 animate-alarm-shake" />
        </div>

        <div className="inline-flex items-center gap-2 rounded-full bg-rose-500/20 border border-rose-500/30 px-3 py-1 text-xs font-bold uppercase tracking-widest text-rose-300 mb-3">
          <span>Alarm Ringing</span>
          <span>·</span>
          <span>#{alarm.taskNumber}</span>
          {alarm.isImportant && <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />}
        </div>

        <h2 className="font-display text-2xl font-bold text-white leading-tight mb-2">
          {alarm.title}
        </h2>

        <p className="text-sm text-slate-300 mb-6 flex items-center justify-center gap-2">
          <span className="px-2 py-0.5 rounded-full bg-white/10 text-xs font-medium">{alarm.categoryName}</span>
          <span>·</span>
          <span className="tabular-nums">
            {formatReadableDate(alarm.dueDate)} {alarm.dueTime ? `at ${formatTime12(alarm.dueTime)}` : ''}
          </span>
        </p>

        {/* Primary Complete Button */}
        <button
          type="button"
          onClick={() => onComplete(alarm.taskId)}
          className="w-full mb-3 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 py-3.5 text-base font-bold text-white shadow-lg shadow-emerald-500/25 hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
        >
          <CheckCircle2 className="w-5 h-5" />
          Mark Task Over
        </button>

        {/* Snooze Row */}
        <div className="mb-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center justify-center gap-1">
            <Clock className="w-3 h-3" />
            Snooze Alarm
          </div>
          <div className="grid grid-cols-4 gap-2">
            {[5, 10, 30, 60].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onSnooze(alarm.taskId, m)}
                className="rounded-xl border border-slate-700 bg-slate-800/80 py-2 text-xs font-semibold text-slate-200 hover:bg-indigo-600/30 hover:border-indigo-400/50 transition cursor-pointer"
              >
                {m === 60 ? '1h' : `${m}m`}
              </button>
            ))}
          </div>
        </div>

        {/* Dismiss */}
        <button
          type="button"
          onClick={() => onDismiss(alarm.taskId)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white transition cursor-pointer"
        >
          <VolumeX className="w-3.5 h-3.5" />
          Stop Sound & Keep Pending
        </button>
      </div>
    </div>
  );
};
