import DomaKit
import Foundation
import Observation

/// A Home widget or notice alert tap: Home itself, or one noticeboard card to open once the board
/// holds it.
@Observable
final class HomeOpenRequest {
  /// The card to open, such as `manualNote:<id>`. Home clears it once it opens the card or gives up.
  var boardItemId: String?
  /// Counts the taps, so the tab bar moves to Home even for one it already followed.
  private(set) var openCount = 0

  func open(_ url: URL) {
    guard let link = DomaHomeLink(url: url) else { return }
    if case .item(let id) = link {
      openCard(id)
    } else {
      boardItemId = nil
      openCount += 1
    }
  }

  /// Hands over the requested card's ID once the board holds it. Until then it stays pending.
  func take(from boardItemIds: [String]) -> String? {
    guard let id = boardItemId, boardItemIds.contains(id) else { return nil }
    boardItemId = nil
    return id
  }

  func openCard(_ id: String) {
    boardItemId = id
    openCount += 1
  }
}
