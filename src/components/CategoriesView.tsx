import React, { useState } from 'react';
import { Plus, Trash2, ChevronRight } from 'lucide-react';
import { Category, Task } from '../types';
import { CategoryIcon } from './CategoryIcon';
import { CATEGORY_COLORS } from '../lib/storage';
import { TaskCard } from './TaskCard';

interface CategoriesViewProps {
  categories: Category[];
  tasks: Task[];
  selectedCategoryId: string | null;
  highlightedTaskId: string | null;
  onSelectCategory: (id: string | null) => void;
  onAddCategory: (name: string, color: string) => void;
  onDeleteCategory: (id: string) => void;
  onToggleComplete: (task: Task) => void;
  onToggleImportant: (task: Task) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
}

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  categories,
  tasks,
  selectedCategoryId,
  highlightedTaskId,
  onSelectCategory,
  onAddCategory,
  onDeleteCategory,
  onToggleComplete,
  onToggleImportant,
  onEditTask,
  onDeleteTask,
}) => {
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(CATEGORY_COLORS[0]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddCategory(newName.trim(), newColor);
    setNewName('');
    setNewColor(CATEGORY_COLORS[(CATEGORY_COLORS.indexOf(newColor) + 1) % CATEGORY_COLORS.length]);
  };

  const activeCategory = categories.find((c) => c.id === selectedCategoryId) || null;

  const sortTasks = (list: Task[]) =>
    [...list].sort((a, b) => {
      if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
      if (a.isImportant !== b.isImportant) return a.isImportant ? -1 : 1;
      return a.dueDate.localeCompare(b.dueDate) || (a.dueTime || '99:99').localeCompare(b.dueTime || '99:99');
    });

  const activeTasks = activeCategory
    ? sortTasks(
        tasks.filter(
          (t) =>
            !t.isDeleted &&
            (t.categoryId === activeCategory.id ||
              t.categoryName.toLowerCase() === activeCategory.name.toLowerCase() ||
              (activeCategory.slug === 'important' && t.isImportant))
        )
      )
    : [];

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Add Category Bar */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 p-4 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="New category name (e.g., Flipkart, Gym, Clients, Home)..."
          className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2 text-sm text-slate-900 dark:text-white focus:border-indigo-500 focus:outline-none"
        />
        <div className="flex items-center gap-1.5 justify-between sm:justify-start">
          <div className="flex items-center gap-1">
            {CATEGORY_COLORS.slice(0, 6).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setNewColor(c)}
                className={`h-6 w-6 rounded-full transition cursor-pointer ${
                  newColor === c ? 'scale-110 ring-2 ring-white ring-offset-2 ring-offset-slate-900' : 'opacity-70 hover:opacity-100'
                }`}
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-bold text-white transition cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Create
          </button>
        </div>
      </form>

      {/* Category Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {categories.map((cat) => {
          const catTasks = tasks.filter(
            (t) =>
              !t.isDeleted &&
              (t.categoryId === cat.id ||
                t.categoryName.toLowerCase() === cat.name.toLowerCase() ||
                (cat.slug === 'important' && t.isImportant))
          );
          const openCount = catTasks.filter((t) => !t.isCompleted).length;
          const doneCount = catTasks.filter((t) => t.isCompleted).length;
          const isSelected = selectedCategoryId === cat.id;
          const isProtected = ['general', 'important'].includes(cat.slug);

          return (
            <div
              key={cat.id}
              onClick={() => onSelectCategory(isSelected ? null : cat.id)}
              className={[
                'group relative rounded-2xl border p-4 cursor-pointer transition-all',
                isSelected
                  ? 'border-indigo-500 bg-indigo-500/10 shadow-md shadow-indigo-500/10'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:border-slate-400 dark:hover:border-slate-600',
              ].join(' ')}
            >
              <div className="flex items-start justify-between mb-3">
                <div
                  className="flex h-10 w-10 items-center justify-center rounded-xl"
                  style={{ backgroundColor: `${cat.color}22`, color: cat.color }}
                >
                  <CategoryIcon name={cat.icon} className="w-5 h-5" />
                </div>
                <div className="flex items-center gap-1">
                  {!isProtected && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteCategory(cat.id);
                      }}
                      title="Delete category"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 transition cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <ChevronRight
                    className={`w-4 h-4 text-slate-400 transition-transform ${isSelected ? 'rotate-90 text-indigo-400' : ''}`}
                  />
                </div>
              </div>

              <div className="font-display font-bold text-base text-slate-900 dark:text-white mb-1">
                {cat.name}
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-slate-700 dark:text-slate-200">{openCount} active</span>
                <span>·</span>
                <span>{doneCount} over</span>
              </div>

              {/* Tiny progress bar */}
              <div className="mt-3 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${catTasks.length ? Math.round((doneCount / catTasks.length) * 100) : 0}%`,
                    backgroundColor: cat.color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Selected Category Numbered List */}
      {activeCategory && (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2.5">
              <span
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: activeCategory.color }}
              />
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {activeCategory.name} — Numbered Tasks
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Say: “{activeCategory.name} task 1 over”
            </span>
          </div>

          {activeTasks.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              No tasks in {activeCategory.name} yet. Tap the mic and say “Add task ... category {activeCategory.name}”.
            </p>
          ) : (
            <div className="space-y-2.5">
              {activeTasks.map((task, idx) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  displayNumber={idx + 1}
                  category={categories.find((c) => c.id === task.categoryId)}
                  isHighlighted={highlightedTaskId === task.id}
                  showDateBadge
                  onToggleComplete={onToggleComplete}
                  onToggleImportant={onToggleImportant}
                  onEdit={onEditTask}
                  onDelete={onDeleteTask}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
