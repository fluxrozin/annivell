import AppIntents
import SwiftUI
import UIKit
import WidgetKit

struct EventEntity: AppEntity {
  static let typeDisplayRepresentation: TypeDisplayRepresentation = "Anniversary"
  static let defaultQuery = EventQuery()

  let id: String
  let title: String

  var displayRepresentation: DisplayRepresentation { DisplayRepresentation(title: "\(title)") }
}

struct EventQuery: EntityQuery {
  func entities(for identifiers: [String]) async throws -> [EventEntity] { all().filter { identifiers.contains($0.id) } }
  func suggestedEntities() async throws -> [EventEntity] { all() }

  private func all() -> [EventEntity] { (WidgetData.load()?.events ?? []).map { EventEntity(id: $0.id, title: $0.title) } }
}

struct ChooseEventIntent: WidgetConfigurationIntent {
  static let title: LocalizedStringResource = "Choose an Anniversary"

  @Parameter(title: "Anniversary")
  var event: EventEntity?
}

struct CounterEntry: TimelineEntry {
  let date: Date
  let data: WidgetData?
  let event: WidgetData.Event?
  let photo: UIImage?
  /// ウィジェットの編集で選んだ記念日が、渡された中にない
  let chosenIsMissing: Bool
}

struct CounterProvider: AppIntentTimelineProvider {
  func placeholder(in context: Context) -> CounterEntry { CounterEntry(date: Date(), data: nil, event: nil, photo: nil, chosenIsMissing: false) }

  func snapshot(for configuration: ChooseEventIntent, in context: Context) async -> CounterEntry {
    entries(configuration, [Date()])[0]
  }

  func timeline(for configuration: ChooseEventIntent, in context: Context) async -> Timeline<CounterEntry> {
    Timeline(entries: entries(configuration, Days.moments()), policy: .atEnd)
  }

  private func entries(_ configuration: ChooseEventIntent, _ dates: [Date]) -> [CounterEntry] {
    let data = WidgetData.load()
    // 選んでいなければ、先頭 (お気に入りが先) を出す。選んだ記念日が消えていれば、ほかのものには替えない。
    let event: WidgetData.Event?
    if let chosen = configuration.event?.id {
      event = data?.events.first(where: { $0.id == chosen })
    } else {
      event = data?.events.first
    }
    let chosenIsMissing = configuration.event != nil && event == nil && data?.events.isEmpty == false
    let photo = event.flatMap { $0.photo.isEmpty ? nil : SharedGroup.read(account: $0.photo) }.flatMap { UIImage(data: $0) }
    return dates.map { CounterEntry(date: $0, data: data, event: event, photo: photo, chosenIsMissing: chosenIsMissing) }
  }
}

/// 記念日からの日数。写真か、記念日の色を背景にする。
struct CounterWidget: Widget {
  var body: some WidgetConfiguration {
    AppIntentConfiguration(kind: "counter", intent: ChooseEventIntent.self, provider: CounterProvider()) { CounterView(entry: $0) }
      .configurationDisplayName("Day Count")
      .description("How long it has been since an anniversary, with its photo.")
      .supportedFamilies([.systemSmall, .accessoryRectangular])
  }
}

struct CounterView: View {
  @Environment(\.widgetFamily) private var family
  let entry: CounterEntry

  var body: some View {
    Group {
      if let data = entry.data, let event = entry.event {
        if let count = event.count(at: Days.number(entry.date) - data.start) {
          content(data, event, count).opens(event.path)
        } else {
          Notice(text: "Open Hitokoyomi to update.")
        }
      } else if entry.chosenIsMissing {
        Notice(text: "Touch and hold, then edit the widget to choose an anniversary.")
      } else {
        Notice(text: "Choose what to show in Hitokoyomi’s settings.").opens("/settings/widgets")
      }
    }
    .containerBackground(for: .widget) { background }
  }

  @ViewBuilder
  private func content(_ data: WidgetData, _ event: WidgetData.Event, _ count: String) -> some View {
    if family == .accessoryRectangular {
      VStack(alignment: .leading, spacing: 0) {
        Text(verbatim: data.hideNames ? String(localized: "Anniversary") : event.title).font(.caption).privacySensitive()
        Text(verbatim: data.hideNames ? event.withoutLabel(count) : count).font(.headline).widgetAccentable()
      }
      .lineLimit(1)
      .minimumScaleFactor(0.6)
      .frame(maxWidth: .infinity, alignment: .leading)
    } else {
      VStack(alignment: .leading, spacing: 2) {
        Spacer(minLength: 0)
        Text(verbatim: event.title).font(.subheadline.weight(.semibold)).lineLimit(2).privacySensitive()
        Text(verbatim: count).font(.title2.weight(.bold)).lineLimit(1).minimumScaleFactor(0.5)
      }
      .foregroundStyle(.white)
      .shadow(color: .black.opacity(0.45), radius: 3, y: 1)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
  }

  @ViewBuilder
  private var background: some View {
    if family == .accessoryRectangular {
      Color.clear
    } else if let photo = entry.photo {
      Image(uiImage: photo).resizable().scaledToFill()
        // 明るい写真でも文字を読めるようにする。
        .overlay(LinearGradient(colors: [.clear, .black.opacity(0.5)], startPoint: .center, endPoint: .bottom))
    } else if let event = entry.event {
      LinearGradient(colors: [Color(hex: event.top), Color(hex: event.bottom)], startPoint: .top, endPoint: .bottom)
        // 白い文字を読めるようにする。濃さは src/domain/photo/background.ts の TEXT_SHADE と同じ。
        .overlay(LinearGradient(
          stops: [.init(color: .clear, location: 0), .init(color: .black.opacity(0.45), location: 0.4)], startPoint: .top, endPoint: .bottom))
    } else {
      Rectangle().fill(.background)
    }
  }
}
