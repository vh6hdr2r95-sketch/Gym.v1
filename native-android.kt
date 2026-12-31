// H12HealthSync for Android. Read-only. Adds what @capgo/capacitor-health doesn't do:
//  - calendar-day totals for steps, distance, active and RESTING energy, merged across phone and watch by Health Connect itself
//  - background sync about once an hour, when Android allows it, with the latest totals saved on the phone
package app.h12.healthsync

import android.content.Context
import androidx.activity.result.ActivityResult
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.aggregate.AggregateMetric
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.BasalMetabolicRateRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.Period
import java.time.temporal.ChronoUnit
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

private const val BACKGROUND = "android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND"
private const val PREFS = "h12-health"

internal object Totals {
    suspend fun read(context: Context, days: Int): JSObject {
        val client = HealthConnectClient.getOrCreate(context)
        val granted = client.permissionController.getGrantedPermissions()
        fun may(p: String) = granted.contains(p)
        val steps = may(HealthPermission.getReadPermission(StepsRecord::class))
        val distance = may(HealthPermission.getReadPermission(DistanceRecord::class))
        val active = may(HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class))
        val total = may(HealthPermission.getReadPermission(TotalCaloriesBurnedRecord::class))
        val basal = may(HealthPermission.getReadPermission(BasalMetabolicRateRecord::class))
        val metrics = mutableSetOf<AggregateMetric<*>>()
        if (steps) metrics.add(StepsRecord.COUNT_TOTAL)
        if (distance) metrics.add(DistanceRecord.DISTANCE_TOTAL)
        if (active) metrics.add(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL)
        if (total) metrics.add(TotalCaloriesBurnedRecord.ENERGY_TOTAL)
        if (basal) metrics.add(BasalMetabolicRateRecord.BASAL_CALORIES_TOTAL)

        val st = JSObject(); val km = JSObject(); val ae = JSObject(); val be = JSObject(); val aeEst = JSObject()
        if (metrics.isNotEmpty()) {
            // Without a real resting-rate reading Health Connect fills in a generic one. That isn't a measurement, so it isn't passed on.
            val realBasal = basal && client.readRecords(
                ReadRecordsRequest(BasalMetabolicRateRecord::class, TimeRangeFilter.between(Instant.now().minus(29, ChronoUnit.DAYS), Instant.now()), pageSize = 1)
            ).records.isNotEmpty()
            val start = LocalDate.now().minusDays((days.coerceAtLeast(1) - 1).toLong()).atStartOfDay()
            val rows = client.aggregateGroupByPeriod(
                AggregateGroupByPeriodRequest(metrics, TimeRangeFilter.between(start, LocalDateTime.now()), Period.ofDays(1))
            )
            for (row in rows) {
                val day = row.startTime.toLocalDate().toString()
                val r = row.result
                if (steps) r[StepsRecord.COUNT_TOTAL]?.let { if (it > 0) st.put(day, it) }
                if (distance) r[DistanceRecord.DISTANCE_TOTAL]?.inKilometers?.let { if (it > 0) km.put(day, it) }
                val rest = if (basal) r[BasalMetabolicRateRecord.BASAL_CALORIES_TOTAL]?.inKilocalories else null
                if (realBasal && rest != null && rest > 0) be.put(day, rest)
                val act = if (active) r[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.inKilocalories else null
                if (act != null && act > 0) {
                    ae.put(day, act)
                } else if (total && rest != null) {
                    // Some watches save only a daily total. Active is then total minus resting, and is marked as estimated.
                    val all = r[TotalCaloriesBurnedRecord.ENERGY_TOTAL]?.inKilocalories
                    if (all != null && all - rest > 1) { ae.put(day, all - rest); aeEst.put(day, 1) }
                }
            }
        }
        val q = JSObject(); q.put("st", st); q.put("km", km); q.put("ae", ae); q.put("be", be)
        val est = JSObject(); est.put("ae", aeEst)
        val out = JSObject(); out.put("q", q); out.put("est", est)
        return out
    }
}

class HealthSyncWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
    override suspend fun doWork(): Result = try {
        val out = Totals.read(applicationContext, 3)
        out.put("at", System.currentTimeMillis())
        applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("totals", out.toString()).apply()
        Result.success()
    } catch (e: Exception) {
        Result.success() // the last saved totals are kept and the next run tries again
    }
}

@CapacitorPlugin(name = "H12HealthSync")
class H12HealthSyncPlugin : Plugin() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val contract = PermissionController.createRequestPermissionResultContract()

    override fun handleOnDestroy() {
        scope.cancel()
        super.handleOnDestroy()
    }

    @PluginMethod
    fun readTotals(call: PluginCall) {
        scope.launch {
            try { call.resolve(Totals.read(context, call.getInt("days") ?: 7)) } catch (e: Exception) { call.reject(e.message ?: "Health Connect could not be read", null, e) }
        }
    }

    @PluginMethod
    fun cached(call: PluginCall) {
        val saved = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("totals", null)
        call.resolve(try { if (saved == null) JSObject() else JSObject(saved) } catch (e: Exception) { JSObject() })
    }

    // Starts the hourly job if allowed. The permission window appears only right after you connect ("ask"), never at launch.
    @PluginMethod
    fun startBackground(call: PluginCall) {
        scope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(context)
                val can = client.features.getFeatureStatus(HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_IN_BACKGROUND) == HealthConnectFeatures.FEATURE_STATUS_AVAILABLE
                if (!can) { finish(call, false); return@launch }
                if (client.permissionController.getGrantedPermissions().contains(BACKGROUND)) { finish(call, true); return@launch }
                if (call.getBoolean("ask") == true) startActivityForResult(call, contract.createIntent(context, setOf(BACKGROUND)), "backgroundResult") else finish(call, false)
            } catch (e: Exception) { finish(call, false) }
        }
    }

    @ActivityCallback
    private fun backgroundResult(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        scope.launch {
            val ok = try { HealthConnectClient.getOrCreate(context).permissionController.getGrantedPermissions().contains(BACKGROUND) } catch (e: Exception) { false }
            finish(call, ok)
        }
    }

    private fun finish(call: PluginCall, on: Boolean) {
        val work = WorkManager.getInstance(context)
        if (on) work.enqueueUniquePeriodicWork("h12-health", ExistingPeriodicWorkPolicy.KEEP, PeriodicWorkRequestBuilder<HealthSyncWorker>(1, TimeUnit.HOURS).build())
        else work.cancelUniqueWork("h12-health")
        call.resolve(JSObject().put("on", on))
    }
}
