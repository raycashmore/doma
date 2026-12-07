import SwiftUI

/// A row's fill with the card keyline, so an inset grouped section reads as one outlined card, as
/// cards do elsewhere. It leaves out the edges a row shares with its neighbours, where the separator
/// already draws the line. Its corners are at least as round as the cell's own mask, so the mask
/// never cuts the keyline.
struct KeylinedRowBackground: View {
  let fill: Color
  let isFirst: Bool
  let isLast: Bool

  private let radius: CGFloat = 26

  var body: some View {
    let shape = UnevenRoundedRectangle(
      topLeadingRadius: isFirst ? radius : 0,
      bottomLeadingRadius: isLast ? radius : 0,
      bottomTrailingRadius: isLast ? radius : 0,
      topTrailingRadius: isFirst ? radius : 0,
      style: .continuous
    )
    shape.fill(fill)
      .overlay {
        shape
          .strokeBorder(DomaColor.warmBorder)
          .padding(.top, isFirst ? 0 : -2)
          .padding(.bottom, isLast ? 0 : -2)
      }
      .clipped()
  }
}
