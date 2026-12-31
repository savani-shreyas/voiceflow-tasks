import React, { useEffect, useState } from 'react';
import { Bell, Calendar, Clock, Plus, Star, Tag, X } from 'lucide-react';
import { Category, Task } from '../types';
import { todayKey } from '../lib/dates';

interface TaskModalProps {
  isOpen: boolean;
  editingTask: Task | null;
  categories: Category[];
  defaultDate: string;
  onSave: (data: {
    id?: string;
    title: string;
    notes: string;
    dueDate: string;
    dueTime: string | null;
    isReminder: boolean;
    isImportant: boolean;
    categoryName: string;
  }) => void;
  onClose: () => void;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  editingTask,
  categories,
  defaultDate,
  onSave,
  onClose,
}) => {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState(defaultDate || todayKey());
  const [dueTime, setDueTime] = useState('');
  const [isReminder, setIsReminder] = useState(false);
  const [isImportant, setIsImportant] = useState(false);
  const [categoryName, setCategoryName] = useState('General');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCat, setAddingCat] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingTask) {
      setTitle(editingTask.title);
      setNotes(editingTask.notes || '');
      setDueDate(editingTask.dueDate);
      setDueTime(editingTask.dueTime || '');
      setIsReminder(editingTask.isReminder || Boolean(editingTask.dueTime));
      setIsImportant(editingTask.isImportant);
      setCategoryName(editingTask.categoryName);
    } else {
      setTitle('');
      setNotes('');
      setDueDate(defaultDate || todayKey());
      setDueTime('');
      setIsReminder(false);
      setIsImportant(false);
      setCategoryName('General');
    }
    setAddingCat(false);
    setNewCategoryName('');
  }, [isOpen, editingTask, defaultDate]);

  if (!isOpen) return null;

  // Enforce Rule #5: giving a time ALWAYS enables reminder/alarm!
  const handleTimeChange = (val: string) => {
    setDueTime(val);
    if (val.trim()) setIsReminder(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const finalCat = addingCat && newCategoryName.trim() ? newCategoryName.trim() : categoryName;
    const finalTime = dueTime.trim() || (isReminder ? '09:00' : null);
    onSave({
      id: editingTask?.id,
      title: title.trim(),
      notes: notes.trim(),
      dueDate: dueDate || todayKey(),
      dueTime: finalTime,
      isReminder: Boolean(finalTime) || isReminder,
      isImportant,
      categoryName: finalCat || 'General',
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 glass-panel p-0 sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F1629] p-6 shadow-2xl animate-fade-up"
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            {editingTask ? `Edit Task #${editingTask.taskNumber}` : 'Create New Task'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-4">
          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Task Title
            </label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Pay supplier invoice, Call Amazon support..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                <Calendar className="w-3.5 h-3.5 text-indigo-400" />
                Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
                <Clock className="w-3.5 h-3.5 text-violet-400" />
                Time (auto alarm)
              </label>
              <input
                type="time"
                value={dueTime}
                onChange={(e) => handleTimeChange(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Auto reminder notice */}
          {dueTime && (
            <div className="flex items-center gap-2 rounded-xl bg-rose-500/10 border border-rose-500/25 px-3 py-2 text-xs text-rose-600 dark:text-rose-300 font-medium">
              <Bell className="w-3.5 h-3.5 shrink-0" />
              Time is set — this task will automatically ring as a reminder alarm!
            </div>
          )}

          {/* Toggles: Important & Reminder */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setIsImportant((v) => !v)}
              className={[
                'flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition cursor-pointer',
                isImportant
                  ? 'border-amber-500 bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  : 'border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-amber-400',
              ].join(' ')}
            >
              <Star className={`w-4 h-4 ${isImportant ? 'fill-current' : ''}`} />
              {isImportant ? 'Important (First)' : 'Mark Important'}
            </button>

            <button
              type="button"
              onClick={() => {
                if (dueTime) return; // Always ON when time is set
                setIsReminder((v) => !v);
              }}
              className={[
                'flex items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-bold transition cursor-pointer',
                isReminder || Boolean(dueTime)
                  ? 'border-rose-500 bg-rose-500/15 text-rose-600 dark:text-rose-300'
                  : 'border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-rose-400',
              ].join(' ')}
            >
              <Bell className="w-4 h-4" />
              {isReminder || dueTime ? 'Alarm Reminder ON' : 'Set Reminder'}
            </button>
          </div>

          {/* Category */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <Tag className="w-3.5 h-3.5 text-emerald-400" />
                Category
              </label>
              <button
                type="button"
                onClick={() => setAddingCat((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-500 hover:text-indigo-400 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                {addingCat ? 'Use existing' : 'New category'}
              </button>
            </div>
            {addingCat ? (
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="Type new category (e.g., Flipkart, Gym, Clients)"
                className="w-full rounded-xl border border-indigo-400 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white focus:outline-none"
              />
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryName(cat.name)}
                    className={[
                      'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold border transition cursor-pointer',
                      categoryName.toLowerCase() === cat.name.toLowerCase()
                        ? 'text-white border-transparent shadow-sm'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-slate-400',
                    ].join(' ')}
                    style={
                      categoryName.toLowerCase() === cat.name.toLowerCase()
                        ? { backgroundColor: cat.color }
                        : undefined
                    }
                  >
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{
                        backgroundColor:
                          categoryName.toLowerCase() === cat.name.toLowerCase() ? '#fff' : cat.color,
                      }}
                    />
                    {cat.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Notes (optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Extra details..."
              className="w-full resize-none rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-5 py-2.5 text-xs font-bold text-white shadow-lg shadow-indigo-500/25 hover:brightness-110 cursor-pointer"
          >
            {editingTask ? 'Update Task' : 'Save Task'}
          </button>
        </div>
      </form>
    </div>
  );
};
