import ExpoModulesCore
import UIKit

final class MenuButtonView: ExpoView {
  let onSelectOption = EventDispatcher()

  var symbol = ""
  var label = ""
  var color: UIColor?
  /// 設定の行に重ねて使う。記号とメニューを右端に寄せる。
  var trailing = false
  var sections: [MenuSection] = []

  private let button = ShieldedMenuButton(type: .system)

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    button.showsMenuAsPrimaryAction = true
    button.frame = bounds
    button.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    addSubview(button)
  }

  func update() {
    let size = trailing
      ? UIImage.SymbolConfiguration(pointSize: 13, weight: .medium)
      : UIImage.SymbolConfiguration(pointSize: 17, weight: .regular, scale: .large)
    button.contentHorizontalAlignment = trailing ? .trailing : .center
    button.opensMenuAtTrailingEdge = trailing
    button.setImage(UIImage(systemName: symbol, withConfiguration: size), for: .normal)
    button.tintColor = color
    button.accessibilityLabel = label
    button.menu = UIMenu(children: sections.map { section in
      UIMenu(title: section.title, options: section.folded ? [] : .displayInline, children: section.options.map { option in
        let id = option.id
        return UIAction(title: option.label, state: option.selected ? .on : .off) { [weak self] _ in
          self?.onSelectOption(["id": id])
        }
      })
    })
  }
}

/// iOS のメニューは、外側のタップで閉じるとき、そのタップを下の画面にも渡す。
/// 開いている間だけ画面全体に透明な覆いを置き、外側のタップを閉じる操作だけにする。
private final class ShieldedMenuButton: UIButton {
  var opensMenuAtTrailingEdge = false
  private var shield: UIView?

  override func menuAttachmentPoint(for configuration: UIContextMenuConfiguration) -> CGPoint {
    guard opensMenuAtTrailingEdge else { return super.menuAttachmentPoint(for: configuration) }
    let isRightToLeft = effectiveUserInterfaceLayoutDirection == .rightToLeft
    return CGPoint(x: isRightToLeft ? bounds.minX : bounds.maxX, y: bounds.maxY)
  }

  override func contextMenuInteraction(
    _ interaction: UIContextMenuInteraction,
    willDisplayMenuFor configuration: UIContextMenuConfiguration,
    animator: UIContextMenuInteractionAnimating?
  ) {
    super.contextMenuInteraction(interaction, willDisplayMenuFor: configuration, animator: animator)
    addShield()
  }

  override func contextMenuInteraction(
    _ interaction: UIContextMenuInteraction,
    willEndFor configuration: UIContextMenuConfiguration,
    animator: UIContextMenuInteractionAnimating?
  ) {
    super.contextMenuInteraction(interaction, willEndFor: configuration, animator: animator)
    // 閉じる途中で開き直されたときに、新しい覆いまで外さない。
    let closing = shield
    if let animator {
      animator.addCompletion { closing?.removeFromSuperview() }
    } else {
      closing?.removeFromSuperview()
    }
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    if window == nil {
      shield?.removeFromSuperview()
    }
  }

  private func addShield() {
    shield?.removeFromSuperview()
    // メニューはウィンドウに直接載るので、画面のビューの一番上に置けば、メニューだけが覆いより手前に残る。
    guard let container = outermostViewController?.view else { return }
    let view = ShieldView(frame: container.bounds)
    view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    view.onTouchEnded = { [weak self, weak view] in
      self?.contextMenuInteraction?.dismissMenu()
      // 閉じた知らせが来なくても、覆いが残って操作できなくなることがないようにする。
      view?.removeFromSuperview()
    }
    container.addSubview(view)
    shield = view
  }

  private var outermostViewController: UIViewController? {
    var responder: UIResponder? = self
    while let current = responder, !(current is UIViewController) {
      responder = current.next
    }
    var controller = responder as? UIViewController
    while let parent = controller?.parent {
      controller = parent
    }
    return controller
  }
}

private final class ShieldView: UIView {
  var onTouchEnded: (() -> Void)?

  // super を呼ばず、親のビューへタッチを渡さない。
  override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {}
  override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {}
  override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) { onTouchEnded?() }
  override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) { onTouchEnded?() }
}
