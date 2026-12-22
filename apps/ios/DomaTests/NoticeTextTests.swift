import Foundation
import Testing

@testable import Doma

/// The rendering rules agreed for posted notices (RAY-338), with placeholder places and links.
@MainActor
struct NoticeTextTests {
  private func render(_ body: String) -> (text: String, links: [String: URL]) {
    let text = NoticeText.attributed(body)
    var links: [String: URL] = [:]
    for run in text.runs {
      if let link = run.link { links[String(text[run.range].characters)] = link }
    }
    return (String(text.characters), links)
  }

  @Test func namedLinkWithBoldReadsAsTheLabel() throws {
    let rendered = render("**My pick:** [Stay A — $216](https://example.com/rooms/1)")

    #expect(rendered.text == "My pick: Stay A — $216")
    #expect(rendered.links == ["Stay A — $216": try #require(URL(string: "https://example.com/rooms/1"))])
  }

  @Test func boldIsStrong() {
    let text = NoticeText.attributed("**My pick:** Stay A")
    let strong = text.runs.filter { $0.inlinePresentationIntent?.contains(.stronglyEmphasized) == true }

    #expect(strong.map { String(text[$0.range].characters) } == ["My pick:"])
  }

  @Test func paragraphsKeepTheirBreaks() {
    #expect(render("Option one.\n\nOption two.").text == "Option one.\n\nOption two.")
  }

  @Test func bareWebAddressShowsItsSite() throws {
    let rendered = render("Book here: https://www.example.com/rooms/123.")

    #expect(rendered.text == "Book here: example.com.")
    #expect(rendered.links == ["example.com": try #require(URL(string: "https://www.example.com/rooms/123"))])
  }

  @Test func severalBareAddressesEachLink() {
    let rendered = render("A https://one.example.com/a then B https://two.example.com/b")

    #expect(rendered.text == "A one.example.com then B two.example.com")
    #expect(Set(rendered.links.keys) == ["one.example.com", "two.example.com"])
  }

  @Test func bulletLinesShowBullets() {
    #expect(render("Fallbacks:\n- Motel ~$190\n- Cabin ~$210").text == "Fallbacks:\n• Motel ~$190\n• Cabin ~$210")
  }

  @Test func linkThatIsNotAWebAddressIsPlainText() {
    let rendered = render("[Call them](tel:0200000000)")

    #expect(rendered.text == "Call them")
    #expect(rendered.links.isEmpty)
  }

  @Test func addressWithoutSchemeAndEmailStayPlain() {
    let rendered = render("example.com or someone@example.com")

    #expect(rendered.text == "example.com or someone@example.com")
    #expect(rendered.links.isEmpty)
  }

  /// Kept in step with the same cases in packages/convex/convex/home/noticeText.test.ts, so the
  /// sheet and the card preview agree.
  @Test(arguments: [
    ("**My pick: https://example.com/a**", "My pick: example.com"),
    ("[Wiki](https://en.wikipedia.org/wiki/Foo_(bar))", "Wiki"),
    ("See https://en.wikipedia.org/wiki/Foo_(bar) now", "See en.wikipedia.org now"),
    ("![Photo](https://example.com/p.jpg)", "Photo"),
    ("_until 2 Jan_", "until 2 Jan"),
    (#"\*not italic\*"#, "*not italic*"),
    (#"[Stay A](https://example.com/a "Title")"#, "Stay A"),
    ("https://example.com/_next/a_b", "example.com"),
    ("https://example.com/café", "example.com"),
    ("[HTTP Hotel deals](https://example.com/x)", "HTTP Hotel deals"),
    ("Say <b>hi</b>", "Say <b>hi</b>"),
  ])
  func sharedCases(body: String, shows: String) {
    #expect(render(body).text == shows)
  }

  @Test func imageIsNotALink() {
    #expect(render("![Photo](https://example.com/p.jpg)").links.isEmpty)
  }

  @Test func italicIsEmphasised() {
    let text = NoticeText.attributed("Free *until 2 Jan*")
    let emphasised = text.runs.filter { $0.inlinePresentationIntent?.contains(.emphasized) == true }

    #expect(emphasised.map { String(text[$0.range].characters) } == ["until 2 Jan"])
  }

  @Test func headingsAndBrokenLinksStayLiteral() {
    #expect(render("# Stays").text == "# Stays")
    #expect(render("Pick [Stay A](").text == "Pick [Stay A](")
  }
}
