import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  Cloud,
  CloudOff,
  FolderKanban,
  Globe,
  Layers,
  Mic,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Star,
  Sun,
  Undo2,
  WifiOff,
  Zap,
} from 'lucide-react';
import {
  AppSettings,
  Category,
  ParsedCommand,
  RingingAlarm,
  SyncState,
  Task,
  ViewMode,
} from './types';
import {
  CATEGORY_COLORS,
  generateId,
  getDefaultCategories,
  getStarterTasks,
  loadCategories,
  loadLastSyncedAt,
  loadSettings,
  loadSyncQueue,
  loadTasks,
  saveCategories,
  saveSettings,
  saveTasks,
  slugify,
} from './lib/storage';
import {
  buildDateStrip,
  formatFullDate,
  formatReadableDate,
  formatRelativeCountdown,
  formatTime12,
  getTaskTriggerDate,
  todayKey,
} from './lib/dates';
import { parseVoiceInput } from './lib/voiceParser';
import { parseWithGemini } from './lib/geminiParser';
import { soundEngine } from './lib/sound';
import { getLanguageByCode } from './lib/languages';
import {
  cancelMobileAlarm,
  initializeMobileAlarms,
  scheduleMobileAlarm,
  syncAllMobileAlarms,
} from './lib/mobileAlarms';
import {
  enqueueSyncItem,
  flushSyncQueue,
  mergeByUpdatedAt,
  parsePairingLinkFromHash,
  pullRemoteState,
  pushAllLocalState,
  subscribeRealtime,
} from './lib/supabaseSync';
import { TaskCard } from './components/TaskCard';
import { VoiceOverlay } from './components/VoiceOverlay';
import { TaskModal } from './components/TaskModal';
import { AlarmOverlay } from './components/AlarmOverlay';
import { MiniCalendar } from './components/MiniCalendar';
import { CategoriesView } from './components/CategoriesView';
import { SettingsView } from './components/SettingsView';
import { CategoryIcon } from './components/CategoryIcon';

interface ToastMessage {
  id: string;
  text: string;
  type: 'info' | 'success' | 'warning' | 'error';
  undo?: () => void;
}

