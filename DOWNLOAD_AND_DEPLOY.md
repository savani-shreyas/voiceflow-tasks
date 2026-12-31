# Download & Operate Anywhere (Desktop + Mobile, No Same Wi-Fi Needed!)

## How Desktop & Mobile Sync Anywhere (4G / 5G / Any Wi-Fi)
VoiceFlow Tasks uses **Supabase Cloud Sync** over the internet — your PC and phone do **NOT** need to be on the same Wi-Fi!
1. Create a free account & project at https://supabase.com.
2. In **SQL Editor → New Query**, paste [supabase/schema.sql](supabase/schema.sql) and click **Run**.
3. Copy your **Project URL** & **anon public key** from **Project Settings → API**.
4. Open **VoiceFlow Tasks → Settings → Cloud Sync**, paste both values, switch **Cloud Sync ON**, and click **Pull & Push Now**.
5. Scan the **QR Code** shown on Desktop with your phone (or send yourself the Pairing Link). Both devices now stay synced anywhere in the world!

---

## Option 1 — Download Desktop App (Windows `.exe`)
The compiled Windows installers live inside the `release/` folder after building:
- **Installer:** `release/VoiceFlow Tasks-1.0.0-nsis.exe` (adds Desktop & Start Menu shortcuts; includes built-in **1-minute delayed PC startup** toggle right inside Settings!)
- **Portable:** `release/VoiceFlow Tasks-1.0.0-portable.exe` (no install needed — double-click to run!)

Rebuild anytime with:
```powershell
npm.cmd run dist:win
```

---

## Option 2 — Download Mobile App (Android `.apk`) — Works Without Android Studio!

### Fastest Way (2 Minutes — Instant APK via PWABuilder)
1. Drag & drop the built `dist/` folder onto https://app.netlify.com/drop (or Vercel / Cloudflare Pages) to get a free HTTPS URL like `https://your-voiceflow.netlify.app`.
2. Open that URL on your phone → **Install App** (works immediately on both **Android** & **iPhone**!).
3. To get a downloadable **`.apk`** file for Android: paste your HTTPS URL into https://www.pwabuilder.com → **Package for Stores → Android → Download APK**.

### Native Exact-Alarm APK (GitHub Actions Cloud Build — Zero SDK Needed on Your PC!)
We included a ready-to-run cloud build workflow at `.github/workflows/build-android.yml`.
1. Upload this project folder to a GitHub repository.
2. Go to the **Actions** tab → click **Build Downloadable Android APK & Windows Installer**.
3. Wait ~5 minutes → download **`VoiceFlow-Tasks-Android-APK`** (`.apk` with native `SCHEDULE_EXACT_ALARM`, `RECORD_AUDIO`, `POST_NOTIFICATIONS`, and `VIBRATE` permissions for true alarm-clock ringing even when the phone is locked!).
4. Transfer the `.apk` to your phone and install it.
