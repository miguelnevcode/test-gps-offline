# Prueba de GPS sin conexión

Prototipo aislado para validar si un teléfono puede registrar coordenadas GPS **sin internet**. Forma parte de la investigación técnica del proyecto **Libreta Digital Agrícola** (issue PED-23).

> [!NOTE]
> Es una app de prueba, no la app final. Solo lee coordenadas: no descarga ni muestra mapas, no envía datos a ningún servidor y no guarda nada al cerrarse.

## Qué hace

- Muestra el estado del teléfono: permiso de ubicación, GPS encendido, proveedores disponibles, tipo de red, acceso a internet y modo avión.
- Pide el permiso de ubicación y, si se negó, lleva a los ajustes del sistema.
- Captura la posición actual con precisión máxima, con un límite de espera de 60 s.
- Consulta la última posición conocida del sistema.
- Registra cada captura con latitud, longitud, precisión en metros, tiempo de respuesta, antigüedad de la posición y estado de la red.
- Avisa cuando no hay posición e indica el motivo: permiso denegado, GPS apagado o sin señal.
- Permite marcar el escenario de cada captura: exterior, interior, modo avión o tras reinicio.

## Especificaciones

| | |
|---|---|
| **Framework** | Expo SDK 58 · React Native 0.88 · React 19 |
| **Lenguaje** | TypeScript |
| **Navegación** | Expo Router |
| **Ubicación** | `expo-location` (permiso solo en primer plano) |
| **Red** | `expo-network` |
| **Plataformas** | Android (prioridad del piloto) · iOS sin probar |
| **Permisos** | `ACCESS_FINE_LOCATION`, `ACCESS_COARSE_LOCATION` en Android; `NSLocationWhenInUseUsageDescription` en iOS |

## Requisitos

- [Node.js](https://nodejs.org/) LTS
- Un teléfono con [Expo Go](https://expo.dev/go) instalado, en la misma red Wi-Fi que la computadora
- Para la prueba después de reiniciar: una cuenta de [Expo](https://expo.dev) para generar el APK con EAS Build

## Instalación

```bash
git clone https://github.com/miguelnevcode/test-gps-offline.git
cd test-gps-offline
npm install
```

## Uso

### Con Expo Go

1. Inicia el servidor de desarrollo:

   ```bash
   npx expo start
   ```

2. Escanea el código QR:
   - **Android:** desde la app Expo Go, con el botón *Scan QR code*.
   - **iPhone:** con la app de Cámara.

3. En la pestaña **GPS**, toca **Pedir permiso** y después **Capturar posición**.

> [!TIP]
> Si el teléfono no conecta y la computadora tiene más de una red (por ejemplo, un adaptador de VirtualBox), fija la IP del Wi-Fi:
>
> ```powershell
> $env:REACT_NATIVE_PACKAGER_HOSTNAME="192.168.x.x"; npx expo start
> ```
>
> También puedes usar `npx expo start --tunnel`.

### Con un APK (prueba después de reiniciar)

Expo Go necesita la computadora para cargar la app, así que la prueba después de reiniciar el teléfono requiere una app instalada.

1. Configura EAS una sola vez. Esto crea el archivo `eas.json`:

   ```bash
   npx eas-cli@latest build:configure
   ```

2. En `eas.json`, haz que el perfil `preview` genere un APK (por defecto Android genera un AAB, que no se instala directo):

   ```json
   "preview": {
     "android": {
       "buildType": "apk"
     }
   }
   ```

3. Genera el build:

   ```bash
   npx eas-cli@latest build --platform android --profile preview
   ```

Al terminar, EAS entrega un enlace para descargar e instalar el APK.

## Pruebas sugeridas

| Prueba | Cómo hacerla |
|---|---|
| Permiso denegado | Negar el permiso y capturar |
| GPS apagado | Apagar la ubicación del teléfono y capturar |
| Exterior con internet | Cielo abierto, con Wi-Fi o datos |
| Exterior en modo avión | Cielo abierto, sin conexión |
| Interior en modo avión | Dentro de un edificio, sin conexión |
| Movimiento sin conexión | Capturar, activar modo avión, caminar de 50 a 100 m y capturar otra vez |
| Después de reiniciar | Con el APK instalado, reiniciar el teléfono en modo avión y capturar |

Usa solo ubicaciones de prueba propias. Las posiciones marcadas como **SIMULADA** (por ejemplo, de un emulador) no cuentan como evidencia.

## Estructura

```
src/
├── app/
│   ├── _layout.tsx          # Navegador raíz
│   ├── index.tsx            # Pantalla de prueba GPS
│   └── explore.tsx          # Pantalla de la plantilla de Expo
├── hooks/
│   └── use-gps-test.ts      # Lógica: permisos, estado, captura y resultados
└── components/              # Componentes de interfaz y pestañas
```

La lógica vive en `use-gps-test.ts` y la pantalla solo muestra datos, para poder reutilizar el hook en la app principal.

## Limitaciones

- Los resultados se borran al cerrar la app. La evidencia se toma con capturas de pantalla.
- El estado del modo avión solo se puede leer en Android.
- No se ha probado en iOS. Instalar la app en un iPhone sin Expo Go requiere una cuenta de Apple Developer.
- El límite de 60 s deja de esperar al GPS, pero no cancela la lectura.
- La primera posición sin internet (arranque en frío) puede tardar varios minutos.

## Comandos

| Comando | Descripción |
|---|---|
| `npx expo start` | Inicia el servidor de desarrollo |
| `npx expo lint` | Revisa el código con ESLint |
| `npx tsc --noEmit` | Revisa los tipos de TypeScript |
| `npx expo install <paquete>` | Instala un paquete compatible con el SDK |
