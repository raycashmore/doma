import DomaKit
import Foundation
import Testing

@testable import Doma

@MainActor
struct NoticeAlertTests {
  @Test func theSignedEnvironmentPicksApplesService() {
    #expect(DomaPushEnvironment(entitlement: "development") == .sandbox)
    #expect(DomaPushEnvironment(entitlement: "production") == .production)
    #expect(DomaPushEnvironment(entitlement: "") == nil)
    #expect(DomaPushEnvironment(entitlement: nil) == nil)
  }

  @Test func readsTheCardAnAlertIsAbout() {
    #expect(DomaPushPayload.boardItemId(in: ["boardItemId": "webhookNotice:notice_1"]) == "webhookNotice:notice_1")
    #expect(DomaPushPayload.boardItemId(in: ["aps": ["sound": "default"]]) == nil)
  }

  @Test func writesADeviceTokenAsTheServerStoresIt() {
    #expect(DomaPushPayload.hex(Data([0x00, 0x0f, 0xa1, 0xff])) == "000fa1ff")
  }

  @Test func aTapAsksForItsCardAndMovesHomeEachTime() {
    let request = HomeOpenRequest()

    request.openCard("webhookNotice:notice_1")
    request.boardItemId = nil
    request.openCard("webhookNotice:notice_1")

    #expect(request.boardItemId == "webhookNotice:notice_1")
    #expect(request.openCount == 2)
  }

  @Test func aTappedCardStaysPendingUntilTheBoardHoldsIt() {
    let request = HomeOpenRequest()
    request.openCard("webhookNotice:notice_1")

    #expect(request.take(from: ["today:2026-12-01"]) == nil)
    #expect(request.boardItemId == "webhookNotice:notice_1")
    #expect(request.take(from: ["today:2026-12-01", "webhookNotice:notice_1"]) == "webhookNotice:notice_1")
    #expect(request.boardItemId == nil)
  }

  @Test func countsARepeatedDeviceTokenSoItsUploadIsRetried() {
    let inbox = AlertInbox()

    inbox.received(deviceToken: "fake-push-token")
    inbox.received(deviceToken: "fake-push-token")

    #expect(inbox.deviceTokenCount == 2)
  }
}
