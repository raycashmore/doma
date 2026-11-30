import DomaKit
import OSLog
import UIKit
import UserNotifications

/// Answers UIKit's orientation question from `OrientationLock`, and receives what iOS delivers about
/// notice alerts.
final class DomaAppDelegate: NSObject, UIApplicationDelegate, @preconcurrency UNUserNotificationCenterDelegate {
  let alerts = AlertInbox()

  func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    // Set during launch, so a tap that starts the app is delivered.
    UNUserNotificationCenter.current().delegate = self
    return true
  }

  func application(
    _ application: UIApplication, supportedInterfaceOrientationsFor window: UIWindow?
  ) -> UIInterfaceOrientationMask {
    OrientationLock.mask ?? (UIDevice.current.userInterfaceIdiom == .pad ? .all : .allButUpsideDown)
  }

  func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
    alerts.received(deviceToken: DomaPushPayload.hex(deviceToken))
  }

  func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: any Error) {
    // The next return to the app asks again.
    Logger(subsystem: "com.doma.app", category: "alerts").error("Push registration failed")
  }

  // Both stay on the main actor. An async delegate method reports completion on the actor it ran on,
  // and UIKit aborts the app if a tap completes off the main thread.
  func userNotificationCenter(
    _ center: UNUserNotificationCenter, willPresent notification: UNNotification
  ) async -> UNNotificationPresentationOptions {
    [.banner, .list, .sound]
  }

  func userNotificationCenter(
    _ center: UNUserNotificationCenter, didReceive response: UNNotificationResponse
  ) async {
    guard response.actionIdentifier == UNNotificationDefaultActionIdentifier,
      let id = DomaPushPayload.boardItemId(in: response.notification.request.content.userInfo)
    else { return }
    alerts.tapped(boardItemId: id)
  }
}
