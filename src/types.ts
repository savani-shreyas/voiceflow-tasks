export type ViewMode =
  | 'today'
  | 'all'
  | 'important'
  | 'reminders'
  | 'categories'
  | 'settings';

export type TaskActionType = 'create' | 'complete' | 'reopen' | 'delete';

export interface Category {
  id: string;
  name: string;
  slug: string;
  color: string;
  icon: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface Task {
  id: string;
  /** Stable sequential number within the task's date or category context */
  taskNumber: number;
  title: string;
  notes?: string;
  /** Local date string: YYYY-MM-DD */
  dueDate: string;
  /** Optional 24h time string: HH:mm. Always implies isReminder = true */
  dueTime?: string | null;
  isReminder: boolean;
  hasAlarm: boolean;
  alarmFiredAt?: string | null;
  snoozedUntil?: string | null;
  isImportant: boolean;
  isCompleted: boolean;
  completedAt?: string | null;
  categoryId: string;
  categoryName: string;
  sourceLanguage?: string;
  rawTranscript?: string;
  createdAt: string;
  updatedAt: string;
  isDeleted?: boolean;
}

export interface ParsedCommand {
  action: TaskActionType;
  targetTaskNumber?: number | null;
  targetCategoryHint?: string | null;
  title: string;
  dueDate: string;
  dueTime: string | null;
  isReminder: boolean;
  hasAlarm: boolean;
  isImportant: boolean;
  categoryName: string;
  isNewCategory?: boolean;
  sourceLanguage: string;
  rawText: string;
  confidence: 'high' | 'medium' | 'low';
  usedAI?: boolean;
}

export interface AppSettings {
  theme: 'dark' | 'light';
  voiceLanguage: string;
  autoSaveVoice: boolean;
  autoSaveDelaySec: number;
  speakConfirmations: boolean;
  alarmSoundEnabled: boolean;
  alarmTone: 'chime' | 'urgent' | 'bell' | 'pulse';
  alarmVolume: number; // 0..1
  defaultSnoozeMinutes: number;
  advanceReminderEnabled: boolean;
  advanceReminderMinutes: number;
  desktopAutoStartEnabled: boolean;
  desktopAutoStartDelaySec: number;
  // Cloud sync (Supabase)
  supabaseUrl: string;
  supabaseAnonKey: string;
  workspaceId: string;
  cloudSyncEnabled: boolean;
  publicAppUrl?: string;
  // Optional AI parser (Gemini)
  geminiApiKey: string;
  useGeminiParser: boolean;
  deviceName: string;
}

export type SyncStatus =
  | 'local'
  | 'connecting'
  | 'synced'
  | 'syncing'
  | 'offline'
  | 'error';

export interface SyncState {
  status: SyncStatus;
  lastSyncedAt: string | null;
  pendingCount: number;
  errorMessage?: string | null;
}

export interface SyncQueueItem {
  id: string;
  entity: 'task' | 'category';
  operation: 'upsert' | 'delete';
  payload: Task | Category | { id: string };
  timestamp: string;
}

export interface RingingAlarm {
  taskId: string;
  taskNumber: number;
  title: string;
  categoryName: string;
  dueDate: string;
  dueTime: string | null;
  isImportant: boolean;
  triggeredAt: string;
  kind?: 'advance' | 'main';
  minutesBefore?: number;
}
