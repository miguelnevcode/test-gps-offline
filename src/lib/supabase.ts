import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { secureStorage } from '@/lib/secure-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error('Faltan las variables de Supabase. Copia .env.example como .env, pon los valores y reinicia Expo.');
}

const SESSION_KEY = 'gps-session';

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: secureStorage,
    storageKey: SESSION_KEY,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// La sesión solo se renueva con la app en pantalla.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

export type SessionUser = { id: string; email: string };

/**
 * Usuario de la sesión guardada, sin usar la red. Permite abrir la app sin señal
 * aunque el token ya haya vencido; Supabase lo renueva al volver la conexión.
 */
export async function readStoredUser(): Promise<SessionUser | null> {
  try {
    const raw = await secureStorage.getItem(SESSION_KEY);
    const user = raw ? JSON.parse(raw)?.user : null;
    return user?.id ? { id: user.id, email: user.email ?? '' } : null;
  } catch {
    return null;
  }
}
