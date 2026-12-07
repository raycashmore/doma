import SwiftUI
import UIKit

extension View {
  /// Keeps the swipe back on a screen that hides the system back button, which UIKit otherwise
  /// switches off along with the button.
  func edgeSwipeBack(_ isEnabled: Bool = true) -> some View {
    background { if isEnabled { EdgeSwipeBack() } }
  }
}

private struct EdgeSwipeBack: UIViewControllerRepresentable {
  func makeUIViewController(context: Context) -> Controller { Controller() }
  func updateUIViewController(_ controller: Controller, context: Context) {}

  final class Controller: UIViewController {
    private var proxies: [(recognizer: UIGestureRecognizer, proxy: SwipeBackDelegate)] = []

    override func viewDidAppear(_ animated: Bool) {
      super.viewDidAppear(animated)
      guard let navigationController, proxies.isEmpty else { return }
      // iOS 27 swipes back from anywhere with the content recognizer; the edge one remains too.
      let recognizers = [
        navigationController.interactivePopGestureRecognizer,
        navigationController.interactiveContentPopGestureRecognizer,
      ]
      for recognizer in recognizers.compactMap(\.self) {
        let proxy = SwipeBackDelegate(navigationController: navigationController, original: recognizer.delegate)
        recognizer.delegate = proxy
        proxies.append((recognizer, proxy))
      }
    }

    /// Hands the recognizers back to UIKit, which keeps them off on the screen this one returns to.
    override func viewDidDisappear(_ animated: Bool) {
      super.viewDidDisappear(animated)
      for (recognizer, proxy) in proxies where recognizer.delegate === proxy {
        recognizer.delegate = proxy.original
      }
      proxies = []
    }
  }
}

/// Allows the swipe whenever there is a screen to go back to. UIKit's own delegate still settles
/// how it meets other gestures, such as a row's swipe actions; its checks on whether to start at all
/// refuse while the back button is hidden, so those are not passed on.
private final class SwipeBackDelegate: NSObject, UIGestureRecognizerDelegate {
  private weak var navigationController: UINavigationController?
  let original: UIGestureRecognizerDelegate?

  init(navigationController: UINavigationController, original: UIGestureRecognizerDelegate?) {
    self.navigationController = navigationController
    self.original = original
  }

  func gestureRecognizerShouldBegin(_ gestureRecognizer: UIGestureRecognizer) -> Bool {
    guard let navigationController else { return false }
    return navigationController.viewControllers.count > 1 && navigationController.transitionCoordinator == nil
  }

  func gestureRecognizer(
    _ gestureRecognizer: UIGestureRecognizer,
    shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer
  ) -> Bool {
    original?.gestureRecognizer?(gestureRecognizer, shouldRecognizeSimultaneouslyWith: other) ?? false
  }

  func gestureRecognizer(
    _ gestureRecognizer: UIGestureRecognizer,
    shouldRequireFailureOf other: UIGestureRecognizer
  ) -> Bool {
    original?.gestureRecognizer?(gestureRecognizer, shouldRequireFailureOf: other) ?? false
  }

  func gestureRecognizer(
    _ gestureRecognizer: UIGestureRecognizer,
    shouldBeRequiredToFailBy other: UIGestureRecognizer
  ) -> Bool {
    original?.gestureRecognizer?(gestureRecognizer, shouldBeRequiredToFailBy: other) ?? false
  }
}
