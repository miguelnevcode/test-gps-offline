import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CaptureCard, yesNo } from '@/components/capture-card';
import { CaptureMap } from '@/components/capture-map';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { BottomTabInset, MaxContentWidth, Spacing, type ThemeColor } from '@/constants/theme';
import { useGpsTest } from '@/hooks/use-gps-test';
import type { CaptureKind } from '@/lib/captures';
import { notify } from '@/lib/dialogs';
import { accuracyLevel, CAPTURE_TIMEOUT_MS, HIGH_ACCURACY_M, REFINE_MS } from '@/lib/position';
import { useCaptures } from '@/providers/captures';
import { useLocationPermission } from '@/providers/location-permission';

function StatusRow({ label, value, color }: { label: string; value: string; color?: ThemeColor }) {
  return (
    <View style={styles.row}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold" themeColor={color}>
        {value}
      </ThemedText>
    </View>
  );
}

export default function GpsTestScreen() {
  const insets = useSafeAreaInsets();
  const { isApproximate } = useLocationPermission();
  const { status, network, capturing, progress, capture } = useGpsTest();
  const { captures, isReady, add } = useCaptures();
  const [error, setError] = useState<string | null>(null);

  const last = captures[0];

  const runCapture = async (kind: CaptureKind) => {
    setError(null);
    const outcome = await capture(kind);
    if (outcome.error !== undefined) {
      setError(outcome.error);
      notify('No hay posición disponible', outcome.error);
      return;
    }
    try {
      await add(outcome.capture);
    } catch {
      setError('No se pudo guardar la captura en el teléfono. Revisa el espacio disponible.');
    }
  };

  const captureTitle =
    capturing !== 'current'
      ? 'Capturar posición'
      : progress
        ? `Buscando ±${HIGH_ACCURACY_M} m… va en ±${Math.round(progress.bestAccuracy ?? 0)} m`
        : 'Buscando señal…';

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Spacing.three,
            paddingBottom: insets.bottom + BottomTabInset + Spacing.three,
          },
        ]}>
        <ThemedText type="subtitle">Prueba GPS</ThemedText>

        {isApproximate && (
          <ThemedView type="backgroundElement" style={styles.card}>
            <ThemedText type="smallBold" themeColor="bad">
              Solo diste ubicación aproximada
            </ThemedText>
            <ThemedText type="small">
              Las coordenadas pueden fallar por kilómetros. Activa «Ubicación precisa» en Ajustes.
            </ThemedText>
            <Button title="Abrir Ajustes" variant="secondary" onPress={() => Linking.openSettings()} />
          </ThemedView>
        )}

        <ThemedView type="backgroundElement" style={styles.card}>
          <Button
            title={captureTitle}
            onPress={() => runCapture('current')}
            disabled={capturing !== null || !isReady}
          />
          <Button
            title="Última conocida"
            variant="secondary"
            onPress={() => runCapture('last_known')}
            disabled={capturing !== null || !isReady}
          />
          <ThemedText type="small" themeColor="textSecondary">
            Quédate quieto y a cielo abierto. La app espera hasta {CAPTURE_TIMEOUT_MS / 1000} s por
            la primera señal y luego hasta {REFINE_MS / 1000} s para llegar a ±{HIGH_ACCURACY_M} m. Si
            no llega, guarda la mejor lectura.
          </ThemedText>
          {error && (
            <ThemedText type="small" themeColor="bad">
              {error}
            </ThemedText>
          )}
        </ThemedView>

        {last && (
          <>
            <ThemedText type="smallBold">Última captura</ThemedText>
            <CaptureMap captures={[last]} height={320} canPan={false} />
            <ThemedText type="small" themeColor="textSecondary">
              El punto azul es tu posición y el círculo es el margen de error.
            </ThemedText>
            <CaptureCard capture={last} />
            {accuracyLevel(last.accuracy_m) === 'medium' && last.kind === 'current' && (
              <ThemedText type="small" themeColor="warn">
                No llegó a ±{HIGH_ACCURACY_M} m. Si puedes, muévete a un lugar más despejado y captura
                otra vez.
              </ThemedText>
            )}
            {accuracyLevel(last.accuracy_m) === 'low' && (
              <ThemedText type="small" themeColor="bad">
                Esta posición no es confiable para ubicar una parcela. Sal a cielo abierto, lejos de
                techos y paredes, y captura otra vez.
              </ThemedText>
            )}
          </>
        )}

        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="smallBold">Estado del teléfono</ThemedText>
          <StatusRow
            label="Ubicación activada"
            value={yesNo(status.servicesEnabled)}
            color={status.servicesEnabled ? 'ok' : 'bad'}
          />
          <StatusRow label="Proveedor GPS (Android)" value={yesNo(status.gpsAvailable)} />
          <StatusRow label="Proveedor de red (Android)" value={yesNo(status.networkProviderAvailable)} />
          <StatusRow label="Red" value={network.type ?? 'n/d'} />
          <StatusRow label="Internet" value={yesNo(network.isInternetReachable)} />
          <StatusRow label="Modo avión (Android)" value={yesNo(status.airplaneMode)} />
          <StatusRow label="Reiniciado hace poco" value={yesNo(status.recentlyRestarted)} />
        </ThemedView>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  card: { gap: Spacing.two, padding: Spacing.three, borderRadius: Spacing.three },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
