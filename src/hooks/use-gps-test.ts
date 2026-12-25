import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Location from 'expo-location';
import * as Network from 'expo-network';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import type { Capture, CaptureKind, Scenario } from '@/lib/captures';
import { getBestPosition, type BestPosition, type Progress } from '@/lib/position';

export type GpsStatus = {
  servicesEnabled?: boolean;
  gpsAvailable?: boolean;
  networkProviderAvailable?: boolean;
  airplaneMode?: boolean | null;
  recentlyRestarted?: boolean | null;
};

const KEEP_AWAKE_TAG = 'gps-capture';
const STATUS_REFRESH_MS = 3_000;
/** Hasta cuánto después de encender el teléfono se marca la captura como «Tras reinicio». */
const RECENT_RESTART_MS = 10 * 60_000;

export type CaptureOutcome = { capture: Capture; error?: never } | { capture?: never; error: string };

const deviceLabel =
  `${Device.manufacturer ?? ''} ${Device.modelName ?? 'desconocido'} · ${Platform.OS} ${Device.osVersion ?? ''}`.trim();

async function readAirplaneMode(): Promise<boolean | null> {
  if (Platform.OS !== 'android') return null; // Solo Android lo soporta.
  try {
    return await Network.isAirplaneModeEnabledAsync();
  } catch {
    return null;
  }
}

/** Android no cuenta el tiempo dormido, así que es una aproximación. */
async function readRecentlyRestarted(): Promise<boolean | null> {
  try {
    return (await Device.getUptimeAsync()) < RECENT_RESTART_MS;
  } catch {
    return null;
  }
}

async function loadStatus(): Promise<GpsStatus> {
  const [servicesEnabled, airplaneMode, recentlyRestarted, provider] = await Promise.all([
    Location.hasServicesEnabledAsync(),
    readAirplaneMode(),
    readRecentlyRestarted(),
    Location.getProviderStatusAsync().catch(() => undefined),
  ]);
  return {
    servicesEnabled,
    airplaneMode,
    recentlyRestarted,
    gpsAvailable: provider?.gpsAvailable,
    networkProviderAvailable: provider?.networkAvailable,
  };
}

async function getLastKnown(): Promise<BestPosition> {
  const location = await Location.getLastKnownPositionAsync();
  if (!location) throw new Error('El teléfono no tiene una última posición guardada');
  return { location, readings: 1 };
}

export function useGpsTest() {
  const network = Network.useNetworkState();
  const [status, setStatus] = useState<GpsStatus>({});
  const [capturing, setCapturing] = useState<CaptureKind | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);

  // El teléfono no avisa cuando se apaga la ubicación o se activa el modo avión:
  // se revisa cada pocos segundos mientras la app está a la vista.
  useEffect(() => {
    let active = true;
    const refresh = async () => {
      if (AppState.currentState === 'background') return;
      try {
        const next = await loadStatus();
        if (active) {
          setStatus((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
        }
      } catch {
        // Se conserva el último estado y se reintenta en la siguiente vuelta.
      }
    };
    void refresh();
    const timer = setInterval(refresh, STATUS_REFRESH_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const capture = useCallback(
    async (kind: CaptureKind): Promise<CaptureOutcome> => {
      setCapturing(kind);
      setProgress(null);
      const started = Date.now();
      // Con la pantalla apagada el teléfono deja de dar lecturas. Si falla, se captura igual.
      await activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
      try {
        if (!(await Location.hasServicesEnabledAsync())) {
          return { error: 'La ubicación (GPS) está apagada en el teléfono. Enciéndela e intenta de nuevo.' };
        }
        const airplaneMode = await readAirplaneMode();
        const scenarios: Scenario[] = [];
        if (airplaneMode) scenarios.push('Modo avión');
        if (await readRecentlyRestarted()) scenarios.push('Tras reinicio');
        const { location, readings } =
          kind === 'current' ? await getBestPosition(setProgress) : await getLastKnown();
        const received = Date.now();
        return {
          capture: {
            id: Crypto.randomUUID(),
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
            accuracy_m: location.coords.accuracy,
            altitude_m: location.coords.altitude,
            kind,
            scenarios,
            readings_count: readings,
            elapsed_ms: received - started,
            position_age_ms: Math.round(received - location.timestamp),
            is_mocked: location.mocked ?? null,
            network_type: network.type ?? null,
            is_internet_reachable: network.isInternetReachable ?? null,
            is_airplane_mode: airplaneMode,
            device: deviceLabel,
            captured_at: new Date(received).toISOString(),
            synced_at: null,
          },
        };
      } catch (error) {
        return { error: error instanceof Error ? error.message : String(error) };
      } finally {
        void deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
        setCapturing(null);
        setProgress(null);
      }
    },
    [network.type, network.isInternetReachable]
  );

  return { status, network, capturing, progress, capture };
}
