// H12HealthSync for iPhone. Read-only. Adds what @capgo/capacitor-health doesn't do:
//  - calendar-day totals for steps, distance, active and RESTING energy, merged across iPhone and Watch by HealthKit itself
//  - background delivery: iOS wakes the app when new readings arrive and the latest totals are saved on the phone
import Capacitor
import Foundation
import HealthKit

public final class H12HealthBackground {
    public static let shared = H12HealthBackground()
    static let changed = Notification.Name("H12HealthChanged")
    private let store = HKHealthStore()
    private var running = false
    private let flag = "h12.background"

    private static let sums: [(key: String, id: HKQuantityTypeIdentifier, unit: HKUnit)] = [
        ("st", .stepCount, .count()),
        ("km", .distanceWalkingRunning, .meterUnit(with: .kilo)),
        ("ae", .activeEnergyBurned, .kilocalorie()),
        ("be", .basalEnergyBurned, .kilocalorie()),
        ("ex", .appleExerciseTime, .minute())
    ]

    private static var file: URL? {
        guard let dir = try? FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true) else { return nil }
        return dir.appendingPathComponent("h12-health.json")
    }

    // Asked at launch, so only types that were part of the first permission request belong here.
    func needsPermission(_ done: @escaping (Bool) -> Void) {
        var types = Set<HKObjectType>()
        [HKQuantityTypeIdentifier.stepCount, .distanceWalkingRunning, .activeEnergyBurned, .basalEnergyBurned, .restingHeartRate, .heartRateVariabilitySDNN]
            .compactMap { HKObjectType.quantityType(forIdentifier: $0) }.forEach { types.insert($0) }
        if let sleep = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) { types.insert(sleep) }
        store.getRequestStatusForAuthorization(toShare: [], read: types) { status, _ in done(status == .shouldRequest) }
    }

    func totals(days: Int, _ done: @escaping (Result<[String: [String: Double]], Error>) -> Void) {
        let cal = Calendar.current
        let now = Date()
        let start = cal.date(byAdding: .day, value: -(max(1, days) - 1), to: cal.startOfDay(for: now)) ?? cal.startOfDay(for: now)
        let predicate = HKQuery.predicateForSamples(withStart: start, end: now, options: .strictStartDate)
        let lock = NSLock()
        let group = DispatchGroup()
        var out: [String: [String: Double]] = [:]
        var lastError: Error?

        for item in Self.sums {
            guard let type = HKQuantityType.quantityType(forIdentifier: item.id) else { continue }
            group.enter()
            let query = HKStatisticsCollectionQuery(quantityType: type, quantitySamplePredicate: predicate, options: .cumulativeSum, anchorDate: start, intervalComponents: DateComponents(day: 1))
            query.initialResultsHandler = { _, collection, error in
                var byDay: [String: Double] = [:]
                collection?.enumerateStatistics(from: start, to: now) { stat, _ in
                    if let value = stat.sumQuantity()?.doubleValue(for: item.unit), value > 0 {
                        let c = cal.dateComponents([.year, .month, .day], from: stat.startDate)
                        byDay[String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)] = value
                    }
                }
                lock.lock()
                if let error = error { lastError = error } else { out[item.key] = byDay }
                lock.unlock()
                group.leave()
            }
            store.execute(query)
        }
        group.notify(queue: .main) {
            if out.isEmpty, let error = lastError { done(.failure(error)) } else { done(.success(out)) }
        }
    }

    // Turned on after you allow access in the app. From then on start() runs at every launch, including background launches.
    func enable() {
        UserDefaults.standard.set(true, forKey: flag)
        start()
    }

    public func start() {
        guard !running, HKHealthStore.isHealthDataAvailable(), UserDefaults.standard.bool(forKey: flag) else { return }
        running = true
        var types: [HKSampleType] = [HKQuantityTypeIdentifier.stepCount, .activeEnergyBurned, .restingHeartRate]
            .compactMap { HKObjectType.quantityType(forIdentifier: $0) }
        if let sleep = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) { types.append(sleep) }
        for type in types {
            let query = HKObserverQuery(sampleType: type, predicate: nil) { [weak self] _, finished, error in
                guard let self = self, error == nil else { finished(); return }
                self.totals(days: 3) { result in
                    // While the phone is locked HealthKit can't be read. The last saved totals are kept.
                    if case let .success(q) = result, q.values.contains(where: { !$0.isEmpty }) { self.save(q) }
                    NotificationCenter.default.post(name: Self.changed, object: nil)
                    finished()
                }
            }
            store.execute(query)
            store.enableBackgroundDelivery(for: type, frequency: .hourly) { _, _ in }
        }
    }

    private func save(_ q: [String: [String: Double]]) {
        guard var url = Self.file, let data = try? JSONSerialization.data(withJSONObject: ["at": Date().timeIntervalSince1970 * 1000, "q": q]) else { return }
        try? data.write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? url.setResourceValues(values)
    }

    func cached() -> [String: Any] {
        guard let url = Self.file, let data = try? Data(contentsOf: url), let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return [:] }
        return obj
    }
}

@objc(H12HealthSyncPlugin)
public class H12HealthSyncPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "H12HealthSyncPlugin"
    public let jsName = "H12HealthSync"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "status", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "readTotals", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startBackground", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "cached", returnType: CAPPluginReturnPromise)
    ]
    private var observer: NSObjectProtocol?

    override public func load() {
        observer = NotificationCenter.default.addObserver(forName: H12HealthBackground.changed, object: nil, queue: .main) { [weak self] _ in
            self?.notifyListeners("changed", data: [:])
        }
    }

    deinit { if let observer = observer { NotificationCenter.default.removeObserver(observer) } }

    @objc func status(_ call: CAPPluginCall) {
        H12HealthBackground.shared.needsPermission { ask in call.resolve(["ask": ask]) }
    }

    @objc func readTotals(_ call: CAPPluginCall) {
        H12HealthBackground.shared.totals(days: call.getInt("days") ?? 7) { result in
            switch result {
            case let .success(q): call.resolve(["q": q])
            case let .failure(error): call.reject(error.localizedDescription, nil, error)
            }
        }
    }

    @objc func startBackground(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            H12HealthBackground.shared.enable()
            call.resolve(["on": true])
        }
    }

    @objc func cached(_ call: CAPPluginCall) { call.resolve(H12HealthBackground.shared.cached()) }
}
