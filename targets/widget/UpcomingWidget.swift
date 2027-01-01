import SwiftUI
import WidgetKit

struct DayEntry: TimelineEntry {
  let date: Date
  let data: WidgetData?

  var day: Int { Days.number(date) }
}

struct DayProvider: TimelineProvider {
  func placeholder(in context: Context) -> DayEntry { DayEntry(date: Date(), data: nil) }
  func getSnapshot(in context: Context, completion: @escaping (DayEntry) -> Void) {
    completion(DayEntry(date: Date(), data: WidgetData.load()))
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<DayEntry>) -> Void) {
    let data = WidgetData.load()
    completion(Timeline(entries: Days.moments().map { DayEntry(date: $0, data: data) }, policy: .atEnd))
  }
}

/// 次の誕生日と記念日
struct UpcomingWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "upcoming", provider: DayProvider()) { UpcomingView(entry: $0) }
      .configurationDisplayName("Coming Up")
      .description("Your next birthdays and anniversaries.")
      .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline, .accessoryCircular])
  }
}

struct UpcomingView: View {
  @Environment(\.widgetFamily) private var family
  @Environment(\.colorScheme) private var scheme
  let entry: DayEntry

  var body: some View {
    Group {
      if let data = entry.data, data.enabled {
        let items = data.next(from: entry.day)
        if let first = items.first {
          content(data, first, items).opens(first.path)
        } else if data.almanac(on: entry.day) == nil {
          // 渡された日数を過ぎると、予定がないのか、まだ受け取っていないのかがわからない。
          Notice(text: "Open Hitokoyomi to update.")
        } else {
          Notice(text: "Nothing coming up")
        }
      } else {
        Notice(text: "Choose what to show in Hitokoyomi’s settings.").opens("/settings/widgets")
      }
    }
    .containerBackground(.background, for: .widget)
  }

  @ViewBuilder
  private func content(_ data: WidgetData, _ first: WidgetData.Upcoming, _ items: [WidgetData.Upcoming]) -> some View {
    let until = data.untilText(first, from: entry.day)
    let hidden = data.hideNames
    switch family {
    case .accessoryInline:
      Label("\(hidden ? first.kind : first.title) \(until)", systemImage: symbol(first)).privacySensitive()
    case .accessoryCircular:
      ZStack {
        AccessoryWidgetBackground()
        VStack(spacing: 0) {
          Image(systemName: symbol(first)).font(.caption)
          Text(verbatim: "\(first.day - entry.day)").font(.title2.weight(.semibold)).minimumScaleFactor(0.5)
        }
      }
      .accessibilityElement(children: .ignore)
      .accessibilityLabel(Text(verbatim: "\(first.kind) \(until)"))
    case .accessoryRectangular:
      VStack(alignment: .leading, spacing: 0) {
        Label(until, systemImage: symbol(first)).font(.headline).widgetAccentable()
        Text(verbatim: hidden ? first.kind : first.title).privacySensitive()
        // 年齢も伏せる。
        Text(verbatim: hidden ? first.date : "\(first.date) · \(first.detail)").font(.caption).foregroundStyle(.secondary).privacySensitive()
      }
      .lineLimit(1)
      .minimumScaleFactor(0.8)
      .frame(maxWidth: .infinity, alignment: .leading)
    case .systemMedium:
      VStack(spacing: 8) {
        ForEach(Array(items.prefix(3).enumerated()), id: \.offset) { _, item in
          Link(destination: URL(string: "hitokoyomi:/" + item.path)!) { row(data, item) }
        }
      }
      .frame(maxHeight: .infinity, alignment: .top)
    default:
      VStack(alignment: .leading, spacing: 2) {
        Label(until, systemImage: symbol(first))
          .font(.headline)
          .foregroundStyle(data.accentColor(scheme))
          .widgetAccentable()
        Spacer(minLength: 0)
        Text(verbatim: first.title).font(.title3.weight(.semibold)).lineLimit(2).privacySensitive()
        Text(verbatim: first.detail).font(.subheadline).lineLimit(1).privacySensitive()
        Text(verbatim: first.date).font(.caption).foregroundStyle(.secondary).lineLimit(1)
      }
      .minimumScaleFactor(0.7)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
  }

  private func row(_ data: WidgetData, _ item: WidgetData.Upcoming) -> some View {
    HStack(spacing: 8) {
      Image(systemName: symbol(item)).font(.footnote).foregroundStyle(data.accentColor(scheme)).widgetAccentable().frame(width: 18)
      VStack(alignment: .leading, spacing: 0) {
        Text(verbatim: item.title).font(.subheadline.weight(.semibold)).privacySensitive()
        Text(verbatim: "\(item.date) · \(item.detail)").font(.caption).foregroundStyle(.secondary).privacySensitive()
      }
      Spacer(minLength: 4)
      Text(verbatim: data.untilText(item, from: entry.day)).font(.subheadline).foregroundStyle(data.accentColor(scheme)).layoutPriority(1)
    }
    .lineLimit(1)
    .foregroundStyle(.primary)
  }

  private func symbol(_ item: WidgetData.Upcoming) -> String { item.birthday ? "gift" : "heart" }
}
