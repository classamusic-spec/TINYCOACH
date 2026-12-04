import AppIntents
import WidgetKit

/// The medium widget's check button (iOS 17 interactive widgets). The widget can't reach the app's data, so the check
/// waits in the App Group (PendingChecks) and the widget redraws without that step at once. The app applies it the
/// next time it opens or comes back, through its normal check path (src/native/widget/widgetSync.ts), so it counts
/// exactly like a check on Today: once, and for the day the widget showed it.
struct CheckStepIntent: AppIntent {
    static let title: LocalizedStringResource = "Check off a tiny step"
    static let description = IntentDescription("Checks off the step the Tiny Coach widget shows. The app counts it when it opens.")
    /// Only the widget's own button (not Shortcuts or Siri).
    static let isDiscoverable = false

    @Parameter(title: "Habit")
    var habitId: String

    @Parameter(title: "Day")
    var day: String

    @Parameter(title: "Tiny version")
    var tiny: Bool

    init() {}

    init(habitId: String, day: String, tiny: Bool) {
        self.habitId = habitId
        self.day = day
        self.tiny = tiny
    }

    func perform() async throws -> some IntentResult {
        PendingChecks.add(habitId: habitId, day: day, tiny: tiny)
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}
