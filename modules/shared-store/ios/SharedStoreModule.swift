import ExpoModulesCore
import WidgetKit

/// ウィジェットと共有する領域に書き、描き直しを頼む。
public final class SharedStoreModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SharedStore")

    // 共有の領域が使えなければ false を返す。
    Function("write") { (key: String, value: String) -> Bool in
      guard let group = SharedGroup.name, let defaults = UserDefaults(suiteName: group) else { return false }
      defaults.set(value, forKey: key)
      WidgetCenter.shared.reloadAllTimelines()
      return true
    }
  }
}
