import WidgetKit
import SwiftUI

private struct Scene: View {
    let s: GameState
    var spriteHeight: CGFloat
    var body: some View {
        ZStack(alignment: .bottom) {
            (s.stage == "bestia" ? Color(hex: 0x3B2350) : s.stage == "enfermo" || s.isDead ? Color(hex: 0xAEB9C4) : Color.sky)
            VStack(spacing: 0) {
                Sprite(name: s.spriteName).frame(height: spriteHeight).padding(.bottom, -2)
                Rectangle().fill(Color.grass).frame(height: 8)
            }
        }
    }
}

private struct StatBars: View {
    let s: GameState
    var showValue = false
    var body: some View {
        VStack(spacing: 5) {
            ForEach(StatKind.allCases, id: \.self) { k in
                HStack(spacing: 8) {
                    Text(k.label).font(.system(size: 12, weight: .semibold)).frame(width: 62, alignment: .leading)
                    BarView(value: k.value(s), color: k.color)
                    if showValue { Text("\(k.value(s))").font(pxFont(10, .semibold)).frame(width: 24, alignment: .trailing) }
                }
            }
        }
    }
}

struct StatusView: View {
    let e: BetoEntry
    @Environment(\.widgetFamily) var family

    var body: some View {
        if let s = e.state {
            switch family {
            case .systemSmall: small(s)
            case .systemMedium: medium(s)
            case .systemLarge: large(s)
            case .accessoryCircular:
                Gauge(value: Double(s.avg), in: 0...100) { Text("") } currentValueLabel: { Text("\(s.avg)").font(pxFont(15)) }
                    .gaugeStyle(.accessoryCircularCapacity)
                    .containerBackground(.clear, for: .widget)
            case .accessoryRectangular:
                VStack(alignment: .leading, spacing: 2) {
                    Text("Beto · Nv \(s.nivel)").font(pxFont(13))
                    Text("\(s.stageName) · Agua \(s.a)%").font(.system(size: 12))
                    ProgressView(value: Double(s.a), total: 100)
                }.containerBackground(.clear, for: .widget)
            case .accessoryInline:
                Text("Beto \(s.stageName) · Agua \(s.a)%")
            default: small(s)
            }
        } else {
            Text("Abre MamadOS una vez").font(pxFont(12)).containerBackground(Color.paper, for: .widget)
        }
    }

    private func small(_ s: GameState) -> some View {
        VStack(spacing: 0) {
            ZStack(alignment: .topLeading) {
                Scene(s: s, spriteHeight: 82)
                Text("Nv \(s.nivel)").font(pxFont(12)).padding(.top, 10).padding(.leading, 12)
            }
            VStack(alignment: .leading, spacing: 6) {
                Text(s.stageName).font(pxFont(14))
                HStack(spacing: 5) { ForEach(StatKind.allCases, id: \.self) { BarView(value: $0.value(s), color: $0.color) } }
            }
            .padding(.horizontal, 14).padding(.vertical, 8).frame(maxWidth: .infinity, alignment: .leading).frame(height: 62).background(Color.paper)
        }
        .foregroundStyle(Color.ink)
        .containerBackground(Color.paper, for: .widget)
    }

    private func medium(_ s: GameState) -> some View {
        HStack(spacing: 0) {
            Scene(s: s, spriteHeight: 96).frame(width: 132)
            VStack(alignment: .leading, spacing: 5) {
                HStack { Text("Beto · Nv \(s.nivel)").font(pxFont(14)); Spacer(); Text(s.stageName).font(pxFont(10, .semibold)).foregroundStyle(.secondary) }
                StatBars(s: s)
                Text(s.coach).font(.system(size: 11)).lineLimit(2).minimumScaleFactor(0.85)
            }
            .padding(.horizontal, 14).padding(.vertical, 10)
        }
        .foregroundStyle(Color.ink)
        .containerBackground(Color.paper, for: .widget)
    }

    private func large(_ s: GameState) -> some View {
        let week = s.last7, top = max(week.map { $0.count }.max() ?? 1, 4)
        return VStack(spacing: 0) {
            ZStack(alignment: .topLeading) {
                Scene(s: s, spriteHeight: 96)
                Text("Beto · Nv \(s.nivel)").font(pxFont(12)).foregroundStyle(.white).padding(.horizontal, 8).padding(.vertical, 4).background(Color.ink, in: RoundedRectangle(cornerRadius: 4)).padding(14)
            }.frame(height: 150)
            VStack(alignment: .leading, spacing: 10) {
                LazyVGrid(columns: [GridItem(.flexible(), spacing: 16), GridItem(.flexible())], spacing: 8) {
                    ForEach(StatKind.allCases, id: \.self) { k in
                        VStack(spacing: 3) {
                            HStack { Text(k.label).font(.system(size: 12, weight: .semibold)); Spacer(); Text("\(k.value(s))%").font(pxFont(11, .semibold)) }
                            BarView(value: k.value(s), color: k.color)
                        }
                    }
                }
                Text("Últimos 7 días · eventos").font(pxFont(10, .semibold)).foregroundStyle(.secondary)
                HStack(alignment: .bottom, spacing: 8) {
                    ForEach(Array(week.enumerated()), id: \.offset) { i, d in
                        VStack(spacing: 2) {
                            Rectangle().fill(i == 6 ? Color(hex: 0xF54E00) : Color(hex: 0xF1A82C)).frame(height: max(3, 40 * CGFloat(d.count) / CGFloat(top)))
                            Text(d.letter).font(pxFont(9, .semibold))
                        }.frame(maxWidth: .infinity, alignment: .bottom)
                    }
                }.frame(height: 56)
                Text(s.coach).font(.system(size: 12)).lineLimit(2).padding(8).frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color.ink).foregroundStyle(Color.paper).clipShape(RoundedRectangle(cornerRadius: 8))
            }.padding(14)
        }
        .foregroundStyle(Color.ink)
        .containerBackground(Color.paper, for: .widget)
    }
}

struct StatusWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MamadStatus", provider: BetoProvider()) { StatusView(e: $0) }
            .configurationDisplayName("Beto")
            .description("Cómo va tu wey: etapa, nivel y stats.")
            .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryCircular, .accessoryRectangular, .accessoryInline])
            .contentMarginsDisabled()
    }
}
