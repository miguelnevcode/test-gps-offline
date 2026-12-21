import * as Location from 'expo-location';
import { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import {
  CAPTURE_TIMEOUT_MS,
  SCENARIOS,
  useGpsTest,
  type CaptureKind,
  type CaptureResult,
  type Scenario,
} from '@/hooks/use-gps-test';
import { useTheme } from '@/hooks/use-theme';

const OK = '#1E9E5A';
const WARN = '#D9822B';
const BAD = '#D64545';
const PRIMARY = '#208AEF';

function yesNo(value: boolean | null | undefined) {
  if (value === undefined || value === null) return 'n/d';
  return value ? 'sí' : 'no';
}

function StatusRow({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={styles.statusRow}>
      <ThemedText type="small" themeColor="textSecondary">
        {label}
      </ThemedText>
      <ThemedText type="smallBold" style={color ? { color } : undefined}>
        {value}
      </ThemedText>
    </View>
  );
}

function Button({
  title,
  onPress,
  disabled,
  variant = 'primary',
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
}) {
  const theme = useTheme();
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: primary ? PRIMARY : theme.backgroundSelected },
        (pressed || disabled) && { opacity: 0.6 },
      ]}>
      <ThemedText type="smallBold" style={primary ? { color: '#fff' } : undefined}>
        {title}
      </ThemedText>
    </Pressable>
  );
}

function ResultCard({ result }: { result: CaptureResult }) {
  const time = new Date(result.date).toLocaleTimeString();
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <View style={styles.statusRow}>
        <ThemedText type="smallBold" style={{ color: result.ok ? OK : BAD }}>
          {result.ok ? 'Posición obtenida' : 'Sin posición'}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          {time} · {result.kind}
        </ThemedText>
      </View>
      {result.scenarios.length > 0 && (
        <ThemedText type="small" themeColor="textSecondary">
          {result.scenarios.join(' + ')}
        </ThemedText>
      )}
      {result.ok ? (
        <>
          <ThemedText type="code">
            {result.latitude?.toFixed(6)}, {result.longitude?.toFixed(6)}
          </ThemedText>
          <ThemedText type="small">
            Precisión ±{result.accuracy?.toFixed(0) ?? '?'} m · {(result.elapsedMs / 1000).toFixed(1)} s
            {result.ageMs !== undefined && result.ageMs > 5000
              ? ` · posición de hace ${Math.round(result.ageMs / 1000)} s`
              : ''}
            {result.mocked ? ' · SIMULADA' : ''}
          </ThemedText>
        </>
      ) : (
        <ThemedText type="small" style={{ color: BAD }}>
          {result.error} ({(result.elapsedMs / 1000).toFixed(1)} s)
        </ThemedText>
      )}
      <ThemedText type="small" themeColor="textSecondary">
        Red: {result.networkType ?? 'n/d'} · Internet: {yesNo(result.internetReachable)} · Modo
        avión: {yesNo(result.airplaneMode)}
      </ThemedText>
    </ThemedView>
  );
}

export default function GpsTestScreen() {
  const insets = useSafeAreaInsets();
  const { status, network, results, capturing, refreshStatus, requestPermission, capture, clearResults } =
    useGpsTest();
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const theme = useTheme();

  const toggleScenario = (scenario: Scenario) =>
    setScenarios((current) =>
      current.includes(scenario) ? current.filter((s) => s !== scenario) : [...current, scenario]
    );

  const runCapture = async (kind: CaptureKind) => {
    const result = await capture(kind, scenarios);
    if (!result.ok) {
      Alert.alert('No hay posición disponible', result.error);
    }
  };

  const granted = status.permission === Location.PermissionStatus.GRANTED;
  const denied = status.permission === Location.PermissionStatus.DENIED;

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: insets.top + Spacing.three,
            paddingBottom: insets.bottom + BottomTabInset + Spacing.three,
          },
        ]}>
        <ThemedText type="subtitle">Prueba GPS sin conexión</ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Solo usa ubicaciones de prueba propias. Esta pantalla no descarga mapas: solo lee
          coordenadas del GPS del teléfono.
        </ThemedText>

        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="smallBold">Estado del dispositivo</ThemedText>
          <StatusRow
            label="Permiso de ubicación"
            value={`${status.permission}${status.androidAccuracy ? ` (${status.androidAccuracy})` : ''}`}
            color={granted ? OK : denied ? BAD : WARN}
          />
          <StatusRow
            label="Ubicación activada"
            value={yesNo(status.servicesEnabled)}
            color={status.servicesEnabled ? OK : BAD}
          />
          <StatusRow label="Proveedor GPS (Android)" value={yesNo(status.gpsAvailable)} />
          <StatusRow label="Proveedor de red (Android)" value={yesNo(status.networkProviderAvailable)} />
          <StatusRow label="Red" value={network.type ?? 'n/d'} />
          <StatusRow
            label="Internet"
            value={yesNo(network.isInternetReachable)}
            color={network.isInternetReachable ? WARN : OK}
          />
          <StatusRow label="Modo avión (Android)" value={yesNo(status.airplaneMode)} />
          <View style={styles.buttonRow}>
            <Button title="Actualizar estado" variant="secondary" onPress={refreshStatus} />
            {!granted && <Button title="Pedir permiso" onPress={requestPermission} />}
            {denied && (
              <Button title="Abrir ajustes" variant="secondary" onPress={() => Linking.openSettings()} />
            )}
          </View>
        </ThemedView>

        <ThemedView type="backgroundElement" style={styles.card}>
          <ThemedText type="smallBold">Escenario de esta captura</ThemedText>
          <View style={styles.chips}>
            {SCENARIOS.map((scenario) => {
              const selected = scenarios.includes(scenario);
              return (
                <Pressable
                  key={scenario}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  onPress={() => toggleScenario(scenario)}
                  style={[
                    styles.chip,
                    { backgroundColor: selected ? PRIMARY : theme.backgroundSelected },
                  ]}>
                  <ThemedText type="small" style={selected ? { color: '#fff' } : undefined}>
                    {scenario}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.buttonRow}>
            <Button
              title={capturing === 'actual' ? 'Buscando señal…' : 'Capturar posición'}
              onPress={() => runCapture('actual')}
              disabled={capturing !== null}
            />
            <Button
              title="Última conocida"
              variant="secondary"
              onPress={() => runCapture('última conocida')}
              disabled={capturing !== null}
            />
          </View>
          <ThemedText type="small" themeColor="textSecondary">
            Se espera hasta {CAPTURE_TIMEOUT_MS / 1000} s. El primer arranque del GPS sin internet
            (arranque en frío) puede tardar varios minutos en exterior.
          </ThemedText>
        </ThemedView>

        <View style={styles.statusRow}>
          <ThemedText type="smallBold">Resultados ({results.length})</ThemedText>
          {results.length > 0 && (
            <View style={styles.buttonRow}>
              <Button title="Limpiar" variant="secondary" onPress={clearResults} />
            </View>
          )}
        </View>
        {results.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            Aún no hay capturas. Los resultados viven en memoria: se borran al cerrar o
            reiniciar la app.
          </ThemedText>
        ) : (
          results.map((result) => <ResultCard key={result.id} result={result} />)
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.three,
    gap: Spacing.three,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  card: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Spacing.three,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    flexWrap: 'wrap',
  },
  button: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    borderRadius: Spacing.two,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  chip: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one + Spacing.half,
    borderRadius: 999,
  },
});
