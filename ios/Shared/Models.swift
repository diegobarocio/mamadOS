import Foundation

// Espejo del estado que devuelve el servidor (api/). El servidor ya aplica el desgaste,
// así que `stage` llega actualizado; aquí solo se derivan nivel, playera y textos.
struct Stats: Codable, Equatable { var descanso: Double; var fuerza: Double; var dieta: Double; var agua: Double }
struct LogEntry: Codable, Equatable { let name: String; let ts: Double }

struct GameState: Codable, Equatable {
    let stats: Stats
    let junk: Int
    let torn: Int
    let lost: Bool
    let beast: Bool
    let streak: Int
    let dead: Bool?
    let stage: String
    let days: [String: Int]?
    let log: [LogEntry]?
}

struct Envelope: Codable { let state: GameState?; let none: Bool?; let blocked: String? }

private func jsRound(_ x: Double) -> Int { Int((x + 0.5).rounded(.down)) } // Math.round de JS

extension GameState {
    var isDead: Bool { dead ?? false }
    var d: Int { jsRound(stats.descanso) }
    var f: Int { jsRound(stats.fuerza) }
    var di: Int { jsRound(stats.dieta) }
    var a: Int { jsRound(stats.agua) }
    var avg: Int { jsRound(Double(d + f + di + a) / 4) }
    var nivel: Int { 1 + avg / 10 }

    // Igual que shirtOf() del juego, más la bandera `lost` (playera perdida para siempre).
    var shirtKey: String {
        if lost { return "none" }
        switch stage {
        case "bestia": return "torn3"
        case "ultra": return "torn2"
        case "mamado": return torn >= 2 ? "torn2" : "torn1"
        default: return torn > 0 ? "none" : "full"
        }
    }
    var spriteName: String { isDead ? "beto_muerto" : "beto_\(stage)_\(shirtKey)" }
    var stageName: String { Names.stage[stage] ?? stage }
    var coach: String { Names.coach[stage] ?? "" }

    // Últimos 7 días (más viejo -> hoy) de eventos, en zona de México como el servidor.
    var last7: [(letter: String, count: Int)] {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(identifier: "America/Mexico_City")!
        let fmt = DateFormatter(); fmt.calendar = cal; fmt.timeZone = cal.timeZone; fmt.dateFormat = "yyyy-MM-dd"
        let letters = ["D", "L", "M", "M", "J", "V", "S"]
        return (0..<7).map { i in
            let day = cal.date(byAdding: .day, value: i - 6, to: Date())!
            return (letters[cal.component(.weekday, from: day) - 1], days?[fmt.string(from: day)] ?? 0)
        }
    }
}

enum Names {
    static let stage = ["muerto": "RIP", "enfermo": "Enfermo", "flaco": "Flaco", "gordo": "Gordito", "bien": "Bien", "mamado": "Mamado", "ultra": "Ultra mamado", "bestia": "Modo Bestia"]
    static let coach = [
        "muerto": "Beto murió tras un mes en mal estado. Abre MamadOS y dale a Nuevo Beto.",
        "enfermo": "Se te enfermó por falta de agua y sueño. Hoy nada de pesas: duerme y tómale.",
        "flaco": "Está en los huesos. Dale de comer bien antes de pensar en entrenar.",
        "gordo": "Mucha chatarra y poco gym. Cambia la hamburguesa por una ensalada y a moverse.",
        "bien": "Va bien. Si entrenas y comes bien unos días, empieza a marcarse.",
        "mamado": "Ya se le ven los músculos y la playera no aguanta. Cuidado: si lo descuidas, la pierde.",
        "ultra": "Ultra mamado. Mantén la racha y quién sabe qué pase...",
        "bestia": "Desbloqueaste el Modo Bestia. Nadie lo puede detener."
    ]
    static let types: [(key: String, label: String)] = [("fit", "Fit"), ("normal", "Normal"), ("grasosa", "Grasosa"), ("azucarada", "Azucarada"), ("entrenamiento", "Entreno"), ("procesada", "Procesada")]
    static let portions: [(key: String, label: String, scale: Double)] = [("colacion", "Colación", 0.5), ("desayuno", "Desayuno", 1), ("comida", "Comida", 1), ("cena", "Cena", 1), ("extra", "Extra", 0.7)]
}
