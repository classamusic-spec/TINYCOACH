import AppIntents
import SwiftUI
import WidgetKit

// The widget's faces (batch b7). Copy is interface copy (plain and literal, like Today's cards), never a nag and never
// a count that grades. Colors are the app's own (src/index.css): ink #26352d / #eef5ec, the leafy accent #447334 /
// #c9ec8a, and a day or night sky over a pale meadow.

extension IslandFace {
    /// The portrait in the asset catalog: `form-<n>`, eyes closed while resting (the seed's are always closed).
    var portraitAsset: String {
        kind == .day && state == "asleep" && form > 0 ? "form-\(form)-asleep" : "form-\(form)"
    }

    /// "Awake", "Resting", "Out exploring" (or the seed's own).
    var stateText: String {
        if form == 0 { return "In its seed" }
        switch state {
        case "asleep": return "Resting"
        case "out": return "Out exploring"
        default: return "Awake"
        }
    }

    var stateSymbol: String {
        if form == 0 { return "leaf" }
        switch state {
        case "asleep": return "moon.zzz"
        case "out": return "map"
        default: return "sun.max"
        }
    }

    /// What a screen reader hears for the companion.
    var companionLabel: String {
        kind == .day ? "\(name) the \(formName), \(stateText.lowercased())" : name
    }
}

private extension Color {
    init(hex: UInt32) {
        self.init(red: Double((hex >> 16) & 0xff) / 255, green: Double((hex >> 8) & 0xff) / 255, blue: Double(hex & 0xff) / 255)
    }
}

/// The app's colors, light and dark.
struct IslandPalette {
    let dark: Bool
    var ink: Color { Color(hex: dark ? 0xEEF5EC : 0x26352D) }
    var inkSoft: Color { Color(hex: dark ? 0xB4C6B8 : 0x55665B) }
    var accent: Color { Color(hex: dark ? 0xC9EC8A : 0x447334) }
    var checkFill: Color { Color(hex: dark ? 0xC9EC8A : 0x4F9A3C) }
    var checkInk: Color { dark ? Color(hex: 0x1C3123) : .white }
    var skyTop: Color { Color(hex: dark ? 0x15244C : 0xCDE7FA) }
    var meadow: Color { Color(hex: dark ? 0x17291F : 0xEEF8E2) }
    var lawn: Color { Color(hex: dark ? 0x25412E : 0xCFEBB2) }
}

/// A day (or night) sky over a pale meadow, with a soft lawn under the companion.
struct IslandBackground: View {
    let palette: IslandPalette
    /// Where the lawn sits, 0 (left) to 1 (right).
    var lawnX: CGFloat = 0.5

    var body: some View {
        GeometryReader { geo in
            ZStack {
                LinearGradient(colors: [palette.skyTop, palette.meadow], startPoint: .top, endPoint: .bottom)
                Ellipse()
                    .fill(palette.lawn.opacity(0.75))
                    .frame(width: min(geo.size.width, geo.size.height * 1.4), height: geo.size.height * 0.34)
                    .position(x: geo.size.width * lawnX, y: geo.size.height * 0.98)
            }
        }
    }
}

/// The widget for its size (WidgetKit's entry point).
struct IslandWidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: IslandEntry

    var body: some View {
        IslandFaceView(face: entry.face, family: family, portrait: Image(entry.face.portraitAsset))
    }
}

/// One face at one size. The portrait comes in from outside (the asset catalog in the widget).
struct IslandFaceView: View {
    let face: IslandFace
    let family: WidgetFamily
    let portrait: Image
    @Environment(\.colorScheme) private var scheme

    private var palette: IslandPalette { IslandPalette(dark: scheme == .dark) }

    var body: some View {
        switch family {
        case .systemMedium:
            medium.containerBackground(for: .widget) { IslandBackground(palette: palette, lawnX: 0.17) }
        case .accessoryRectangular:
            rectangular.containerBackground(for: .widget) { Color.clear }
        case .accessoryCircular:
            circular.containerBackground(for: .widget) { Color.clear }
        default:
            small.containerBackground(for: .widget) { IslandBackground(palette: palette) }
        }
    }

    private var portraitView: some View {
        portrait
            .resizable()
            .interpolation(.high)
            .scaledToFit()
            .accessibilityHidden(true)
    }

    /// Under the name: the companion's state, or what to do on an empty face.
    @ViewBuilder private var subtitle: some View {
        switch face.kind {
        case .welcome:
            Text("Open the app to begin")
        case .stale:
            Text("Open the app to see today")
        case .day:
            Label(face.stateText, systemImage: face.stateSymbol)
        }
    }

    // MARK: Home Screen, small: the companion and how it is

