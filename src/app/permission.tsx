import { Linking, Platform, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useLocationPermission } from '@/providers/location-permission';

/** Bloquea la app mientras no haya permiso de ubicación. */
export default function PermissionScreen() {
  const { canAskAgain, request } = useLocationPermission();

  return (
    <ThemedView style={styles.container}>
      <View style={styles.content}>
        <ThemedText type="subtitle">Falta el permiso de ubicación</ThemedText>
        <ThemedText>
          Esta app registra coordenadas GPS y no puede funcionar sin tu ubicación. Solo la usa
          mientras la tienes abierta.
        </ThemedText>
        {canAskAgain ? (
          <Button title="Permitir ubicación" onPress={request} />
        ) : Platform.OS === 'web' ? (
          <ThemedText themeColor="textSecondary">
            Actívala en los permisos del sitio de tu navegador y recarga la página.
          </ThemedText>
        ) : (
          <>
            <ThemedText themeColor="textSecondary">
              El teléfono ya no muestra la ventana del permiso. Entra a Ajustes, abre Permisos,
              Ubicación, y elige «Permitir mientras se usa la app».
            </ThemedText>
            <Button title="Abrir Ajustes" onPress={() => Linking.openSettings()} />
          </>
        )}
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: Spacing.four },
  content: { gap: Spacing.three, width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center' },
});
