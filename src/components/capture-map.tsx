import * as Network from 'expo-network';
import { StyleSheet } from 'react-native';

import { LEVELS } from '@/components/accuracy-label';
import { MapFrame } from '@/components/map-frame';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors, Spacing } from '@/constants/theme';
import type { Capture } from '@/lib/captures';
import { buildMapHtml } from '@/lib/map-html';
import { accuracyLevel } from '@/lib/position';

type CaptureMapProps = {
  captures: Capture[];
  height: number;
  /** Falso cuando arrastrar debe desplazar la pantalla y no el mapa. */
  canPan?: boolean;
};

/** Punto capturado y, alrededor, el círculo donde el teléfono calcula que está de verdad. */
export function CaptureMap({ captures, height, canPan = true }: CaptureMapProps) {
  const isOffline = Network.useNetworkState().isInternetReachable === false;

  // Al volver el internet el mapa se crea de nuevo, así no se queda vacío.
  if (isOffline) {
    return (
      <ThemedView type="backgroundSelected" style={[styles.map, styles.offline, { height: 120 }]}>
        <ThemedText type="small" themeColor="textSecondary" style={styles.offlineText}>
          Sin internet no se puede mostrar el mapa. Aparecerá solo cuando vuelva la conexión.
        </ThemedText>
      </ThemedView>
    );
  }

  const html = buildMapHtml(
    captures.map((capture) => ({
      latitude: capture.latitude,
      longitude: capture.longitude,
      accuracy: capture.accuracy_m,
      // Los tonos claros se distinguen mejor sobre la foto satelital.
      color: Colors.dark[LEVELS[accuracyLevel(capture.accuracy_m)].color],
      label: `${new Date(capture.captured_at).toLocaleString()}\n${capture.latitude.toFixed(6)}, ${capture.longitude.toFixed(6)}`,
    })),
    canPan
  );
  return (
    <ThemedView type="backgroundSelected" style={[styles.map, { height }]}>
      <MapFrame html={html} canPan={canPan} />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  map: { width: '100%', borderRadius: Spacing.two, overflow: 'hidden' },
  offline: { alignItems: 'center', justifyContent: 'center', padding: Spacing.three },
  offlineText: { textAlign: 'center' },
});
