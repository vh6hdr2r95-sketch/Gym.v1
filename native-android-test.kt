// Runs on an Android emulator in GitHub (see .github/workflows/android.yml). It puts made-up readings into Health Connect, then checks the app's own code reads them back.
// Never part of the app people install.
package app.h12.healthsync

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.HeartRateVariabilityRmssdRecord
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.time.TimeRangeFilter
import androidx.health.connect.client.units.Energy
import androidx.health.connect.client.units.Length
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.work.ListenableWorker
import androidx.work.testing.TestListenableWorkerBuilder
import com.getcapacitor.JSObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class HealthSyncTest {
    private val context: Context = InstrumentationRegistry.getInstrumentation().context
    private val zone = ZoneId.systemDefault()
    private val day = LocalDate.now().minusDays(1)
    private fun at(h: Int, m: Int = 0): Instant = day.atTime(h, m).atZone(zone).toInstant()
    private fun off(i: Instant) = zone.rules.getOffset(i)
    private val meta get() = Metadata.manualEntry()

    @Test
    fun readsWhatOtherAppsSave() = runBlocking {
        val hc = HealthConnectClient.getOrCreate(context)
        val all = TimeRangeFilter.between(Instant.now().minusSeconds(864000), Instant.now())
        listOf(StepsRecord::class, DistanceRecord::class, ActiveCaloriesBurnedRecord::class, HeartRateRecord::class, RestingHeartRateRecord::class, HeartRateVariabilityRmssdRecord::class, SleepSessionRecord::class).forEach { hc.deleteRecords(it, all) }
        fun beats(h: Int, bpm: Long) = HeartRateRecord(at(h), off(at(h)), at(h, 29), off(at(h)), (0..28 step 2).map { HeartRateRecord.Sample(at(h, it), bpm) }, meta)
        hc.insertRecords(listOf(
            StepsRecord(at(9), off(at(9)), at(10), off(at(10)), 4200, meta),
            StepsRecord(at(15), off(at(15)), at(16), off(at(16)), 3100, meta),
            DistanceRecord(at(9), off(at(9)), at(10), off(at(10)), Length.kilometers(3.5), meta),
            ActiveCaloriesBurnedRecord(at(9), off(at(9)), at(10), off(at(10)), Energy.kilocalories(310.0), meta),
            HeartRateVariabilityRmssdRecord(at(4), off(at(4)), 42.0, meta),
            HeartRateVariabilityRmssdRecord(at(5), off(at(5)), 48.0, meta),
            SleepSessionRecord(at(0, 30), off(at(0)), at(7, 30), off(at(7)), meta, stages = listOf(
                SleepSessionRecord.Stage(at(0, 30), at(3), SleepSessionRecord.STAGE_TYPE_LIGHT),
                SleepSessionRecord.Stage(at(3), at(5), SleepSessionRecord.STAGE_TYPE_DEEP),
                SleepSessionRecord.Stage(at(5), at(7, 30), SleepSessionRecord.STAGE_TYPE_REM))),
            beats(1, 60), beats(2, 55), beats(3, 51), beats(4, 53), beats(9, 110), beats(12, 75), beats(15, 120)
        ))
        // like a Garmin: heart rate but no resting heart rate
        var r = Totals.everything(context, 3)
        val d = day.toString()
        println("H12 read: $r"); android.util.Log.i("H12TEST", "read $r raw steps " + hc.readRecords(androidx.health.connect.client.request.ReadRecordsRequest(StepsRecord::class, all)).records.size + " granted " + hc.permissionController.getGrantedPermissions())
        val q = r.getJSObject("q")!!
        fun v(o: JSObject, k: String) = o.getJSObject(k)!!.getDouble(d)
        assertEquals(7300.0, v(q, "st"), 0.5)
        assertEquals(3.5, v(q, "km"), 0.01)
        assertEquals(310.0, v(q, "ae"), 0.5)
        assertEquals(45.0, v(q, "hrv"), 0.1)
        assertEquals(51.0, v(q, "rhr"), 0.5)
        assertTrue("estimate is marked", r.getJSObject("est")!!.getJSObject("rhr")!!.has(d))
        assertEquals(3, r.getJSONArray("sleep").length())
        assertEquals("nothing failed: " + r.getJSONArray("miss"), 0, r.getJSONArray("miss").length())

        // a real resting heart rate replaces the estimate
        hc.insertRecords(listOf(RestingHeartRateRecord(at(7), off(at(7)), 49, meta)))
        r = Totals.everything(context, 3)
        assertEquals(49.0, v(r.getJSObject("q")!!, "rhr"), 0.1)
        assertFalse(r.getJSObject("est")!!.has("rhr"))

        // the background job saves the same readings for the next time the app opens
        val done = TestListenableWorkerBuilder<HealthSyncWorker>(context).build().doWork()
        assertEquals(ListenableWorker.Result.success(), done)
        val saved = JSObject(context.getSharedPreferences("h12-health", Context.MODE_PRIVATE).getString("totals", "{}")!!)
        assertEquals(7300.0, v(saved.getJSObject("q")!!, "st"), 0.5)
        assertEquals(3, saved.getJSONArray("sleep").length())
    }
}
