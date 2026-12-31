import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { AppSettings, Category, SyncQueueItem, Task } from '../types';
import { loadSyncQueue, saveLastSyncedAt, saveSyncQueue } from './storage';

let client: SupabaseClient | null = null;
let clientKeySignature = '';
let activeChannel: RealtimeChannel | null = null;

export function getSupabaseClient(settings: AppSettings): SupabaseClient | null {
  const url = settings.supabaseUrl.trim();
  const key = settings.supabaseAnonKey.trim();
  if (!settings.cloudSyncEnabled || !url || !key) return null;

  const sig = `${url}|${key}`;
  if (client && clientKeySignature === sig) return client;

  try {
    client = createClient(url, key, {
      realtime: {
        params: { eventsPerSecond: 10 },
      },
    });
    clientKeySignature = sig;
    return client;
  } catch {
    return null;
  }
}

function taskToRow(task: Task, workspaceId: string) {
  return {
    id: task.id,
    workspace_id: workspaceId,
    task_number: task.taskNumber,
    title: task.title,
    notes: task.notes || null,
    due_date: task.dueDate,
    due_time: task.dueTime || null,
    is_reminder: task.isReminder,
    has_alarm: task.hasAlarm,
    alarm_fired_at: task.alarmFiredAt || null,
    snoozed_until: task.snoozedUntil || null,
    is_important: task.isImportant,
    is_completed: task.isCompleted,
    completed_at: task.completedAt || null,
    category_id: task.categoryId,
    category_name: task.categoryName,
    source_language: task.sourceLanguage || null,
    raw_transcript: task.rawTranscript || null,
    is_deleted: Boolean(task.isDeleted),
    created_at: task.createdAt,
    updated_at: task.updatedAt,
  };
}

