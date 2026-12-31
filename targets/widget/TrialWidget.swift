import SwiftUI
import WidgetKit

// 段階7を始める前の試し。無料の Apple ID で、拡張機能と共有の領域が動くかを画面に出す。
struct TrialEntry: TimelineEntry {
  let date: Date
  let group: String?
  let signedCount: Int
  let written: String?
}

struct TrialProvider: TimelineProvider {
  func placeholder(in context: Context) -> TrialEntry { entry() }
  func getSnapshot(in context: Context, completion: @escaping (TrialEntry) -> Void) { completion(entry()) }
  func getTimeline(in context: Context, completion: @escaping (Timeline<TrialEntry>) -> Void) {
    completion(Timeline(entries: [entry()], policy: .after(Date().addingTimeInterval(900))))
  }

  private func entry() -> TrialEntry {
    let group = SharedGroup.name
    let written = group.flatMap { UserDefaults(suiteName: $0)?.string(forKey: "trial") }
    return TrialEntry(date: Date(), group: group, signedCount: SharedGroup.signed.count, written: written)
  }
}

struct TrialView: View {
  @Environment(\.widgetFamily) private var family
  let entry: TrialEntry

  var body: some View {
    Group {
      if family == .accessoryRectangular {
        Text("共有: \(entry.written ?? "なし")")
      } else {
        VStack(alignment: .leading, spacing: 4) {
          Text("ウィジェット: OK").font(.headline)
          Text("領域: \(entry.group == nil ? "なし" : entry.group == SharedGroup.original ? "OK" : "OK (名前変更)")")
          Text("署名の領域: \(entry.signedCount)")
          Text("アプリから: \(entry.written ?? "なし")")
        }
        .font(.caption)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
      }
    }
    .containerBackground(.background, for: .widget)
  }
}

@main
struct TrialWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "trial", provider: TrialProvider()) { TrialView(entry: $0) }
      .configurationDisplayName("Annivell")
      .description("動作の確認")
      .supportedFamilies([.systemSmall, .accessoryRectangular])
  }
}
