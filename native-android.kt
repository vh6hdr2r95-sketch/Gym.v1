// H12HealthSync for Android. Read-only. Adds what @capgo/capacitor-health doesn't do:
//  - calendar-day totals for steps, distance, active and RESTING energy, merged across phone and watch by Health Connect itself
//  - sleep, resting heart rate and HRV, read in the same call
//  - background sync about every 15 minutes, when Android allows it, with the latest readings saved on the phone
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
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.HeartRateVariabilityRmssdRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord
import androidx.health.connect.client.request.AggregateGroupByDurationRequest
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.Period
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import java.util.concurrent.TimeUnit
import kotlin.reflect.KClass
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private const val BACKGROUND = "android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND"
private const val PREFS = "h12-health"

internal object Totals {
    private suspend fun <T : Record> all(client: HealthConnectClient, type: KClass<T>, from: Instant): List<T> {
        val out = mutableListOf<T>(); var page: String? = null; var n = 0
        do {
            val r = client.readRecords(ReadRecordsRequest(type, TimeRangeFilter.between(from, Instant.now()), pageToken = page))
            out.addAll(r.records); page = r.pageToken
        } while (!page.isNullOrEmpty() && ++n < 60)
        return out
    }

    private fun stage(s: Int): String? = when (s) {
        SleepSessionRecord.STAGE_TYPE_DEEP -> "d"
        SleepSessionRecord.STAGE_TYPE_LIGHT -> "c"
        SleepSessionRecord.STAGE_TYPE_REM -> "r"
        SleepSessionRecord.STAGE_TYPE_SLEEPING, SleepSessionRecord.STAGE_TYPE_UNKNOWN -> "u"
        SleepSessionRecord.STAGE_TYPE_AWAKE, SleepSessionRecord.STAGE_TYPE_AWAKE_IN_BED, SleepSessionRecord.STAGE_TYPE_OUT_OF_BED -> "w"
        else -> null
    }

