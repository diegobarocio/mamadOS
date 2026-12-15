import WidgetKit
import SwiftUI
import AppIntents

struct WaterView: View {
    let e: BetoEntry
    private var agua: Int { e.state?.a ?? 0 }

    var body: some View {
        Button(intent: SipIntent()) {
            ZStack {
                VStack(spacing: 6) {
                    HStack {
                        Text("AGUA").font(pxFont(11))
                        Spacer()
                        Text("\(agua)%").font(pxFont(11)).contentTransition(.numericText())
                    }
                    Image("icon_drop").interpolation(.none).resizable().aspectRatio(contentMode: .fit).frame(maxHeight: .infinity)
                    BarView(value: agua, color: StatKind.agua.color, height: 10)
                    Text(e.stale ? "sin conexión" : "toca = +1 vaso").font(pxFont(9, .semibold)).foregroundStyle(.secondary)
                }
                if let f = e.flash {
                    Text(f.label)
                        .font(pxFont(f.ok ? 30 : 13))
                        .foregroundStyle(f.ok ? Color(hex: 0x1F9E3A) : Color(hex: 0xD62F2F))
                        .shadow(color: .ink, radius: 0, x: 2, y: 2)
                        .transition(.scale(scale: 0.3).combined(with: .move(edge: .bottom)).combined(with: .opacity))
                }
            }
            .animation(.spring(response: 0.35, dampingFraction: 0.55), value: e.flash)
        }
        .buttonStyle(.plain)
        .foregroundStyle(Color.ink)
        .containerBackground(Color(hex: 0xC4E6FF), for: .widget)
    }
}

struct WaterWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MamadWater", provider: BetoProvider()) { WaterView(e: $0) }
            .configurationDisplayName("Vaso de agua")
            .description("Toca para registrar un vaso de agua. No abre la app.")
            .supportedFamilies([.systemSmall])
    }
}
