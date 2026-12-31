import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Task } from '../types';
import { getTaskTriggerDate } from './dates';

const ALARM_CHANNEL_ID = 'voiceflow_alarms_v1';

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
      name: 'Task Alarms & Reminders',
      description: 'Exact-time high-priority task alarms that wake the screen like an alarm clock.',
      importance: 5, // MAX
      visibility: 1, // PUBLIC
      vibration: true,
      lights: true,
      lightColor: '#F43F5E',
    });
    return true;
  } catch {
    return false;
  }
}

export async function scheduleMobileAlarm(task: Task): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  const notifId = hashStringToInt(task.id);

  try {
    await LocalNotifications.cancel({ notifications: [{ id: notifId }] });
    if (task.isCompleted || task.isDeleted || !task.isReminder) return;

    let triggerAt: Date | null = null;
    if (task.snoozedUntil) {
      triggerAt = new Date(task.snoozedUntil);
    } else if (task.dueTime) {
      triggerAt = getTaskTriggerDate(task.dueDate, task.dueTime);
    }
    if (!triggerAt || triggerAt.getTime() <= Date.now() + 2000) return;

    await LocalNotifications.schedule({
      notifications: [
        {
          id: notifId,
          title: `${task.isImportant ? '★ IMPORTANT · ' : ''}Alarm #${task.taskNumber} (${task.categoryName})`,
          body: task.title,
          channelId: ALARM_CHANNEL_ID,
          schedule: {
            at: triggerAt,
            allowWhileIdle: true,
          },
          extra: {
            taskId: task.id,
            taskNumber: task.taskNumber,
          },
        },
      ],
    });
  } catch {
    // ignore on unsupported environments
  }
}

export async function cancelMobileAlarm(taskId: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: hashStringToInt(taskId) }] });
  } catch {
    // ignore
  }
}

export async function syncAllMobileAlarms(tasks: Task[]): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  for (const task of tasks) {
    if (task.isReminder && !task.isCompleted && !task.isDeleted) {
      await scheduleMobileAlarm(task);
    }
  }
}
