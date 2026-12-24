package app.focusloop.companion

import android.annotation.SuppressLint
import android.app.AlertDialog
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.webkit.CookieManager
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.work.Constraints
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.concurrent.TimeUnit

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Color.parseColor("#0f0a0e")
        window.navigationBarColor = Color.parseColor("#0f0a0e")

        val root = FrameLayout(this).apply {
            setBackgroundColor(Color.parseColor("#0f0a0e"))
        }

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#0f0a0e"))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.useWideViewPort = true
            settings.loadWithOverviewMode = true
            settings.userAgentString = settings.userAgentString.replace("; wv", "")
            CookieManager.getInstance().setAcceptCookie(true)
            CookieManager.getInstance().setAcceptThirdPartyCookies(this, true)
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val url = request?.url?.toString() ?: return false
                    // Keep Google OAuth & FocusLoop inside the app
                    if (url.startsWith("https://focusloop-five.vercel.app") ||
                        url.contains("supabase.co") ||
                        url.contains("accounts.google.com")
                    ) {
                        return false
                    }
                    startActivity(Intent(Intent.ACTION_VIEW, request.url))
                    return true
                }
            }
        }

        root.addView(
            webView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )

        // Subtle floating sync setup button in bottom-right corner
        val syncBtn = ImageButton(this).apply {
            setImageResource(android.R.drawable.ic_menu_rotate)
            setColorFilter(Color.parseColor("#22d3ee"))
            setBackgroundColor(Color.parseColor("#CC1A0D14"))
            contentDescription = "Digital Wellbeing Auto-Sync Settings"
            setPadding(24, 24, 24, 24)
            setOnClickListener { showSyncDialog() }
        }
        root.addView(
            syncBtn,
            FrameLayout.LayoutParams(128, 128, Gravity.BOTTOM or Gravity.END).apply {
                setMargins(0, 0, 32, 48)
            }
        )

        setContentView(root)
        webView.loadUrl("${UsageSyncWorker.DEFAULT_SITE_URL}/dashboard")

        schedulePeriodicSync()
        triggerImmediateSyncIfReady()
    }

    override fun onResume() {
        super.onResume()
        triggerImmediateSyncIfReady()
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (webView.canGoBack()) {
            webView.goBack()
        } else {
            super.onBackPressed()
        }
    }

    private fun schedulePeriodicSync() {
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()
        val periodic = PeriodicWorkRequestBuilder<UsageSyncWorker>(15, TimeUnit.MINUTES)
            .setConstraints(constraints)
            .build()
        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
            "focusloop_wellbeing_sync",
            ExistingPeriodicWorkPolicy.KEEP,
            periodic
        )
    }

    private fun triggerImmediateSyncIfReady() {
        val prefs = getSharedPreferences(UsageSyncWorker.PREFS_NAME, Context.MODE_PRIVATE)
        val hasKey = (prefs.getString(UsageSyncWorker.KEY_SYNC_TOKEN, "")?.length ?: 0) >= 24
        if (hasKey && UsageSyncWorker.hasUsageStatsPermission(this)) {
            WorkManager.getInstance(this).enqueue(OneTimeWorkRequestBuilder<UsageSyncWorker>().build())
        }
    }

    private fun showSyncDialog() {
        val prefs = getSharedPreferences(UsageSyncWorker.PREFS_NAME, Context.MODE_PRIVATE)
        val currentKey = prefs.getString(UsageSyncWorker.KEY_SYNC_TOKEN, "") ?: ""
        val granted = UsageSyncWorker.hasUsageStatsPermission(this)

        val layout = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(52, 32, 52, 16)
        }

        val statusTv = TextView(this).apply {
            text = if (granted) {
                "Usage Access: GRANTED (reading Digital Wellbeing automatically)"
            } else {
                "Usage Access: NOT GRANTED — tap 'Grant Access' below"
            }
            setPadding(0, 0, 0, 20)
        }
        val keyInput = EditText(this).apply {
            hint = "Paste Sync Key from FocusLoop → Settings"
            setText(currentKey)
        }
        layout.addView(statusTv)
        layout.addView(keyInput)

        AlertDialog.Builder(this)
            .setTitle("Auto Screen-Time Sync")
            .setView(layout)
            .setPositiveButton("Save & Sync Now") { _, _ ->
                val newKey = keyInput.text.toString().trim()
                prefs.edit()
                    .putString(UsageSyncWorker.KEY_SYNC_TOKEN, newKey)
                    .putString(UsageSyncWorker.KEY_ENDPOINT, UsageSyncWorker.DEFAULT_ENDPOINT)
                    .apply()
                runManualSync(newKey)
            }
            .setNeutralButton("Grant Access") { _, _ ->
                startActivity(Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS))
            }
            .setNegativeButton("Close", null)
            .show()
    }

    private fun runManualSync(syncKey: String) {
        if (!UsageSyncWorker.hasUsageStatsPermission(this)) {
            Toast.makeText(this, "Grant Usage Access first!", Toast.LENGTH_LONG).show()
            return
        }
        if (syncKey.length < 24) {
            Toast.makeText(this, "Paste your valid Sync Key from Settings.", Toast.LENGTH_LONG).show()
            return
        }
        CoroutineScope(Dispatchers.IO).launch {
            val payload = UsageSyncWorker.buildTodayUsagePayload(this@MainActivity)
            val ok = payload != null && UsageSyncWorker.postJson(
                UsageSyncWorker.DEFAULT_ENDPOINT,
                syncKey,
                payload.json
            )
            withContext(Dispatchers.Main) {
                if (ok && payload != null) {
                    val hrs = payload.totalMinutes / 60
                    val rem = payload.totalMinutes % 60
                    val label = if (hrs > 0) "${hrs}h ${rem}m" else "${rem}m"
                    Toast.makeText(
                        this@MainActivity,
                        "Synced ${payload.appCount} apps ($label today)!",
                        Toast.LENGTH_LONG
                    ).show()
                    webView.loadUrl("${UsageSyncWorker.DEFAULT_SITE_URL}/screentime")
                } else {
                    Toast.makeText(
                        this@MainActivity,
                        "Sync failed — check key & internet connection.",
                        Toast.LENGTH_LONG
                    ).show()
                }
            }
        }
    }
}