function rowToTask(row: Record<string, unknown>): Task {
  return {
    id: String(row.id),
    taskNumber: Number(row.task_number || 1),
    title: String(row.title || ''),
    notes: row.notes ? String(row.notes) : undefined,
    dueDate: String(row.due_date || ''),
    dueTime: row.due_time ? String(row.due_time) : null,
    isReminder: Boolean(row.is_reminder),
    hasAlarm: Boolean(row.has_alarm),
    alarmFiredAt: row.alarm_fired_at ? String(row.alarm_fired_at) : null,
    snoozedUntil: row.snoozed_until ? String(row.snoozed_until) : null,
    isImportant: Boolean(row.is_important),
    isCompleted: Boolean(row.is_completed),
    completedAt: row.completed_at ? String(row.completed_at) : null,
    categoryId: String(row.category_id || 'cat_general'),
    categoryName: String(row.category_name || 'General'),
    sourceLanguage: row.source_language ? String(row.source_language) : undefined,
    rawTranscript: row.raw_transcript ? String(row.raw_transcript) : undefined,
    isDeleted: Boolean(row.is_deleted),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function categoryToRow(cat: Category, workspaceId: string) {
  return {
    id: cat.id,
    workspace_id: workspaceId,
    name: cat.name,
    slug: cat.slug,
    color: cat.color,
    icon: cat.icon,
    sort_order: cat.sortOrder,
    created_at: cat.createdAt,
    updated_at: cat.updatedAt,
  };
}

function rowToCategory(row: Record<string, unknown>): Category {
  return {
    id: String(row.id),
    name: String(row.name || 'General'),
    slug: String(row.slug || 'general'),
    color: String(row.color || '#6366F1'),
    icon: String(row.icon || 'folder'),
    sortOrder: Number(row.sort_order || 0),
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

export function enqueueSyncItem(item: Omit<SyncQueueItem, 'timestamp'>): SyncQueueItem[] {
  const queue = loadSyncQueue();
  const filtered = queue.filter((q) => !(q.entity === item.entity && q.id === item.id));
  const next = [...filtered, { ...item, timestamp: new Date().toISOString() }];
  saveSyncQueue(next);
  return next;
}

export async function flushSyncQueue(settings: AppSettings): Promise<{ remaining: number; error?: string }> {
  const sb = getSupabaseClient(settings);
  if (!sb) return { remaining: loadSyncQueue().length };
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { remaining: loadSyncQueue().length, error: 'Offline' };
  }

  const queue = loadSyncQueue();
  if (queue.length === 0) return { remaining: 0 };

  const remaining: SyncQueueItem[] = [];
  let lastError: string | undefined;

  for (const item of queue) {
    try {
      if (item.entity === 'category') {
        if (item.operation === 'delete') {
          const { error } = await sb
            .from('vf_categories')
            .delete()
            .eq('id', item.id)
            .eq('workspace_id', settings.workspaceId);
          if (error) throw error;
        } else {
          const { error } = await sb
            .from('vf_categories')
            .upsert(categoryToRow(item.payload as Category, settings.workspaceId), { onConflict: 'id' });
          if (error) throw error;
        }
      } else {
        if (item.operation === 'delete') {
          const { error } = await sb
            .from('vf_tasks')
            .update({ is_deleted: true, updated_at: new Date().toISOString() })
            .eq('id', item.id)
            .eq('workspace_id', settings.workspaceId);
          if (error) throw error;
        } else {
          const { error } = await sb
            .from('vf_tasks')
            .upsert(taskToRow(item.payload as Task, settings.workspaceId), { onConflict: 'id' });
          if (error) throw error;
        }
      }
    } catch (err) {
      remaining.push(item);
      lastError = err instanceof Error ? err.message : 'Sync failed';
    }
  }

  saveSyncQueue(remaining);
  if (remaining.length === 0) {
    saveLastSyncedAt(new Date().toISOString());
  }
  return { remaining: remaining.length, error: lastError };
}

export async function pullRemoteState(settings: AppSettings): Promise<{
  tasks: Task[];
  categories: Category[];
  syncedAt: string;
}> {
  const sb = getSupabaseClient(settings);
  if (!sb) throw new Error('Supabase not configured');

  const [tasksRes, catsRes] = await Promise.all([
    sb.from('vf_tasks').select('*').eq('workspace_id', settings.workspaceId),
    sb.from('vf_categories').select('*').eq('workspace_id', settings.workspaceId).order('sort_order', { ascending: true }),
  ]);

  if (tasksRes.error) throw new Error(tasksRes.error.message);
  if (catsRes.error) throw new Error(catsRes.error.message);

  const syncedAt = new Date().toISOString();
  saveLastSyncedAt(syncedAt);

  return {
    tasks: (tasksRes.data || []).map((r) => rowToTask(r as Record<string, unknown>)),
    categories: (catsRes.data || []).map((r) => rowToCategory(r as Record<string, unknown>)),
    syncedAt,
  };
}

export async function pushAllLocalState(
  settings: AppSettings,
  tasks: Task[],
  categories: Category[]
): Promise<void> {
  const sb = getSupabaseClient(settings);
  if (!sb) throw new Error('Supabase not configured');

  if (categories.length > 0) {
    const { error } = await sb
      .from('vf_categories')
      .upsert(categories.map((c) => categoryToRow(c, settings.workspaceId)), { onConflict: 'id' });
    if (error) throw new Error(error.message);
  }
  if (tasks.length > 0) {
    const { error } = await sb
      .from('vf_tasks')
      .upsert(tasks.map((t) => taskToRow(t, settings.workspaceId)), { onConflict: 'id' });
    if (error) throw new Error(error.message);
  }
  saveLastSyncedAt(new Date().toISOString());
}

/** Merge two entity lists using updatedAt last-write-wins */
export function mergeByUpdatedAt<T extends { id: string; updatedAt: string }>(local: T[], remote: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of local) map.set(item.id, item);
  for (const item of remote) {
    const existing = map.get(item.id);
    if (!existing || new Date(item.updatedAt).getTime() >= new Date(existing.updatedAt).getTime()) {
      map.set(item.id, item);
    }
  }
  return Array.from(map.values());
}

export function subscribeRealtime(
  settings: AppSettings,
  handlers: {
    onTaskChange: (task: Task) => void;
    onCategoryChange: (cat: Category) => void;
    onCategoryDelete: (id: string) => void;
    onStatus?: (status: 'SUBSCRIBED' | 'CLOSED' | 'ERROR') => void;
  }
): () => void {
  const sb = getSupabaseClient(settings);
  if (!sb) return () => undefined;

  if (activeChannel) {
    sb.removeChannel(activeChannel).catch(() => undefined);
    activeChannel = null;
  }

  const channel = sb
    .channel(`voiceflow_${settings.workspaceId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'vf_tasks',
        filter: `workspace_id=eq.${settings.workspaceId}`,
      },
      (payload) => {
        if (payload.new && Object.keys(payload.new).length > 0) {
          handlers.onTaskChange(rowToTask(payload.new as Record<string, unknown>));
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'vf_categories',
        filter: `workspace_id=eq.${settings.workspaceId}`,
      },
      (payload) => {
        if (payload.eventType === 'DELETE' && payload.old && 'id' in payload.old) {
          handlers.onCategoryDelete(String((payload.old as Record<string, unknown>).id));
        } else if (payload.new && Object.keys(payload.new).length > 0) {
          handlers.onCategoryChange(rowToCategory(payload.new as Record<string, unknown>));
        }
      }
    )
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') handlers.onStatus?.('SUBSCRIBED');
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') handlers.onStatus?.('ERROR');
      else if (status === 'CLOSED') handlers.onStatus?.('CLOSED');
    });

  activeChannel = channel;

  return () => {
    sb.removeChannel(channel).catch(() => undefined);
    if (activeChannel === channel) activeChannel = null;
  };
}

export async function testSupabaseConnection(settings: AppSettings): Promise<{ ok: boolean; message: string }> {
  const sb = getSupabaseClient({ ...settings, cloudSyncEnabled: true });
  if (!sb) return { ok: false, message: 'Enter both Supabase Project URL and Anon Key.' };
  try {
    const { error } = await sb.from('vf_tasks').select('id').limit(1);
    if (error) {
      return { ok: false, message: error.message };
    }
    return { ok: true, message: 'Connected! Tables vf_tasks & vf_categories are ready.' };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'Connection failed.' };
  }
}

export function buildPairingLink(settings: AppSettings): string {
  const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';
  const configured = (settings.publicAppUrl || '').trim().replace(/\/+$/, '');
  const base = configured
    ? `${configured}/`
    : isHttp
      ? window.location.origin + window.location.pathname
      : 'https://YOUR-HOSTED-URL.netlify.app/';
  const params = new URLSearchParams();
  params.set('ws', settings.workspaceId);
  if (settings.supabaseUrl) params.set('sbUrl', settings.supabaseUrl);
  if (settings.supabaseAnonKey) params.set('sbKey', settings.supabaseAnonKey);
  return `${base}#pair?${params.toString()}`;
}

export function parsePairingLinkFromHash(): Partial<AppSettings> | null {
  const hash = window.location.hash;
  if (!hash.startsWith('#pair?')) return null;
  try {
    const params = new URLSearchParams(hash.slice('#pair?'.length));
    const ws = params.get('ws');
    const sbUrl = params.get('sbUrl');
    const sbKey = params.get('sbKey');
    if (!ws) return null;
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    return {
      workspaceId: ws,
      ...(sbUrl ? { supabaseUrl: sbUrl } : {}),
      ...(sbKey ? { supabaseAnonKey: sbKey } : {}),
      cloudSyncEnabled: Boolean(sbUrl && sbKey),
    };
  } catch {
    return null;
  }
}
