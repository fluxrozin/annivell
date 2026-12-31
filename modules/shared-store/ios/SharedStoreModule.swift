import ExpoModulesCore
import WidgetKit

/// ウィジェットと共有する場所に書き、描き直しを頼む。
public final class SharedStoreModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SharedStore")

    // 共有の領域とキーチェーンの両方に書き、結果を文で返す。
    Function("writeTrial") { (value: String) -> String in
      let group = SharedGroup.name
      if let group { UserDefaults(suiteName: group)?.set(value, forKey: "trial") }
      let written = SharedGroup.writeKeychain(value)
      WidgetCenter.shared.reloadAllTimelines()
      return [
        SharedGroup.summary,
        "領域: \(group == nil ? "なし" : group == SharedGroup.original ? "OK" : "OK (名前変更)")",
        "鍵: \(written.isEmpty ? "書けない" : "OK \(written)")",
        "書いた値: \(value)",
      ].joined(separator: "\n")
    }
  }
}
