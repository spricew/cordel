import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { AuthShell } from '@/components/auth/AuthShell';
import { AppText, Button, FormMessage, TextField } from '@/components/ui';
import { EMAIL_PATTERN, PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from '@/lib/presentation';
import { colors } from '@/theme/tokens';

interface FieldErrors {
  email?: string;
  password?: string;
}

function validate(email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!EMAIL_PATTERN.test(email)) errors.email = 'Escribe un correo válido.';
  if (password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `La contraseña tiene al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  }
  return errors;
}

export default function LoginScreen() {
  const { signIn, sessionExpired } = useAuth();
  const passwordRef = useRef<TextInputInstance>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    const normalizedEmail = email.trim().toLowerCase();
    const errors = validate(normalizedEmail, password);
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    const result = await signIn({ email: normalizedEmail, password });
    setSubmitting(false);

    if (!result.ok) {
      setFormError(
        result.error.reason === 'unauthorized'
          ? 'Correo o contraseña incorrectos.'
          : result.error.message,
      );
    }
  }

  return (
    <AuthShell
      title="Inicia sesión"
      subtitle="Retoma el trabajo de tus equipos donde lo dejaste."
      footer={
        <>
          <AppText variant="bodyMd" color={colors.muted}>
            ¿Aún no tienes cuenta?
          </AppText>
          <Link href="/register" replace>
            <AppText variant="labelLg" color={colors.action}>
              Crear cuenta
            </AppText>
          </Link>
        </>
      }
    >
      {sessionExpired ? (
        <FormMessage tone="info" message="Tu sesión venció. Vuelve a iniciar sesión." />
      ) : null}
      {formError !== null ? <FormMessage message={formError} /> : null}

      <TextField
        label="Correo"
        value={email}
        onChangeText={setEmail}
        placeholder="tu@correo.com"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        error={fieldErrors.email}
      />
      <TextField
        ref={passwordRef}
        label="Contraseña"
        value={password}
        onChangeText={setPassword}
        placeholder="Tu contraseña"
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        maxLength={PASSWORD_MAX_LENGTH}
        returnKeyType="go"
        onSubmitEditing={() => void handleSubmit()}
        error={fieldErrors.password}
      />
      <Button
        label="Iniciar sesión"
        size="lg"
        fullWidth
        loading={submitting}
        onPress={() => void handleSubmit()}
      />
    </AuthShell>
  );
}
