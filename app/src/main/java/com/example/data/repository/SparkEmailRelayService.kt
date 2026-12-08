package com.example.data.repository

import android.util.Log
import com.example.data.model.ContentCreatorConstants
import com.example.data.model.SparkEmailRelayConfig
import com.example.data.model.SparkEmailRelayResult
import com.example.util.StudioContactDetails
import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

/**
 * Spark-Free (₹0) Email Relay Service for Android.
 *
 * Connects Android app events to the Admin's Google Apps Script Web App (`EmailRelay.gs`)
 * configured in Firestore `studioConfig/emailRelay`.
 *
 * SECURITY GUARANTEES:
 * - Zero Gmail passwords, SMTP credentials, or shared API keys stored in the APK.
 * - Strict URL allowlist (`https://script.google.com/macros/s/<id>/exec`).
 * - Every request carries the caller's live Firebase Auth ID Token, verified server-side by Apps Script.
 * - Non-blocking fire-and-forget dispatch so bookings/registrations never fail if relay is off.
 */
class SparkEmailRelayService(
    private val db: FirebaseFirestore
) {
    private val relayScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    @Volatile
    private var cachedConfig: SparkEmailRelayConfig? = null

    @Volatile
    private var cachedAtMs: Long = 0L

    suspend fun fetchRelayConfig(forceRefresh: Boolean = false): SparkEmailRelayConfig {
        val now = System.currentTimeMillis()
        val cached = cachedConfig
        if (!forceRefresh && cached != null && (now - cachedAtMs) < CACHE_TTL_MS) {
            return cached
        }
        return try {
            val snap = db.collection(ContentCreatorConstants.COLLECTION_STUDIO_CONFIG)
                .document(ContentCreatorConstants.DOC_EMAIL_RELAY)
                .get()
                .await()
            val config = if (snap.exists()) {
                val rawUrl = snap.getString("relayUrl")?.trim().orEmpty()
                val validUrl = if (ContentCreatorConstants.APPS_SCRIPT_URL_REGEX.matches(rawUrl)) rawUrl else ""
                SparkEmailRelayConfig(
                    enabled = (snap.getBoolean("enabled") == true) && validUrl.isNotEmpty(),
                    relayUrl = validUrl,
                    notifyAdminOnNew = snap.getBoolean("notifyAdminOnNew") != false,
                    notifyCreatorOnReg = snap.getBoolean("notifyCreatorOnReg") != false,
                    notifyModelStatus = snap.getBoolean("notifyModelStatus") != false,
                    notifyWeddingBooking = snap.getBoolean("notifyWeddingBooking") != false,
                    notifyProHiring = snap.getBoolean("notifyProHiring") != false,
                    notifyPayments = snap.getBoolean("notifyPayments") != false,
                    notifyCreatorBookingStatus = snap.getBoolean("notifyCreatorBookingStatus") != false
                )
            } else {
                SparkEmailRelayConfig()
            }
            cachedConfig = config
            cachedAtMs = now
            config
        } catch (e: Exception) {
            Log.w(TAG, "Unable to fetch emailRelay config: ${e.message}")
            cached ?: SparkEmailRelayConfig()
        }
    }

    suspend fun saveRelayConfig(config: SparkEmailRelayConfig): Result<SparkEmailRelayConfig> {
        val cleanUrl = config.relayUrl.trim()
        if (!ContentCreatorConstants.isValidAppsScriptUrl(cleanUrl)) {
            return Result.failure(
                IllegalArgumentException("Relay URL must match https://script.google.com/macros/s/.../exec")
            )
        }
        val normalized = config.copy(
            enabled = config.enabled && cleanUrl.isNotEmpty(),
            relayUrl = cleanUrl
        )
        return try {
            val adminEmail = Firebase.auth.currentUser?.email?.trim()?.lowercase()
                ?: StudioContactDetails.ADMIN_EMAIL
            val payload = hashMapOf<String, Any>(
                "enabled" to normalized.enabled,
                "relayUrl" to normalized.relayUrl,
                "notifyAdminOnNew" to normalized.notifyAdminOnNew,
                "notifyCreatorOnReg" to normalized.notifyCreatorOnReg,
                "notifyModelStatus" to normalized.notifyModelStatus,
                "notifyWeddingBooking" to normalized.notifyWeddingBooking,
                "notifyProHiring" to normalized.notifyProHiring,
                "notifyPayments" to normalized.notifyPayments,
                "notifyCreatorBookingStatus" to normalized.notifyCreatorBookingStatus,
                "updatedByEmail" to adminEmail,
                "updatedAt" to FieldValue.serverTimestamp()
            )
            db.collection(ContentCreatorConstants.COLLECTION_STUDIO_CONFIG)
                .document(ContentCreatorConstants.DOC_EMAIL_RELAY)
                .set(payload)
                .await()
            cachedConfig = normalized
            cachedAtMs = System.currentTimeMillis()
            Result.success(normalized)
        } catch (e: Exception) {
            Result.failure(e)
        }
    }

    fun triggerAsync(eventType: String, docId: String) {
        if (eventType.isBlank() || docId.isBlank()) return
        relayScope.launch {
            runCatching {
                dispatchEvent(eventType = eventType, docId = docId, forceRefreshConfig = false)
            }.onFailure { err ->
                Log.w(TAG, "Non-blocking relay error for $eventType/$docId: ${err.message}")
            }
        }
    }

    suspend fun sendAdminTestEmail(): SparkEmailRelayResult {
        return dispatchEvent(
            eventType = EVENT_ADMIN_TEST,
            docId = "admin_test",
            forceRefreshConfig = true,
            forceRefreshToken = true
        )
    }

    suspend fun dispatchEvent(
        eventType: String,
        docId: String,
        forceRefreshConfig: Boolean = false,
        forceRefreshToken: Boolean = false
    ): SparkEmailRelayResult = withContext(Dispatchers.IO) {
        val config = fetchRelayConfig(forceRefresh = forceRefreshConfig)
        if (!isEventEnabled(config, eventType)) {
            return@withContext SparkEmailRelayResult(
                ok = false,
                skipped = true,
                reason = "relay_disabled_or_unconfigured",
                message = "Configure and enable your Apps Script Web App URL in Admin Dashboard."
            )
        }

        val currentUser = Firebase.auth.currentUser
            ?: return@withContext SparkEmailRelayResult(ok = false, skipped = true, reason = "not_signed_in")

        val idToken = runCatching {
            currentUser.getIdToken(forceRefreshToken).await()?.token.orEmpty()
        }.getOrDefault("")

        if (idToken.isBlank()) {
            return@withContext SparkEmailRelayResult(ok = false, skipped = true, reason = "missing_id_token")
        }

        val bodyJson = JSONObject().apply {
            put("eventType", eventType)
            put("docId", docId.trim())
            put("idToken", idToken)
        }.toString()

        try {
            val responseText = postWithAppsScriptRedirect(config.relayUrl, bodyJson)
            parseRelayResponse(responseText)
        } catch (e: SecurityException) {
            SparkEmailRelayResult(
                ok = false,
                reason = "blocked_untrusted_redirect",
                message = e.message?.take(160) ?: "Blocked redirect outside trusted Google Apps Script hosts."
            )
        } catch (e: Exception) {
            SparkEmailRelayResult(
                ok = false,
                reason = "network_error",
                message = e.message?.take(160) ?: "Unable to reach Google Apps Script relay."
            )
        }
    }

    private fun isEventEnabled(cfg: SparkEmailRelayConfig, eventType: String): Boolean {
        if (!cfg.isActive) return false
        return when (eventType) {
            EVENT_NEW_BOOKING, EVENT_NEW_MODEL, EVENT_CREATOR_BOOKING_CREATED -> cfg.notifyAdminOnNew
            EVENT_CREATOR_REGISTERED -> cfg.notifyCreatorOnReg || cfg.notifyAdminOnNew
            EVENT_MODEL_STATUS_CHANGED -> cfg.notifyModelStatus
            EVENT_BOOKING_STATUS_CHANGED -> cfg.notifyWeddingBooking
            EVENT_PRO_HIRING_CREATED, EVENT_OUTSOURCING_CREATED -> cfg.notifyProHiring
            EVENT_PAYMENT_SUBMITTED, EVENT_PAYMENT_STATUS_CHANGED -> cfg.notifyPayments
            EVENT_CREATOR_BOOKING_STATUS_CHANGED -> cfg.notifyCreatorBookingStatus
            EVENT_ADMIN_TEST -> true
            else -> false
        }
    }

    /**
     * Google Apps Script Web Apps respond to POST with HTTP 302 pointing to a temporary
     * `script.googleusercontent.com` GET URL that returns the JSON body.
     * Redirects are strictly restricted to trusted HTTPS Google Apps Script hosts only.
     */
    private fun postWithAppsScriptRedirect(relayUrl: String, jsonBody: String): String {
        if (!ContentCreatorConstants.APPS_SCRIPT_URL_REGEX.matches(relayUrl)) {
            throw SecurityException("Untrusted email relay endpoint blocked.")
        }
        val conn = (URL(relayUrl).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            instanceFollowRedirects = false
            connectTimeout = 12_000
            readTimeout = 15_000
            doOutput = true
            setRequestProperty("Content-Type", "text/plain; charset=UTF-8")
            setRequestProperty("Accept", "application/json")
        }
        try {
            OutputStreamWriter(conn.outputStream, Charsets.UTF_8).use { writer ->
                writer.write(jsonBody)
                writer.flush()
            }
            val code = conn.responseCode
            if (code in 301..303 || code == 307 || code == 308) {
                val redirectUrl = conn.getHeaderField("Location").orEmpty().trim()
                conn.disconnect()
                if (!isAllowedAppsScriptRedirectUrl(redirectUrl)) {
                    throw SecurityException("Blocked redirect outside trusted Google Apps Script hosts.")
                }
                return readGetResponse(redirectUrl, maxRedirects = 2)
            }
            return readStream(conn)
        } finally {
            conn.disconnect()
        }
    }

    private fun readGetResponse(targetUrl: String, maxRedirects: Int = 2): String {
        var currentUrl = targetUrl
        var remainingHops = maxRedirects
        while (true) {
            if (!isAllowedAppsScriptRedirectUrl(currentUrl)) {
                throw SecurityException("Blocked GET target outside trusted Google Apps Script hosts.")
            }
            val conn = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                instanceFollowRedirects = false
                connectTimeout = 12_000
                readTimeout = 15_000
                setRequestProperty("Accept", "application/json")
            }
            try {
                val code = conn.responseCode
                if ((code in 301..303 || code == 307 || code == 308) && remainingHops > 0) {
                    val nextUrl = conn.getHeaderField("Location").orEmpty().trim()
                    remainingHops -= 1
                    currentUrl = nextUrl
                    continue
                }
                return readStream(conn)
            } finally {
                conn.disconnect()
            }
        }
    }

    private fun isAllowedAppsScriptRedirectUrl(rawUrl: String): Boolean {
        if (rawUrl.isBlank()) return false
        return runCatching {
            val parsed = URL(rawUrl)
            parsed.protocol.equals("https", ignoreCase = true) &&
                parsed.host.lowercase() in ALLOWED_APPS_SCRIPT_REDIRECT_HOSTS &&
                (parsed.port == -1 || parsed.port == 443)
        }.getOrDefault(false)
    }

    private fun readStream(conn: HttpURLConnection): String {
        val stream = if (conn.responseCode in 200..299) conn.inputStream else conn.errorStream
            ?: return ""
        return BufferedReader(InputStreamReader(stream, Charsets.UTF_8)).use { it.readText() }
    }

    private fun parseRelayResponse(raw: String): SparkEmailRelayResult {
        if (raw.isBlank()) {
            return SparkEmailRelayResult(ok = false, reason = "empty_response")
        }
        return try {
            val json = JSONObject(raw)
            SparkEmailRelayResult(
                ok = json.optBoolean("ok", false),
                sent = json.optBoolean("sent", false),
                skipped = json.optBoolean("skipped", false),
                reason = json.optString("reason", ""),
                remainingDailyQuota = if (json.has("remainingDailyQuota")) json.optInt("remainingDailyQuota") else null,
                message = json.optString("message", "")
            )
        } catch (_: Exception) {
            SparkEmailRelayResult(ok = false, reason = "invalid_json", message = raw.take(140))
        }
    }

    companion object {
        private const val TAG = "SparkEmailRelay"
        private const val CACHE_TTL_MS = 60_000L
        private val ALLOWED_APPS_SCRIPT_REDIRECT_HOSTS = setOf(
            "script.google.com",
            "script.googleusercontent.com"
        )

        const val EVENT_NEW_BOOKING = "new_booking"
        const val EVENT_BOOKING_STATUS_CHANGED = "booking_status_changed"
        const val EVENT_NEW_MODEL = "new_model_application"
        const val EVENT_MODEL_STATUS_CHANGED = "model_status_changed"
        const val EVENT_CREATOR_REGISTERED = "creator_registered"
        const val EVENT_CREATOR_BOOKING_CREATED = "creator_booking_created"
        const val EVENT_CREATOR_BOOKING_STATUS_CHANGED = "creator_booking_status_changed"
        const val EVENT_PRO_HIRING_CREATED = "professional_hiring_created"
        const val EVENT_OUTSOURCING_CREATED = "outsourcing_request_created"
        const val EVENT_PAYMENT_SUBMITTED = "payment_submitted"
        const val EVENT_PAYMENT_STATUS_CHANGED = "payment_status_changed"
        const val EVENT_ADMIN_TEST = "admin_test_email"
    }
}
