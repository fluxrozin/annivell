import Contacts
import SwiftUI
import WidgetKit

// 段階7を始める前の試し。アプリの内容をウィジェットに渡す方法を3つ調べる。
struct TrialEntry: TimelineEntry {
  let date: Date
  let lines: [String]
}

struct TrialProvider: TimelineProvider {
  func placeholder(in context: Context) -> TrialEntry { TrialEntry(date: Date(), lines: []) }
  func getSnapshot(in context: Context, completion: @escaping (TrialEntry) -> Void) { completion(entry()) }
  func getTimeline(in context: Context, completion: @escaping (Timeline<TrialEntry>) -> Void) {
    completion(Timeline(entries: [entry()], policy: .after(Date().addingTimeInterval(900))))
  }

  private func entry() -> TrialEntry {
    let group = SharedGroup.name
    let shared = group.flatMap { UserDefaults(suiteName: $0)?.string(forKey: "trial") }
    return TrialEntry(date: Date(), lines: [
      SharedGroup.summary,
      "領域: \(group == nil ? "なし" : shared ?? "空")",
      "鍵: \(SharedGroup.readKeychain(account: "trial").map { String(decoding: $0, as: UTF8.self) } ?? "なし")",
      "200KB: \(SharedGroup.readKeychain(account: "large").map { "\($0.count)" } ?? "なし")",
      "連絡先: \(contacts())",
    ])
  }

  /// 誕生日のある連絡先の件数だけを数える。名前は読まない。
  private func contacts() -> String {
    let status = CNContactStore.authorizationStatus(for: .contacts)
    guard status != .notDetermined, status != .denied, status != .restricted else { return "許可なし \(status.rawValue)" }
    var count = 0
    do {
      let request = CNContactFetchRequest(keysToFetch: [CNContactBirthdayKey as CNKeyDescriptor])
      try CNContactStore().enumerateContacts(with: request) { contact, _ in
        if contact.birthday != nil { count += 1 }
      }
      return "\(count)件"
    } catch {
      return "読めない"
    }
  }
}

struct TrialView: View {
  let entry: TrialEntry

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Text("試作 3").font(.headline)
      ForEach(entry.lines, id: \.self) { Text($0).lineLimit(1).minimumScaleFactor(0.6) }
    }
    .font(.caption)
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    .containerBackground(.background, for: .widget)
  }
}

@main
struct TrialWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "trial", provider: TrialProvider()) { TrialView(entry: $0) }
      .configurationDisplayName("Annivell")
      .description("動作の確認")
      .supportedFamilies([.systemSmall])
  }
}
