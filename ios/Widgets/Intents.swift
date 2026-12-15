import AppIntents
import WidgetKit

// Los botones de los widgets. openAppWhenRun = false: se ejecutan en segundo plano, sin abrir la app.
// Nada se reintenta solo: /api/glass y /api/meal no son idempotentes y un reintento contaría doble.

struct SipIntent: AppIntent {
    static var title: LocalizedStringResource = "Tomar un vaso de agua"
    static var description = IntentDescription("Registra un vaso de agua (+12) en MamadOS.")
    static var openAppWhenRun: Bool = false

    func perform() async throws -> some IntentResult {
        do {
            _ = try await API.call("glass", post: [:])
            WidgetStore.setFlash(Flash(label: "+1", ok: true))
        } catch {
            WidgetStore.setFlash(Flash(label: "sin conexión", ok: false))
        }
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}

struct PortionIntent: AppIntent {
    static var title: LocalizedStringResource = "Elegir porción"
    static var openAppWhenRun: Bool = false
    @Parameter(title: "Porción", default: "comida") var portion: String

    init() {}
    init(portion: String) { self.portion = portion }

    func perform() async throws -> some IntentResult {
        WidgetStore.setPortion(portion)
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}

struct MealIntent: AppIntent {
    static var title: LocalizedStringResource = "Registrar comida"
    static var description = IntentDescription("Registra una comida del tipo elegido con la porción seleccionada.")
    static var openAppWhenRun: Bool = false
    @Parameter(title: "Tipo", default: "fit") var tipo: String

    init() {}
    init(tipo: String) { self.tipo = tipo }

    func perform() async throws -> some IntentResult {
        let porcion = WidgetStore.portion()
        let tipoLabel = Names.types.first { $0.key == tipo }?.label ?? tipo
        let porLabel = Names.portions.first { $0.key == porcion }?.label ?? porcion
        do {
            _ = try await API.call("meal", post: ["tipo": tipo, "porcion": porcion])
            WidgetStore.setFlash(Flash(label: "\(tipoLabel) · \(porLabel)", ok: true))
        } catch {
            WidgetStore.setFlash(Flash(label: "sin conexión", ok: false))
        }
        WidgetCenter.shared.reloadAllTimelines()
        return .result()
    }
}