    // Everything the app uses. One kind of reading failing never loses the others: it is named in "miss".
    suspend fun everything(context: Context, days: Int): JSObject {
        val client = HealthConnectClient.getOrCreate(context)
        val granted = client.permissionController.getGrantedPermissions()
        fun may(type: KClass<out Record>) = granted.contains(HealthPermission.getReadPermission(type))
        val zone = ZoneId.systemDefault()
        val from = LocalDate.now().minusDays((days.coerceAtLeast(1) - 1).toLong()).atStartOfDay(zone).toInstant()
        val miss = JSArray(); var good = 0
        val out = try { read(context, days).also { good++ } } catch (e: Exception) {
            miss.put("Steps and energy"); JSObject().put("q", JSObject()).put("est", JSObject())
        }
        val q = out.getJSObject("q")!!; val est = out.getJSObject("est")!!; val src = JSObject() // getJSObject gives copies, so both are put back at the end

        // Health Connect's merged totals skip apps missing from its priority list. If that leaves nothing at all, one app's own records are used for each day, never two added together.
        suspend fun <T : Record> own(key: String, type: KClass<T>, one: (T) -> Triple<Instant, Double, String>) {
            if (!may(type) || (q.getJSObject(key)?.length() ?: 0) > 0) return
            try {
                val v = JSObject(); val who = JSObject()
                all(client, type, from).map(one).groupBy { it.first.atZone(zone).toLocalDate().toString() }.forEach { (day, l) ->
                    val app = l.groupBy { it.third }.mapValues { e -> e.value.sumOf { it.second } }.maxByOrNull { it.value }!!
                    if (app.value > 0) { v.put(day, app.value); who.put(day, JSArray().put(app.key)) }
                }
                q.put(key, v); src.put(key, who)
            } catch (e: Exception) { /* the merged totals stay as they were */ }
        }
        own("st", StepsRecord::class) { Triple(it.startTime, it.count.toDouble(), it.metadata.dataOrigin.packageName) }
        own("km", DistanceRecord::class) { Triple(it.startTime, it.distance.inKilometers, it.metadata.dataOrigin.packageName) }
        own("ae", ActiveCaloriesBurnedRecord::class) { Triple(it.startTime, it.energy.inKilocalories, it.metadata.dataOrigin.packageName) }

        fun points(key: String, rows: List<Triple<Instant, Double, String>>, last: Boolean) {
            val v = JSObject(); val who = JSObject()
            rows.sortedBy { it.first }.groupBy { it.first.atZone(zone).toLocalDate().toString() }.forEach { (day, l) ->
                // one app per day, so two apps copying the same watch are never averaged together
                val app = l.groupBy { it.third }.maxByOrNull { it.value.size }!!
                v.put(day, if (last) app.value.last().second else app.value.map { it.second }.average())
                who.put(day, JSArray().put(app.key))
            }
            q.put(key, v); src.put(key, who)
        }

        if (may(RestingHeartRateRecord::class)) try {
            points("rhr", all(client, RestingHeartRateRecord::class, from).map { Triple(it.time, it.beatsPerMinute.toDouble(), it.metadata.dataOrigin.packageName) }, true); good++
        } catch (e: Exception) { miss.put("Resting heart rate") }
        if (may(HeartRateVariabilityRmssdRecord::class)) try {
            points("hrv", all(client, HeartRateVariabilityRmssdRecord::class, from).map { Triple(it.time, it.heartRateVariabilityMillis, it.metadata.dataOrigin.packageName) }, false); good++
        } catch (e: Exception) { miss.put("Heart rate variability") }

        // Garmin and some others share heart rate but no resting heart rate. Then the lowest half-hour average of each day is used, marked as estimated.
        if (may(HeartRateRecord::class)) try {
            val month = Instant.now().minus(29, ChronoUnit.DAYS)
            val real = may(RestingHeartRateRecord::class) && client.readRecords(
                ReadRecordsRequest(RestingHeartRateRecord::class, TimeRangeFilter.between(month, Instant.now()), pageSize = 1)).records.isNotEmpty()
            if (!real) {
                val start = LocalDate.now().minusDays((days.coerceIn(1, 30) - 1).toLong()).atStartOfDay(zone).toInstant()
                val low = mutableMapOf<String, Long>(); val n = mutableMapOf<String, Int>()
                client.aggregateGroupByDuration(AggregateGroupByDurationRequest(
                    setOf(HeartRateRecord.BPM_AVG, HeartRateRecord.MEASUREMENTS_COUNT), TimeRangeFilter.between(start, Instant.now()), Duration.ofMinutes(30))).forEach { b ->
                    val bpm = b.result[HeartRateRecord.BPM_AVG]; val many = b.result[HeartRateRecord.MEASUREMENTS_COUNT] ?: 0
                    if (bpm != null && many >= 3) {
                        val day = b.startTime.atZone(zone).toLocalDate().toString()
                        n[day] = (n[day] ?: 0) + 1; low[day] = minOf(low[day] ?: bpm, bpm)
                    }
                }
                val v = JSObject(); val e = JSObject()
                low.forEach { (day, bpm) -> if (n[day]!! >= 6) { v.put(day, bpm.toDouble()); e.put(day, 1) } } // under 3 hours of wear says little
                q.put("rhr", v); est.put("rhr", e)
            }
            good++
        } catch (e: Exception) { miss.put("Heart rate") }

        val sleep = JSArray()
        if (may(SleepSessionRecord::class)) try {
            all(client, SleepSessionRecord::class, from.minus(12, ChronoUnit.HOURS)).forEach { s ->
                val app = s.metadata.dataOrigin.packageName
                fun add(g: String, a: Instant, b: Instant) { sleep.put(JSArray().put(g).put(a.toEpochMilli()).put(b.toEpochMilli()).put(app)) }
                if (s.stages.isEmpty()) add("u", s.startTime, s.endTime)
                else s.stages.forEach { x -> stage(x.stage)?.let { add(it, x.startTime, x.endTime) } }
            }
            good++
        } catch (e: Exception) { miss.put("Sleep") }
        if (good == 0) throw IllegalStateException("Health Connect could not be read")
        out.put("q", q); out.put("est", est); out.put("src", src); out.put("sleep", sleep); out.put("miss", miss); out.put("from", from.toEpochMilli())
        return out
    }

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
        val out = Totals.everything(applicationContext, 3)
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
    fun readAll(call: PluginCall) {
        scope.launch {
            try { call.resolve(withContext(Dispatchers.Default) { Totals.everything(context, call.getInt("days") ?: 3) }) } catch (e: Exception) { call.reject(e.message ?: "Health Connect could not be read", null, e) }
        }
    }

    @PluginMethod
    fun cached(call: PluginCall) {
        val saved = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("totals", null)
        call.resolve(try { if (saved == null) JSObject() else JSObject(saved) } catch (e: Exception) { JSObject() })
    }

    // Starts the background job if allowed. 15 minutes is the shortest gap Android accepts. The permission window appears only right after you connect ("ask"), never at launch.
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
        if (on) work.enqueueUniquePeriodicWork("h12-health", ExistingPeriodicWorkPolicy.UPDATE, PeriodicWorkRequestBuilder<HealthSyncWorker>(15, TimeUnit.MINUTES).build())
        else work.cancelUniqueWork("h12-health")
        call.resolve(JSObject().put("on", on))
    }
}
