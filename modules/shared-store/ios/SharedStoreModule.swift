import ExpoModulesCore
import WidgetKit

/// ウィジェットと共有する保管場所に書き、描き直しを頼む。
public final class SharedStoreModule: Module {
  public func definition() -> ModuleDefinition {
    Name("SharedStore")

    Function("names") { () throws -> [String] in
      guard let names = SharedGroup.accounts() else { throw ReadFailed() }
      return names
    }

    // 同じ内容なら書かずに false を返す。描き直せる回数には限りがある。
    Function("write") { (name: String, value: Data) throws -> Bool in
      if SharedGroup.read(account: name) == value { return false }
      guard SharedGroup.write(value, account: name) else { throw WriteFailed() }
      return true
    }

    Function("remove") { (name: String) in
      SharedGroup.remove(account: name)
    }

    Function("reload") {
      WidgetCenter.shared.reloadAllTimelines()
    }

    // ショートカットはアプリ本体の中で動くので、共有の場所には置かない。読むのは plugins/TodayShortcut.swift。
    Function("setAnswers") { (start: Int, answers: [String]) in
      UserDefaults.standard.set(["start": start, "answers": answers] as [String: Any], forKey: "shortcutAnswers")
    }
  }
}

private final class ReadFailed: Exception {
  override var reason: String {
    "The keychain could not be read"
  }
}

private final class WriteFailed: Exception {
  override var reason: String {
    "The keychain refused the value"
  }
}
