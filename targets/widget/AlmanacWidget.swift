import SwiftUI
import WidgetKit

/// 今日の日付、和暦、節気と候、月の形。名前は出さないので、何も選んでいなくても使える。
struct AlmanacWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "almanac", provider: DayProvider()) { AlmanacView(entry: $0) }
      .configurationDisplayName("Today’s Almanac")
      .description("The date, the season, and the shape of the moon.")
      .supportedFamilies([.systemSmall, .accessoryRectangular, .accessoryInline, .accessoryCircular])
  }
}

struct AlmanacView: View {
  @Environment(\.widgetFamily) private var family
  let entry: DayEntry

  var body: some View {
    Group {
      if let today = entry.data?.almanac(on: entry.day) {
        content(today).opens("/calendar")
      } else {
        Notice(text: "Open Hitokoyomi to update.")
      }
    }
    .containerBackground(.background, for: .widget)
  }

  @ViewBuilder
  private func content(_ today: WidgetData.Day) -> some View {
    switch family {
    case .accessoryInline:
      Text(verbatim: [today.season, today.moon].filter { !$0.isEmpty }.joined(separator: " · "))
    case .accessoryCircular:
      MoonView(age: today.moonAge).accessibilityElement().accessibilityLabel(Text(verbatim: today.moon))
    case .accessoryRectangular:
      HStack(spacing: 8) {
        MoonView(age: today.moonAge).frame(width: 34, height: 34)
        VStack(alignment: .leading, spacing: 0) {
          Text(verbatim: today.season.isEmpty ? today.date : today.season).font(.headline)
          Text(verbatim: today.phase.isEmpty ? today.moon : today.phase).font(.caption)
          if !today.phase.isEmpty { Text(verbatim: today.moon).font(.caption).foregroundStyle(.secondary) }
        }
        .lineLimit(1)
        .minimumScaleFactor(0.7)
      }
      .frame(maxWidth: .infinity, alignment: .leading)
    default:
      VStack(alignment: .leading, spacing: 2) {
        HStack(alignment: .top) {
          VStack(alignment: .leading, spacing: 0) {
            Text(verbatim: today.date).font(.headline)
            if !today.year.isEmpty { Text(verbatim: today.year).font(.caption).foregroundStyle(.secondary) }
          }
          Spacer(minLength: 4)
          MoonView(age: today.moonAge).frame(width: 36, height: 36)
        }
        Spacer(minLength: 0)
        if !today.season.isEmpty { Text(verbatim: today.season).font(.title3.weight(.semibold)) }
        if !today.phase.isEmpty { Text(verbatim: today.phase).font(.subheadline) }
        Text(verbatim: today.moon).font(.caption).foregroundStyle(.secondary)
      }
      .lineLimit(1)
      .minimumScaleFactor(0.6)
      .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }
  }
}

/// 月の形。北半球の見え方で、満ちる間は右が光る。アプリの moonShape と同じ計算
struct MoonView: View {
  let age: Double

  var body: some View {
    ZStack {
      Circle().fill(Color.primary.opacity(0.18))
      LitMoon(age: age).fill(Color.primary)
    }
    .aspectRatio(1, contentMode: .fit)
    .accessibilityHidden(true)
  }
}

private struct LitMoon: Shape {
  let age: Double

  func path(in rect: CGRect) -> Path {
    let cycle = (age / 29.530589).truncatingRemainder(dividingBy: 1)
    let phase = cycle < 0 ? cycle + 1 : cycle
    let edge = cos(phase * 2 * .pi)
    let radius = min(rect.width, rect.height) / 2
    let steps = 48
    var outer: [CGPoint] = []
    var inner: [CGPoint] = []
    for i in 0...steps {
      let y = Double(i) / Double(steps) * 2 - 1
      let half = (1 - y * y).squareRoot()
      let (limb, terminator) = phase < 0.5 ? (half, half * edge) : (-half, -half * edge)
      outer.append(CGPoint(x: rect.midX + radius * limb, y: rect.midY + radius * y))
      inner.append(CGPoint(x: rect.midX + radius * terminator, y: rect.midY + radius * y))
    }
    var path = Path()
    path.addLines(outer + inner.reversed())
    path.closeSubpath()
    return path
  }
}
