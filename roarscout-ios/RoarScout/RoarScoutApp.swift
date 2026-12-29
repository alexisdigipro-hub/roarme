import SwiftUI

@main
struct RoarScoutApp: App {
    @StateObject private var finder = Finder()
    @StateObject private var shots = Shots()
    @StateObject private var camera = Camera()
    @StateObject private var level = Level()
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            FinderView()
                .environmentObject(finder).environmentObject(shots).environmentObject(camera).environmentObject(level)
                .preferredColorScheme(.dark)
                .tint(Theme.red)
                .onChange(of: phase, initial: true) { _, p in
                    if p == .active { camera.start(); level.start(); UIApplication.shared.isIdleTimerDisabled = true }
                    if p == .background { camera.pause(); level.stop() }
                }
        }
    }
}

// the page the screenshots ask for: -shot <page> (the simulator only)
enum Demo {
    static let page: String? = {
        #if targetEnvironment(simulator)
        let a = ProcessInfo.processInfo.arguments
        if let i = a.firstIndex(of: "-shot"), i + 1 < a.count { return a[i + 1] }
        #endif
        return nil
    }()
}
