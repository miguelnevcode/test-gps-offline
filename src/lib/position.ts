import * as Location from 'expo-location';

/** Tiempo máximo de espera por la primera lectura. */
export const CAPTURE_TIMEOUT_MS = 60_000;
/**
 * Tiempo máximo para llegar al rango esperado después de la primera lectura.
 * Hace falta un límite: bajo techo puede que nunca se llegue.
 */
export const REFINE_MS = 60_000;
/** Lecturas mínimas para comparar. En la tablet de prueba llega una cada 5 a 7 s. */
const MIN_READINGS = 3;
/** Una lectura más vieja que esto al empezar viene de la memoria del sistema, no del GPS. */
const STALE_MS = 10_000;

export type AccuracyLevel = 'high' | 'medium' | 'low' | 'unknown';

/**
 * Límites propuestos para la prueba; se ajustan con las mediciones en campo.
 * El de precisión alta es también el rango que se espera antes de terminar una captura.
 */
export const HIGH_ACCURACY_M = 10;
export const MEDIUM_ACCURACY_M = 30;

export function accuracyLevel(accuracy: number | null | undefined): AccuracyLevel {
  if (accuracy === null || accuracy === undefined) return 'unknown';
  if (accuracy <= HIGH_ACCURACY_M) return 'high';
  if (accuracy <= MEDIUM_ACCURACY_M) return 'medium';
  return 'low';
}

export type Progress = { readings: number; bestAccuracy: number | null };
export type BestPosition = { location: Location.LocationObject; readings: number };

const radius = (location: Location.LocationObject) => location.coords.accuracy ?? Infinity;

/**
 * Lee el GPS hasta llegar al rango esperado y se queda con la lectura de menor error.
 * Si se acaba el tiempo, devuelve la mejor que haya conseguido.
 * La primera suele ser la peor porque el teléfono todavía está encontrando satélites.
 */
export function getBestPosition(onProgress: (progress: Progress) => void): Promise<BestPosition> {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now();
    let subscription: Location.LocationSubscription | null = null;
    let best: Location.LocationObject | null = null;
    let firstTimestamp: number | null = null;
    let readings = 0;
    let done = false;
    let timer = setTimeout(finish, CAPTURE_TIMEOUT_MS);

    function finish(error?: unknown) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      subscription?.remove(); // Apaga el GPS: no se queda gastando batería.
      if (best) resolve({ location: best, readings });
      else if (error) reject(error);
      else reject(new Error(`Sin posición después de ${CAPTURE_TIMEOUT_MS / 1000} s`));
    }

    function onReading(location: Location.LocationObject) {
      if (done) return;
      firstTimestamp ??= location.timestamp;
      // Se descarta la posición guardada de antes. Comparar también con la primera
      // lectura evita descartar todo si el reloj del teléfono está mal.
      const isFresh =
        location.timestamp >= startedAt - STALE_MS || location.timestamp > firstTimestamp;
      if (!isFresh) return;

      readings += 1;
      if (readings === 1) {
        clearTimeout(timer);
        timer = setTimeout(finish, REFINE_MS);
      }
      if (!best || radius(location) < radius(best)) best = location;
      onProgress({ readings, bestAccuracy: best.coords.accuracy });
      if (readings >= MIN_READINGS && radius(best) <= HIGH_ACCURACY_M) finish();
    }

    Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Highest,
        timeInterval: 1000,
        distanceInterval: 0, // Sin esto, Android espera a que te muevas 25 m.
        mayShowUserSettingsDialog: false, // Ese diálogo de Google depende de la red.
      },
      onReading
    ).then((created) => {
      subscription = created;
      if (done) created.remove();
    }, finish);
  });
}
