import AppIntents

/// 今日か次の節目を、アプリを開かずに答える。答えは、アプリが日ごとに書いておいたもの (modules/shared-store)
struct TodayMilestonesIntent: AppIntent {
  static let title: LocalizedStringResource = "Today’s Milestones"
  static let description = IntentDescription("Tells you about today’s birthdays and anniversaries, or the next ones.")
  static let openAppWhenRun = false
  /// 名前を読み上げるので、ロック中は解除してから答える。
  static let authenticationPolicy: IntentAuthenticationPolicy = .requiresAuthentication

  func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
    let text = answer() ?? String(localized: "Open Hitokoyomi once, then try again.")
    return .result(value: text, dialog: "\(text)")
  }

  private func answer() -> String? {
    guard let saved = UserDefaults.standard.dictionary(forKey: "shortcutAnswers"),
      let start = saved["start"] as? Int, let answers = saved["answers"] as? [String] else { return nil }
    // 時差で日がずれないよう、年月日だけで数える。
    var local = Calendar(identifier: .gregorian)
    local.timeZone = .current
    var utc = Calendar(identifier: .gregorian)
    utc.timeZone = TimeZone(secondsFromGMT: 0)!
    guard let midnight = utc.date(from: local.dateComponents([.year, .month, .day], from: Date())) else { return nil }
    let index = Int((midnight.timeIntervalSince1970 / 86_400).rounded()) - start
    return answers.indices.contains(index) ? answers[index] : nil
  }
}

/// 日本語の言い方は plugins/withShortcuts.js
struct HitokoyomiShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: TodayMilestonesIntent(),
      phrases: ["Today’s milestones in \(.applicationName)", "What’s today in \(.applicationName)"],
      shortTitle: "Today’s Milestones",
      systemImageName: "calendar"
    )
  }
}
