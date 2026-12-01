import Observation

/// What iOS has handed the app about notice alerts. Held by the app delegate, which exists before the
/// session does, until the session takes it.
@Observable
final class AlertInbox {
  private(set) var deviceToken: String?
  /// Counts deliveries: iOS repeats the same token, and each one retries an upload that may have failed.
  private(set) var deviceTokenCount = 0
  /// The card of a tapped alert, until the app takes it.
  var tappedBoardItemId: String?

  func received(deviceToken: String) {
    self.deviceToken = deviceToken
    deviceTokenCount += 1
  }

  func tapped(boardItemId: String) {
    tappedBoardItemId = boardItemId
  }
}
