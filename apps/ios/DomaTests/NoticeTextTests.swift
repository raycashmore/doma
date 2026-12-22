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

  nonisolated struct SharedCase: Decodable, CustomTestStringConvertible {
    let `case`: String
    let body: String
    let shows: String
    var testDescription: String { `case` }
  }

  /// One-line cases the card preview's plain text must match too: the Convex tests read this file.
  nonisolated static let sharedCases: [SharedCase] = {
    let file = URL(filePath: #filePath)
      .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
      .appending(path: "packages/convex/fixtures/noticeTextCases.json")
    guard let data = try? Data(contentsOf: file), let cases = try? JSONDecoder().decode([SharedCase].self, from: data)
    else { return [] }
    return cases
  }()

  @Test func sharedCasesLoad() {
    #expect(Self.sharedCases.count > 10)
  }

  @Test(arguments: sharedCases)
  func sharedCase(_ shared: SharedCase) {
    #expect(render(shared.body).text == shared.shows)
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
