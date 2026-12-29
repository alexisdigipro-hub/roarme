import SwiftUI

// the look of the other Roar apps: graphite, glass, red; round glass buttons and pills, never a bare word as a button
enum Theme {
    static let bg = Color(red: 0.086, green: 0.094, blue: 0.110)
    static let text = Color(red: 0.933, green: 0.941, blue: 0.953)
    static let muted = Color(red: 0.84, green: 0.86, blue: 0.89).opacity(0.66)
    static let red = Color(red: 0.91, green: 0.15, blue: 0.12)
}

struct RoundGlass: ButtonStyle {
    var size: CGFloat = 48
    var on = false
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: size * 0.38, weight: .semibold))
            .foregroundStyle(on ? Color.white : Theme.text)
            .frame(width: size, height: size)
            .background(Circle().fill(on ? AnyShapeStyle(Theme.red) : AnyShapeStyle(.ultraThinMaterial)))
            .overlay(Circle().stroke(Color.white.opacity(0.14), lineWidth: 1))
            .contentShape(Circle())
            .scaleEffect(configuration.isPressed ? 0.92 : 1)
            .animation(.easeOut(duration: 0.12), value: configuration.isPressed)
    }
}
struct PillGlass: ButtonStyle {
    var on = false
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.system(size: 14, weight: .semibold))
            .foregroundStyle(on ? Color.white : Theme.text)
            .lineLimit(1).minimumScaleFactor(0.7)
            .padding(.horizontal, 14)
            .frame(minHeight: 44)
            .background(Capsule().fill(on ? AnyShapeStyle(Theme.red) : AnyShapeStyle(.ultraThinMaterial)))
            .overlay(Capsule().stroke(Color.white.opacity(0.14), lineWidth: 1))
            .contentShape(Capsule())
            .scaleEffect(configuration.isPressed ? 0.96 : 1)
    }
}
struct Shutter: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        ZStack {
            Circle().stroke(Color.white, lineWidth: 4)
            Circle().fill(Theme.red).padding(7).scaleEffect(configuration.isPressed ? 0.88 : 1)
        }
        .frame(width: 74, height: 74)
        .contentShape(Circle())
        .animation(.easeOut(duration: 0.12), value: configuration.isPressed)
    }
}
func tick(_ s: UIImpactFeedbackGenerator.FeedbackStyle = .light) { UIImpactFeedbackGenerator(style: s).impactOccurred() }

struct ShareView: UIViewControllerRepresentable {
    let items: [Any]
    func makeUIViewController(context: Context) -> UIActivityViewController { UIActivityViewController(activityItems: items, applicationActivities: nil) }
    func updateUIViewController(_ c: UIActivityViewController, context: Context) {}
}
struct Parcel: Identifiable { let id = UUID(); let items: [Any] }
