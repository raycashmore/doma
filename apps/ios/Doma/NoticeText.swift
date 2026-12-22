import Foundation

/// Renders a posted notice's body, the small Markdown subset in docs/notice-webhook.md: paragraphs,
/// bold, italic, `- ` bullets and web links. A bare web address becomes a link named after its site.
/// Anything else stays literal, and a link that is not a web address stays as plain text.
enum NoticeText {
  static func attributed(_ body: String) -> AttributedString {
    let bulleted = body.replacing(#/^[ \t]*- /#.anchorsMatchLineEndings(), with: "• ")
    let parsed =
      (try? AttributedString(
        markdown: bulleted, options: .init(interpretedSyntax: .inlineOnlyPreservingWhitespace)))
      ?? AttributedString(bulleted)
    var text = AttributedString()
    for run in parsed.runs {
      var piece = AttributedString(parsed[run.range])
      if let link = run.link {
        if isWebAddress(link) {
          // The parser links a typed-out address itself, showing all of it.
          if String(piece.characters).lowercased().hasPrefix("http") {
            piece = AttributedString(site(of: link), attributes: run.attributes)
          }
          piece.underlineStyle = .single
        } else {
          piece.link = nil
        }
      }
      text.append(piece)
    }
    return text
  }

  /// `example.com` for `https://www.example.com/rooms/1`.
  static func site(of url: URL) -> String {
    let host = url.host() ?? url.absoluteString
    return host.hasPrefix("www.") ? String(host.dropFirst(4)) : host
  }

  private static func isWebAddress(_ url: URL) -> Bool {
    ["http", "https"].contains(url.scheme?.lowercased())
  }
}
