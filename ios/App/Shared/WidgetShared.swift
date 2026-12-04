import Foundation

// What the app and its widget share (batch b7). Compiled into both targets: the app (TinyCoachNativePlugin writes the
// snapshot and applies the check-ins) and the widget extension (it reads the snapshot and saves check-ins).
//
// Everything lives in one folder of the App Group container (`TCAppGroup` in each Info.plist, from the TC_APP_GROUP
// build setting), kept out of iCloud backups because the app makes all of it again:
// - snapshot.json: what the widget shows, written by the app (src/native/widget/snapshot.ts is the one place its rules
//   live; the widget only displays it);
// - pending/<id>.json: one file per tap on the widget's check button, until the app applies it. One file per tap means
//   the app and the widget never rewrite the same file, so they can't race.
// Nothing here leaves the phone.

enum TinyCoachShared {
    /// The App Group both targets belong to (nil in a build without one, e.g. an unsigned simulator build).
    static var appGroup: String? {
        guard let id = Bundle.main.object(forInfoDictionaryKey: "TCAppGroup") as? String,
              !id.isEmpty, !id.contains("$(") else { return nil }
        return id
    }

    /// The shared folder, made on first use.
    static func folder() -> URL? {
        guard let id = appGroup,
              let base = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: id) else { return nil }
        var dir = base.appendingPathComponent("TinyCoachWidget", isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        } catch {
            return nil
        }
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? dir.setResourceValues(values)
        return dir
    }

    static var snapshotURL: URL? { folder()?.appendingPathComponent("snapshot.json") }

    static func pendingFolder() -> URL? {
        guard let dir = folder()?.appendingPathComponent("pending", isDirectory: true) else { return nil }
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    /// Files are written whole (atomically), and stay readable while the phone is locked after its first unlock, so
    /// the widget can draw on the Lock Screen.
    static let writeOptions: Data.WritingOptions = [.atomic, .completeFileProtectionUntilFirstUserAuthentication]
}

// MARK: - The snapshot (keys as in src/native/widget/snapshot.ts)

struct WidgetStep: Codable, Hashable {
    let habitId: String
    let title: String
    let tiny: Bool
}

struct WidgetEntryData: Codable {
    /// From this moment (epoch ms).
    let at: Double
    let day: String
    /// "awake", "asleep" or "out".
    let state: String
    let steps: [WidgetStep]
    let more: Int
    let done: Int
    let total: Int
    let rest: Bool
}

struct WidgetSnapshot: Codable {
    static let version = 1

    let v: Int
    let name: String
    /// 0–5: the portrait `form-<n>` in the widget's asset catalog.
    let form: Int
    let formName: String
    let day: String
    let state: String
    let next: WidgetStep?
    let entries: [WidgetEntryData]
    /// After this (epoch ms) the widget stops following the day and asks for the app.
    let until: Double
    let writtenAt: Double
}

enum SnapshotFile {
    /// The app's latest snapshot (nil before onboarding, after Delete all data, or if it can't be read).
    static func read() -> WidgetSnapshot? {
        guard let url = TinyCoachShared.snapshotURL, let data = try? Data(contentsOf: url),
              let snapshot = try? JSONDecoder().decode(WidgetSnapshot.self, from: data),
              snapshot.v == WidgetSnapshot.version else { return nil }
        return snapshot
    }

    /// The JSON exactly as the app wrote it (the app's QA hook reads it back).
    static func readText() -> String? {
        guard let url = TinyCoachShared.snapshotURL, let data = try? Data(contentsOf: url) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    /// Save the app's snapshot (nil removes it).
    static func write(_ json: String?) throws {
        guard let url = TinyCoachShared.snapshotURL else { return }
        guard let json else {
            try? FileManager.default.removeItem(at: url)
            return
        }
        try Data(json.utf8).write(to: url, options: TinyCoachShared.writeOptions)
    }
}

// MARK: - Check-ins from the widget

struct PendingCheck: Codable, Hashable {
    let id: String
    let habitId: String
    /// The logical day the widget showed the step for.
    let day: String
    let tiny: Bool
    /// When the button was tapped (epoch ms).
    let at: Double
}

enum PendingChecks {
    /// An id is a file name: letters, digits and dashes only (never a path).
    static func isSafeId(_ id: String) -> Bool {
        !id.isEmpty && id.count <= 64 && id.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") }
    }

    /// Every check-in waiting for the app (a file that can't be read is skipped).
    static func all() -> [PendingCheck] {
        guard let dir = TinyCoachShared.pendingFolder(),
              let files = try? FileManager.default.contentsOfDirectory(at: dir, includingPropertiesForKeys: nil) else { return [] }
        let decoder = JSONDecoder()
        return files
            .filter { $0.pathExtension == "json" }
            .compactMap { url in (try? Data(contentsOf: url)).flatMap { try? decoder.decode(PendingCheck.self, from: $0) } }
            .sorted { $0.at < $1.at }
    }

    /// The widget's check button: one new file.
    @discardableResult
    static func add(habitId: String, day: String, tiny: Bool, at date: Date = Date()) -> Bool {
        guard let dir = TinyCoachShared.pendingFolder() else { return false }
        let check = PendingCheck(id: UUID().uuidString, habitId: habitId, day: day, tiny: tiny, at: (date.timeIntervalSince1970 * 1000).rounded())
        guard let data = try? JSONEncoder().encode(check) else { return false }
        do {
            try data.write(to: dir.appendingPathComponent("\(check.id).json"), options: TinyCoachShared.writeOptions)
            return true
        } catch {
            return false
        }
    }

    /// The app applied these (or can't use them): their files go.
    static func remove(ids: [String]) {
        guard let dir = TinyCoachShared.pendingFolder() else { return }
        for id in ids where isSafeId(id) {
            try? FileManager.default.removeItem(at: dir.appendingPathComponent("\(id).json"))
        }
    }
}

enum WidgetData {
    /// Delete all data: the snapshot and every waiting check-in.
    static func eraseAll() {
        guard let dir = TinyCoachShared.folder() else { return }
        try? FileManager.default.removeItem(at: dir)
    }
}
