import WidgetKit
import SwiftUI

struct BetoEntry: TimelineEntry {
    let date: Date
    let state: GameState?
    let stale: Bool
    let flash: Flash?
    let portion: String
}

struct BetoProvider: TimelineProvider {
    static let sample = GameState(stats: Stats(descanso: 60, fuerza: 72, dieta: 55, agua: 30), junk: 1, torn: 1, lost: false, beast: false, streak: 3, dead: false, stage: "mamado", days: nil, log: nil)

    func placeholder(in context: Context) -> BetoEntry { BetoEntry(date: Date(), state: Self.sample, stale: false, flash: nil, portion: "comida") }

    func getSnapshot(in context: Context, completion: @escaping (BetoEntry) -> Void) {
        if context.isPreview { completion(placeholder(in: context)); return }
        completion(BetoEntry(date: Date(), state: Cache.load()?.state ?? Self.sample, stale: false, flash: nil, portion: WidgetStore.portion()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<BetoEntry>) -> Void) {
        Task {
            let now = Date()
            let flash = WidgetStore.activeFlash(now)
            var state = Cache.load()
            var stale = false
            // Tras tocar un botón el caché ya está fresco: no se vuelve a pedir.
            if state == nil || now.timeIntervalSince(state!.at) > 8 {
                do { state = (try await API.call("state").state).map { ($0, Date()) } ?? state }
                catch { stale = true }
            }
            let portion = WidgetStore.portion(now)
            var entries = [BetoEntry(date: now, state: state?.state, stale: stale, flash: flash, portion: portion)]
            // Segunda entrada: la confirmación "+1" aparece y 2 segundos después se retira.
            if flash != nil { entries.append(BetoEntry(date: now.addingTimeInterval(2.2), state: state?.state, stale: stale, flash: nil, portion: portion)) }
            completion(Timeline(entries: entries, policy: .after(now.addingTimeInterval(20 * 60))))
        }
    }
}
