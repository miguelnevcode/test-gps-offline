import * as Location from 'expo-location';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

type PermissionState = {
  status: 'checking' | 'granted' | 'denied';
  /** Si es falso, el sistema ya no muestra la ventana y hay que ir a Ajustes. */
  canAskAgain: boolean;
  /** El usuario solo dio ubicación aproximada: el error puede ser de kilómetros. */
  isApproximate: boolean;
};

type PermissionContext = PermissionState & { request: () => Promise<void> };

const Context = createContext<PermissionContext | null>(null);

function toState(response: Location.LocationPermissionResponse): PermissionState {
  return {
    status: response.granted ? 'granted' : 'denied',
    canAskAgain: response.canAskAgain,
    isApproximate:
      response.granted &&
      (response.android?.accuracy === 'coarse' || response.ios?.accuracy === 'reduced'),
  };
}

export function LocationPermissionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<PermissionState>({
    status: 'checking',
    canAskAgain: true,
    isApproximate: false,
  });
  const asking = useRef(false);

  const request = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    try {
      setState(toState(await Location.requestForegroundPermissionsAsync()));
    } finally {
      asking.current = false;
    }
  }, []);

  useEffect(() => {
    // Al abrir la app: si falta el permiso, se pide sin esperar a que toquen un botón.
    Location.getForegroundPermissionsAsync().then((response) => {
      if (response.granted || !response.canAskAgain) setState(toState(response));
      else return request();
    });

    // Al volver de Ajustes se revisa otra vez, sin preguntar.
    const subscription = AppState.addEventListener('change', async (next) => {
      if (next !== 'active' || asking.current) return;
      const response = await Location.getForegroundPermissionsAsync();
      if (!asking.current) setState(toState(response));
    });
    return () => subscription.remove();
  }, [request]);

  const value = useMemo(() => ({ ...state, request }), [state, request]);
  return <Context value={value}>{children}</Context>;
}

export function useLocationPermission() {
  const value = use(Context);
  if (!value) throw new Error('useLocationPermission necesita LocationPermissionProvider');
  return value;
}
