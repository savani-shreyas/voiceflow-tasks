export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Local YYYY-MM-DD */
export function toDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayKey(): string {
  return toDateKey(new Date());
}

export function addDaysKey(baseKey: string, delta: number): string {
  const [y, m, d] = baseKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + delta);
  return toDateKey(dt);
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getTaskTriggerDate(dueDate: string, dueTime?: string | null): Date | null {
  if (!dueDate || !dueTime) return null;
  const [y, m, d] = dueDate.split('-').map(Number);
  const [hh, mm] = dueTime.split(':').map(Number);
  if (Number.isNaN(y) || Number.isNaN(m) || Number.isNaN(d) || Number.isNaN(hh) || Number.isNaN(mm)) {
    return null;
  }
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

export function formatReadableDate(dateKey: string): string {
  const today = todayKey();
  if (dateKey === today) return 'Today';
  if (dateKey === addDaysKey(today, 1)) return 'Tomorrow';
  if (dateKey === addDaysKey(today, -1)) return 'Yesterday';
  const dt = parseDateKey(dateKey);
  return dt.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: dt.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function formatFullDate(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return dt.toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatTime12(time24?: string | null): string {
  if (!time24) return '';
  const [hh, mm] = time24.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return time24;
  const suffix = hh >= 12 ? 'PM' : 'AM';
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${pad2(mm)} ${suffix}`;
}

export function formatRelativeCountdown(targetMs: number): string {
  const diff = targetMs - Date.now();
  const abs = Math.abs(diff);
  const mins = Math.floor(abs / 60000);
  const hrs = Math.floor(mins / 60);
  const days = Math.floor(hrs / 24);
  const label =
    days > 0
      ? `${days}d ${hrs % 24}h`
      : hrs > 0
        ? `${hrs}h ${mins % 60}m`
        : mins > 0
          ? `${mins}m`
          : `${Math.max(1, Math.floor(abs / 1000))}s`;
  return diff < 0 ? `${label} overdue` : `in ${label}`;
}

export function buildDateStrip(centerKey: string, countBefore = 2, countAfter = 6) {
  const result = [];
  const today = todayKey();
  for (let i = -countBefore; i <= countAfter; i++) {
    const key = addDaysKey(centerKey, i);
    const dt = parseDateKey(key);
    result.push({
      key,
      dayShort: dt.toLocaleDateString(undefined, { weekday: 'short' }),
      dayNum: dt.getDate(),
      monthShort: dt.toLocaleDateString(undefined, { month: 'short' }),
      isToday: key === today,
    });
  }
  return result;
}

export function getCalendarMonthGrid(year: number, monthIndex: number) {
  const first = new Date(year, monthIndex, 1);
  const startDay = first.getDay(); // 0=Sun
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const cells: Array<{ key: string | null; day: number | null }> = [];
  for (let i = 0; i < startDay; i++) cells.push({ key: null, day: null });
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ key: `${year}-${pad2(monthIndex + 1)}-${pad2(d)}`, day: d });
  }
  return cells;
}

export function isOverdueTask(dueDate: string, dueTime?: string | null, isCompleted?: boolean): boolean {
  if (isCompleted) return false;
  if (dueTime) {
    const trig = getTaskTriggerDate(dueDate, dueTime);
    return trig ? trig.getTime() < Date.now() - 60000 : false;
  }
  return dueDate < todayKey();
}
