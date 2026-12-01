import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import type { TextInputInstance } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { AuthShell } from '@/components/auth/AuthShell';
import { AppText, Button, FormMessage, TextField } from '@/components/ui';
import {
  EMAIL_PATTERN,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '@/lib/presentation';
import { colors } from '@/theme/tokens';

interface FieldErrors {
  name?: string;
  email?: string;
  password?: string;
}

/* Mismas reglas que RegisterDto en la API. */
function validate(name: string, email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (name.length === 0) errors.name = 'Escribe tu nombre.';
  if (!EMAIL_PATTERN.test(email)) errors.email = 'Escribe un correo válido.';
  if (password.length < PASSWORD_MIN_LENGTH) {
    errors.password = `Usa al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  }
  return errors;
}

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    const trimmedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const errors = validate(trimmedName, normalizedEmail, password);
    setFieldErrors(errors);
    setFormError(null);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    const result = await signUp({ name: trimmedName, email: normalizedEmail, password });
    setSubmitting(false);

    if (!result.ok) {
      if (result.error.reason === 'conflict') {
        setFieldErrors({ email: 'Este correo ya tiene una cuenta.' });
      } else {
        setFormError(result.error.message);
      }
    }
  }

  return (
    <AuthShell
      title="Crea tu cuenta"
      subtitle="Una sola cuenta para todas tus organizaciones."
      footer={
        <>
          <AppText variant="bodyMd" color={colors.muted}>
            ¿Ya tienes cuenta?
          </AppText>
          <Link href="/login" replace>
            <AppText variant="labelLg" color={colors.action}>
              Inicia sesión
            </AppText>
          </Link>
        </>
      }
    >
      {formError !== null ? <FormMessage message={formError} /> : null}

      <TextField
        label="Nombre"
        value={name}
        onChangeText={setName}
        placeholder="Tu nombre completo"
        autoComplete="name"
        textContentType="name"
        maxLength={NAME_MAX_LENGTH}
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
        error={fieldErrors.name}
      />
      <TextField
        ref={emailRef}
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
        placeholder={`Mínimo ${PASSWORD_MIN_LENGTH} caracteres`}
        secureTextEntry
        autoComplete="new-password"
        textContentType="newPassword"
        maxLength={PASSWORD_MAX_LENGTH}
        returnKeyType="go"
        onSubmitEditing={() => void handleSubmit()}
        error={fieldErrors.password}
      />
      <Button
        label="Crear cuenta"
        size="lg"
        fullWidth
        loading={submitting}
        onPress={() => void handleSubmit()}
      />
    </AuthShell>
  );
}
