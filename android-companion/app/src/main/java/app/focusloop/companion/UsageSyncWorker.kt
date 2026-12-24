package app.focusloop.companion

import android.app.AppOpsManager
import android.app.usage.UsageEvents
import android.app.usage.UsageStatsManager
import android.content.Context
import android.os.Build
import android.os.PowerManager
import android.os.Process
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale

data class UsageSyncPayload(
    val json: String,
    val appCount: Int,
    val totalMinutes: Int
)

class UsageSyncWorker(
    private val context: Context,
    params: WorkerParameters
) : CoroutineWorker(context, params) {

    override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val syncKey = prefs.getString(KEY_SYNC_TOKEN, "")?.trim().orEmpty()
        val endpoint = prefs.getString(KEY_ENDPOINT, DEFAULT_ENDPOINT)?.trim().orEmpty()

        if (syncKey.length < 24 || endpoint.isEmpty()) {
            return@withContext Result.success()
        }
        if (!hasUsageStatsPermission(context)) {
            return@withContext Result.failure()
        }

        val payload = buildTodayUsagePayload(context) ?: return@withContext Result.success()
        val ok = postJson(endpoint, syncKey, payload.json)
        if (ok) {
            prefs.edit().putLong(KEY_LAST_SYNC_MS, System.currentTimeMillis()).apply()
            Result.success()
        } else {
            Result.retry()
        }
    }

    companion object {
        const val PREFS_NAME = "focusloop_companion_prefs"
        const val KEY_SYNC_TOKEN = "sync_token"
        const val KEY_ENDPOINT = "sync_endpoint"
        const val KEY_LAST_SYNC_MS = "last_sync_ms"
        const val DEFAULT_SITE_URL = "https://focusloop-five.vercel.app"
        const val DEFAULT_ENDPOINT = "$DEFAULT_SITE_URL/api/wellbeing-sync"

        private val IGNORED_PREFIXES = listOf(
            "com.android.systemui",
            "com.android.launcher",
            "com.google.android.apps.nexuslauncher",
            "com.sec.android.app.launcher",
            "com.miui.home",
            "com.oplus.launcher",
            "com.oppo.launcher",
            "com.realme.launcher",
            "com.vivo.launcher",
            "com.oneplus.launcher",
            "com.huawei.android.launcher",
            "com.android.permissioncontroller",
            "com.google.android.permissioncontroller",
            "com.google.android.packageinstaller",
            "com.android.packageinstaller",
            "com.android.incallui",
            "com.google.android.inputmethod",
            "com.android.settings.intelligence",
            "app.focusloop.companion"
        )

        fun hasUsageStatsPermission(context: Context): Boolean {
            val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
            val mode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                appOps.unsafeCheckOpNoThrow(
                    AppOpsManager.OPSTR_GET_USAGE_STATS,
                    Process.myUid(),
                    context.packageName
                )
            } else {
                @Suppress("DEPRECATION")
                appOps.checkOpNoThrow(
                    AppOpsManager.OPSTR_GET_USAGE_STATS,
                    Process.myUid(),
                    context.packageName
                )
            }
            return mode == AppOpsManager.MODE_ALLOWED
        }

        /**
         * Exact local-midnight-to-now screen time calculator using UsageEvents
         * (the same event stream Google Digital Wellbeing uses).
         *
         * Fixes the common bugs of queryUsageStats(INTERVAL_DAILY):
         *  - Never pulls yesterday's UTC bucket into today
         *  - Never double-counts overlapping bucket intervals
         *  - Stops timers immediately on SCREEN_NON_INTERACTIVE / KEYGUARD_SHOWN
         *  - Counts only user-launchable foreground apps (ignores system UI/launchers)
         */
        fun buildTodayUsagePayload(context: Context): UsageSyncPayload? {
            val usageManager =
                context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
            val powerManager =
                context.getSystemService(Context.POWER_SERVICE) as PowerManager
            val pm = context.packageManager

            val cal = Calendar.getInstance().apply {
                set(Calendar.HOUR_OF_DAY, 0)
                set(Calendar.MINUTE, 0)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            val startOfDay = cal.timeInMillis
            val now = System.currentTimeMillis()

            val usageEvents = usageManager.queryEvents(startOfDay, now) ?: return null
            val event = UsageEvents.Event()

            // Per-package active foreground session start timestamp
            val activeStart = mutableMapOf<String, Long>()
            val totalMsByPkg = mutableMapOf<String, Long>()
            var lastEventPkg: String? = null
            var screenOn = true
            var keyguardActive = false

            fun closeSession(pkg: String, endTime: Long) {
                val started = activeStart.remove(pkg) ?: return
                if (endTime > started) {
                    val delta = endTime - started
                    // Ignore any absurd single-event glitch (> 12h continuous)
                    if (delta in 1L..43_200_000L) {
                        totalMsByPkg[pkg] = (totalMsByPkg[pkg] ?: 0L) + delta
                    }
                }
            }

            fun closeAllSessions(endTime: Long) {
                val openPkgs = activeStart.keys.toList()
                for (p in openPkgs) {
                    closeSession(p, endTime)
                }
                lastEventPkg = null
            }

            while (usageEvents.hasNextEvent()) {
                usageEvents.getNextEvent(event)
                val ts = event.timeStamp
                val pkg = event.packageName
                if (ts < startOfDay || ts > now) continue

                when (event.eventType) {
                    // 15 = SCREEN_INTERACTIVE
                    UsageEvents.Event.SCREEN_INTERACTIVE -> {
                        screenOn = true
                    }
                    // 16 = SCREEN_NON_INTERACTIVE -> stop counting immediately
                    UsageEvents.Event.SCREEN_NON_INTERACTIVE -> {
                        screenOn = false
                        closeAllSessions(ts)
                    }
                    // 17 = KEYGUARD_SHOWN (lock screen)
                    UsageEvents.Event.KEYGUARD_SHOWN -> {
                        keyguardActive = true
                        closeAllSessions(ts)
                    }
                    // 18 = KEYGUARD_HIDDEN (unlocked)
                    UsageEvents.Event.KEYGUARD_HIDDEN -> {
                        keyguardActive = false
                    }
                    // 1 = ACTIVITY_RESUMED / MOVE_TO_FOREGROUND
                    UsageEvents.Event.ACTIVITY_RESUMED -> {
                        if (pkg != null && screenOn && !keyguardActive) {
                            // Close previous foreground app cleanly if OS missed its pause event
                            if (lastEventPkg != null && lastEventPkg != pkg) {
                                closeSession(lastEventPkg!!, ts)
                            }
                            if (!activeStart.containsKey(pkg)) {
                                activeStart[pkg] = ts
                            }
                            lastEventPkg = pkg
                        }
                    }
                    // 2 = ACTIVITY_PAUSED / MOVE_TO_BACKGROUND, 23 = ACTIVITY_STOPPED
                    UsageEvents.Event.ACTIVITY_PAUSED,
                    UsageEvents.Event.ACTIVITY_STOPPED -> {
                        if (pkg != null) {
                            closeSession(pkg, ts)
                            if (lastEventPkg == pkg) lastEventPkg = null
                        }
                    }
                    // 26 = DEVICE_SHUTDOWN
                    UsageEvents.Event.DEVICE_SHUTDOWN -> {
                        closeAllSessions(ts)
                    }
                }
            }

            // If screen is currently on and an app is open right now, count up to `now`
            if (powerManager.isInteractive && !keyguardActive && activeStart.isNotEmpty()) {
                closeAllSessions(now)
            }

            val appsArray = JSONArray()
            var totalMinutes = 0

            val sorted = totalMsByPkg.entries.sortedByDescending { it.value }
            for ((pkg, ms) in sorted) {
                if (IGNORED_PREFIXES.any { pkg.startsWith(it) }) continue
                // Skip non-launchable background system services (Digital Wellbeing only counts user apps)
                if (pm.getLaunchIntentForPackage(pkg) == null) continue

                // Round to nearest minute (>= 30s rounds up to 1m, matches Digital Wellbeing)
                val mins = ((ms + 30_000L) / 60_000L).toInt()
                if (mins < 1) continue

                val label = try {
                    val info = pm.getApplicationInfo(pkg, 0)
                    pm.getApplicationLabel(info).toString()
                } catch (_: Exception) {
                    pkg.substringAfterLast('.')
                }

                totalMinutes += mins
                appsArray.put(
                    JSONObject().apply {
                        put("packageName", pkg)
                        put("appName", label)
                        put("minutes", mins)
                    }
                )
            }

            if (appsArray.length() == 0) return null

            val dateStr = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date(now))
            val json = JSONObject().apply {
                put("date", dateStr)
                put("source", "android_wellbeing")
                put("apps", appsArray)
            }.toString()

            return UsageSyncPayload(
                json = json,
                appCount = appsArray.length(),
                totalMinutes = totalMinutes
            )
        }

        fun postJson(endpoint: String, syncKey: String, jsonBody: String): Boolean {
            return try {
                val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 10000
                    readTimeout = 15000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=UTF-8")
                    setRequestProperty("x-focusloop-sync-key", syncKey)
                }
                conn.outputStream.use { os ->
                    os.write(jsonBody.toByteArray(Charsets.UTF_8))
                }
                val code = conn.responseCode
                conn.disconnect()
                code in 200..299
            } catch (_: Exception) {
                false
            }
        }
    }
}
