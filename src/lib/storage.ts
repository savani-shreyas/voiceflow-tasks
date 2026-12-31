import { AppSettings, Category, SyncQueueItem, Task } from '../types';
import { addDaysKey, todayKey } from './dates';

const KEYS = {
  tasks: 'voiceflow_tasks_v1',
  categories: 'voiceflow_categories_v1',
  settings: 'voiceflow_settings_v1',
  queue: 'voiceflow_sync_queue_v1',
  lastSync: 'voiceflow_last_sync_v1',
};

export const CATEGORY_COLORS = [
  '#6366F1', // Indigo
  '#F59E0B', // Amber
  '#10B981', // Emerald
  '#F43F5E', // Rose
  '#06B6D4', // Cyan
  '#8B5CF6', // Violet
  '#EC4899', // Pink
  '#14B8A6', // Teal
  '#F97316', // Orange
  '#3B82F6', // Blue
];

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '') || 'category';
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function generateWorkspaceCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const seg = (n: number) =>
    Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `VF-${seg(4)}-${seg(4)}`;
}

export function getDefaultCategories(): Category[] {
  const now = new Date().toISOString();
  return [
    { id: 'cat_important', name: 'Important', slug: 'important', color: '#F59E0B', icon: 'star', sortOrder: 0, createdAt: now, updatedAt: now },
    { id: 'cat_business', name: 'Business', slug: 'business', color: '#6366F1', icon: 'briefcase', sortOrder: 1, createdAt: now, updatedAt: now },
    { id: 'cat_amazon', name: 'Amazon', slug: 'amazon', color: '#F97316', icon: 'package', sortOrder: 2, createdAt: now, updatedAt: now },
    { id: 'cat_personal', name: 'Personal', slug: 'personal', color: '#10B981', icon: 'user', sortOrder: 3, createdAt: now, updatedAt: now },
    { id: 'cat_general', name: 'General', slug: 'general', color: '#64748B', icon: 'folder', sortOrder: 4, createdAt: now, updatedAt: now },
  ];
}

export function getStarterTasks(): Task[] {
  const now = new Date().toISOString();
  const today = todayKey();
  const tomorrow = addDaysKey(today, 1);

  return [
    {
      id: 'task_demo_1',
      taskNumber: 1,
      title: 'Review monthly sales report & send invoice',
      dueDate: today,
      dueTime: '20:30',
      isReminder: true,
      hasAlarm: true,
      isImportant: true,
      isCompleted: false,
      categoryId: 'cat_business',
      categoryName: 'Business',
      sourceLanguage: 'en-US',
      rawTranscript: 'Important review monthly sales report and send invoice today 20:30 category business',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'task_demo_2',
      taskNumber: 2,
      title: 'Check Amazon return pickup & packing boxes',
      dueDate: today,
      dueTime: '22:00',
      isReminder: true,
      hasAlarm: true,
      isImportant: false,
      isCompleted: false,
      categoryId: 'cat_amazon',
      categoryName: 'Amazon',
      sourceLanguage: 'en-US',
      rawTranscript: 'Check Amazon return pickup and packing boxes category amazon 22:00',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'task_demo_3',
      taskNumber: 3,
      title: 'Try speaking: "Over task 2" or add any language task',
      dueDate: today,
      dueTime: null,
      isReminder: false,
      hasAlarm: false,
      isImportant: false,
      isCompleted: false,
      categoryId: 'cat_personal',
      categoryName: 'Personal',
      sourceLanguage: 'en-US',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'task_demo_4',
      taskNumber: 1,
      title: 'New Year supplier follow-up call',
      dueDate: tomorrow,
      dueTime: '10:00',
      isReminder: true,
      hasAlarm: true,
      isImportant: true,
      isCompleted: false,
      categoryId: 'cat_business',
      categoryName: 'Business',
      sourceLanguage: 'en-US',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'task_demo_5',
      taskNumber: 1,
      title: 'Quarterly renewal payment (demo date+time alarm)',
      dueDate: '2027-01-03',
      dueTime: '17:00',
      isReminder: true,
      hasAlarm: true,
      isImportant: true,
      isCompleted: false,
      categoryId: 'cat_important',
      categoryName: 'Important',
      sourceLanguage: 'en-US',
      rawTranscript: 'Quarterly renewal payment save at 3 jan 2027 17:00 important',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function getDefaultSettings(): AppSettings {
  const isElectron = typeof window !== 'undefined' && Boolean((window as unknown as { desktopAPI?: unknown }).desktopAPI);
  return {
    theme: 'dark',
    voiceLanguage: typeof navigator !== 'undefined' ? navigator.language || 'en-US' : 'en-US',
    autoSaveVoice: true,
    autoSaveDelaySec: 2,
    speakConfirmations: true,
    alarmSoundEnabled: true,
    alarmTone: 'urgent',
    alarmVolume: 0.45,
    defaultSnoozeMinutes: 5,
    advanceReminderEnabled: true,
    advanceReminderMinutes: 15,
    desktopAutoStartEnabled: false,
    desktopAutoStartDelaySec: 60,
    supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
    supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
    workspaceId: generateWorkspaceCode(),
    cloudSyncEnabled: Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY),
    geminiApiKey: '',
    useGeminiParser: false,
    deviceName: isElectron ? 'Windows PC' : 'Mobile / Web',
  };
}

export function loadCategories(): Category[] {
  try {
    const raw = localStorage.getItem(KEYS.categories);
    if (!raw) return getDefaultCategories();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : getDefaultCategories();
  } catch {
    return getDefaultCategories();
  }
}

export function saveCategories(categories: Category[]): void {
  try {
    localStorage.setItem(KEYS.categories, JSON.stringify(categories));
  } catch {
    // ignore storage errors
  }
}

export function loadTasks(): Task[] {
  try {
    const raw = localStorage.getItem(KEYS.tasks);
    if (raw === null) return getStarterTasks();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return getStarterTasks();
  }
}

export function saveTasks(tasks: Task[]): void {
  try {
    localStorage.setItem(KEYS.tasks, JSON.stringify(tasks));
  } catch {
    // ignore
  }
}

export function loadSettings(): AppSettings {
  const defaults = getDefaultSettings();
  try {
    const raw = localStorage.getItem(KEYS.settings);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(KEYS.settings, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadSyncQueue(): SyncQueueItem[] {
  try {
    const raw = localStorage.getItem(KEYS.queue);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveSyncQueue(queue: SyncQueueItem[]): void {
  try {
    localStorage.setItem(KEYS.queue, JSON.stringify(queue));
  } catch {
    // ignore
  }
}

export function loadLastSyncedAt(): string | null {
  return localStorage.getItem(KEYS.lastSync);
}

export function saveLastSyncedAt(iso: string): void {
  localStorage.setItem(KEYS.lastSync, iso);
}
