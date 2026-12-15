import SwiftUI

extension Color {
    init(hex: UInt32) { self.init(red: Double((hex >> 16) & 255) / 255, green: Double((hex >> 8) & 255) / 255, blue: Double(hex & 255) / 255) }
    static let ink = Color(hex: 0x151515)
    static let paper = Color(hex: 0xFDFDF8)
    static let sky = Color(hex: 0x8FCBF0)
    static let grass = Color(hex: 0x5DA93C)
    static let dirt = Color(hex: 0x86592D)
}

func pxFont(_ size: CGFloat, _ weight: Font.Weight = .bold) -> Font { .system(size: size, weight: weight, design: .monospaced) }

enum StatKind: CaseIterable {
    case descanso, fuerza, dieta, agua
    var label: String { ["Descanso", "Fuerza", "Dieta", "Agua"][StatKind.allCases.firstIndex(of: self)!] }
    var color: Color { [Color(hex: 0x1D4AFF), Color(hex: 0xF54E00), Color(hex: 0xF1A82C), Color(hex: 0x4FA8E8)][StatKind.allCases.firstIndex(of: self)!] }
    func value(_ s: GameState) -> Int { [s.d, s.f, s.di, s.a][StatKind.allCases.firstIndex(of: self)!] }
}

struct BarView: View {
    let value: Int
    let color: Color
    var height: CGFloat = 8
    var body: some View {
        GeometryReader { g in
            ZStack(alignment: .leading) {
                Rectangle().fill(Color(hex: 0xE5E7E0))
                Rectangle().fill(value < 20 ? Color(hex: 0xD62F2F) : color).frame(width: g.size.width * CGFloat(min(max(value, 0), 100)) / 100)
            }
        }
        .frame(height: height).clipShape(RoundedRectangle(cornerRadius: 1))
    }
}

struct Sprite: View {
    let name: String
    var body: some View { Image(name).interpolation(.none).resizable().aspectRatio(contentMode: .fit) }
}
