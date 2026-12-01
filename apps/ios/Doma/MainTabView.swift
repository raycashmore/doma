import SwiftUI

enum AppTab: Hashable {
  case home
  case spending
  case lists
}

extension EnvironmentValues {
  /// The selected tab, for a view that moves to another one, such as Spending from the
  /// noticeboard's spending insight. `nil` outside the tab view.
  @Entry var appTab: Binding<AppTab>?
}

/// Home, Spending and Lists. iPhone shows the tabs at the foot; iPad at the top, as iPadOS does.
struct MainTabView: View {
  let session: DomaSession
  @Binding var selection: AppTab
  @Environment(\.scenePhase) private var scenePhase

  var body: some View {
    TabView(selection: $selection) {
      Tab("Home", systemImage: "house", value: AppTab.home) {
        HomeView(session: session)
      }
      Tab("Spending", systemImage: "dollarsign.circle", value: AppTab.spending) {
        SpendingView(session: session)
      }
      Tab("Lists", systemImage: "checklist", value: AppTab.lists) {
        ListsView(session: session)
      }
    }
    .tint(DomaColor.warmTextPrimary)
    .environment(\.appTab, $selection)
    // A widget asks for a list, which Lists opens once it is showing, or for Home.
    .onAppear {
      if session.openRequest.publicId != nil { selection = .lists }
    }
    .onChange(of: session.openRequest.openCount) { selection = .lists }
    .onChange(of: session.homeOpenRequest.openCount) { selection = .home }
    // Here because this shows only once signed in and unlocked.
    .task(id: scenePhase == .active) {
      if scenePhase == .active { await NoticeAlerts.requestDeviceToken() }
    }
  }
}
