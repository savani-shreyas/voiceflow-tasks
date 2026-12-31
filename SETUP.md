# VoiceFlow Tasks — Setup Guide (Desktop + Mobile + Cloud Sync + Alarms)

All 10 requested features are built into this project:
1. **Speak in ANY language** (25+ languages built in + optional Gemini AI key for universal dialects & mixed phrasing).
2. **PC Startup Auto-Open after 1 minute** (`scripts/install-autostart.ps1` + Electron tray app).
3. **Date-based everyday tasks** (7-day date strip + interactive monthly calendar).
4. **Reminders & Alarms** (ringing alarm overlay with synthesized alarm tones + vibration + Capacitor Android exact alarms).
5. **Time ALWAYS means Reminder/Alarm** (e.g., `"save at 3 jan 2027 17:00"` automatically turns on Reminder & Alarm).
6. **Important tasks ALWAYS appear first** (pinned at top with amber highlight).
7. **Desktop + Mobile real-time Cloud Sync** (Supabase Postgres + Realtime + offline queue + QR pairing code).
8. **Modern responsive UI/UX** (dark/light mode, glass surfaces, desktop 3-pane workspace, mobile floating mic bar).
9. **Checkbox + Voice completion** (`"over task 2"`, `"complete task 2"`, `"continue task 2"`, `"amazon task 1 over"`, Hindi/Gujarati/Spanish/Arabic verbs).
10. **Dynamic auto-created Categories + Numbered Tasks** (`#1`, `#2`, `#3`...).

---

## 1. Run Locally (Web / PWA)
```powershell
npm.cmd install
node scripts/generate-icons.cjs
npm.cmd run dev
```
Open `http://localhost:5173` on your PC or open the network URL printed by Vite on your phone.

---

## 2. Connect Desktop & Mobile Everywhere (Free Supabase Cloud Sync)
1. Create a free project at https://supabase.com.
2. Open **SQL Editor → New Query**, paste the contents of `supabase/schema.sql`, and click **Run**.
3. Open **Project Settings → API** and copy:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **anon public key**
4. In **VoiceFlow Tasks → Settings → Cloud Sync**:
   - Paste both values, toggle **Cloud Sync ON**, and click **Test Connection**.
   - Click **Pull & Push Now**.
5. **Scan the QR Code** shown in Settings with your mobile phone (or tap **Copy Pairing Link** and send it to yourself) to sync both devices instantly over Wi-Fi OR mobile data!

> **Optional Universal AI Parsing:** Inside **Settings → Voice & AI**, paste a free Google AI Studio Gemini API key to parse *literally any language, dialect, or mixed sentence* (like Hinglish/Gujlish/Tanglish).

---

## 3. Desktop App (Electron) + Auto-Open 1 Minute After PC Start
Install Electron when ready (optional — the app also runs in Edge/Chrome app mode!):
```powershell
npm.cmd install -D electron
npm.cmd run build
npm.cmd run desktop
```
To make the app automatically open **1 minute after Windows startup**:
```powershell
npm.cmd run autostart:install
```
(Or toggle **Auto-Start ON** inside Settings when running inside Electron.)
To remove auto-start later:
```powershell
npm.cmd run autostart:remove
```

---

## 4. Mobile App (Android APK with True OS-Level Exact Alarms)
### Option A — Instant Mobile Install (PWA, works today!)
Host the `dist/` folder on any free HTTPS host (Netlify, Vercel, or Cloudflare Pages). Open it on Chrome (Android) or Safari (iOS) → **Add to Home Screen**.

### Option B — Native Android APK (True Alarm Clock even when phone is locked/killed)
Once Android Studio / Java JDK is installed on your PC:
```powershell
npm.cmd install -D @capacitor/cli @capacitor/android
npm.cmd run build
npx cap add android
npx cap sync android
npx cap open android
```
Inside `android/app/src/main/AndroidManifest.xml`, ensure these exact-alarm permissions are present:
```xml
<uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />
<uses-permission android:name="android.permission.USE_EXACT_ALARM" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
<uses-permission android:name="android.permission.VIBRATE" />
<uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
<uses-permission android:name="android.permission.WAKE_LOCK" />
```
Then build the APK inside Android Studio (**Build → Build APK**). Our `src/lib/mobileAlarms.ts` is already wired up with `@capacitor/local-notifications` using `allowWhileIdle: true` and a MAX-importance alarm channel!
