import { createContext, use, useEffect, useMemo, useState } from 'react';

import { readStoredUser, supabase, type SessionUser } from '@/lib/supabase';

type SessionContext = {
  isLoading: boolean;
  user: SessionUser | null;
};

const Context = createContext<SessionContext | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<SessionContext>({ isLoading: true, user: null });

  useEffect(() => {
    let active = true;
    // Primero la sesión guardada: sin señal, Supabase puede tardar en responder.
    readStoredUser().then((user) => {
      if (active) setState({ isLoading: false, user });
    });

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        const user = { id: session.user.id, email: session.user.email ?? '' };
        // Se conserva el mismo objeto si no cambió el usuario, para no recargar la app
        // cada vez que se renueva el token.
        setState((current) =>
          current.user?.id === user.id ? current : { isLoading: false, user }
        );
      } else if (event === 'SIGNED_OUT') {
        setState({ isLoading: false, user: null });
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo(() => state, [state]);
  return <Context value={value}>{children}</Context>;
}

export function useSession() {
  const value = use(Context);
  if (!value) throw new Error('useSession necesita SessionProvider');
  return value;
}

/** Traduce los errores más comunes de Supabase Auth. */
function authMessage(error: { code?: string; message: string; name?: string }) {
  switch (error.code) {
    case 'invalid_credentials':
      return 'Correo o contraseña incorrectos.';
    case 'email_not_confirmed':
      return 'Falta confirmar tu correo. Abre el enlace que te enviamos.';
    case 'user_already_exists':
    case 'email_exists':
      return 'Ya existe una cuenta con ese correo. Inicia sesión.';
    case 'weak_password':
      return 'La contraseña es muy débil. Usa al menos 8 caracteres.';
    case 'email_address_invalid':
    case 'validation_failed':
      return 'Revisa que el correo esté bien escrito.';
    case 'email_address_not_authorized':
      return 'Supabase solo envía correos al equipo del proyecto. Pide que creen tu usuario en el panel.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Demasiados intentos. Espera unos minutos.';
  }
  if (error.name === 'AuthRetryableFetchError') {
    return 'Sin conexión. Necesitas internet para entrar la primera vez.';
  }
  return error.message;
}

/** Devuelve el mensaje de error, o null si entró. */
export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return error ? authMessage(error) : null;
}

export async function signUp(
  email: string,
  password: string
): Promise<{ error: string | null; needsConfirmation: boolean }> {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return { error: authMessage(error), needsConfirmation: false };
  return { error: null, needsConfirmation: !data.session };
}

/** Cierra la sesión solo en este teléfono. */
export async function signOut() {
  await supabase.auth.signOut({ scope: 'local' });
}
