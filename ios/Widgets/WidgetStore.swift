import Foundation

// Estado propio de los widgets (selección de porción y la confirmación "+1"). Vive en el proceso de la extensión.
struct Flash: Equatable { let label: String; let ok: Bool }

enum WidgetStore {
    private static let d = UserDefaults.standard

    static func defaultPortion(_ now: Date = Date()) -> String {
        let h = Calendar.current.component(.hour, from: now)
        return h < 11 ? "desayuno" : h < 16 ? "comida" : h < 21 ? "cena" : "colacion"
    }
    // Una porción elegida vale 90 minutos; después vuelve a la sugerida por la hora.
    static func portion(_ now: Date = Date()) -> String {
        if let p = d.string(forKey: "portion"), let at = d.object(forKey: "portionAt") as? Date, now.timeIntervalSince(at) < 5400 { return p }
        return defaultPortion(now)
    }
    static func setPortion(_ p: String) { d.set(p, forKey: "portion"); d.set(Date(), forKey: "portionAt") }

    static func setFlash(_ f: Flash) { d.set(f.label, forKey: "flashLabel"); d.set(f.ok, forKey: "flashOK"); d.set(Date(), forKey: "flashAt") }
    static func activeFlash(_ now: Date = Date()) -> Flash? {
        guard let at = d.object(forKey: "flashAt") as? Date, now.timeIntervalSince(at) < 4, let l = d.string(forKey: "flashLabel") else { return nil }
        return Flash(label: l, ok: d.bool(forKey: "flashOK"))
    }
}