    private var small: some View {
        VStack(spacing: 3) {
            portraitView.frame(maxWidth: 92, maxHeight: 92)
            Text(face.name)
                .font(.system(.headline, design: .rounded).weight(.bold))
                .foregroundStyle(palette.ink)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
            subtitle
                .font(.system(.caption, design: .rounded).weight(.semibold))
                .foregroundStyle(palette.inkSoft)
                .lineLimit(1)
                .minimumScaleFactor(0.75)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.kind == .day ? face.companionLabel : "\(face.name). Open the app to see today.")
    }

    // MARK: Home Screen, medium: the same, and the next step with its check button

    private var medium: some View {
        HStack(spacing: 12) {
            VStack(spacing: 2) {
                portraitView.frame(maxWidth: 80, maxHeight: 80)
                Text(face.name)
                    .font(.system(.subheadline, design: .rounded).weight(.bold))
                    .foregroundStyle(palette.ink)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)
                // (an empty face says what to do once, on the right)
                if face.kind == .day {
                    subtitle
                        .font(.system(.caption2, design: .rounded).weight(.semibold))
                        .foregroundStyle(palette.inkSoft)
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                }
            }
            .frame(width: 104)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(face.companionLabel)

            stepPanel
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
        }
    }

    @ViewBuilder private var stepPanel: some View {
        switch face.kind {
        case .welcome:
            note("Small steps. Big growth.", "Open the app to meet your companion.")
        case .stale:
            note("A new day on the island", "Open Tiny Coach to see today’s steps.")
        case .day:
            if face.rest {
                note("Rest day", "Nothing is expected today.", symbol: "moon")
            } else if let next = face.next {
                nextStep(next)
            } else if face.total == 0 {
                note("Nothing due today", "Rest counts too.")
            } else if face.moreInApp {
                note("More in the app", "Your next steps are in Tiny Coach.")
            } else {
                note("Everything bloomed today", "Every step for today is done.", symbol: "sparkles")
            }
        }
    }

    private func note(_ title: String, _ body: String, symbol: String? = nil) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            HStack(spacing: 5) {
                if let symbol {
                    Image(systemName: symbol).foregroundStyle(palette.accent).accessibilityHidden(true)
                }
                Text(title)
                    .foregroundStyle(palette.ink)
                    .lineLimit(2)
            }
            .font(.system(.headline, design: .rounded).weight(.bold))
            .minimumScaleFactor(0.8)
            Text(body)
                .font(.system(.footnote, design: .rounded).weight(.medium))
                .foregroundStyle(palette.inkSoft)
                .lineLimit(2)
                .minimumScaleFactor(0.8)
        }
        .accessibilityElement(children: .combine)
    }

    private func nextStep(_ next: WidgetStep) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            HStack(spacing: 4) {
                Text("Next tiny step")
                if next.tiny {
                    Text("·")
                    Image(systemName: "battery.25percent").accessibilityHidden(true)
                    Text("Tiny version")
                }
            }
            .font(.system(.caption, design: .rounded).weight(.heavy))
            .foregroundStyle(palette.accent)
            .lineLimit(1)
            .minimumScaleFactor(0.75)
            HStack(alignment: .center, spacing: 10) {
                Text(next.title)
                    .font(.system(.body, design: .rounded).weight(.semibold))
                    .foregroundStyle(palette.ink)
                    .lineLimit(3)
                    .minimumScaleFactor(0.75)
                    .privacySensitive()
                    .invalidatableContent()
                    .frame(maxWidth: .infinity, alignment: .leading)
                Button(intent: CheckStepIntent(habitId: next.habitId, day: face.day, tiny: next.tiny)) {
                    ZStack {
                        Circle().fill(palette.checkFill)
                        Image(systemName: "checkmark")
                            .font(.system(size: 19, weight: .bold))
                            .foregroundStyle(palette.checkInk)
                    }
                    .frame(width: 46, height: 46)
                    .contentShape(Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Complete \(next.title)")
            }
        }
    }

    // MARK: Lock Screen

    private var rectangularLines: (String, String) {
        switch face.kind {
        case .welcome: return ("Tiny Coach", "Open the app to begin.")
        case .stale: return (face.name, "Open the app to see today.")
        case .day:
            if face.rest { return ("Rest day", "Nothing is expected today.") }
            if let next = face.next { return (next.tiny ? "Tiny version" : "Next tiny step", next.title) }
            if face.total == 0 { return (face.name, "Nothing due today.") }
            if face.moreInApp { return (face.name, "More steps in the app.") }
            return (face.name, "Everything bloomed today.")
        }
    }

    private var rectangular: some View {
        let (headline, line) = rectangularLines
        return VStack(alignment: .leading, spacing: 1) {
            Text(headline)
                .font(.headline)
                .widgetAccentable()
                .lineLimit(1)
            Text(line)
                .font(.body)
                .lineLimit(2)
                .minimumScaleFactor(0.85)
                .privacySensitive()
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }

    private var circular: some View {
        ZStack {
            #if os(iOS)
            AccessoryWidgetBackground()
            #endif
            portraitView.padding(5)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(face.companionLabel)
    }
}
