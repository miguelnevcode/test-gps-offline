import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { signIn, signUp } from '@/providers/session';

const MIN_PASSWORD = 8;

function Field({ label, ...props }: TextInputProps & { label: string }) {
  const theme = useTheme();
  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        style={[
          styles.input,
          { color: theme.text, backgroundColor: theme.backgroundElement, borderColor: theme.textSecondary },
        ]}
        {...props}
      />
    </View>
  );
}

export default function LoginScreen() {
  const [isNew, setIsNew] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    setNotice(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setError('Escribe tu correo y contraseña.');
      return;
    }
    if (isNew && password.length < MIN_PASSWORD) {
      setError(`La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`);
      return;
    }

    setBusy(true);
    try {
      if (isNew) {
        const result = await signUp(cleanEmail, password);
        if (result.error) setError(result.error);
        else if (result.needsConfirmation) {
          setNotice(`Enviamos un enlace a ${cleanEmail}. Ábrelo para confirmar tu cuenta y luego entra aquí.`);
          setIsNew(false);
        }
      } else {
        setError(await signIn(cleanEmail, password));
      }
      // Si entró, la sesión cambia y el navegador abre la app solo.
    } finally {
      setBusy(false);
    }
  };

  const toggleMode = () => {
    setIsNew((current) => !current);
    setError(null);
    setNotice(null);
  };

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <ThemedText type="subtitle">{isNew ? 'Crear cuenta' : 'Iniciar sesión'}</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Prueba GPS de la Libreta Digital Agrícola. La primera vez necesitas internet; después
            puedes abrir la app sin señal.
          </ThemedText>

          <Field
            label="Correo"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoComplete="email"
            textContentType="emailAddress"
          />
          <Field
            label="Contraseña"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete={isNew ? 'new-password' : 'current-password'}
            textContentType={isNew ? 'newPassword' : 'password'}
            onSubmitEditing={submit}
          />

          {error && (
            <ThemedText type="small" themeColor="bad" accessibilityRole="alert">
              {error}
            </ThemedText>
          )}
          {notice && (
            <ThemedText type="small" themeColor="ok" accessibilityRole="alert">
              {notice}
            </ThemedText>
          )}

          <Button
            title={busy ? 'Un momento…' : isNew ? 'Crear cuenta' : 'Entrar'}
            onPress={submit}
            disabled={busy}
          />
          <Button
            title={isNew ? 'Ya tengo cuenta' : 'Crear una cuenta'}
            variant="secondary"
            onPress={toggleMode}
            disabled={busy}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  field: { gap: Spacing.one },
  input: {
    minHeight: 48,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.two,
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 16,
  },
});
