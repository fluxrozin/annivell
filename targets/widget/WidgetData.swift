import SwiftUI
import WidgetKit

/// アプリから渡される内容。形は src/widget/widgetData.ts と同じにする。
struct WidgetData: Decodable {
  struct Accent: Decodable {
    let light: String
    let dark: String
  }

  struct Upcoming: Decodable {
    let day: Int
    let date: String
    let title: String
    let detail: String
    let kind: String
    let birthday: Bool
    let path: String
  }

  struct Event: Decodable {
    let id: String
    let title: String
    let path: String
    let top: String
    let bottom: String
    let photo: String
    /// 前の版が渡した内容にはない
    let label: String?
    let counts: [String]
  }

  struct Day: Decodable {
    let date: String
    let year: String
    let season: String
    let phase: String
    let moon: String
    let moonAge: Double
  }

  let start: Int
  let accent: Accent
  let hideNames: Bool
  let enabled: Bool
  let until: [String]
  let upcoming: [Upcoming]
  let events: [Event]
  let days: [Day]

  static func load() -> WidgetData? {
    SharedGroup.read(account: "data").flatMap { try? JSONDecoder().decode(WidgetData.self, from: $0) }
  }

  /// その日から1年先までの予定。それより先の分は、後の日のために渡されている
  func next(from day: Int) -> [Upcoming] { upcoming.filter { until.indices.contains($0.day - day) } }

  func untilText(_ item: Upcoming, from day: Int) -> String {
    let days = item.day - day
    return until.indices.contains(days) ? until[days] : ""
  }

  /// 渡された日数を過ぎていれば nil
  func almanac(on day: Int) -> Day? { days.indices.contains(day - start) ? days[day - start] : nil }

  func accentColor(_ scheme: ColorScheme) -> Color { Color(hex: scheme == .dark ? accent.dark : accent.light) }
}

extension WidgetData.Event {
  func count(at index: Int) -> String? { counts.indices.contains(index) ? counts[index] : nil }

  /// 日数の前の言葉を外す。自由に書けるので、名前を含むことがある。
  func withoutLabel(_ count: String) -> String {
    guard let label, !label.isEmpty, count.hasPrefix(label + " ") else { return count }
    return String(count.dropFirst(label.count + 1))
  }
}

enum Days {
  /// 1970年1月1日からの日数。時差で日がずれないよう、年月日だけで数える。
  static func number(_ date: Date) -> Int {
    var local = Calendar(identifier: .gregorian)
    local.timeZone = .current
    var utc = Calendar(identifier: .gregorian)
    utc.timeZone = TimeZone(secondsFromGMT: 0)!
    let midnight = utc.date(from: local.dateComponents([.year, .month, .day], from: date))!
    return Int((midnight.timeIntervalSince1970 / 86_400).rounded())
  }

  /// 今と、これから7日分の0時。過ぎたら iOS が作り直す。
  static func moments() -> [Date] {
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = .current
    let now = Date()
    let today = calendar.startOfDay(for: now)
    return [now] + (1...7).compactMap { calendar.date(byAdding: .day, value: $0, to: today) }.map { calendar.startOfDay(for: $0) }
  }
}

extension Color {
  /// 「#1f6658」の形
  init(hex: String) {
    let value = UInt32(hex.dropFirst(), radix: 16) ?? 0
    self.init(red: Double(value >> 16 & 255) / 255, green: Double(value >> 8 & 255) / 255, blue: Double(value & 255) / 255)
  }
}

extension View {
  /// 押したときに開くアプリの画面。path は「/person/…」の形
  func opens(_ path: String) -> some View { widgetURL(URL(string: "hitokoyomi:/" + path)) }
}

/// 出す内容がないときの文
struct Notice: View {
  let text: LocalizedStringKey

  var body: some View {
    Text(text)
      .font(.caption)
      .foregroundStyle(.secondary)
      .minimumScaleFactor(0.7)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .multilineTextAlignment(.center)
  }
}
