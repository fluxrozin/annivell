import AppIntents

// 段階7を始める前の試し。アプリを開かずに Siri とショートカットが答えられるかを確かめる。
struct TodayTrialIntent: AppIntent {
  static let title: LocalizedStringResource = "今日の節目"
  static let openAppWhenRun = false

  func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
    let text = "ショートカットは動いています"
    return .result(value: text, dialog: "\(text)")
  }
}

struct AnnivellShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: TodayTrialIntent(),
      phrases: ["\(.applicationName)で今日の節目", "\(.applicationName)の今日の節目"],
      shortTitle: "今日の節目",
      systemImageName: "calendar"
    )
  }
}
