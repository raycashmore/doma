import Foundation

/// Which of Apple's push services this build's tokens belong to.
public enum DomaPushEnvironment: String, Sendable {
  case sandbox
  case production

  /// From the build's `aps-environment` value. Nil, from an empty one, means push is left out.
  public init?(entitlement: String?) {
    switch entitlement {
    case "development": self = .sandbox
    case "production": self = .production
    default: return nil
    }
  }

  public static func fromBundle(_ bundle: Bundle = .main) -> DomaPushEnvironment? {
    DomaPushEnvironment(entitlement: bundle.object(forInfoDictionaryKey: "DomaAPNsEnvironment") as? String)
  }
}

public enum DomaPushPayload {
  /// The noticeboard card an alert is about.
  public static func boardItemId(in userInfo: [AnyHashable: Any]) -> String? {
    userInfo["boardItemId"] as? String
  }

  /// An APNs device token as the server stores it.
  public static func hex(_ deviceToken: Data) -> String {
    deviceToken.map { String(format: "%02x", $0) }.joined()
  }
}
