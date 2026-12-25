import { StyleSheet, View } from 'react-native';

import { AccuracyLabel } from '@/components/accuracy-label';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import type { Capture } from '@/lib/captures';

export function yesNo(value: boolean | null | undefined) {
  if (value === undefined || value === null) return 'n/d';
  return value ? 'sí' : 'no';
}

function SyncLabel({ capture }: { capture: Capture }) {
  if (capture.sync_error) {
    return (
      <ThemedText type="small" themeColor="bad">
        Supabase la rechazó: {capture.sync_error}
      </ThemedText>
    );
  }
  return (
    <ThemedText type="small" themeColor={capture.synced_at ? 'ok' : 'warn'}>
      {capture.synced_at ? 'Subida a Supabase' : 'Guardada en este teléfono, pendiente de subir'}
    </ThemedText>
  );
}

export function CaptureCard({ capture, onDelete }: { capture: Capture; onDelete?: () => void }) {
  const age = capture.position_age_ms ?? 0;
  const conditions = [
    capture.is_internet_reachable === null
      ? 'Internet: n/d'
      : capture.is_internet_reachable
        ? `Con internet (${capture.network_type ?? 'n/d'})`
        : 'Sin internet',
    capture.is_airplane_mode && 'Modo avión',
    capture.scenarios.includes('Tras reinicio') && 'Tras reinicio',
  ].filter(Boolean);
  return (
    <ThemedView type="backgroundElement" style={styles.card}>
      <View style={styles.row}>
        <AccuracyLabel accuracy={capture.accuracy_m} />
        <ThemedText type="small" themeColor="textSecondary">
          {new Date(capture.captured_at).toLocaleString()}
        </ThemedText>
      </View>
      <ThemedText type="code" selectable>
        {capture.latitude.toFixed(6)}, {capture.longitude.toFixed(6)}
      </ThemedText>
      <ThemedText type="small">
        {capture.kind === 'last_known'
          ? `Última conocida, de hace ${Math.round(age / 1000)} s`
          : `${capture.readings_count} lecturas en ${((capture.elapsed_ms ?? 0) / 1000).toFixed(1)} s`}
        {capture.is_mocked ? ' · SIMULADA' : ''}
      </ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {conditions.join(' · ')}
      </ThemedText>
      <SyncLabel capture={capture} />
      {onDelete && (
        <View style={styles.actions}>
          <Button title="Borrar" variant="secondary" onPress={onDelete} />
        </View>
      )}
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  card: { padding: Spacing.three, borderRadius: Spacing.three, gap: Spacing.one },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: Spacing.two },
  actions: { flexDirection: 'row', marginTop: Spacing.one },
});
