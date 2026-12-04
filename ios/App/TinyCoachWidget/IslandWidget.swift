import SwiftUI
import WidgetKit

// The widget's timeline (batch b7). The app works everything out (src/native/widget/snapshot.ts) and writes a snapshot
// with one entry per moment the face changes, for the next two days; this file only turns those entries into WidgetKit
// entries, hiding the steps already checked on the widget itself (they wait in the App Group until the app applies
// them). Past the snapshot's `until`, or before the app has written one, the widget shows a calm face that points to
// the app instead of guessing.

/// What the widget shows at one moment.
struct IslandFace {
    enum Kind {
        /// No snapshot yet (before onboarding, or after Delete all data).
        case welcome
        /// The snapshot is older than its `until`: the app hasn't been opened for a while.
        case stale
        /// A normal day.
        case day
    }

    let kind: Kind
    let name: String
    let form: Int
    let formName: String
    /// "awake", "asleep" or "out".
    let state: String
    let day: String
    let next: WidgetStep?
    let rest: Bool
    let done: Int
    let total: Int
    /// Every listed step was checked on the widget, and more are open in the app.
    let moreInApp: Bool

    static let welcome = IslandFace(kind: .welcome, name: "Tiny Coach", form: 1, formName: "Sprout", state: "awake", day: "", next: nil, rest: false, done: 0, total: 0, moreInApp: false)

    /// The widget gallery's example.
    static let sample = IslandFace(
        kind: .day, name: "Mallow", form: 2, formName: "Budling", state: "awake", day: "",
        next: WidgetStep(habitId: "sample", title: "Drink a glass of water", tiny: false), rest: false, done: 1, total: 3, moreInApp: false
    )

    static func stale(_ s: WidgetSnapshot) -> IslandFace {
        IslandFace(kind: .stale, name: s.name, form: s.form, formName: s.formName, state: "awake", day: "", next: nil, rest: false, done: 0, total: 0, moreInApp: false)
    }

    static func day(_ s: WidgetSnapshot, _ e: WidgetEntryData, checked: Set<String>) -> IslandFace {
        let open = e.steps.filter { !checked.contains(IslandTimeline.key($0.habitId, e.day)) }
        let checkedHere = e.steps.count - open.count
        return IslandFace(
            kind: .day, name: s.name, form: s.form, formName: s.formName, state: e.state, day: e.day, next: open.first,
            rest: e.rest, done: min(e.total, e.done + checkedHere), total: e.total, moreInApp: open.isEmpty && e.more > 0
        )
    }
}

struct IslandEntry: TimelineEntry {
    let date: Date
    let face: IslandFace
}

enum IslandTimeline {
    static func key(_ habitId: String, _ day: String) -> String { "\(habitId)|\(day)" }

    /// The entry in effect now, every later one, and the stale face at `until`.
    static func entries(now: Date, snapshot: WidgetSnapshot?, pending: [PendingCheck]) -> [IslandEntry] {
        guard let snapshot, !snapshot.entries.isEmpty else { return [IslandEntry(date: now, face: .welcome)] }
        let until = Date(timeIntervalSince1970: snapshot.until / 1000)
        guard now < until else { return [IslandEntry(date: now, face: .stale(snapshot))] }
        let checked = Set(pending.map { key($0.habitId, $0.day) })
        let nowMs = now.timeIntervalSince1970 * 1000
        let sorted = snapshot.entries.sorted { $0.at < $1.at }
        let current = sorted.lastIndex { $0.at <= nowMs } ?? 0
        var out = sorted[current...].map { e in
            IslandEntry(date: e.at <= nowMs ? now : Date(timeIntervalSince1970: e.at / 1000), face: .day(snapshot, e, checked: checked))
        }
        out.append(IslandEntry(date: until, face: .stale(snapshot)))
        return out
    }
}

struct IslandProvider: TimelineProvider {
    func placeholder(in context: Context) -> IslandEntry {
        IslandEntry(date: Date(), face: .sample)
    }

    func getSnapshot(in context: Context, completion: @escaping (IslandEntry) -> Void) {
        let snapshot = SnapshotFile.read()
        if context.isPreview && snapshot == nil {
            completion(IslandEntry(date: Date(), face: .sample))
            return
        }
        let entries = IslandTimeline.entries(now: Date(), snapshot: snapshot, pending: PendingChecks.all())
        completion(entries.first ?? IslandEntry(date: Date(), face: .welcome))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<IslandEntry>) -> Void) {
        let entries = IslandTimeline.entries(now: Date(), snapshot: SnapshotFile.read(), pending: PendingChecks.all())
        // The app reloads the widget whenever it writes a new snapshot, and a check on the widget reloads it too.
        completion(Timeline(entries: entries, policy: .never))
    }
}

struct IslandWidget: Widget {
    let kind = "TinyCoachIsland"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: IslandProvider()) { entry in
            IslandWidgetView(entry: entry)
        }
        .configurationDisplayName("Tiny Coach")
        .description("Your companion, and your next tiny step.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryCircular])
    }
}
