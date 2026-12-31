import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Task } from '../types';
import { getTaskTriggerDate } from './dates';

const ALARM_CHANNEL_ID = 'astrix_alarms_v1';
const ADVANCE_CHANNEL_ID = 'astrix_advance_reminders_v1';

function hashStringToInt(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash % 2147483000) + 1;
}

export async function initializeMobileAlarms(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const perms = await LocalNotifications.requestPermissions();
    if (perms.display !== 'granted') return false;

    await LocalNotifications.createChannel({
      id: ALARM_CHANNEL_ID,
      name: 'Task Alarms',
      description: 'Exact-time high-priority task alarms.',
      importance: 5,
      visibility: 1,
      vibration: true,
      lights: true,
      lightColor: '#FF5F00',
    });

    await LocalNotifications.createChannel({
      id: ADVANCE_CHANNEL_ID,
      name: '15-Minute Advance Reminders',
      description: 'Gentle advance notice before a scheduled task alarm.',
      importance: 4,
      visibility: 1,
      vibration: true,
      lights: true,
      lightColor: '#0047AB',
    });
    return true;
  } catch {
    return false;
  }
}

export async function scheduleMobileAlarm(task: Task, advanceMinutes = 15): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const mainId = hashStringToInt(task.id);
  const advId = hashStringToInt(`${task.id}_adv`);

  try {
    await LocalNotifications.cancel({ notifications: [{ id: mainId }, { id: advId }] });
    if (task.isCompleted || task.isDeleted || !task.isReminder) return;

    let triggerAt: Date | null = null;
    if (task.snoozedUntil) {
      triggerAt = new Date(task.snoozedUntil);
    } else if (task.dueTime) {
      triggerAt = getTaskTriggerDate(task.dueDate, task.dueTime);
    }
    if (!triggerAt) return;

    const notifications = [];

    // 1) 15-minute advance reminder (only for main scheduled times, not snoozes)
    if (!task.snoozedUntil && advanceMinutes > 0) {
      const advAt = new Date(triggerAt.getTime() - advanceMinutes * 60000);
      if (advAt.getTime() > Date.now() + 2000) {
        notifications.push({
          id: advId,
          title: `In ${advanceMinutes} min · #${task.taskNumber} (${task.categoryName})`,
          body: task.title,
          channelId: ADVANCE_CHANNEL_ID,
          schedule: { at: advAt, allowWhileIdle: true },
          extra: { taskId: task.id, taskNumber: task.taskNumber, kind: 'advance' },
        });
      }
    }

    // 2) Exact main alarm
    if (triggerAt.getTime() > Date.now() + 2000) {
      notifications.push({
        id: mainId,
        title: `${task.isImportant ? '★ IMPORTANT · ' : ''}Alarm #${task.taskNumber} (${task.categoryName})`,
        body: task.title,
        channelId: ALARM_CHANNEL_ID,
        schedule: { at: triggerAt, allowWhileIdle: true },
        extra: { taskId: task.id, taskNumber: task.taskNumber, kind: 'main' },
      });
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch {
    // ignore on unsupported environments
  }
}

export async function cancelMobileAlarm(taskId: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({
      notifications: [{ id: hashStringToInt(taskId) }, { id: hashStringToInt(`${taskId}_adv`) }],
    });
  } catch {
    // ignore
  }
}

export async function syncAllMobileAlarms(tasks: Task[], advanceMinutes = 15): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  for (const task of tasks) {
    if (task.isReminder && !task.isCompleted && !task.isDeleted) {
      await scheduleMobileAlarm(task, advanceMinutes);
    }
  }
}
