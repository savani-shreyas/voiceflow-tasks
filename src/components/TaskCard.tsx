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
  const catColor = category?.color || '#FF5F00';

  return (
    <div
      className={[
        'group relative flex items-start gap-3 sm:gap-3.5 rounded-2xl border p-3.5 sm:p-4 transition-all duration-200 animate-fade-up',
        task.isCompleted
          ? 'border-zinc-200/80 dark:border-zinc-900 bg-zinc-50 dark:bg-[#060606] opacity-60 hover:opacity-90'
          : task.isImportant
            ? 'border-[#FF5F00]/40 bg-white dark:bg-[#0D0D0D] hover:border-[#FF5F00]/75'
            : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0A0A0A] hover:border-zinc-400 dark:hover:border-zinc-600',
        isHighlighted ? 'animate-highlight-flash ring-2 ring-[#FF5F00]/70' : '',
      ].join(' ')}
    >
      {/* Left accent stripe for Important */}
      {task.isImportant && !task.isCompleted && (
        <span
          className="absolute left-0 top-3.5 bottom-3.5 w-1 rounded-r-full bg-[#FF5F00]"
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
            ? 'border-emerald-500 bg-emerald-500 text-white animate-check-pop'
            : task.isImportant
              ? 'border-[#FF5F00] hover:bg-[#FF5F00]/15'
              : 'border-zinc-300 dark:border-zinc-600 hover:border-[#FF5F00] hover:bg-[#FF5F00]/10',
        ].join(' ')}
      >
        {task.isCompleted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
      </button>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 mb-1">
          {/* Task Number Badge */}
          <span
            className={[
              'inline-flex items-center justify-center rounded-md px-1.5 py-0.5 text-[11px] font-bold tracking-tight tabular-nums',
              task.isCompleted
                ? 'bg-zinc-200 dark:bg-zinc-900 text-zinc-500'
                : task.isImportant
                  ? 'bg-[#FF5F00]/15 text-[#FF5F00] border border-[#FF5F00]/30'
                  : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 border border-zinc-200 dark:border-zinc-800',
            ].join(' ')}
            title={`Voice command: "Over task ${displayNumber}"`}
          >
            #{displayNumber}
          </span>

          {/* Important Pill */}
          {task.isImportant && !task.isCompleted && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FF5F00]/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FF5F00]">
              <Star className="w-2.5 h-2.5 fill-current" />
              Important
            </span>
          )}

          {/* Category Pill */}
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-semibold"
            style={{
              backgroundColor: `${catColor}18`,
              color: catColor,
              border: `1px solid ${catColor}38`,
            }}
          >
            <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: catColor }} />
            {task.categoryName}
          </span>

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
              ? 'line-through text-zinc-400 dark:text-zinc-600'
              : 'text-zinc-950 dark:text-white',
          ].join(' ')}
        >
          {task.title}
        </p>

        {/* Meta row: Date, Time & Alarm */}
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          {(showDateBadge || task.dueDate) && (
            <span className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-medium bg-zinc-100 dark:bg-zinc-900 text-zinc-600 dark:text-zinc-300 border border-zinc-200/70 dark:border-zinc-800">
              <Calendar className="w-3 h-3" />
              {formatReadableDate(task.dueDate)}
            </span>
          )}

          {task.dueTime && (
            <span
              className={[
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold tabular-nums border',
                task.isCompleted
                  ? 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-400'
                  : overdue
                    ? 'bg-zinc-950 dark:bg-white text-white dark:text-black border-transparent'
                    : 'bg-[#0047AB]/10 dark:bg-[#2563EB]/15 border-[#0047AB]/25 dark:border-[#2563EB]/30 text-[#0047AB] dark:text-[#93C5FD]',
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
                'inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-semibold border',
                task.isCompleted
                  ? 'bg-zinc-100 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 text-zinc-400'
                  : 'bg-[#FF5F00]/10 border-[#FF5F00]/30 text-[#FF5F00]',
              ].join(' ')}
            >
              <Bell className="w-3 h-3" />
              {overdue && !task.isCompleted ? 'Past Due' : 'Alarm · -15m'}
            </span>
          )}

          {task.sourceLanguage && task.sourceLanguage !== 'manual' && (
            <span className="text-[10px] uppercase tracking-wider text-zinc-400 dark:text-zinc-500 font-semibold">
              {task.sourceLanguage}
            </span>
          )}
        </div>
      </div>

      {/* Right actions */}
      <div className="flex items-center gap-1 shrink-0 opacity-90 sm:opacity-50 sm:group-hover:opacity-100 transition-opacity">
        <button
          type="button"
          onClick={() => onToggleImportant(task)}
          title={task.isImportant ? 'Remove important' : 'Mark important'}
          className={[
            'p-1.5 rounded-lg transition-colors cursor-pointer',
            task.isImportant
              ? 'text-[#FF5F00] hover:bg-[#FF5F00]/15'
              : 'text-zinc-400 hover:text-[#FF5F00] hover:bg-zinc-100 dark:hover:bg-zinc-900',
          ].join(' ')}
        >
          <Star className={`w-4 h-4 ${task.isImportant ? 'fill-current' : ''}`} />
        </button>
        <button
          type="button"
          onClick={() => onEdit(task)}
          title="Edit task"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
        >
          <Edit3 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => onDelete(task)}
          title="Delete task"
          className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-950 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
