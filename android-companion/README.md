# FocusLoop Android Companion App (Automatic Digital Wellbeing Sync)

This native Kotlin Android app wraps your live FocusLoop platform (`https://focusloop-five.vercel.app`) **AND** uses Android's official **`UsageStatsManager` (Digital Wellbeing)** API to automatically read your real per-app foreground screen time every **15 minutes** and sync it directly to your Supabase account—**zero manual entry required.**

## How to Build & Install the APK (5 Minutes)

1. Open [Android Studio](https://developer.android.com/studio).
2. Click **Open** and select this `android-companion/` folder.
3. Let Gradle sync finish automatically (downloads AndroidX + WorkManager).
4. Connect your Android phone via USB (with **USB Debugging** enabled) and press **Run `▶`**, OR go to **Build → Build Bundle(s) / APK(s) → Build APK(s)** to generate `app-debug.apk` and transfer it to your phone.
5. Open **FocusLoop** on your phone:
   - Sign in with Google.
   - Go to **Settings → Automatic Digital Wellbeing & Device Auto-Sync** and copy your **Private Sync Key**.
   - Tap the floating **cyan sync button (`↻`)** in the bottom-right corner of the Android app:
     1. Tap **Grant Access** → find **FocusLoop** → toggle **Allow usage access** ON.
     2. Paste your **Sync Key**.
     3. Tap **Save & Sync Now**.

From that point on, every time you open the app and every 15 minutes in the background, FocusLoop automatically pulls today's real Digital Wellbeing usage straight into your cloud dashboard—**zero manual entry.**

## Privacy Notes
- Never uses `service_role` keys. Authenticates strictly with your per-user `x-focusloop-sync-key`.
- Reads only per-app foreground duration (`UsageStatsManager.INTERVAL_DAILY`)—no keystrokes, notifications content, messages, or screenshots.
- Automatically deduplicates repeated syncs for the same day using `source = 'android_wellbeing'`.
