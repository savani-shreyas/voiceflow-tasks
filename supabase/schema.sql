-- =========================================================================
-- VoiceFlow Tasks — Supabase Cloud Sync Schema
-- Run this entire script ONCE inside Supabase → SQL Editor → New Query → Run
-- =========================================================================

-- 1. Categories Table
CREATE TABLE IF NOT EXISTS public.vf_categories (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#6366F1',
  icon TEXT NOT NULL DEFAULT 'folder',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vf_categories_workspace
  ON public.vf_categories (workspace_id);

-- 2. Tasks Table
CREATE TABLE IF NOT EXISTS public.vf_tasks (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  task_number INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  notes TEXT,
  due_date TEXT NOT NULL,          -- YYYY-MM-DD
  due_time TEXT,                   -- HH:mm (24h). Whenever set, is_reminder is TRUE!
  is_reminder BOOLEAN NOT NULL DEFAULT FALSE,
  has_alarm BOOLEAN NOT NULL DEFAULT FALSE,
  alarm_fired_at TEXT,
  snoozed_until TIMESTAMPTZ,
  is_important BOOLEAN NOT NULL DEFAULT FALSE,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ,
  category_id TEXT NOT NULL,
  category_name TEXT NOT NULL,
  source_language TEXT,
  raw_transcript TEXT,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vf_tasks_workspace_date
  ON public.vf_tasks (workspace_id, due_date);

CREATE INDEX IF NOT EXISTS idx_vf_tasks_workspace_updated
  ON public.vf_tasks (workspace_id, updated_at DESC);

-- 3. Enable Realtime Broadcast on both tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.vf_categories;
ALTER PUBLICATION supabase_realtime ADD TABLE public.vf_tasks;

-- 4. Explicit Table Grants for Supabase publishable/anon keys
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vf_categories TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vf_tasks TO anon, authenticated;

-- 5. Row Level Security (Workspace-code access for personal multi-device sync)
ALTER TABLE public.vf_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vf_tasks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow workspace categories access" ON public.vf_categories;
CREATE POLICY "Allow workspace categories access"
  ON public.vf_categories
  FOR ALL
  USING (workspace_id IS NOT NULL AND length(workspace_id) >= 6)
  WITH CHECK (workspace_id IS NOT NULL AND length(workspace_id) >= 6);

DROP POLICY IF EXISTS "Allow workspace tasks access" ON public.vf_tasks;
CREATE POLICY "Allow workspace tasks access"
  ON public.vf_tasks
  FOR ALL
  USING (workspace_id IS NOT NULL AND length(workspace_id) >= 6)
  WITH CHECK (workspace_id IS NOT NULL AND length(workspace_id) >= 6);
