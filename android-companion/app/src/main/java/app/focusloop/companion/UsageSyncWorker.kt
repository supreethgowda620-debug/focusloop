package app.focusloop.companion

import android.app.AppOpsManager
import android.app.usage.UsageStatsManager
import android.content.Context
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
        val ok = postJson(endpoint, syncKey, payload)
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
            "com.android.settings",
            "app.focusloop.companion"
        )

        fun hasUsageStatsPermission(context: Context): Boolean {
            val appOps = context.getSystemService(Context.APP_OPS_SERVICE) as AppOpsManager
            val mode = appOps.unsafeCheckOpNoThrow(
                AppOpsManager.OPSTR_GET_USAGE_STATS,
                Process.myUid(),
                context.packageName
            )
            return mode == AppOpsManager.MODE_ALLOWED
        }

        fun buildTodayUsagePayload(context: Context): String? {
            val usageManager =
                context.getSystemService(Context.USAGE_STATS_SERVICE) as UsageStatsManager
            val pm = context.packageManager

            val cal = Calendar.getInstance().apply {
                set(Calendar.HOUR_OF_DAY, 0)
                set(Calendar.MINUTE, 0)
                set(Calendar.SECOND, 0)
                set(Calendar.MILLISECOND, 0)
            }
            val startOfDay = cal.timeInMillis
            val now = System.currentTimeMillis()

            val stats = usageManager.queryUsageStats(
                UsageStatsManager.INTERVAL_DAILY,
                startOfDay,
                now
            ) ?: return null

            val aggregatedMs = mutableMapOf<String, Long>()
            for (s in stats) {
                val pkg = s.packageName ?: continue
                if (IGNORED_PREFIXES.any { pkg.startsWith(it) }) continue
                val fg = s.totalTimeInForeground
                if (fg > 0L) {
                    aggregatedMs[pkg] = (aggregatedMs[pkg] ?: 0L) + fg
                }
            }

            val appsArray = JSONArray()
            for ((pkg, ms) in aggregatedMs.entries.sortedByDescending { it.value }) {
                val mins = (ms / 60000L).toInt()
                if (mins < 1) continue

                val label = try {
                    val info = pm.getApplicationInfo(pkg, 0)
                    pm.getApplicationLabel(info).toString()
                } catch (_: Exception) {
                    pkg.substringAfterLast('.')
                }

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
            return JSONObject().apply {
                put("date", dateStr)
                put("source", "android_wellbeing")
                put("apps", appsArray)
            }.toString()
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
