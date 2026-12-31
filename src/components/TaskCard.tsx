import React from 'react';
import { Bell, Calendar, Check, Clock, Edit3, Star, Trash2 } from 'lucide-react';
import { Category, Task } from '../types';
import { formatReadableDate, formatTime12, isOverdueTask } from '../lib/dates';

interface TaskCardProps {
  task: Task;
  displayNumber: number;
  category?: Category;
  isHighlighted?: boolean;
  showDateBadge?: boolean;
  onToggleComplete: (task: Task) => void;
  onToggleImportant: (task: Task) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  displayNumber,
  category,
  isHighlighted = false,
  showDateBadge = false,
  onToggleComplete,
  onToggleImportant,
  onEdit,
  onDelete,
}) => {
  const overdue = isOverdueTask(task.dueDate, task.dueTime, task.isCompleted);
  const catColor = category?.color || '#6366F1';

  return (
    <div
      className={[
        'group relative flex items-start gap-3 sm:gap-3.5 rounded-2xl border p-3.5 sm:p-4 transition-all duration-200 animate-fade-up',
        task.isCompleted
          ? 'border-slate-200/70 dark:border-slate-800/60 bg-slate-50/70 dark:bg-slate-900/35 opacity-70 hover:opacity-95'
          : task.isImportant
            ? 'border-amber-400/40 dark:border-amber-500/35 bg-gradient-to-r from-amber-500/[0.08] via-white dark:via-slate-900/90 to-white dark:to-slate-900/80 shadow-sm shadow-amber-500/10 hover:border-amber-400/70'
            : 'border-slate-200 dark:border-slate-800/80 bg-white dark:bg-slate-900/75 hover:border-indigo-400/50 dark:hover:border-indigo-500/40 hover:shadow-md hover:shadow-indigo-500/5',
        isHighlighted ? 'animate-highlight-flash ring-2 ring-emerald-500/70' : '',
      ].join(' ')}
    >
      {/* Left amber priority bar */}
      {task.isImportant && !task.isCompleted && (
        <span
          className="absolute left-0 top-3 bottom-3 w-1 rounded-r-full bg-gradient-to-b from-amber-400 to-orange-500"
          aria-hidden
        />
      )}

      {/* Checkbox */}
      <button
        type="button"
        onClick={() => onToggleComplete(task)}
        aria-label={task.isCompleted ? `Continue task ${displayNumber}` : `Mark task ${displayNumber} over`}
        className={[
          'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition-all duration-200 cursor-pointer',
          task.isCompleted
            ? 'border-emerald-500 bg-emerald-500 text-white animate-check-pop shadow-sm shadow-emerald-500/30'
            : task.isImportant
              ? 'border-amber-400/80 hover:border-amber-400 hover:bg-amber-500/15'
              : 'border-slate-300 dark:border-slate-600 hover:border-indigo-500 hover:bg-indigo-500/10',
        ].join(' ')}
      >
        {task.isCompleted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
      </button>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          {/* Stable Task Number Badge */}
          <span
            className={[
              'inline-flex items-center justify-center rounded-md px-1.5 py-0.5 text-[11px] font-bold tracking-tight tabular-nums',
              task.isCompleted
                ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-500'
                : task.isImportant
                  ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                  : 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20',
            ].join(' ')}
            title={`Voice command: "Over task ${displayNumber}"`}
          >
            #{displayNumber}
          </span>

          {/* Important Pill */}
          {task.isImportant && !task.isCompleted && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-300">
              <Star className="w-2.5 h-2.5 fill-current" />
              Important
            </span>
          )}

          {/* Category Pill */}
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold"
            style={{
              backgroundColor: `${catColor}1F`,
              color: catColor,
              border: `1px solid ${catColor}38`,
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: catColor }} />
            {task.categoryName}
          </span>

          {/* Done badge */}
          {task.isCompleted && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
              Over
            </span>
          )}
        </div>

        {/* Title */}
        <p
          onClick={() => onEdit(task)}
          className={[
            'text-[15px] sm:text-[15.5px] font-medium leading-snug cursor-pointer break-words',
            task.isCompleted
              ? 'line-through text-slate-400 dark:text-slate-500'
              : 'text-slate-900 dark:text-slate-100',
          ].join(' ')}
        >
          {task.title}
        </p>

        {/* Meta row: Date, Time & Alarm */}
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          {(showDateBadge || task.dueDate) && (
            <span
              className={[
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium',
                overdue && !task.isCompleted
                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                  : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300',
              ].join(' ')}
            >
              <Calendar className="w-3 h-3" />
              {formatReadableDate(task.dueDate)}
            </span>
          )}

          {task.dueTime && (
            <span
              className={[
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold tabular-nums',
                task.isCompleted
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                  : overdue
                    ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300 ring-1 ring-rose-500/30'
                    : 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border border-violet-500/25',
              ].join(' ')}
            >
              <Clock className="w-3 h-3" />
              {formatTime12(task.dueTime)}
              <span className="opacity-70 font-normal">({task.dueTime})</span>
            </span>
          )}

          {task.isReminder && (
            <span
              className={[
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold',
                task.isCompleted
                  ? 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                  : overdue
                    ? 'bg-rose-500 text-white animate-pulse'
                    : 'bg-rose-500/12 text-rose-600 dark:text-rose-300 border border-rose-500/20',
              ].join(' ')}
            >
              <Bell className="w-3 h-3" />
              {overdue && !task.isCompleted ? 'Overdue Alarm' : 'Alarm On'}
            </span>
          )}

          {task.sourceLanguage && task.sourceLanguage !== 'manual' && (
            <span className="text-[10px] uppercase tracking-wider text-slate-400 dark:text-slate-500 font-semibold">
              {task.sourceLanguage}
            </span>
          )}
        </div>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-1 shrink-0 opacity-90 sm:opacity-60 sm:group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={() => onToggleImportant(task)}
          title={task.isImportant ? 'Remove important' : 'Mark important'}
          className={[
            'p-1.5 rounded-lg transition-colors cursor-pointer',
            task.isImportant
              ? 'text-amber-500 hover:bg-amber-500/15'
              : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800',
          ].join(' ')}
        >
          <Star className={`w-4 h-4 ${task.isImportant ? 'fill-current' : ''}`} />
        </button>
        <button
          type="button"
          onClick={() => onEdit(task)}
          title="Edit task"
          className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <Edit3 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(task)}
          title="Delete task"
          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
