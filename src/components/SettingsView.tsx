import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  BellRing,
  Check,
  Cloud,
  Copy,
  Download,
  Globe,
  Laptop,
  Moon,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Upload,
  Volume2,
} from 'lucide-react';
import { AppSettings, SyncState } from '../types';
import { SUPPORTED_LANGUAGES } from '../lib/languages';
import { AlarmTone, soundEngine } from '../lib/sound';
import { buildPairingLink, testSupabaseConnection } from '../lib/supabaseSync';
import { generateWorkspaceCode } from '../lib/storage';

interface SettingsViewProps {
  settings: AppSettings;
  syncState: SyncState;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onManualSync: () => Promise<void>;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onResetDemo: () => void;
  onTestAlarm: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  syncState,
  onUpdateSettings,
  onManualSync,
  onExportBackup,
  onImportBackup,
  onResetDemo,
  onTestAlarm,
}) => {
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [testing, setTesting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [autoStartStatus, setAutoStartStatus] = useState<string | null>(null);

  const isElectron = typeof window !== 'undefined' && Boolean(window.desktopAPI?.isElectron);

  useEffect(() => {
    const link = buildPairingLink(settings);
    if (settings.supabaseUrl && settings.supabaseAnonKey) {
      QRCode.toDataURL(link, { width: 180, margin: 2, color: { dark: '#0B0F1A', light: '#FFFFFF' } })
        .then(setQrDataUrl)
        .catch(() => setQrDataUrl(''));
    } else {
      setQrDataUrl('');
    }
  }, [settings.workspaceId, settings.supabaseUrl, settings.supabaseAnonKey, settings.publicAppUrl]);

  useEffect(() => {
    if (isElectron && window.desktopAPI) {
      window.desktopAPI.getAutoStartStatus().then((st) => {
        onUpdateSettings({ desktopAutoStartEnabled: st.enabled, desktopAutoStartDelaySec: st.delaySec });
      }).catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isElectron]);

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testSupabaseConnection(settings);
    setTestResult(res);
    setTesting(false);
  };

  const handleCopyPairingLink = async () => {
    const link = buildPairingLink(settings);
    await navigator.clipboard.writeText(link);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleToggleAutoStart = async () => {
    const next = !settings.desktopAutoStartEnabled;
    if (isElectron && window.desktopAPI) {
      const res = await window.desktopAPI.setAutoStart(next, settings.desktopAutoStartDelaySec || 60);
      onUpdateSettings({ desktopAutoStartEnabled: res.enabled });
      setAutoStartStatus(res.message || (res.enabled ? 'Enabled: opens 1 minute after PC login.' : 'Disabled.'));
    } else {
      onUpdateSettings({ desktopAutoStartEnabled: next });
      setAutoStartStatus('Run npm run autostart:install in the project folder on Windows to register the 1-min boot task.');
    }
  };

  const copyAutostartCmd = async () => {
    await navigator.clipboard.writeText('npm run autostart:install');
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  return (
    <div className="space-y-6 pb-10 animate-fade-up max-w-4xl">
      {/* 1. Supabase Cloud Sync */}
      <section className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0A0A0A] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0047AB]/15 text-[#2563EB] dark:text-[#60A5FA]">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                Desktop & Mobile Cloud Sync (Supabase)
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Works anywhere on Wi-Fi or mobile data with real-time push/pull & offline queue.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 cursor-pointer">
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              {settings.cloudSyncEnabled ? 'Enabled' : 'Off'}
            </span>
            <input
              type="checkbox"
              checked={settings.cloudSyncEnabled}
              onChange={(e) => onUpdateSettings({ cloudSyncEnabled: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:bg-emerald-500 relative transition after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mb-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1">
              Supabase Project URL
            </label>
            <input
              type="url"
              value={settings.supabaseUrl}
              onChange={(e) => onUpdateSettings({ supabaseUrl: e.target.value })}
              placeholder="https://xxxx.supabase.co"
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-black px-3 py-2 text-xs text-zinc-950 dark:text-white focus:border-[#FF5F00] focus:outline-none font-mono"
            />
            {settings.supabaseUrl.trim() && !settings.supabaseUrl.includes('supabase.') && (
              <p className="mt-1 text-[10px] font-medium text-amber-400">
                Warning: This does not look like a Supabase URL (should be https://xxxx.supabase.co).
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1">
              Supabase Anon Public Key
            </label>
            <input
              type="password"
              value={settings.supabaseAnonKey}
              onChange={(e) => onUpdateSettings({ supabaseAnonKey: e.target.value })}
              placeholder="eyJhbGciOiJIUzI1NiIs..."
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-black px-3 py-2 text-xs text-zinc-950 dark:text-white focus:border-[#FF5F00] focus:outline-none font-mono"
            />
          </div>
        </div>

        <div className="mb-4">
          <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1">
            Public Hosted App URL (optional — used for Mobile Pairing QR when running Desktop .exe)
          </label>
          <input
            type="url"
            value={settings.publicAppUrl || ''}
            onChange={(e) => onUpdateSettings({ publicAppUrl: e.target.value })}
            placeholder="https://your-voiceflow.netlify.app (works anywhere over 4G/5G without same Wi-Fi)"
            className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-black px-3 py-2 text-xs text-zinc-950 dark:text-white focus:border-[#FF5F00] focus:outline-none font-mono"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mb-4 items-end">
          <div>
            <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1">
              Sync Workspace Pairing Code (use same code on PC & Mobile)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={settings.workspaceId}
                onChange={(e) => onUpdateSettings({ workspaceId: e.target.value.toUpperCase() })}
                className="flex-1 rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-black px-3 py-2 text-xs font-bold tracking-widest text-[#FF5F00] font-mono focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onUpdateSettings({ workspaceId: generateWorkspaceCode() })}
                className="rounded-xl border border-zinc-300 dark:border-zinc-800 px-3 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-zinc-900 cursor-pointer"
              >
                New
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {testing ? 'Testing...' : 'Test Connection'}
            </button>
            <button
              type="button"
              onClick={async () => {
                setSyncing(true);
                await onManualSync();
                setSyncing(false);
              }}
              disabled={syncing || !settings.cloudSyncEnabled}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5F00] hover:bg-[#e85600] text-white px-3.5 py-2 text-xs font-bold cursor-pointer disabled:opacity-40"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              Pull & Push Now
            </button>
          </div>
        </div>

        {testResult && (
          <div
            className={`mb-4 rounded-xl px-3.5 py-2 text-xs font-medium border ${
              testResult.ok
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-400'
            }`}
          >
            {testResult.message}
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center gap-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black p-4">
          {qrDataUrl ? (
            <img src={qrDataUrl} alt="Pair Mobile QR" className="w-28 h-28 rounded-xl bg-white p-1.5 shrink-0" />
          ) : (
            <div className="w-28 h-28 rounded-xl border border-dashed border-slate-600 flex items-center justify-center text-[10px] text-center text-slate-400 p-2 shrink-0">
              Add Supabase keys to generate Mobile Pairing QR
            </div>
          )}
          <div className="flex-1 text-center sm:text-left">
            <div className="font-semibold text-sm text-zinc-950 dark:text-white mb-1">
              Pair Your Mobile Phone in 1 Scan
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mb-3">
              Run <code className="text-[#2563EB] dark:text-[#60A5FA]">supabase/schema.sql</code> once in your Supabase SQL editor, enable Cloud Sync above, then scan this QR or copy the pairing link on your phone.
              Status: <span className="font-semibold text-[#2563EB] dark:text-[#60A5FA] uppercase">{syncState.status}</span>
              {syncState.lastSyncedAt && ` · Last sync ${new Date(syncState.lastSyncedAt).toLocaleTimeString()}`}
            </p>
            <button
              type="button"
              onClick={handleCopyPairingLink}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-[#2563EB] dark:text-[#60A5FA] hover:bg-indigo-500/20 cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? 'Pairing Link Copied!' : 'Copy Pairing Link'}
            </button>
          </div>
        </div>
      </section>

      {/* 2. PC Auto-Start (1 min delay) */}
      <section className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0A0A0A] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Laptop className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                PC Startup Auto-Open (60 Seconds Delay)
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Automatically opens Astrix To Do List screen 1 minute after Windows starts.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleAutoStart}
            className={`rounded-xl px-4 py-2 text-xs font-bold transition cursor-pointer ${
              settings.desktopAutoStartEnabled
                ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                : 'bg-zinc-900 text-slate-200 hover:bg-indigo-600'
            }`}
          >
            {settings.desktopAutoStartEnabled ? 'Auto-Start ON (1 min)' : 'Enable Auto-Start'}
          </button>
        </div>

        <div className="rounded-xl bg-zinc-50 dark:bg-black border border-zinc-200 dark:border-zinc-800 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-zinc-500 dark:text-zinc-400">
            {isElectron
              ? 'Running inside Electron Desktop App — toggle above registers Windows Task Scheduler directly.'
              : 'Windows PowerShell setup command (registers 1-minute delayed startup launcher):'}
          </span>
          <button
            type="button"
            onClick={copyAutostartCmd}
            className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-2.5 py-1 font-mono text-[11px] text-amber-300 hover:bg-zinc-800 cursor-pointer"
          >
            {copiedCmd ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
            npm run autostart:install
          </button>
        </div>
        {autoStartStatus && <p className="mt-2 text-xs text-emerald-400">{autoStartStatus}</p>}
      </section>

      {/* 3. Voice & Multilingual AI */}
      <section className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0A0A0A] p-5 sm:p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white">
              Voice Language & Smart AI Understanding
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Speak in any language. Add an optional Gemini API key for universal AI parsing.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1">
              Default Spoken Language
            </label>
            <select
              value={settings.voiceLanguage}
              onChange={(e) => onUpdateSettings({ voiceLanguage: e.target.value })}
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-black px-3 py-2 text-xs text-zinc-950 dark:text-white focus:border-[#FF5F00] focus:outline-none"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} — {l.nativeLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col justify-end gap-2">
            <label className="flex items-center justify-between text-xs font-medium text-zinc-600 dark:text-zinc-300 cursor-pointer">
              <span>Auto-save after speaking ({settings.autoSaveDelaySec}s)</span>
              <input
                type="checkbox"
                checked={settings.autoSaveVoice}
                onChange={(e) => onUpdateSettings({ autoSaveVoice: e.target.checked })}
                className="accent-[#FF5F00] h-4 w-4"
              />
            </label>
            <label className="flex items-center justify-between text-xs font-medium text-zinc-600 dark:text-zinc-300 cursor-pointer">
              <span>Speak back voice confirmation</span>
              <input
                type="checkbox"
                checked={settings.speakConfirmations}
                onChange={(e) => onUpdateSettings({ speakConfirmations: e.target.checked })}
                className="accent-[#FF5F00] h-4 w-4"
              />
            </label>
          </div>
        </div>

        <div className="rounded-2xl border border-violet-500/25 bg-violet-500/[0.06] p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-violet-400">
              <Sparkles className="w-3.5 h-3.5" />
              Optional Gemini AI Parser (for literally any dialect/mixed language)
            </span>
            <input
              type="checkbox"
              checked={settings.useGeminiParser}
              onChange={(e) => onUpdateSettings({ useGeminiParser: e.target.checked })}
              className="accent-violet-500 h-4 w-4 cursor-pointer"
            />
          </div>
          <input
            type="password"
            value={settings.geminiApiKey}
            onChange={(e) => onUpdateSettings({ geminiApiKey: e.target.value })}
            placeholder="AIza... (optional free Google AI Studio key)"
            className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-white dark:bg-black px-3 py-2 text-xs font-mono text-zinc-950 dark:text-white focus:border-violet-500 focus:outline-none"
          />
        </div>
      </section>

      {/* 4. Alarm & Sound */}
      <section className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0A0A0A] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF5F00]/15 text-[#FF5F00]">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-zinc-950 dark:text-white">
                Reminder & Alarm Clock Settings
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Gives a calm 15-min advance reminder, then the full alarm at the exact scheduled time.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onTestAlarm}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5F00] hover:bg-[#e85600] px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5" />
            Test Alarm Ring
          </button>
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-black px-4 py-3">
          <div>
            <div className="text-xs font-bold text-zinc-950 dark:text-white">
              Advance Reminder (before alarm)
            </div>
            <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Example: for a 9:30 PM meeting, gently reminds you at 9:15 PM first.
            </div>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={settings.advanceReminderMinutes || 15}
              onChange={(e) => onUpdateSettings({ advanceReminderMinutes: parseInt(e.target.value, 10) })}
              disabled={!settings.advanceReminderEnabled}
              className="rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-950 dark:text-white disabled:opacity-40"
            >
              <option value={5}>5 min before</option>
              <option value={10}>10 min before</option>
              <option value={15}>15 min before</option>
              <option value={30}>30 min before</option>
              <option value={60}>1 hour before</option>
            </select>
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.advanceReminderEnabled ?? true}
                onChange={(e) => onUpdateSettings({ advanceReminderEnabled: e.target.checked })}
                className="accent-[#FF5F00] h-4 w-4"
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
          <div>
            <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1">
              Alarm Tone
            </label>
            <select
              value={settings.alarmTone}
              onChange={(e) => {
                const tone = e.target.value as AlarmTone;
                onUpdateSettings({ alarmTone: tone });
                soundEngine.playAlarmBurst(tone, settings.alarmVolume);
              }}
              className="w-full rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50 dark:bg-black px-3 py-2 text-xs text-zinc-950 dark:text-white"
            >
              <option value="urgent">Urgent Alarm Clock</option>
              <option value="bell">Classic Bell</option>
              <option value="chime">Bright Chime</option>
              <option value="pulse">Digital Pulse</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-500 dark:text-zinc-400 mb-1">
              Alarm Volume ({Math.round(settings.alarmVolume * 100)}%)
            </label>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={settings.alarmVolume}
              onChange={(e) => onUpdateSettings({ alarmVolume: parseFloat(e.target.value) })}
              className="w-full accent-[#FF5F00]"
            />
          </div>

          <label className="flex items-center justify-between text-xs font-medium text-zinc-600 dark:text-zinc-300 pt-4 sm:pt-0 cursor-pointer">
            <span>Alarm sound enabled</span>
            <input
              type="checkbox"
              checked={settings.alarmSoundEnabled}
              onChange={(e) => onUpdateSettings({ alarmSoundEnabled: e.target.checked })}
              className="accent-[#FF5F00] h-4 w-4"
            />
          </label>
        </div>
      </section>

      {/* 5. Appearance & Backup */}
      <section className="rounded-3xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#0A0A0A] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onUpdateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 dark:border-zinc-800 px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-zinc-900 cursor-pointer"
          >
            {settings.theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[#FF5F00]" />}
            {settings.theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
          </button>

          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 dark:border-zinc-800 px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-zinc-900 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export JSON
          </button>

          <label className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 dark:border-zinc-800 px-3.5 py-2 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-zinc-900 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Import JSON
            <input
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportBackup(file);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        <button
          type="button"
          onClick={onResetDemo}
          className="inline-flex items-center gap-1.5 rounded-xl text-xs font-semibold text-rose-500 hover:bg-rose-500/10 px-3 py-2 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Demo Tasks
        </button>
      </section>
    </div>
  );
};
