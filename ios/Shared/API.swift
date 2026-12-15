import Foundation

enum Config {
    static let baseURL = URL(string: "https://mamados-rouge.vercel.app")!
    // El código de acceso (APP_TOKEN) se inyecta al compilar desde ios/Secrets.xcconfig (no está en git).
    static var token: String { (Bundle.main.object(forInfoDictionaryKey: "MamadToken") as? String) ?? "" }
}

enum API {
    struct Failure: Error { let message: String }

    static func call(_ path: String, post body: [String: Any]? = nil) async throws -> Envelope {
        // URL(string:) y no appendingPathComponent: este último codifica el "?" de "state?open=1" y daba 404.
        var req = URLRequest(url: URL(string: "api/\(path)", relativeTo: Config.baseURL)!)
        req.timeoutInterval = 12
        req.setValue(Config.token, forHTTPHeaderField: "x-app-token")
        if let body {
            req.httpMethod = "POST"
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
            req.httpBody = try JSONSerialization.data(withJSONObject: body)
        }
        let (data, resp) = try await URLSession.shared.data(for: req)
        let code = (resp as? HTTPURLResponse)?.statusCode ?? 0
        guard code == 200 || code == 409 else { throw Failure(message: code == 401 ? "código de acceso incorrecto" : "servidor \(code)") }
        let env = try JSONDecoder().decode(Envelope.self, from: data)
        if let s = env.state { Cache.save(s) }
        return env
    }
}

// Último estado conocido (para mostrar algo sin red). Cada proceso (app / widgets) tiene su copia.
enum Cache {
    private static let key = "mamados.state", atKey = "mamados.stateAt"
    static func save(_ s: GameState) {
        if let d = try? JSONEncoder().encode(s) { UserDefaults.standard.set(d, forKey: key); UserDefaults.standard.set(Date(), forKey: atKey) }
    }
    static func load() -> (state: GameState, at: Date)? {
        guard let d = UserDefaults.standard.data(forKey: key), let s = try? JSONDecoder().decode(GameState.self, from: d) else { return nil }
        return (s, (UserDefaults.standard.object(forKey: atKey) as? Date) ?? .distantPast)
    }
}
