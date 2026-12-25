import * as Network from 'expo-network';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CaptureCard } from '@/components/capture-card';
import { CaptureMap } from '@/components/capture-map';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { BottomTabInset, MaxContentWidth, Spacing } from '@/constants/theme';
import type { Capture } from '@/lib/captures';
import { confirmDestructive, notify } from '@/lib/dialogs';
import { useCaptures } from '@/providers/captures';
import { signOut, useSession } from '@/providers/session';

export default function RecordsScreen() {
  const insets = useSafeAreaInsets();
  const { user } = useSession();
  const { captures, pendingCount, isSyncing, syncError, remove, sync } = useCaptures();
  const isOnline = Network.useNetworkState().isInternetReachable === true;

  const syncText = isSyncing
    ? 'Sincronizando…'
    : pendingCount > 0
      ? `${pendingCount} ${pendingCount === 1 ? 'cambio pendiente' : 'cambios pendientes'} de subir`
      : 'Todo está en Supabase';

  const askDelete = async (capture: Capture) => {
    const confirmed = await confirmDestructive(
      'Borrar captura',
      `Se quitará ${capture.latitude.toFixed(6)}, ${capture.longitude.toFixed(6)} de tu lista y del mapa.`,
      'Borrar'
    );
    if (confirmed) await remove(capture.id);
  };

  const askSignOut = async () => {
    // Igual que en la estrategia de autenticación: no se sale con datos sin subir.
    if (pendingCount > 0) {
      notify('Tienes datos sin subir', 'Conéctate y sincroniza antes de cerrar sesión.');
    } else if (!isOnline) {
      notify('Sin conexión', 'Sin internet no podrías volver a entrar. Cierra sesión cuando tengas señal.');
    } else {
      await signOut();
    }
  };

  return (
    <ThemedView style={[styles.container, { paddingTop: insets.top }]}>
      <FlatList
        data={captures}
        keyExtractor={(capture) => capture.id}
        renderItem={({ item }) => <CaptureCard capture={item} onDelete={() => askDelete(item)} />}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Spacing.three,
            paddingBottom: insets.bottom + BottomTabInset + Spacing.three,
          },
        ]}
        ListHeaderComponent={
          <View style={styles.header}>
            <ThemedText type="subtitle">Registros</ThemedText>
            <ThemedView type="backgroundElement" style={styles.card}>
              <ThemedText type="small" themeColor="textSecondary">
                {user?.email}
              </ThemedText>
              <ThemedText type="smallBold" themeColor={pendingCount > 0 ? 'warn' : 'ok'}>
                {syncText}
              </ThemedText>
              {!isOnline && <ThemedText type="small">Sin conexión. Se subirá cuando vuelva.</ThemedText>}
              {syncError && isOnline && (
                <ThemedText type="small" themeColor="bad">
                  No se pudo sincronizar: {syncError}
                </ThemedText>
              )}
              <View style={styles.actions}>
                <Button title="Sincronizar" onPress={sync} disabled={isSyncing || !isOnline} />
                <Button title="Cerrar sesión" variant="secondary" onPress={askSignOut} />
              </View>
            </ThemedView>
            {captures.length > 0 && <CaptureMap captures={captures} height={300} />}
          </View>
        }
        ListEmptyComponent={
          <ThemedText type="small" themeColor="textSecondary">
            Aún no hay capturas. Toma una en la pestaña GPS.
          </ThemedText>
        }
      />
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
  header: { gap: Spacing.three },
  card: { gap: Spacing.two, padding: Spacing.three, borderRadius: Spacing.three },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
});
