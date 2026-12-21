import * as Device from 'expo-device';
import * as Location from 'expo-location';
import * as Network from 'expo-network';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

/** Tiempo máximo de espera por una posición antes de declarar "sin posición". */
export const CAPTURE_TIMEOUT_MS = 60_000;

export const SCENARIOS = ['Exterior', 'Interior', 'Modo avión', 'Tras reinicio'] as const;
export type Scenario = (typeof SCENARIOS)[number];

export type CaptureKind = 'actual' | 'última conocida';

export type CaptureResult = {
  id: string;
  date: string;
  kind: CaptureKind;
  scenarios: Scenario[];
  ok: boolean;
  /** Motivo si no hubo posición (permiso, GPS apagado, timeout, etc.). */
  error?: string;
  latitude?: number;
  longitude?: number;
  /** Radio de precisión en metros reportado por el sistema. */
  accuracy?: number | null;
  altitude?: number | null;
  /** Milisegundos desde que se pidió la posición hasta que llegó. */
  elapsedMs: number;
  /** Antigüedad de la posición al recibirla (útil para "última conocida"). */
  ageMs?: number;
  mocked?: boolean;
  networkType?: string;
  internetReachable?: boolean | null;
  airplaneMode?: boolean | null;
  device: string;
};

export type GpsStatus = {
  permission: Location.PermissionStatus | 'cargando';
  androidAccuracy?: string;
  servicesEnabled?: boolean;
  gpsAvailable?: boolean;
  networkProviderAvailable?: boolean;
  airplaneMode?: boolean | null;
};

const deviceLabel = `${Device.manufacturer ?? ''} ${Device.modelName ?? 'desconocido'} · ${Platform.OS} ${Device.osVersion ?? ''}`.trim();

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Sin posición después de ${ms / 1000} s`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

async function readAirplaneMode(): Promise<boolean | null> {
  if (Platform.OS !== 'android') return null; // Solo Android lo soporta.
  try {
    return await Network.isAirplaneModeEnabledAsync();
  } catch {
    return null;
  }
}

async function loadStatus(): Promise<GpsStatus> {
  const [permission, servicesEnabled, airplaneMode] = await Promise.all([
    Location.getForegroundPermissionsAsync(),
    Location.hasServicesEnabledAsync(),
    readAirplaneMode(),
  ]);
  let provider: Location.LocationProviderStatus | undefined;
  try {
    provider = await Location.getProviderStatusAsync();
  } catch {
    provider = undefined;
  }
  return {
    permission: permission.status,
    androidAccuracy: permission.android?.accuracy,
    servicesEnabled,
    gpsAvailable: provider?.gpsAvailable,
    networkProviderAvailable: provider?.networkAvailable,
    airplaneMode,
  };
}

export function useGpsTest() {
  const network = Network.useNetworkState();
  const [status, setStatus] = useState<GpsStatus>({ permission: 'cargando' });
  const [results, setResults] = useState<CaptureResult[]>([]);
  const [capturing, setCapturing] = useState<CaptureKind | null>(null);

  const refreshStatus = useCallback(async () => {
    setStatus(await loadStatus());
  }, []);

  useEffect(() => {
    let active = true;
    loadStatus().then((next) => {
      if (active) setStatus(next);
    });
    return () => {
      active = false;
    };
  }, []);

  const requestPermission = useCallback(async () => {
    await Location.requestForegroundPermissionsAsync();
    await refreshStatus();
  }, [refreshStatus]);

  const capture = useCallback(
    async (kind: CaptureKind, scenarios: Scenario[]) => {
      setCapturing(kind);
      const started = Date.now();
      const airplaneMode = await readAirplaneMode();
      const base = {
        id: `${started}`,
        date: new Date(started).toISOString(),
        kind,
        scenarios,
        networkType: network.type,
        internetReachable: network.isInternetReachable ?? null,
        airplaneMode,
        device: deviceLabel,
      };

      const fail = (error: string): CaptureResult => ({
        ...base,
        ok: false,
        error,
        elapsedMs: Date.now() - started,
      });

      let result: CaptureResult;
      try {
        const permission = await Location.getForegroundPermissionsAsync();
        if (permission.status !== Location.PermissionStatus.GRANTED) {
          result = fail('Permiso de ubicación denegado');
        } else if (!(await Location.hasServicesEnabledAsync())) {
          result = fail('Ubicación (GPS) desactivada en el dispositivo');
        } else {
          const location =
            kind === 'actual'
              ? await withTimeout(
                  Location.getCurrentPositionAsync({
                    accuracy: Location.Accuracy.Highest,
                    // Evita el diálogo de "precisión mejorada" de Google, que depende de la red.
                    mayShowUserSettingsDialog: false,
                  }),
                  CAPTURE_TIMEOUT_MS
                )
              : await Location.getLastKnownPositionAsync();

          if (!location) {
            result = fail('El sistema no tiene una última posición conocida');
          } else {
            const received = Date.now();
            result = {
              ...base,
              ok: true,
              latitude: location.coords.latitude,
              longitude: location.coords.longitude,
              accuracy: location.coords.accuracy,
              altitude: location.coords.altitude,
              elapsedMs: received - started,
              ageMs: received - location.timestamp,
              mocked: location.mocked,
            };
          }
        }
      } catch (error) {
        result = fail(error instanceof Error ? error.message : String(error));
      }

      setResults((previous) => [result, ...previous]);
      setCapturing(null);
      refreshStatus();
      return result;
    },
    [network.type, network.isInternetReachable, refreshStatus]
  );

  const clearResults = useCallback(() => setResults([]), []);

  return { status, network, results, capturing, refreshStatus, requestPermission, capture, clearResults };
}
