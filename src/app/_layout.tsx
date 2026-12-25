import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import { LocationPermissionProvider, useLocationPermission } from '@/providers/location-permission';
import { SessionProvider, useSession } from '@/providers/session';

SplashScreen.preventAutoHideAsync();

/** Orden de entrada: permiso de ubicación, inicio de sesión y, al final, la app. */
function RootNavigator() {
  const { status } = useLocationPermission();
  const { isLoading, user } = useSession();

  if (status === 'checking' || isLoading) return null;

  const hasPermission = status === 'granted';
  return (
    <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
      <Stack.Protected guard={hasPermission && user !== null}>
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
      <Stack.Protected guard={hasPermission && user === null}>
        <Stack.Screen name="login" />
      </Stack.Protected>
      <Stack.Protected guard={!hasPermission}>
        <Stack.Screen name="permission" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <LocationPermissionProvider>
        <SessionProvider>
          <AnimatedSplashOverlay />
          <RootNavigator />
        </SessionProvider>
      </LocationPermissionProvider>
    </ThemeProvider>
  );
}
