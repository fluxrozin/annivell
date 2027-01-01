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
      let written = SharedGroup.writeKeychain(Data(value.utf8), account: "trial")
      // 一覧用の写真を数枚渡せる大きさか
      let large = SharedGroup.writeKeychain(Data(count: 200_000), account: "large")
      WidgetCenter.shared.reloadAllTimelines()
      return [
        SharedGroup.summary,
        "領域: \(group == nil ? "なし" : group == SharedGroup.original ? "OK" : "OK (名前変更)")",
        "鍵: \(written.isEmpty ? "書けない" : "OK \(written)")",
        "200KB: \(large.isEmpty ? "書けない" : "OK")",
        "書いた値: \(value)",
      ].joined(separator: "\n")
    }
  }
}
