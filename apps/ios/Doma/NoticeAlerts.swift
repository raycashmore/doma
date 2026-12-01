import DomaKit
import UIKit
import UserNotifications

/// This device's side of notice alerts. Does nothing in a build without push.
enum NoticeAlerts {
  /// Asks to show alerts (iOS prompts only the first time), then for a device token, which arrives
  /// at the app delegate. Safe to repeat: it picks up permission granted later in Settings.
  static func requestDeviceToken() async {
    guard DomaPushEnvironment.fromBundle() != nil else { return }
    let allowed = try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])
    if allowed == true { UIApplication.shared.registerForRemoteNotifications() }
  }

  /// On sign-out. Unregistering also covers signing out offline, when the server keeps the token, and
  /// alerts already shown hold household notices.
  static func stop() {
    UIApplication.shared.unregisterForRemoteNotifications()
    UNUserNotificationCenter.current().removeAllDeliveredNotifications()
  }
}