export default function App() {
  const [tasks, setTasks] = useState<Task[]>(() => loadTasks());
  const [categories, setCategories] = useState<Category[]>(() => loadCategories());
  const [settings, setSettings] = useState<AppSettings>(() => {
    const base = loadSettings();
    const pair = parsePairingLinkFromHash();
    return pair ? { ...base, ...pair } : base;
  });

  const [view, setView] = useState<ViewMode>('today');
  const [selectedDate, setSelectedDate] = useState<string>(() => todayKey());
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [quickInput, setQuickInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [hideCompleted, setHideCompleted] = useState(false);

  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [ringingAlarm, setRingingAlarm] = useState<RingingAlarm | null>(null);
  const [highlightedTaskId, setHighlightedTaskId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [, setClockTick] = useState(0);

  const [syncState, setSyncState] = useState<SyncState>(() => ({
    status: settings.cloudSyncEnabled && settings.supabaseUrl && settings.supabaseAnonKey ? 'connecting' : 'local',
    lastSyncedAt: loadLastSyncedAt(),
    pendingCount: loadSyncQueue().length,
  }));

  const tasksRef = useRef(tasks);
  const categoriesRef = useRef(categories);
  const firedAlarmKeysRef = useRef<Set<string>>(new Set());

  const advMinutes = settings.advanceReminderEnabled !== false ? (settings.advanceReminderMinutes || 15) : 0;

  useEffect(() => {
    tasksRef.current = tasks;
    saveTasks(tasks);
  }, [tasks]);

  useEffect(() => {
    categoriesRef.current = categories;
    saveCategories(categories);
  }, [categories]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [view]);

  useEffect(() => {
    saveSettings(settings);
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
      document.body.className = 'bg-black text-white antialiased selection:bg-[#FF5F00]/30 selection:text-white';
    } else {
      root.classList.remove('dark');
      document.body.className = 'bg-white text-zinc-950 antialiased selection:bg-[#FF5F00]/20 selection:text-black';
    }
  }, [settings]);

  const showToast = useCallback((text: string, type: ToastMessage['type'] = 'info', undo?: () => void) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, text, type, undo }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, undo ? 6000 : 3800);
  }, []);

  const flashTask = useCallback((taskId: string) => {
    setHighlightedTaskId(taskId);
    setTimeout(() => setHighlightedTaskId((cur) => (cur === taskId ? null : cur)), 1600);
  }, []);

  // Init mobile alarms (main + 15-min advance)
  useEffect(() => {
    initializeMobileAlarms().then((ok) => {
      if (ok) syncAllMobileAlarms(tasksRef.current, advMinutes);
    });
  }, [advMinutes]);

  // Global keyboard shortcuts: Ctrl+Shift+V or Alt+M opens voice overlay
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'v') || (e.altKey && e.key.toLowerCase() === 'm')) {
        e.preventDefault();
        setIsVoiceOpen(true);
      }
      if (e.key === 'Escape') {
        setIsVoiceOpen(false);
        setIsTaskModalOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // -------- Sync Helpers --------
  const queueAndFlush = useCallback(
    (entity: 'task' | 'category', operation: 'upsert' | 'delete', payload: Task | Category | { id: string }) => {
      if (!settings.cloudSyncEnabled || !settings.supabaseUrl || !settings.supabaseAnonKey) return;
      const nextQueue = enqueueSyncItem({ id: payload.id, entity, operation, payload });
      setSyncState((prev) => ({ ...prev, pendingCount: nextQueue.length, status: navigator.onLine ? 'syncing' : 'offline' }));
      flushSyncQueue(settings).then(({ remaining, error }) => {
        setSyncState((prev) => ({
          ...prev,
          pendingCount: remaining,
          status: remaining === 0 ? 'synced' : !navigator.onLine ? 'offline' : 'error',
          lastSyncedAt: remaining === 0 ? new Date().toISOString() : prev.lastSyncedAt,
          errorMessage: error || null,
        }));
      });
    },
    [settings]
  );

  const performFullSync = useCallback(async () => {
    if (!settings.cloudSyncEnabled || !settings.supabaseUrl || !settings.supabaseAnonKey) {
      setSyncState((prev) => ({ ...prev, status: 'local' }));
      return;
    }
    if (!navigator.onLine) {
      setSyncState((prev) => ({ ...prev, status: 'offline' }));
      return;
    }
    setSyncState((prev) => ({ ...prev, status: 'syncing' }));
    try {
      await flushSyncQueue(settings);
      const remote = await pullRemoteState(settings);
      const mergedCats = mergeByUpdatedAt(categoriesRef.current, remote.categories);
      const mergedTasks = mergeByUpdatedAt(tasksRef.current, remote.tasks);
      setCategories(mergedCats);
      setTasks(mergedTasks);
      if (remote.categories.length === 0 && remote.tasks.length === 0 && tasksRef.current.length > 0) {
        await pushAllLocalState(settings, mergedTasks, mergedCats);
      }
      syncAllMobileAlarms(mergedTasks, advMinutes);
      setSyncState({
        status: 'synced',
        lastSyncedAt: new Date().toISOString(),
        pendingCount: loadSyncQueue().length,
        errorMessage: null,
      });
    } catch (err) {
      setSyncState((prev) => ({
        ...prev,
        status: 'error',
        errorMessage: err instanceof Error ? err.message : 'Sync failed',
      }));
    }
  }, [settings, advMinutes]);

  useEffect(() => {
    if (!settings.cloudSyncEnabled || !settings.supabaseUrl || !settings.supabaseAnonKey) {
      setSyncState((prev) => ({ ...prev, status: 'local' }));
      return;
    }
    performFullSync();

    const unsub = subscribeRealtime(settings, {
      onTaskChange: (incoming) => {
        setTasks((prev) => {
          const idx = prev.findIndex((t) => t.id === incoming.id);
          if (idx >= 0) {
            if (new Date(incoming.updatedAt).getTime() < new Date(prev[idx].updatedAt).getTime()) return prev;
            const copy = [...prev];
            copy[idx] = incoming;
            return copy;
          }
          return [incoming, ...prev];
        });
        scheduleMobileAlarm(incoming, advMinutes);
      },
      onCategoryChange: (incoming) => {
        setCategories((prev) => {
          const idx = prev.findIndex((c) => c.id === incoming.id);
          if (idx >= 0) {
            const copy = [...prev];
            copy[idx] = incoming;
            return copy;
          }
          return [...prev, incoming];
        });
      },
      onCategoryDelete: (id) => {
        setCategories((prev) => prev.filter((c) => c.id !== id));
      },
      onStatus: (st) => {
        if (st === 'SUBSCRIBED') setSyncState((prev) => ({ ...prev, status: 'synced' }));
        if (st === 'ERROR') setSyncState((prev) => ({ ...prev, status: 'error' }));
      },
    });

    const onOnline = () => performFullSync();
    const onOffline = () => setSyncState((prev) => ({ ...prev, status: 'offline' }));
    const onFocus = () => performFullSync();
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('focus', onFocus);

    return () => {
      unsub();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('focus', onFocus);
    };
  }, [settings.cloudSyncEnabled, settings.supabaseUrl, settings.supabaseAnonKey, settings.workspaceId, performFullSync, advMinutes]);

  // -------- Alarm & 15-Minute Advance Reminder Engine --------
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setClockTick((t) => (t + 1) % 60);

      if (ringingAlarm) return;

      for (const task of tasksRef.current) {
        if (task.isDeleted || task.isCompleted || !task.isReminder) continue;

        let triggerMs: number | null = null;
        let triggerKey = '';

        if (task.snoozedUntil) {
          triggerMs = new Date(task.snoozedUntil).getTime();
          triggerKey = `${task.id}|snooze|${task.snoozedUntil}`;
        } else if (task.dueTime) {
          const dt = getTaskTriggerDate(task.dueDate, task.dueTime);
          if (dt) {
            triggerMs = dt.getTime();
            triggerKey = `${task.id}|${task.dueDate}|${task.dueTime}`;
          }
        }

        if (!triggerMs) continue;
        const scheduledAtMs = task.snoozedUntil
          ? new Date(task.updatedAt).getTime()
          : new Date(task.createdAt).getTime();

        // 1) Check 15-minute Advance Reminder (only for main scheduled times, NOT snoozes)
        if (!task.snoozedUntil && advMinutes > 0) {
          const advMs = triggerMs - advMinutes * 60000;
          const advKey = `${task.id}|adv|${advMinutes}|${task.dueDate}|${task.dueTime}`;
          if (!firedAlarmKeysRef.current.has(advKey)) {
            const advWasAlreadyPast = !Number.isNaN(scheduledAtMs) && advMs < scheduledAtMs - 60000;
            if (advWasAlreadyPast || now >= triggerMs - 5000) {
              firedAlarmKeysRef.current.add(advKey);
            } else if (now >= advMs && now < triggerMs - 5000) {
              firedAlarmKeysRef.current.add(advKey);
              setRingingAlarm({
                taskId: task.id,
                taskNumber: task.taskNumber,
                title: task.title,
                categoryName: task.categoryName,
                dueDate: task.dueDate,
                dueTime: task.dueTime || null,
                isImportant: task.isImportant,
                triggeredAt: new Date().toISOString(),
                kind: 'advance',
                minutesBefore: advMinutes,
              });
              if (settings.alarmSoundEnabled) {
                soundEngine.playSaveChime(Math.min(0.32, settings.alarmVolume * 0.65));
              }
              const nTitle = `In ${advMinutes} min · #${task.taskNumber} (${task.categoryName})`;
              if (window.desktopAPI) {
                window.desktopAPI.notify({ title: nTitle, body: task.title }).catch(() => undefined);
              } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
                try {
                  new Notification(nTitle, { body: task.title, icon: './icon-192.png' });
                } catch {
                  // ignore
                }
              }
              break;
            }
          }
        }

        // 2) Check Exact Main Alarm
        if (firedAlarmKeysRef.current.has(triggerKey)) continue;
        const wasAlreadyPastWhenSaved = !Number.isNaN(scheduledAtMs) && triggerMs < scheduledAtMs - 60000;
        if (wasAlreadyPastWhenSaved) {
          firedAlarmKeysRef.current.add(triggerKey);
          continue;
        }
        if (now >= triggerMs && now - triggerMs < 24 * 60 * 60 * 1000 && task.alarmFiredAt !== triggerKey) {
          firedAlarmKeysRef.current.add(triggerKey);
          setRingingAlarm({
            taskId: task.id,
            taskNumber: task.taskNumber,
            title: task.title,
            categoryName: task.categoryName,
            dueDate: task.dueDate,
            dueTime: task.dueTime || null,
            isImportant: task.isImportant,
            triggeredAt: new Date().toISOString(),
            kind: 'main',
          });
          soundEngine.startAlarmLoop(settings.alarmTone, settings.alarmVolume, settings.alarmSoundEnabled);

          const nTitle = `${task.isImportant ? '★ IMPORTANT · ' : ''}Alarm #${task.taskNumber} (${task.categoryName})`;
          if (window.desktopAPI) {
            window.desktopAPI.showAlarmWindow({ title: nTitle, body: task.title }).catch(() => undefined);
          } else if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification(nTitle, { body: task.title, requireInteraction: true, icon: './icon-192.png' });
            } catch {
              // ignore
            }
          }
          break;
        }
      }
    }, 1000);
    return () => clearInterval(id);
  }, [ringingAlarm, settings.alarmSoundEnabled, settings.alarmTone, settings.alarmVolume, advMinutes]);

  // -------- Category Helpers --------
  const ensureCategory = useCallback(
    (name: string, preferredColor?: string): Category => {
      const clean = name.trim();
      const existing = categoriesRef.current.find(
        (c) => c.name.toLowerCase() === clean.toLowerCase() || c.slug === slugify(clean)
      );
      if (existing) return existing;

      const now = new Date().toISOString();
      const color = preferredColor || CATEGORY_COLORS[categoriesRef.current.length % CATEGORY_COLORS.length];
      const newCat: Category = {
        id: generateId('cat'),
        name: clean.charAt(0).toUpperCase() + clean.slice(1),
        slug: slugify(clean),
        color,
        icon: 'tag',
        sortOrder: categoriesRef.current.length,
        createdAt: now,
        updatedAt: now,
      };
      setCategories((prev) => [...prev, newCat]);
      queueAndFlush('category', 'upsert', newCat);
      showToast(`Created category "${newCat.name}"`, 'success');
      return newCat;
    },
    [queueAndFlush, showToast]
  );

  // -------- Sorting: Pending first, Important FIRST, then Time --------
  const sortTasks = useCallback((list: Task[]) => {
    return [...list].sort((a, b) => {
      if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
      if (a.isImportant !== b.isImportant) return a.isImportant ? -1 : 1;
      const tA = a.dueTime || '99:99';
      const tB = b.dueTime || '99:99';
      if (tA !== tB) return tA.localeCompare(tB);
      return a.taskNumber - b.taskNumber;
    });
  }, []);

  const visibleTasks = useMemo(() => {
    const alive = tasks.filter((t) => !t.isDeleted);
    let list: Task[] = alive;

    if (view === 'today') list = alive.filter((t) => t.dueDate === selectedDate);
    else if (view === 'important') list = alive.filter((t) => t.isImportant);
    else if (view === 'reminders') list = alive.filter((t) => t.isReminder);

    if (selectedCategoryId && view !== 'categories') {
      const cat = categories.find((c) => c.id === selectedCategoryId);
      if (cat) {
        list = list.filter(
          (t) =>
            t.categoryId === cat.id ||
            t.categoryName.toLowerCase() === cat.name.toLowerCase() ||
            (cat.slug === 'important' && t.isImportant)
        );
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.categoryName.toLowerCase().includes(q) ||
          String(t.taskNumber) === q.replace('#', '')
      );
    }

    if (hideCompleted) list = list.filter((t) => !t.isCompleted);

    if (view === 'all' || view === 'reminders' || view === 'important') {
      return [...list].sort((a, b) => {
        if (a.isCompleted !== b.isCompleted) return a.isCompleted ? 1 : -1;
        if (a.isImportant !== b.isImportant) return a.isImportant ? -1 : 1;
        const dCmp = a.dueDate.localeCompare(b.dueDate);
        if (dCmp !== 0) return dCmp;
        return (a.dueTime || '99:99').localeCompare(b.dueTime || '99:99');
      });
    }
    return sortTasks(list);
  }, [tasks, view, selectedDate, selectedCategoryId, categories, searchQuery, hideCompleted, sortTasks]);

  // -------- Task CRUD --------
  const createTaskFromData = useCallback(
    (data: {
      title: string;
      notes?: string;
      dueDate: string;
      dueTime: string | null;
      isReminder: boolean;
      isImportant: boolean;
      categoryName: string;
      sourceLanguage?: string;
      rawTranscript?: string;
    }) => {
      const cat = ensureCategory(data.categoryName || 'General');
      const now = new Date().toISOString();
      const sameDayTasks = tasksRef.current.filter((t) => !t.isDeleted && t.dueDate === data.dueDate);
      const nextNum = sameDayTasks.reduce((max, t) => Math.max(max, t.taskNumber || 0), 0) + 1;

      const hasTime = Boolean(data.dueTime);
      const isReminder = hasTime || data.isReminder;

      const task: Task = {
        id: generateId('task'),
        taskNumber: nextNum,
        title: data.title,
        notes: data.notes,
        dueDate: data.dueDate,
        dueTime: data.dueTime,
        isReminder,
        hasAlarm: isReminder,
        isImportant: data.isImportant,
        isCompleted: false,
        categoryId: cat.id,
        categoryName: cat.name,
        sourceLanguage: data.sourceLanguage || 'manual',
        rawTranscript: data.rawTranscript,
        createdAt: now,
        updatedAt: now,
      };

      setTasks((prev) => [task, ...prev]);
      queueAndFlush('task', 'upsert', task);
      scheduleMobileAlarm(task, advMinutes);
      soundEngine.playSaveChime(0.16);
      flashTask(task.id);

      if (view === 'today' && task.dueDate !== selectedDate) {
        setSelectedDate(task.dueDate);
      }
      if (typeof Notification !== 'undefined' && Notification.permission === 'default' && isReminder) {
        Notification.requestPermission().catch(() => undefined);
      }

      const triggerDt = isReminder && task.dueTime ? getTaskTriggerDate(task.dueDate, task.dueTime) : null;
      const alreadyPast = triggerDt ? triggerDt.getTime() < Date.now() - 60000 : false;
      const alarmMsg = isReminder && task.dueTime
        ? alreadyPast
          ? ` · Note: ${formatTime12(task.dueTime)} already passed today (alarm skipped)`
          : ` · Alarm ${formatReadableDate(task.dueDate)} ${formatTime12(task.dueTime)}${advMinutes > 0 ? ` (-${advMinutes}m reminder)` : ''}`
        : '';
      showToast(`Saved #${task.taskNumber} in ${cat.name}${alarmMsg}`, alreadyPast ? 'warning' : 'success');
      if (settings.speakConfirmations && data.sourceLanguage && data.sourceLanguage !== 'manual') {
        soundEngine.speak(`Task saved in ${cat.name}${isReminder ? ' with reminder' : ''}`, settings.voiceLanguage);
      }
      return task;
    },
    [advMinutes, ensureCategory, flashTask, queueAndFlush, selectedDate, settings.speakConfirmations, settings.voiceLanguage, showToast, view]
  );

  const toggleTaskComplete = useCallback(
    (task: Task, forceState?: boolean) => {
      const nextCompleted = forceState !== undefined ? forceState : !task.isCompleted;
      const now = new Date().toISOString();
      const updated: Task = {
        ...task,
        isCompleted: nextCompleted,
        completedAt: nextCompleted ? now : null,
        snoozedUntil: nextCompleted ? null : task.snoozedUntil,
        updatedAt: now,
      };
      setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
      queueAndFlush('task', 'upsert', updated);
      if (nextCompleted) {
        cancelMobileAlarm(task.id);
        soundEngine.playCompleteChime(0.18);
      } else {
        scheduleMobileAlarm(updated, advMinutes);
        soundEngine.playReopenTick(0.14);
      }
      flashTask(task.id);
      showToast(
        nextCompleted ? `Task "${task.title}" marked over` : `Task "${task.title}" reopened`,
        nextCompleted ? 'success' : 'info',
        () => toggleTaskComplete(updated, !nextCompleted)
      );
    },
    [advMinutes, flashTask, queueAndFlush, showToast]
  );

  const toggleTaskImportant = useCallback(
    (task: Task) => {
      const updated: Task = { ...task, isImportant: !task.isImportant, updatedAt: new Date().toISOString() };
      setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
      queueAndFlush('task', 'upsert', updated);
      showToast(updated.isImportant ? 'Pinned to top as Important' : 'Removed Important priority', 'info');
    },
    [queueAndFlush, showToast]
  );

  const deleteTask = useCallback(
    (task: Task) => {
      const deleted: Task = { ...task, isDeleted: true, updatedAt: new Date().toISOString() };
      setTasks((prev) => prev.map((t) => (t.id === task.id ? deleted : t)));
      queueAndFlush('task', 'delete', { id: task.id });
      cancelMobileAlarm(task.id);
      showToast(`Deleted "${task.title}"`, 'warning', () => {
        const restored: Task = { ...task, isDeleted: false, updatedAt: new Date().toISOString() };
        setTasks((prev) => prev.map((t) => (t.id === task.id ? restored : t)));
        queueAndFlush('task', 'upsert', restored);
      });
    },
    [queueAndFlush, showToast]
  );

  const handleSaveTaskModal = useCallback(
    (data: {
      id?: string;
      title: string;
      notes: string;
      dueDate: string;
      dueTime: string | null;
      isReminder: boolean;
      isImportant: boolean;
      categoryName: string;
    }) => {
      if (data.id) {
        const existing = tasksRef.current.find((t) => t.id === data.id);
        if (!existing) return;
        const cat = ensureCategory(data.categoryName);
        const hasTime = Boolean(data.dueTime);
        const updated: Task = {
          ...existing,
          title: data.title,
          notes: data.notes,
          dueDate: data.dueDate,
          dueTime: data.dueTime,
          isReminder: hasTime || data.isReminder,
          hasAlarm: hasTime || data.isReminder,
          snoozedUntil: null,
          alarmFiredAt: null,
          isImportant: data.isImportant,
          categoryId: cat.id,
          categoryName: cat.name,
          updatedAt: new Date().toISOString(),
        };
        setTasks((prev) => prev.map((t) => (t.id === existing.id ? updated : t)));
        queueAndFlush('task', 'upsert', updated);
        scheduleMobileAlarm(updated, advMinutes);
        showToast('Task updated', 'success');
      } else {
        createTaskFromData({ ...data, sourceLanguage: 'manual' });
      }
    },
    [advMinutes, createTaskFromData, ensureCategory, queueAndFlush, showToast]
  );

  const executeParsedCommand = useCallback(
    (cmd: ParsedCommand) => {
      soundEngine.unlock();
      if (cmd.action === 'create') {
        createTaskFromData({
          title: cmd.title,
          dueDate: cmd.dueDate,
          dueTime: cmd.dueTime,
          isReminder: cmd.isReminder,
          isImportant: cmd.isImportant,
          categoryName: cmd.categoryName,
          sourceLanguage: cmd.sourceLanguage,
          rawTranscript: cmd.rawText,
        });
        return;
      }

      const num = cmd.targetTaskNumber;
      if (!num || num <= 0) {
        showToast('Could not find which task number you meant.', 'error');
        return;
      }

      let pool = visibleTasks;
      if (cmd.targetCategoryHint) {
        const hint = cmd.targetCategoryHint.toLowerCase();
        const catPool = sortTasks(
          tasksRef.current.filter((t) => !t.isDeleted && t.categoryName.toLowerCase().includes(hint))
        );
        if (catPool.length > 0) pool = catPool;
      }

      const target = pool[num - 1] || pool.find((t) => t.taskNumber === num);
      if (!target) {
        showToast(`Task #${num} not found in the current view.`, 'error');
        if (settings.speakConfirmations) soundEngine.speak(`Task number ${num} not found`, settings.voiceLanguage);
        return;
      }

      if (cmd.action === 'complete') {
        toggleTaskComplete(target, true);
        if (settings.speakConfirmations) soundEngine.speak(`Task ${num} marked over`, settings.voiceLanguage);
      } else if (cmd.action === 'reopen') {
        toggleTaskComplete(target, false);
        if (settings.speakConfirmations) soundEngine.speak(`Task ${num} reopened`, settings.voiceLanguage);
      } else if (cmd.action === 'delete') {
        deleteTask(target);
        if (settings.speakConfirmations) soundEngine.speak(`Task ${num} deleted`, settings.voiceLanguage);
      }
    },
    [createTaskFromData, deleteTask, settings.speakConfirmations, settings.voiceLanguage, showToast, sortTasks, toggleTaskComplete, visibleTasks]
  );

  const handleQuickAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = quickInput.trim();
    if (!raw) return;
    soundEngine.unlock();
    const activeCatName = selectedCategoryId ? categories.find((c) => c.id === selectedCategoryId)?.name || null : null;
    let parsed = parseVoiceInput(raw, categories, {
      language: settings.voiceLanguage,
      defaultDate: selectedDate,
      activeCategory: activeCatName,
    });
    if (settings.useGeminiParser && settings.geminiApiKey.trim()) {
      const ai = await parseWithGemini(raw, settings.geminiApiKey, categories, {
        language: settings.voiceLanguage,
        defaultDate: selectedDate,
        activeCategory: activeCatName,
      });
      if (ai) parsed = ai;
    }
    executeParsedCommand(parsed);
    setQuickInput('');
  };

  // -------- Alarm Overlay Handlers --------
  const handleAlarmComplete = (taskId: string) => {
    soundEngine.stopAlarmLoop();
    const task = tasksRef.current.find((t) => t.id === taskId);
    setRingingAlarm(null);
    if (task) toggleTaskComplete(task, true);
  };

  const handleAlarmSnooze = (taskId: string, minutes: number) => {
    soundEngine.stopAlarmLoop();
    const task = tasksRef.current.find((t) => t.id === taskId);
    setRingingAlarm(null);
    if (!task) return;
    const snoozedIso = new Date(Date.now() + minutes * 60000).toISOString();
    const updated: Task = { ...task, snoozedUntil: snoozedIso, updatedAt: new Date().toISOString() };
    setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
    queueAndFlush('task', 'upsert', updated);
    scheduleMobileAlarm(updated, advMinutes);
    showToast(`Alarm snoozed for ${minutes} min`, 'info');
  };

  const handleAlarmDismiss = (taskId: string) => {
    soundEngine.stopAlarmLoop();
    const currentKind = ringingAlarm?.kind;
    const task = tasksRef.current.find((t) => t.id === taskId);
    setRingingAlarm(null);
    if (!task || currentKind === 'advance') return; // Keep main alarm active when dismissing 15m advance notice!
    const triggerKey = task.snoozedUntil
      ? `${task.id}|snooze|${task.snoozedUntil}`
      : `${task.id}|${task.dueDate}|${task.dueTime}`;
    const updated: Task = { ...task, alarmFiredAt: triggerKey, snoozedUntil: null, updatedAt: new Date().toISOString() };
    setTasks((prev) => prev.map((t) => (t.id === task.id ? updated : t)));
    queueAndFlush('task', 'upsert', updated);
  };

  const handleTestAlarm = () => {
    soundEngine.unlock();
    setRingingAlarm({
      taskId: '__test__',
      taskNumber: 1,
      title: 'Test Alarm — Meet friend at 9:30 PM',
      categoryName: 'Personal',
      dueDate: todayKey(),
      dueTime: '21:30',
      isImportant: true,
      triggeredAt: new Date().toISOString(),
      kind: 'main',
    });
    soundEngine.startAlarmLoop(settings.alarmTone, settings.alarmVolume, settings.alarmSoundEnabled);
  };

  // -------- Backup & Restore --------
  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify({ tasks, categories, exportedAt: new Date().toISOString() }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `astrix-backup-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup exported as JSON', 'success');
  };

  const handleImportBackup = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed.categories)) setCategories(parsed.categories);
        if (Array.isArray(parsed.tasks)) setTasks(parsed.tasks);
        showToast('Backup imported successfully', 'success');
      } catch {
        showToast('Invalid JSON backup file', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleResetDemo = () => {
    setCategories(getDefaultCategories());
    setTasks(getStarterTasks());
    showToast('Demo tasks restored', 'info');
  };

  const toggleTheme = () => setSettings((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }));

  // -------- Derived Stats --------
  const aliveTasks = useMemo(() => tasks.filter((t) => !t.isDeleted), [tasks]);
  const todayTasks = useMemo(() => aliveTasks.filter((t) => t.dueDate === selectedDate), [aliveTasks, selectedDate]);
  const todayDone = todayTasks.filter((t) => t.isCompleted).length;
  const todayPct = todayTasks.length ? Math.round((todayDone / todayTasks.length) * 100) : 0;
  const importantCount = aliveTasks.filter((t) => !t.isCompleted && t.isImportant).length;
  const reminderCount = aliveTasks.filter((t) => !t.isCompleted && t.isReminder).length;

  const upcomingAlarms = useMemo(() => {
    return aliveTasks
      .filter((t) => !t.isCompleted && t.isReminder && t.dueTime)
      .map((t) => ({ task: t, dt: getTaskTriggerDate(t.dueDate, t.dueTime) }))
      .filter((x): x is { task: Task; dt: Date } => x.dt !== null)
      .sort((a, b) => a.dt.getTime() - b.dt.getTime())
      .slice(0, 4);
  }, [aliveTasks]);

  const dateStrip = useMemo(() => buildDateStrip(selectedDate, 2, 6), [selectedDate]);
  const currentLang = getLanguageByCode(settings.voiceLanguage);
  const activeCatObj = selectedCategoryId ? categories.find((c) => c.id === selectedCategoryId) : null;

  const viewTitle =
    view === 'today'
      ? activeCatObj
        ? `${activeCatObj.name} · ${formatReadableDate(selectedDate)}`
        : formatReadableDate(selectedDate)
      : view === 'important'
        ? 'Important First'
        : view === 'reminders'
          ? 'Reminders & Alarms'
          : view === 'all'
            ? 'All Tasks'
            : view === 'categories'
              ? 'Categories'
              : 'Settings & Sync';

  const syncBadge = () => {
    if (syncState.status === 'synced') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/12 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-semibold text-emerald-500">
          <Cloud className="w-3.5 h-3.5" />
          Synced
        </span>
      );
    }
    if (syncState.status === 'syncing' || syncState.status === 'connecting') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#2563EB]/15 border border-[#2563EB]/30 px-2.5 py-1 text-[11px] font-semibold text-[#2563EB] dark:text-[#60A5FA]">
          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          Syncing
        </span>
      );
    }
    if (syncState.status === 'offline') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF5F00]/15 border border-[#FF5F00]/30 px-2.5 py-1 text-[11px] font-semibold text-[#FF5F00]">
          <WifiOff className="w-3.5 h-3.5" />
          Offline{syncState.pendingCount > 0 ? ` (${syncState.pendingCount})` : ''}
        </span>
      );
    }
    return (
      <button
        type="button"
        onClick={() => setView('settings')}
        className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-2.5 py-1 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 hover:border-[#FF5F00] transition cursor-pointer"
        title="Configure Supabase Cloud Sync"
      >
        <CloudOff className="w-3.5 h-3.5" />
        Local
      </button>
    );
  };

  return (
    <div className="min-h-screen flex bg-white dark:bg-black text-zinc-950 dark:text-white">
      {/* ======== DESKTOP SIDEBAR ======== */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-zinc-200 dark:border-zinc-900 bg-zinc-50 dark:bg-[#050505] p-4 sticky top-0 h-screen">
        {/* Brand Logo & Name */}
        <div className="flex items-center gap-3 px-1.5 mb-6">
          <img
            src="./logo.png"
            alt="Astrix To Do List"
            className="h-11 w-11 rounded-2xl bg-white p-1 border border-zinc-200 dark:border-zinc-800 object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="font-display font-extrabold text-[15px] tracking-tight leading-tight text-zinc-950 dark:text-white truncate">
              Astrix
            </div>
            <div className="text-[11px] font-bold tracking-wide text-[#FF5F00] truncate">
              To Do List
            </div>
          </div>
        </div>

        {/* Primary Speak Button */}
        <button
          type="button"
          onClick={() => {
            soundEngine.unlock();
            setIsVoiceOpen(true);
          }}
          className="mb-5 flex items-center justify-center gap-2 rounded-2xl bg-[#FF5F00] hover:bg-[#e85600] py-3 px-4 text-sm font-bold text-white active:scale-[0.98] transition cursor-pointer"
        >
          <Mic className="w-4 h-4" />
          Speak Task
          <span className="ml-auto rounded bg-black/20 px-1.5 py-0.5 text-[9px] font-semibold">
            {currentLang.short}
          </span>
        </button>

        {/* Nav Links */}
        <nav className="space-y-1 mb-6">
          {[
            { id: 'today' as ViewMode, label: 'By Date', icon: CalendarDays, count: todayTasks.filter((t) => !t.isCompleted).length },
            { id: 'important' as ViewMode, label: 'Important First', icon: Star, count: importantCount, accent: 'text-[#FF5F00]' },
            { id: 'reminders' as ViewMode, label: 'Alarms', icon: Bell, count: reminderCount, accent: 'text-[#2563EB] dark:text-[#60A5FA]' },
            { id: 'all' as ViewMode, label: 'All Tasks', icon: Layers, count: aliveTasks.filter((t) => !t.isCompleted).length },
            { id: 'categories' as ViewMode, label: 'Categories', icon: FolderKanban, count: categories.length },
          ].map((item) => {
            const Icon = item.icon;
            const active = view === item.id && !selectedCategoryId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setView(item.id);
                  setSelectedCategoryId(null);
                }}
                className={[
                  'w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition cursor-pointer',
                  active
                    ? 'bg-zinc-950 dark:bg-white text-white dark:text-black font-bold'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-900 hover:text-zinc-950 dark:hover:text-white',
                ].join(' ')}
              >
                <Icon className={`w-4 h-4 ${active ? '' : item.accent || ''}`} />
                <span className="flex-1 text-left">{item.label}</span>
                <span className="text-[11px] font-bold tabular-nums opacity-70">{item.count}</span>
              </button>
            );
          })}
        </nav>

        {/* Categories */}
        <div className="flex items-center justify-between px-2 mb-2">
          <span className="text-[10px] font-bold uppercase tracking-widest text-zinc-500">Categories</span>
          <button
            type="button"
            onClick={() => setView('categories')}
            className="text-[11px] font-semibold text-[#FF5F00] hover:underline cursor-pointer"
          >
            Manage
          </button>
        </div>
        <div className="flex-1 overflow-y-auto space-y-1 pr-1">
          {categories.map((cat) => {
            const cnt = aliveTasks.filter(
              (t) =>
                !t.isCompleted &&
                (t.categoryId === cat.id ||
                  t.categoryName.toLowerCase() === cat.name.toLowerCase() ||
                  (cat.slug === 'important' && t.isImportant))
            ).length;
            const active = selectedCategoryId === cat.id && view !== 'categories';
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategoryId(active ? null : cat.id);
                  setView('all');
                }}
                className={[
                  'w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition cursor-pointer',
                  active
                    ? 'bg-zinc-200 dark:bg-zinc-900 text-zinc-950 dark:text-white font-semibold'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-200/60 dark:hover:bg-zinc-900/70',
                ].join(' ')}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-lg" style={{ backgroundColor: `${cat.color}20`, color: cat.color }}>
                  <CategoryIcon name={cat.icon} className="w-3.5 h-3.5" />
                </span>
                <span className="flex-1 text-left truncate">{cat.name}</span>
                {cnt > 0 && <span className="text-[11px] tabular-nums opacity-70">{cnt}</span>}
              </button>
            );
          })}
        </div>

        {/* Footer Settings */}
        <div className="mt-4 pt-3 border-t border-zinc-200 dark:border-zinc-900 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setView('settings')}
            className={[
              'flex-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition cursor-pointer',
              view === 'settings'
                ? 'bg-zinc-950 dark:bg-white text-white dark:text-black'
                : 'text-zinc-500 dark:text-zinc-400 hover:bg-zinc-200/70 dark:hover:bg-zinc-900',
            ].join(' ')}
          >
            <Settings className="w-4 h-4" />
            Settings & Sync
          </button>
          <button
            type="button"
            onClick={toggleTheme}
            title={settings.theme === 'dark' ? 'Switch to Day Mode' : 'Switch to Night Mode'}
            className="p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:border-[#FF5F00] cursor-pointer"
          >
            {settings.theme === 'dark' ? <Sun className="w-4 h-4 text-[#FF5F00]" /> : <Moon className="w-4 h-4 text-[#0047AB]" />}
          </button>
        </div>
      </aside>

      {/* ======== MAIN CONTENT ======== */}
      <main className="flex-1 min-w-0 flex flex-col pb-24 lg:pb-8">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-900 bg-white/90 dark:bg-black/90 glass-panel px-4 sm:px-6 py-3 pt-safe">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="./logo.png"
              alt="Astrix To Do List"
              className="lg:hidden h-9 w-9 shrink-0 rounded-xl bg-white p-0.5 border border-zinc-200 dark:border-zinc-800 object-contain"
            />
            <div className="min-w-0">
              <h1 className="font-display text-lg sm:text-xl font-extrabold tracking-tight truncate text-zinc-950 dark:text-white">
                {viewTitle}
              </h1>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                {view === 'today' ? formatFullDate(selectedDate) : 'Astrix To Do List · Important tasks first · Say “over task 2”'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {syncBadge()}
            {/* Visible Day / Night Mode Toggle on both PC & Mobile */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={settings.theme === 'dark' ? 'Switch to Day Mode' : 'Switch to Night Mode'}
              className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-2.5 py-1.5 text-[11px] font-bold text-zinc-800 dark:text-zinc-200 hover:border-[#FF5F00] transition cursor-pointer"
            >
              {settings.theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#FF5F00]" />
                  <span className="hidden sm:inline">Day</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#0047AB]" />
                  <span className="hidden sm:inline">Night</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setIsTaskModalOpen(true);
              }}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-black px-3 py-1.5 text-xs font-bold hover:opacity-90 transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Task
            </button>
            <button
              type="button"
              onClick={() => setView('settings')}
              className="lg:hidden p-2 rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 flex gap-6 px-4 sm:px-6 pt-5 max-w-7xl w-full mx-auto">
          {/* Center Column */}
          <div className="flex-1 min-w-0">
            {view === 'settings' ? (
              <SettingsView
                settings={settings}
                syncState={syncState}
                onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
                onManualSync={performFullSync}
                onExportBackup={handleExportBackup}
                onImportBackup={handleImportBackup}
                onResetDemo={handleResetDemo}
                onTestAlarm={handleTestAlarm}
              />
            ) : view === 'categories' ? (
              <CategoriesView
                categories={categories}
                tasks={tasks}
                selectedCategoryId={selectedCategoryId}
                highlightedTaskId={highlightedTaskId}
                onSelectCategory={setSelectedCategoryId}
                onAddCategory={(name, color) => ensureCategory(name, color)}
                onDeleteCategory={(id) => {
                  setCategories((prev) => prev.filter((c) => c.id !== id));
                  if (selectedCategoryId === id) setSelectedCategoryId(null);
                  queueAndFlush('category', 'delete', { id });
                }}
                onToggleComplete={toggleTaskComplete}
                onToggleImportant={toggleTaskImportant}
                onEditTask={(t) => {
                  setEditingTask(t);
                  setIsTaskModalOpen(true);
                }}
                onDeleteTask={deleteTask}
              />
            ) : (
              <div className="space-y-4">
                {/* Date Strip */}
                {view === 'today' && (
                  <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                    {dateStrip.map((d) => {
                      const active = d.key === selectedDate;
                      const cnt = aliveTasks.filter((t) => t.dueDate === d.key && !t.isCompleted).length;
                      const hasImp = aliveTasks.some((t) => t.dueDate === d.key && !t.isCompleted && t.isImportant);
                      return (
                        <button
                          key={d.key}
                          type="button"
                          onClick={() => setSelectedDate(d.key)}
                          className={[
                            'relative flex flex-col items-center min-w-[60px] rounded-2xl border px-3 py-2.5 transition cursor-pointer shrink-0',
                            active
                              ? 'border-[#FF5F00] bg-[#FF5F00] text-white'
                              : d.isToday
                                ? 'border-zinc-950 dark:border-white bg-zinc-950 dark:bg-white text-white dark:text-black'
                                : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0A0A0A] text-zinc-700 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-600',
                          ].join(' ')}
                        >
                          <span className="text-[10px] font-bold uppercase opacity-80">{d.dayShort}</span>
                          <span className="font-display text-lg font-extrabold leading-tight tabular-nums">{d.dayNum}</span>
                          <span className="text-[9px] opacity-70">{d.monthShort}</span>
                          {cnt > 0 && (
                            <span
                              className={`mt-1 inline-flex items-center gap-0.5 rounded-full px-1.5 text-[9px] font-bold ${
                                active
                                  ? 'bg-black/20 text-white'
                                  : hasImp
                                    ? 'bg-[#FF5F00]/20 text-[#FF5F00]'
                                    : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                              }`}
                            >
                              {hasImp ? '★' : ''} {cnt}
                            </span>
                          )}
                        </button>
                      );
                    })}
                    <input
                      type="date"
                      value={selectedDate}
                      onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                      title="Jump to any date"
                      className="rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-transparent px-3 py-2 text-xs text-zinc-500 dark:text-zinc-400 cursor-pointer shrink-0"
                    />
                    {selectedDate !== todayKey() && (
                      <button
                        type="button"
                        onClick={() => setSelectedDate(todayKey())}
                        className="rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-black px-3 py-2 text-xs font-bold shrink-0 cursor-pointer"
                      >
                        Today
                      </button>
                    )}
                  </div>
                )}

                {/* Smart Quick-Add Bar */}
                <form
                  onSubmit={handleQuickAddSubmit}
                  className="flex items-center gap-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#0A0A0A] p-2 pl-4 focus-within:border-[#FF5F00] transition"
                >
                  <Sparkles className="w-4 h-4 text-[#FF5F00] shrink-0" />
                  <input
                    type="text"
                    value={quickInput}
                    onChange={(e) => setQuickInput(e.target.value)}
                    placeholder='Type or speak: "Meet friend at 9:30 pm" or "over task 2"'
                    className="flex-1 min-w-0 bg-transparent text-sm text-zinc-950 dark:text-white placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none py-1.5"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.unlock();
                      setIsVoiceOpen(true);
                    }}
                    title={`Speak in ${currentLang.label} (Ctrl+Shift+V)`}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF5F00] hover:bg-[#e85600] text-white active:scale-95 transition cursor-pointer"
                  >
                    <Mic className="w-4 h-4" />
                  </button>
                  <button
                    type="submit"
                    disabled={!quickInput.trim()}
                    className="hidden sm:inline-flex items-center rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-black px-3.5 py-2 text-xs font-bold disabled:opacity-35 cursor-pointer"
                  >
                    Add
                  </button>
                </form>

                {/* Mobile Category Filter Chips */}
                <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryId(null)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold shrink-0 border transition ${
                      !selectedCategoryId
                        ? 'bg-zinc-950 dark:bg-white text-white dark:text-black border-transparent'
                        : 'border-zinc-300 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    All
                  </button>
                  {categories.map((cat) => {
                    const active = selectedCategoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategoryId(active ? null : cat.id)}
                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold shrink-0 border transition"
                        style={
                          active
                            ? { backgroundColor: cat.color, color: '#fff', borderColor: 'transparent' }
                            : { borderColor: `${cat.color}40`, color: cat.color }
                        }
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>

                {/* Search & Filter Row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="relative flex-1 max-w-xs">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search tasks or #number..."
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#0A0A0A] pl-8 pr-3 py-1.5 text-xs focus:border-[#FF5F00] focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setHideCompleted((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 font-semibold cursor-pointer transition ${
                        hideCompleted
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-500'
                          : 'border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {hideCompleted ? 'Active Only' : 'Hide Over'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsVoiceOpen(true)}
                      className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 dark:border-zinc-800 px-2.5 py-1.5 font-semibold text-[#FF5F00] hover:border-[#FF5F00] cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      {currentLang.short}
                    </button>
                  </div>
                </div>

                {/* Task List */}
                {visibleTasks.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-zinc-300 dark:border-zinc-800 bg-zinc-50/60 dark:bg-[#050505] py-14 px-6 text-center">
                    <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FF5F00]/12 text-[#FF5F00]">
                      <Zap className="w-7 h-7" />
                    </div>
                    <h3 className="font-display font-bold text-base text-zinc-950 dark:text-white mb-1">
                      No tasks here yet
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto mb-5">
                      Tap the microphone button and speak in any language. Mention a time like “9:30 pm” for a 15-min advance reminder and exact alarm!
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => setIsVoiceOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5F00] hover:bg-[#e85600] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                      >
                        <Mic className="w-3.5 h-3.5" />
                        Speak a Task
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTask(null);
                          setIsTaskModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 dark:border-zinc-800 px-4 py-2 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-900 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Manually
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {visibleTasks.map((task, idx) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        displayNumber={idx + 1}
                        category={categories.find((c) => c.id === task.categoryId)}
                        isHighlighted={highlightedTaskId === task.id}
                        showDateBadge={view !== 'today'}
                        onToggleComplete={toggleTaskComplete}
                        onToggleImportant={toggleTaskImportant}
                        onEdit={(t) => {
                          setEditingTask(t);
                          setIsTaskModalOpen(true);
                        }}
                        onDelete={deleteTask}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* ======== DESKTOP RIGHT INSIGHT RAIL ======== */}
          {view !== 'settings' && (
            <aside className="hidden xl:flex flex-col w-72 shrink-0 gap-4">
              {/* Progress Card */}
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0A0A0A] p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    {formatReadableDate(selectedDate)} Progress
                  </span>
                  <span className="font-display font-extrabold text-lg tabular-nums text-[#FF5F00]">{todayPct}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-zinc-200 dark:bg-zinc-900 overflow-hidden mb-2">
                  <div
                    className="h-full rounded-full bg-[#FF5F00] transition-all duration-500"
                    style={{ width: `${todayPct}%` }}
                  />
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400 flex justify-between">
                  <span>{todayDone} over</span>
                  <span>{todayTasks.length - todayDone} remaining</span>
                </div>
              </div>

              <MiniCalendar
                selectedDate={selectedDate}
                tasks={tasks}
                onSelectDate={(key) => {
                  setSelectedDate(key);
                  setView('today');
                }}
              />

              {/* Upcoming Alarms */}
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0A0A0A] p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="font-display text-sm font-bold flex items-center gap-1.5 text-zinc-950 dark:text-white">
                    <Bell className="w-4 h-4 text-[#FF5F00]" />
                    Next Alarms
                  </span>
                  <button
                    type="button"
                    onClick={handleTestAlarm}
                    className="text-[10px] font-bold text-[#FF5F00] hover:underline cursor-pointer"
                  >
                    Test
                  </button>
                </div>
                {upcomingAlarms.length === 0 ? (
                  <p className="text-xs text-zinc-500">No upcoming alarms scheduled.</p>
                ) : (
                  <div className="space-y-2.5">
                    {upcomingAlarms.map(({ task, dt }) => (
                      <div key={task.id} className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 p-2.5">
                        <div className="text-xs font-semibold truncate text-zinc-950 dark:text-white">{task.title}</div>
                        <div className="mt-1 flex items-center justify-between text-[10px]">
                          <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">
                            {formatReadableDate(task.dueDate)} · {formatTime12(task.dueTime)}
                          </span>
                          <span className="font-bold text-[#2563EB] dark:text-[#60A5FA]">
                            {formatRelativeCountdown(dt.getTime())}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Voice Cheat Sheet */}
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0A0A0A] p-4">
                <div className="font-display text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2.5">
                  Voice Commands
                </div>
                <ul className="space-y-1.5 text-[11px] text-zinc-600 dark:text-zinc-400">
                  <li>• “Over task 2” → marks #2 done</li>
                  <li>• “Continue task 2” → reopens #2</li>
                  <li>• “Amazon task 1 over” → by category</li>
                  <li>• “Important ...” → pins to top</li>
                  <li>• “... 9:30 pm” → -15m + alarm</li>
                  <li>• “Category gym ...” → creates folder</li>
                </ul>
              </div>
            </aside>
          )}
        </div>
      </main>

      {/* ======== MOBILE FLOATING MIC & BOTTOM NAV ======== */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-zinc-200 dark:border-zinc-900 bg-white/95 dark:bg-black/95 glass-panel pb-safe">
        <div className="relative flex items-center justify-around h-16 px-2">
          <button
            type="button"
            onClick={() => {
              setView('today');
              setSelectedCategoryId(null);
            }}
            className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold ${view === 'today' ? 'text-[#FF5F00]' : 'text-zinc-500'}`}
          >
            <CalendarDays className="w-5 h-5" />
            Today
          </button>

          <button
            type="button"
            onClick={() => setView('categories')}
            className={`flex flex-col items-center gap-0.5 text-[10px] font-semibold ${view === 'categories' ? 'text-[#FF5F00]' : 'text-zinc-500'}`}
          >
            <FolderKanban className="w-5 h-5" />
            Categories
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.unlock();
              setIsVoiceOpen(true);
            }}
            aria-label="Speak task"
            className="-mt-7 flex h-16 w-16 items-center justify-center rounded-full bg-[#FF5F00] text-white shadow-lg shadow-black/40 ring-4 ring-white dark:ring-black active:scale-95 transition"
          >
            <Mic className="w-7 h-7" />
          </button>

          <button
            type="button"
            onClick={() => setView('reminders')}
            className={`relative flex flex-col items-center gap-0.5 text-[10px] font-semibold ${view === 'reminders' ? 'text-[#2563EB] dark:text-[#60A5FA]' : 'text-zinc-500'}`}
          >
            <Bell className="w-5 h-5" />
            Alarms
            {reminderCount > 0 && (
              <span className="absolute -top-1 right-1 h-4 min-w-[16px] rounded-full bg-[#FF5F00] text-white text-[9px] font-bold flex items-center justify-center px-1">
                {reminderCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingTask(null);
              setIsTaskModalOpen(true);
            }}
            className="flex flex-col items-center gap-0.5 text-[10px] font-semibold text-zinc-500"
          >
            <Plus className="w-5 h-5" />
            Add
          </button>
        </div>
      </div>

      {/* ======== MODALS & OVERLAYS ======== */}
      <VoiceOverlay
        isOpen={isVoiceOpen}
        language={settings.voiceLanguage}
        categories={categories}
        defaultDate={selectedDate}
        activeCategory={activeCatObj?.name || null}
        autoSave={settings.autoSaveVoice}
        autoSaveDelaySec={settings.autoSaveDelaySec}
        geminiApiKey={settings.geminiApiKey}
        useGeminiParser={settings.useGeminiParser}
        onLanguageChange={(code) => setSettings((s) => ({ ...s, voiceLanguage: code }))}
        onExecute={executeParsedCommand}
        onClose={() => setIsVoiceOpen(false)}
      />

      <TaskModal
        isOpen={isTaskModalOpen}
        editingTask={editingTask}
        categories={categories}
        defaultDate={selectedDate}
        onSave={handleSaveTaskModal}
        onClose={() => {
          setIsTaskModalOpen(false);
          setEditingTask(null);
        }}
      />

      <AlarmOverlay
        alarm={ringingAlarm}
        onComplete={handleAlarmComplete}
        onSnooze={handleAlarmSnooze}
        onDismiss={handleAlarmDismiss}
      />

      {/* Toast Stack */}
      <div className="fixed bottom-20 lg:bottom-5 right-4 z-[90] flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={[
              'pointer-events-auto flex items-center gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-xl glass-panel animate-fade-up',
              t.type === 'success'
                ? 'border-emerald-500/40 bg-zinc-950 text-emerald-300'
                : t.type === 'error'
                  ? 'border-zinc-700 bg-zinc-950 text-white'
                  : t.type === 'warning'
                    ? 'border-[#FF5F00]/50 bg-zinc-950 text-[#FFB380]'
                    : 'border-zinc-700 bg-zinc-950 text-zinc-100',
            ].join(' ')}
          >
            <span className="flex-1">{t.text}</span>
            {t.undo && (
              <button
                type="button"
                onClick={() => {
                  t.undo?.();
                  setToasts((prev) => prev.filter((x) => x.id !== t.id));
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2 py-1 text-[11px] font-bold text-white hover:bg-white/25 cursor-pointer"
              >
                <Undo2 className="w-3 h-3" />
                Undo
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
