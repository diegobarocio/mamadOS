import WidgetKit
import SwiftUI
import AppIntents

struct FoodView: View {
    let e: BetoEntry

    private var scale: Double { Names.portions.first { $0.key == e.portion }?.scale ?? 1 }
    private let typeColors: [String: UInt32] = ["fit": 0xC8EFC0, "normal": 0xFFFDF7, "grasosa": 0xFFE8A3, "azucarada": 0xFFC8DD, "entrenamiento": 0xC9D3FF, "procesada": 0xFFC4A8]

    var body: some View {
        VStack(spacing: 6) {
            HStack(spacing: 6) {
                if let f = e.flash {
                    Text(f.ok ? "✓ \(f.label)" : f.label).font(pxFont(12))
                        .foregroundStyle(f.ok ? Color(hex: 0x1F9E3A) : Color(hex: 0xD62F2F))
                        .transition(.move(edge: .top).combined(with: .opacity))
                } else {
                    Text("COMIDA").font(pxFont(11))
                }
                Spacer()
                // medidor: cuánto pesa esta comida (colación 0.5 · extra 0.7 · resto 1)
                HStack(spacing: 2) {
                    ForEach(0..<10, id: \.self) { i in
                        Rectangle().fill(i < Int((scale * 10).rounded()) ? Color(hex: 0x5BBF62) : Color(hex: 0xE5E7E0)).frame(width: 7, height: 9)
                    }
                }
            }
            .animation(.spring(response: 0.3, dampingFraction: 0.7), value: e.flash)

            HStack(spacing: 4) {
                ForEach(Names.portions, id: \.key) { p in
                    Button(intent: PortionIntent(portion: p.key)) {
                        Text(p.label).font(pxFont(9, .bold)).lineLimit(1).minimumScaleFactor(0.7)
                            .frame(maxWidth: .infinity).padding(.vertical, 5)
                            .background(e.portion == p.key ? Color(hex: 0xFFE8A3) : Color.white.opacity(0.6))
                            .overlay(RoundedRectangle(cornerRadius: 4).stroke(Color.ink, lineWidth: e.portion == p.key ? 2 : 1))
                    }.buttonStyle(.plain)
                }
            }

            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 3), spacing: 6) {
                ForEach(Names.types, id: \.key) { t in
                    Button(intent: MealIntent(tipo: t.key)) {
                        Text(t.label).font(pxFont(11)).lineLimit(1).minimumScaleFactor(0.7)
                            .frame(maxWidth: .infinity, minHeight: 28)
                            .background(Color(hex: typeColors[t.key] ?? 0xFFFFFF))
                            .overlay(RoundedRectangle(cornerRadius: 5).stroke(Color.ink, lineWidth: 1.5))
                            .clipShape(RoundedRectangle(cornerRadius: 5))
                    }.buttonStyle(.plain)
                }
            }
        }
        .foregroundStyle(Color.ink)
        .containerBackground(Color(hex: 0xE9F6E4), for: .widget)
    }
}

struct FoodWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "MamadFood", provider: BetoProvider()) { FoodView(e: $0) }
            .configurationDisplayName("Comida")
            .description("Elige la porción y toca el tipo de comida para registrarla. No abre la app.")
            .supportedFamilies([.systemMedium])
    }
}
