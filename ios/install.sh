#!/bin/zsh
# Compila MamadOS firmado con tu Apple ID y lo instala en tu iPhone conectado por cable.
# La app firmada con una cuenta gratuita CADUCA A LOS 7 DÍAS: vuelve a correr este script para renovarla.
set -e
cd "$(dirname "$0")"
[[ -f Secrets.xcconfig ]] || { echo "Falta ios/Secrets.xcconfig (copia Secrets.xcconfig.example)"; exit 1; }
xcodegen generate >/dev/null

UDID="$1"
if [[ -z "$UDID" ]]; then
  xcrun devicectl list devices --json-output /tmp/mamados-devices.json >/dev/null 2>&1 || true
  UDID=$(python3 - <<'PY'
import json
try:
    d = json.load(open('/tmp/mamados-devices.json'))['result']['devices']
    ok = [x for x in d if x.get('hardwareProperties', {}).get('platform') == 'iOS' and x.get('connectionProperties', {}).get('tunnelState') in ('connected', 'available')]
    print(ok[0]['hardwareProperties']['udid'] if ok else '')
except Exception:
    print('')
PY
)
fi
[[ -n "$UDID" ]] || { echo "No encuentro tu iPhone. Conéctalo por cable, desbloquéalo y confía en esta Mac."; exit 1; }
echo "iPhone: $UDID"

xcodebuild -project MamadOS.xcodeproj -scheme MamadOS -configuration Debug \
  -destination "id=$UDID" -allowProvisioningUpdates -derivedDataPath build build | tail -5
xcrun devicectl device install app --device "$UDID" build/Build/Products/Debug-iphoneos/MamadOS.app
echo "Listo. La primera vez: Ajustes > General > VPN y gestión de dispositivos > confía en tu perfil."
