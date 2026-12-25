# Prueba de GPS sin conexión

Prototipo aislado para validar si un teléfono puede registrar coordenadas GPS **sin internet**. Forma parte de la investigación técnica del proyecto **Libreta Digital Agrícola** (issue PED-23).

> [!NOTE]
> Es una app de prueba, no la app final. Guarda las capturas en una tabla temporal de Supabase (`poc_gps_captures`).

## Qué hace

- Pide el permiso de ubicación al abrir y **no deja usar la app si se niega**.
- Inicia sesión con correo y contraseña. Después de la primera vez, abre sin internet.
- Lee el GPS hasta llegar a ±10 m (al menos 3 lecturas, máximo 60 s después de la primera) y guarda la de menor error. Si no llega, guarda la mejor y lo avisa.
- Clasifica cada posición: precisión alta (hasta 10 m), media (hasta 30 m) o baja (más de 30 m).
- Muestra la posición en un mapa satelital, con un círculo del margen de error.
- Detecta sola el modo avión, el internet, la ubicación apagada y si el teléfono se reinició hace poco.
- Guarda primero en el teléfono y sube a Supabase cuando hay internet, sin duplicar.
- Permite ver y borrar las capturas del usuario.

## Especificaciones

| | |
|---|---|
| **Framework** | Expo SDK 58 · React Native 0.88 · React 19 |
| **Lenguaje** | TypeScript |
| **Navegación** | Expo Router |
| **Ubicación** | `expo-location` (permiso solo en primer plano) |
| **Red** | `expo-network` |
| **Mapa** | Leaflet con imágenes de Esri World Imagery, dentro de `react-native-webview` |
| **Datos** | Supabase (sesión y tabla) · `AsyncStorage` para capturas · `expo-secure-store` para la sesión |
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

Copia `.env.example` como `.env` y pon la URL y la clave **publicable** del proyecto de Supabase. Nunca uses la clave secreta en la app.

La tabla `poc_gps_captures` ya está creada en el proyecto `libreta-agricola`. El SQL quedó en el historial de migraciones de Supabase (`create_poc_gps_captures`).

## Uso

### Con Expo Go

1. Inicia el servidor de desarrollo:

   ```bash
   npx expo start --clear
   ```

2. Escanea el código QR:
   - **Android:** desde la app Expo Go, con el botón *Scan QR code*.
   - **iPhone:** con la app de Cámara.

3. Acepta el permiso, inicia sesión y toca **Capturar posición**. En **Registros** están el mapa, la sincronización y el botón para borrar.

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

3. Agrega a EAS las dos variables de `.env`, porque ese archivo no se sube.

4. Genera el build:

   ```bash
   npx eas-cli@latest build --platform android --profile preview
   ```

Al terminar, EAS entrega un enlace para descargar e instalar el APK.

## Pruebas sugeridas

| Prueba | Cómo hacerla |
|---|---|
| Permiso denegado | Negar el permiso: la app debe quedar bloqueada |
| GPS apagado | Apagar la ubicación del teléfono y capturar |
| Exterior con internet | Cielo abierto, con Wi-Fi o datos |
| Exterior en modo avión | Cielo abierto, sin conexión |
| Interior en modo avión | Dentro de un edificio, sin conexión |
| Techo contra cielo abierto | Capturar 5 veces en un punto conocido bajo techo y 5 afuera; comparar distancia real y precisión |
| Sincronización | Capturar en modo avión, reconectar y revisar que suba una sola vez |
| Movimiento sin conexión | Capturar, activar modo avión, caminar de 50 a 100 m y capturar otra vez |
| Después de reiniciar | Con el APK instalado, reiniciar el teléfono en modo avión y capturar |

Usa solo ubicaciones de prueba propias. Las posiciones marcadas como **SIMULADA** (por ejemplo, de un emulador) no cuentan como evidencia.

## Estructura

```
src/
├── app/
│   ├── _layout.tsx          # Orden de entrada: permiso, login y app
│   ├── permission.tsx       # Bloqueo sin permiso de ubicación
│   ├── login.tsx            # Inicio de sesión
│   └── (tabs)/
│       ├── index.tsx        # Captura y última posición
│       └── records.tsx      # Mapa, sincronización y borrado
├── providers/               # Permiso, sesión y capturas
├── hooks/use-gps-test.ts    # Detecta el estado del teléfono y captura
├── lib/
│   ├── position.ts          # Elige la mejor lectura del GPS
│   ├── captures.ts          # Guardar, subir, traer y borrar
│   ├── map-html.ts          # Página del mapa satelital
│   └── supabase.ts          # Conexión y sesión
└── components/              # Mapa, tarjetas y botones
```

## Limitaciones

- El mapa necesita internet; sin conexión se muestra un aviso y las coordenadas se guardan igual.
- Expo Go ya no incluye Google Maps en Android, por eso el mapa usa imágenes de Esri. Antes de usarlo en la app final hay que revisar su licencia.
- «Tras reinicio» es una aproximación: marca capturas con menos de 10 minutos de encendido, y Android no cuenta el tiempo en que el teléfono duerme.
- El login con correo es solo para esta prueba. La app final usará Google y Apple.
- Borrar es lógico: la captura se oculta, pero la fila queda en la base con `deleted_at`.
- La precisión en metros es una estimación del teléfono, no una garantía.
- El estado del modo avión solo se puede leer en Android.
- No se ha probado en iOS. Instalar la app en un iPhone sin Expo Go requiere una cuenta de Apple Developer.
- La primera posición sin internet (arranque en frío) puede tardar varios minutos.

## Comandos

| Comando | Descripción |
|---|---|
| `npx expo start` | Inicia el servidor de desarrollo |
| `npx expo lint` | Revisa el código con ESLint |
| `npx tsc --noEmit` | Revisa los tipos de TypeScript |
| `npx expo install <paquete>` | Instala un paquete compatible con el SDK |
