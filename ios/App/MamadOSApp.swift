import SwiftUI
import WidgetKit

@main
struct MamadOSApp: App {
    var body: some Scene { WindowGroup { HomeView() } }
}

struct HomeView: View {
    @State private var state: GameState? = Cache.load()?.state
    @State private var message: String?
    @State private var loading = false

    var body: some View {
        ScrollView {
            VStack(spacing: 16) {
                Text("MamadOS").font(pxFont(22))
                if let s = state {
                    ZStack(alignment: .bottom) {
                        (s.stage == "bestia" ? Color(hex: 0x3B2350) : s.isDead ? Color(hex: 0xAEB9C4) : Color.sky)
                        VStack(spacing: 0) { Sprite(name: s.spriteName).frame(height: 190); Rectangle().fill(Color.grass).frame(height: 10) }
                    }
                    .frame(height: 220).clipShape(RoundedRectangle(cornerRadius: 12)).overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.ink, lineWidth: 2))
                    Text("Beto · \(s.stageName) · Nv \(s.nivel)").font(pxFont(16))
                    VStack(spacing: 8) {
                        ForEach(StatKind.allCases, id: \.self) { k in
                            HStack { Text(k.label).font(.system(size: 14, weight: .semibold)).frame(width: 80, alignment: .leading); BarView(value: k.value(s), color: k.color, height: 12); Text("\(k.value(s))").font(pxFont(12)).frame(width: 32, alignment: .trailing) }
                        }
                    }
                    Text(s.coach).font(.system(size: 15)).padding(12).frame(maxWidth: .infinity, alignment: .leading).background(Color(hex: 0xFFF59A)).overlay(Rectangle().stroke(Color.ink, lineWidth: 2))
                }
                if let m = message { Text(m).font(pxFont(12)).foregroundStyle(Color(hex: 0xD62F2F)) }
                Button { Task { await refresh() } } label: { Text(loading ? "Actualizando…" : "Actualizar").font(pxFont(14)).frame(maxWidth: .infinity).padding(.vertical, 12).background(Color(hex: 0xFFE8A3)).overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.ink, lineWidth: 2)) }
                    .buttonStyle(.plain).disabled(loading)
                Text("Para jugar y conectar Strava abre mamados-rouge.vercel.app. Aquí solo ves a Beto; los widgets (agua, comida y estado) se agregan desde la pantalla de inicio: mantén pulsado → +.")
                    .font(.system(size: 13)).foregroundStyle(.secondary)
            }
            .padding(20).foregroundStyle(Color.ink)
        }
        .background(Color(hex: 0xF6E6CF).ignoresSafeArea())
        .task { await refresh() }
    }

    private func refresh() async {
        loading = true; defer { loading = false }
        do {
            let env = try await API.call("state?open=1")
            state = env.state; message = env.none == true ? "Aún no hay Beto en el servidor: abre el sitio una vez." : nil
            WidgetCenter.shared.reloadAllTimelines()
        } catch let e as API.Failure { message = e.message } catch { message = "sin conexión" }
    }
}
